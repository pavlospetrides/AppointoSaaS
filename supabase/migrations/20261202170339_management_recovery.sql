begin;
set local search_path='';
-- Preserve all earlier successful request identities. Only newly supplied fields
-- join the existing canonical request hash; receipt lookup precedes retirement.
do $migration$
declare definition text; old_scope text='operation in (''create_booking'',''cancel_booking'',''reschedule_booking'')';
begin
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 if position('booking-recovery:' in definition)=0 then raise exception 'Recovery baseline mismatch';end if;
 definition=replace(definition,old_scope,'operation in (''create_booking'',''create_manual_booking'',''cancel_booking'',''reschedule_booking'',''update_booking_status'')');
 definition=replace(definition,'operation=''create_booking'' and payload ? ''expectedPolicy''','operation in (''create_booking'',''create_manual_booking'') and payload ? ''expectedPolicy''');
 definition=replace(definition,'if operation=''create_booking'' then allowed=allowed||array[''expectedPolicy''];','if operation in (''create_booking'',''create_manual_booking'') then allowed=allowed||array[''expectedPolicy''];');
 definition=replace(definition,'if operation=''create_booking'' then allowed=allowed||array[''expectedDurationMinutes'',''expectedServiceName''];','if operation in (''create_booking'',''create_manual_booking'') then allowed=allowed||array[''expectedDurationMinutes'',''expectedServiceName''];');
 execute definition;
 -- One search core; private scope is a server-derived argument and participates
 -- in the cursor fingerprint. Existing customer/public wrappers stay unchanged.
 definition=pg_get_functiondef('private.search_booking_availability(jsonb,timestamptz,public.appointments)'::regprocedure);
 if position('(snapshot.id is not null or b.status=''published'')' in definition)=0 then raise exception 'Scheduler baseline mismatch';end if;
 definition=replace(definition,'private.search_booking_availability(filters jsonb, server_now timestamp with time zone, snapshot public.appointments)',
  'private.search_scoped_booking_availability(filters jsonb, server_now timestamp with time zone, snapshot public.appointments, management_business uuid)');
 definition=replace(definition,'(snapshot.id is not null or b.status=''published'')','(snapshot.id is not null or b.id=management_business or b.status=''published'')');
 definition=replace(definition,'snapshot.id is null)','snapshot.id is null and management_business is null)');
 definition=replace(definition,'fingerprint=md5((q-''cursor''-''limit'')::text||','fingerprint=md5(coalesce(management_business::text,'''')||(q-''cursor''-''limit'')::text||');
 execute definition;
end;$migration$;
create or replace function private.search_booking_availability(filters jsonb,server_now timestamptz,snapshot public.appointments) returns jsonb
language sql stable set search_path='' as $$select private.search_scoped_booking_availability(filters,server_now,snapshot,null);$$;

create function public.get_management_inventory(business uuid,expected_actor uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare scope text; result jsonb;
begin
 scope=private.calendar_role(business,expected_actor);
 if scope='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if not exists(select 1 from public.businesses where id=business and active and status<>'suspended') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select jsonb_build_object('businessId',business,'serverNow',statement_timestamp(),'policy',private.effective_booking_policy(business),
 'options',coalesce((select jsonb_agg(jsonb_build_object('locationId',l.id,'address',l.address,'city',l.city,'district',l.district,
 'serviceId',s.id,'serviceName',s.name,'description',s.description,'priceCents',s.price_cents,'durationMinutes',s.duration_minutes,'staffId',st.id,'staffName',st.public_name) order by l.id,s.id,st.id)
 from public.locations l join public.service_locations sl on sl.business_id=l.business_id and sl.location_id=l.id
 join public.services s on s.business_id=l.business_id and s.id=sl.service_id
 join public.staff_services ss on ss.business_id=l.business_id and ss.service_id=s.id
 join public.staff st on st.business_id=l.business_id and st.id=ss.staff_id
 where l.business_id=business and private.booking_inventory(business,l.id,s.id,st.id,false)),'[]'::jsonb)) into result;
 return result;
end;$$;

create function public.search_management_availability(business uuid,expected_actor uuid,filters jsonb,appointment uuid default null,expected_version integer default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare scope text;a public.appointments;
begin
 scope=private.calendar_role(business,expected_actor);
 if scope='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if appointment is not null then
  select * into a from public.appointments where business_id=business and id=appointment;
  if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if expected_version is distinct from a.version then raise exception 'VERSION_CONFLICT' using errcode='40001';end if;
  if a.status<>'confirmed' then raise exception 'INVALID_STATUS_TRANSITION' using errcode='22023';end if;
  if a.starts_at<=statement_timestamp() then raise exception 'CANCELLATION_NOT_ALLOWED' using errcode='22023';end if;
 end if;
 if filters ? 'businessId' and filters->>'businessId' is distinct from business::text then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return private.search_scoped_booking_availability(filters||jsonb_build_object('businessId',business),statement_timestamp(),a,business);
end;$$;

-- No browser payload persistence: one immutable, private pending record per actor.
-- It is intentionally account-wide, matching customer settlement and admission.
create table private.management_intents (
 id uuid primary key default gen_random_uuid(),actor_id uuid not null references public.profiles(id),business_id uuid not null references public.businesses(id),
 operation text not null check(operation in ('manual','cancel','reschedule','status','block')),payload jsonb not null,
 token uuid, result jsonb, acknowledged boolean not null default false,created_at timestamptz not null default clock_timestamp()
);
create unique index management_intents_pending_actor on private.management_intents(actor_id) where not acknowledged;
create index management_intents_business on private.management_intents(business_id);
alter table private.management_intents enable row level security;
alter table private.management_intents force row level security;
revoke all on private.management_intents from public,anon,authenticated,service_role;

create function private.check_management_target(tenant uuid,operation text,payload jsonb,actor uuid) returns void
language plpgsql stable set search_path='' as $$
begin
 if private.calendar_role(tenant,actor)='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if operation='manual' and not exists(select 1 from public.services where business_id=tenant and id=(payload->>'serviceId')::uuid) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if operation in ('cancel','reschedule','status') and not exists(select 1 from public.appointments where business_id=tenant and id=(payload->>'id')::uuid) then raise exception 'FORBIDDEN' using errcode='42501';end if;
end;$$;

create function public.prepare_management_intent(input jsonb) returns uuid
language plpgsql volatile security definer set search_path='' as $$
declare tenant uuid;actor uuid;op text;body jsonb;current_token uuid;result uuid;required text[];allowed text[];
begin
 perform private.check_operation_json(input,array['businessId','expectedActorId','operation','payload','expectedToken'],array['businessId','expectedActorId','operation','payload','expectedToken']);
 tenant=(input->>'businessId')::uuid;actor=(input->>'expectedActorId')::uuid;op=input->>'operation';body=input->'payload';
 perform private.check_management_target(tenant,op,body,actor);
 perform 1 from public.businesses where id=tenant for update;
 perform private.check_management_target(tenant,op,body,actor);
 if not pg_try_advisory_xact_lock(hashtextextended('booking-recovery:'||actor::text,0)) then raise exception 'TEMPORARY_FAILURE' using errcode='40001';end if;
 select token into current_token from private.booking_recovery_fences where actor_id=actor;
 if current_token is distinct from (input->>'expectedToken')::uuid then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
 if jsonb_typeof(body)<>'object' or op not in ('manual','cancel','reschedule','status','block') or op is null then raise exception 'VALIDATION' using errcode='22023';end if;
 if octet_length(input::text)>16384 then raise exception 'VALIDATION' using errcode='22023';end if;
 if op='manual' then required=array['serviceId','locationId','startsAt','expectedPriceCents','idempotencyKey','contactName','contactPhone'];allowed=required||array['staffId','expectedActorId','expectedPolicy','expectedDurationMinutes','expectedServiceName'];
 elsif op='block' then required=array['kind','targetId','startsLocal','endsLocal','startOffset','endOffset','reason'];allowed=required;
 else
  required=array['id','expectedVersion','idempotencyKey'];
  if op='reschedule' then required=required||array['startsAt','expectedPriceCents'];allowed=required||array['staffId'];
  elsif op='status' then required=required||array['status'];allowed=required;
  else allowed=required||array['reason'];end if;
 end if;
 perform private.check_operation_json(body,required,allowed);
 if body ? 'expectedActorId' and body->>'expectedActorId' is distinct from actor::text or body ? 'expectedRecoveryToken' then raise exception 'VALIDATION' using errcode='22023';end if;
 -- Shared schemas and the atomic mutation independently validate the exact body.
 -- IDs and fence are generated/attached by the authenticated server boundary.
 insert into private.management_intents(actor_id,business_id,operation,payload,token) values(actor,tenant,op,body||jsonb_build_object('expectedActorId',actor,'expectedRecoveryToken',current_token),current_token) returning id into result;
 return result;
exception when unique_violation then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';
end;$$;

create function public.run_management_intent(business uuid,intent uuid,expected_actor uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare r private.management_intents;outcome jsonb;operation text;
begin
 if not private.verified_actor() or expected_actor is distinct from auth.uid() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 select * into r from private.management_intents where id=intent and actor_id=expected_actor;
 if not found or r.business_id is distinct from business then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform private.check_management_target(r.business_id,r.operation,r.payload,expected_actor);
 perform 1 from public.businesses where id=r.business_id for update;
 perform private.check_management_target(r.business_id,r.operation,r.payload,expected_actor);
 select * into r from private.management_intents where id=intent and actor_id=expected_actor for update;
 if not pg_try_advisory_xact_lock(hashtextextended('booking-recovery:'||expected_actor::text,0)) then raise exception 'TEMPORARY_FAILURE' using errcode='40001';end if;
 if r.result is not null then return r.result;end if;
 if r.acknowledged or r.token is distinct from (select token from private.booking_recovery_fences where actor_id=expected_actor) then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
 if r.operation='block' then
  outcome=jsonb_build_object('blockId',public.save_operational_exception(r.business_id,null,r.payload-'expectedActorId'-'expectedRecoveryToken'));
 else
  operation=case r.operation when 'manual' then 'create_manual_booking' when 'cancel' then 'cancel_booking' when 'reschedule' then 'reschedule_booking' else 'update_booking_status' end;
  outcome=private.mutate_booking(operation,r.payload);
 end if;
 update private.management_intents set result=outcome where id=r.id;
 return outcome;
end;$$;

create function public.inspect_management_recovery(business uuid,expected_actor uuid) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare r private.management_intents;current_token uuid;scope text;
begin
 scope=private.calendar_role(business,expected_actor);
 if scope='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('booking-recovery:'||expected_actor::text,0));
 perform private.calendar_role(business,expected_actor);
 select token into current_token from private.booking_recovery_fences where actor_id=expected_actor;
 select * into r from private.management_intents where actor_id=expected_actor and not acknowledged;
 if not found then return jsonb_build_object('state','empty','token',current_token,'recoveryId',null,'intent',null);end if;
 if r.business_id<>business then return jsonb_build_object('state','other_workspace','token',current_token,'recoveryId',r.id,'intent',null);end if;
 perform private.check_management_target(business,r.operation,r.payload,expected_actor);
 return jsonb_build_object('state',case when r.result is not null then 'recorded' when r.token is distinct from current_token then 'retired' else 'unresolved' end,
 'token',current_token,'recoveryId',r.id,'intent',jsonb_build_object('id',r.id,'operation',r.operation,'createdAt',r.created_at,'result',r.result));
end;$$;

create function public.acknowledge_management_intent(business uuid,intent uuid,expected_actor uuid) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare r private.management_intents;
begin
 perform private.check_management_target(business,'block','{}',expected_actor);
 perform pg_advisory_xact_lock(hashtextextended('booking-recovery:'||expected_actor::text,0));
 perform private.check_management_target(business,'block','{}',expected_actor);
 select * into r from private.management_intents where id=intent and actor_id=expected_actor for update;
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 -- An actor can clear their own recorded/retired opaque intent from another
 -- currently authorized workspace. No original tenant payload/result is returned.
 if r.business_id=business then perform private.check_management_target(business,r.operation,r.payload,expected_actor);end if;
 if r.result is null and r.token is not distinct from (select token from private.booking_recovery_fences where actor_id=expected_actor) then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
 -- Clear contact-bearing pending payload after explicit acknowledgment. Successful
 -- immutable booking receipt/hash remains in the existing booking request ledger.
 update private.management_intents set acknowledged=true,payload=jsonb_strip_nulls(jsonb_build_object('id',r.payload->'id','serviceId',r.payload->'serviceId')) where id=r.id;
 return true;
end;$$;

revoke all on function private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid),private.check_management_target(uuid,text,jsonb,uuid) from public,anon,authenticated,service_role;
revoke all on function public.get_management_inventory(uuid,uuid),public.search_management_availability(uuid,uuid,jsonb,uuid,integer),public.prepare_management_intent(jsonb),public.run_management_intent(uuid,uuid,uuid),public.inspect_management_recovery(uuid,uuid),public.acknowledge_management_intent(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_management_inventory(uuid,uuid),public.search_management_availability(uuid,uuid,jsonb,uuid,integer),public.prepare_management_intent(jsonb),public.run_management_intent(uuid,uuid,uuid),public.inspect_management_recovery(uuid,uuid),public.acknowledge_management_intent(uuid,uuid,uuid) to authenticated;
commit;
