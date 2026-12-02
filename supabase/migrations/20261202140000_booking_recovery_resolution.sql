begin;
create table private.booking_recovery_fences (
 actor_id uuid primary key references public.profiles(id) on delete cascade,
 token uuid not null default gen_random_uuid(),updated_at timestamptz not null default clock_timestamp()
);
alter table private.booking_recovery_fences enable row level security;
alter table private.booking_recovery_fences force row level security;
revoke all on private.booking_recovery_fences from public,anon,authenticated,service_role;

-- Customer mutations keep business/appointment-first locking. Nonblocking actor
-- admission prevents deadlocks with reconciliation, which locks no business rows.
do $migration$
declare definition text; lookup text=' select * into request from private.booking_requests';
begin
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 if position(lookup in definition)=0 or position(' if not exists(select 1 from public.businesses where id=tenant' in definition)=0 then raise exception 'Booking recovery integration mismatch';end if;
 definition=replace(definition,'perform private.check_operation_json(payload,required,allowed);',
  'if operation in (''create_booking'',''cancel_booking'',''reschedule_booking'') then allowed=allowed||array[''expectedRecoveryToken''];end if; perform private.check_operation_json(payload,required,allowed); if payload ? ''expectedRecoveryToken'' and payload->''expectedRecoveryToken''<>''null''::jsonb and (jsonb_typeof(payload->''expectedRecoveryToken'')<>''string'' or payload->>''expectedRecoveryToken'' !~* ''^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'') then raise exception ''VALIDATION'' using errcode=''22023'';end if;');
 definition=replace(definition,lookup,
  ' if operation in (''create_booking'',''cancel_booking'',''reschedule_booking'') and not pg_try_advisory_xact_lock(hashtextextended(''booking-recovery:''||actor::text,0)) then raise exception ''TEMPORARY_FAILURE'' using errcode=''40001'';end if;'||lookup);
 -- Successful exact retries remain replayable after retirement. The check is
 -- after immutable request lookup and before any appointment/event/outbox write.
 definition=replace(definition,' if not exists(select 1 from public.businesses where id=tenant',
  ' if operation in (''create_booking'',''cancel_booking'',''reschedule_booking'') and (payload->>''expectedRecoveryToken'')::uuid is distinct from (select f.token from private.booking_recovery_fences f where f.actor_id=actor) then raise exception ''IDEMPOTENCY_CONFLICT'' using errcode=''22023'';end if; if not exists(select 1 from public.businesses where id=tenant');
 execute definition;
end;$migration$;

create function public.reconcile_booking_recovery(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare actor uuid; mode text; identity jsonb; token uuid; inspected uuid; request_operation text; request private.booking_requests; a public.appointments; outcome text='unknown'; appointment jsonb; recent jsonb;
begin
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 actor=auth.uid();
 perform private.check_operation_json(payload,array['mode','expectedActorId','identity'],array['mode','expectedActorId','identity','expectedToken']);
 if payload->>'expectedActorId' is distinct from actor::text then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 mode=payload->>'mode';identity=payload->'identity';
 if mode is null or mode not in ('inspect','settle') or jsonb_typeof(payload->'mode')<>'string' then raise exception 'VALIDATION' using errcode='22023';end if;
 if mode='settle' and not payload ? 'expectedToken' then raise exception 'VALIDATION' using errcode='22023';end if;
 begin
  if payload ? 'expectedToken' and payload->'expectedToken'<>'null'::jsonb and (jsonb_typeof(payload->'expectedToken')<>'string' or payload->>'expectedToken' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') then raise exception 'invalid';end if;
  inspected=(payload->>'expectedToken')::uuid;
  if identity<>'null'::jsonb then
   perform private.check_operation_json(identity,array['operation','idempotencyKey','expectedRecoveryToken'],array['operation','idempotencyKey','expectedRecoveryToken']);
   if identity->>'operation' is null or identity->>'operation' not in ('create','cancel','reschedule') or jsonb_typeof(identity->'operation')<>'string'
    or jsonb_typeof(identity->'idempotencyKey')<>'string' or length(identity->>'idempotencyKey') not between 8 and 128 then raise exception 'invalid';end if;
   if identity->'expectedRecoveryToken'<>'null'::jsonb and (jsonb_typeof(identity->'expectedRecoveryToken')<>'string' or identity->>'expectedRecoveryToken' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') then raise exception 'invalid';end if;
   perform (identity->>'expectedRecoveryToken')::uuid;
  end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 -- Wait for already admitted mutations to commit/roll back. No business or
 -- appointment row locks are acquired here. Recheck live session after waiting.
 perform pg_advisory_xact_lock(hashtextextended('booking-recovery:'||actor::text,0));
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 select f.token into token from private.booking_recovery_fences f where f.actor_id=actor;
 if mode='settle' then
  if token is distinct from inspected then outcome='changed';
  else
   insert into private.booking_recovery_fences(actor_id) values(actor)
   on conflict(actor_id) do update set token=gen_random_uuid(),updated_at=clock_timestamp()
   returning booking_recovery_fences.token into token;
   outcome='settled';
   recent=public.get_customer_appointments(jsonb_build_object('expectedActorId',actor,'limit',20));
  end if;
 end if;
 if identity<>'null'::jsonb and outcome not in ('changed') then
  request_operation=case identity->>'operation' when 'create' then 'create_booking' when 'cancel' then 'cancel_booking' else 'reschedule_booking' end;
  select * into request from private.booking_requests r where r.actor_id=actor and r.operation=request_operation and r.idempotency_key=identity->>'idempotencyKey';
  if found then
   select * into a from public.appointments where id=request.appointment_id and customer_user_id=actor;
   if found then outcome='recorded';appointment=public.get_customer_appointments(jsonb_build_object('expectedActorId',actor,'id',a.id))->'appointments'->0;
   else outcome='recorded_private';end if;
  elsif outcome<>'settled' then
   outcome=case when (identity->>'expectedRecoveryToken')::uuid is distinct from token then 'retired' else 'unresolved' end;
  end if;
 end if;
 return jsonb_build_object('state',outcome,'token',token,'appointment',appointment,'recent',recent);
end;$$;
revoke all on function public.reconcile_booking_recovery(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.reconcile_booking_recovery(jsonb) to authenticated;
commit;
