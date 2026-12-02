begin;
set local search_path='';
-- Opaque client identity is persisted before uploading contact-bearing payloads.
-- The hash survives explicit contact erasure, preserving exact prepare retries.
alter table private.management_intents add column request_hash text;
update private.management_intents set request_hash=encode(extensions.digest(convert_to(jsonb_build_object('actorId',actor_id,'businessId',business_id,'operation',operation,'payload',payload,'token',token)::text,'UTF8'),'sha256'),'hex');
alter table private.management_intents alter column request_hash set not null;
alter table private.management_intents add constraint management_intents_hash check(request_hash ~ '^[0-9a-f]{64}$');
do $migration$
declare definition text;guard text='if current_token is distinct from (input->>''expectedToken'')::uuid then';
begin
 definition=pg_get_functiondef('public.prepare_management_intent(jsonb)'::regprocedure);
 if position(guard in definition)=0 or position('insert into private.management_intents(actor_id,business_id,operation,payload,token)' in definition)=0 then raise exception 'Management prepare baseline mismatch';end if;
 definition=replace(definition,'result uuid;required text[];allowed text[];','result uuid;required text[];allowed text[];requested uuid;hash text;existing private.management_intents;');
 definition=replace(definition,'array[''businessId'',''expectedActorId'',''operation'',''payload'',''expectedToken'']);','array[''businessId'',''expectedActorId'',''operation'',''payload'',''expectedToken'',''intentId'']);');
 definition=replace(definition,guard,
 'requested=coalesce((input->>''intentId'')::uuid,gen_random_uuid());
 hash=encode(extensions.digest(convert_to(jsonb_build_object(''actorId'',actor,''businessId'',tenant,''operation'',op,''payload'',body||jsonb_build_object(''expectedActorId'',actor,''expectedRecoveryToken'',input->''expectedToken''),''token'',input->''expectedToken'')::text,''UTF8''),''sha256''),''hex'');
 select * into existing from private.management_intents where id=requested;
 if found then
  if existing.actor_id is distinct from actor or existing.business_id is distinct from tenant or existing.operation is distinct from op or existing.request_hash is distinct from hash then raise exception ''IDEMPOTENCY_CONFLICT'' using errcode=''22023'';end if;
  return existing.id;
 end if;
 '||guard);
 definition=replace(definition,'insert into private.management_intents(actor_id,business_id,operation,payload,token) values(actor,tenant,op,body||jsonb_build_object(''expectedActorId'',actor,''expectedRecoveryToken'',current_token),current_token)',
 'insert into private.management_intents(id,actor_id,business_id,operation,payload,token,request_hash) values(requested,actor,tenant,op,body||jsonb_build_object(''expectedActorId'',actor,''expectedRecoveryToken'',current_token),current_token,hash)');
 execute definition;
end;$migration$;

drop function public.inspect_management_recovery(uuid,uuid);
create function public.inspect_management_recovery(business uuid,expected_actor uuid,expected_intent uuid default null,expected_token uuid default null) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare r private.management_intents;current_token uuid;scope text;
begin
 scope=private.calendar_role(business,expected_actor);
 if scope='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('booking-recovery:'||expected_actor::text,0));
 scope=private.calendar_role(business,expected_actor);
 if scope='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select token into current_token from private.booking_recovery_fences where actor_id=expected_actor;
 select * into r from private.management_intents where actor_id=expected_actor and
  ((expected_intent is not null and id=expected_intent) or (expected_intent is null and not acknowledged));
 if not found then
  return jsonb_build_object('state',case when expected_intent is null then 'empty' when expected_token is distinct from current_token then 'retired' else 'unresolved' end,
   'token',current_token,'recoveryId',expected_intent,'intent',null);
 end if;
 if r.business_id<>business then return jsonb_build_object('state','other_workspace','token',current_token,'recoveryId',r.id,'intent',null);end if;
 perform private.check_management_target(business,r.operation,r.payload,expected_actor);
 return jsonb_build_object('state',case when r.result is not null then 'recorded' when r.acknowledged or r.token is distinct from current_token then 'retired' else 'unresolved' end,
 'token',current_token,'recoveryId',r.id,'intent',jsonb_build_object('id',r.id,'operation',r.operation,'createdAt',r.created_at,'result',r.result));
end;$$;
revoke all on function public.inspect_management_recovery(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.inspect_management_recovery(uuid,uuid,uuid,uuid) to authenticated;
commit;
