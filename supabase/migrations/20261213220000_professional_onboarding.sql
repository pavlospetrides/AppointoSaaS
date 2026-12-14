-- D0.2.1 additive migration. Permanent hosted application requires separate
-- founder approval. Rollback-only verification is explicitly authorized.
begin;

create table private.onboarding_operation_receipts (
 actor_id uuid not null references public.profiles(id),
 business_id uuid not null references public.businesses(id) on delete cascade,
 request_id uuid not null,
 request_hash text not null check (length(request_hash)=64),
 response jsonb not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key (actor_id,business_id,request_id)
);
alter table private.onboarding_operation_receipts enable row level security;
alter table private.onboarding_operation_receipts force row level security;
revoke all on private.onboarding_operation_receipts from public,anon,authenticated,service_role;

-- Receipts contain a request digest and returned entity ID/policy version only.
-- No raw forms, employee names, contacts, credentials or sessions are retained.
-- Keep the existing business lock order and repeat live owner checks before replay.
create function private.save_onboarding_operation(
 business uuid, expected_actor uuid, request_id uuid, operation text,
 entity_id uuid, definition jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 fingerprint text;
 previous private.onboarding_operation_receipts;
 result jsonb;
begin
 if actor is null or expected_actor is distinct from actor
    or not private.verified_actor() then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 if business is null or request_id is null or operation is null
    or operation not in ('service','staff','exception','settings')
    or definition is null or jsonb_typeof(definition)<>'object'
    or octet_length(definition::text)>32768
    or (operation='settings' and entity_id is not null) then
  raise exception 'VALIDATION' using errcode='22023';
 end if;

 -- Serializes same-business callers, including concurrent replays. The helper
 -- verifies the caller's active owner membership before AND after waiting.
 perform private.lock_operations(business,array['owner']);
 fingerprint := encode(extensions.digest(
  jsonb_build_object('operation',operation,'entityId',entity_id,'definition',definition)::text,
  'sha256'),'hex');
 select r.* into previous from private.onboarding_operation_receipts r
  where r.actor_id=actor and r.business_id=business
    and r.request_id=save_onboarding_operation.request_id;
 if found then
  if previous.request_hash<>fingerprint then
   raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';
  end if;
  return previous.response;
 end if;

 -- Call public canonical wrappers, retaining reservation validation, tenant
 -- relationships, identity-linking rules and the existing scheduling engine.
 case operation
 when 'service' then
  result := jsonb_build_object('id',public.save_operational_service(business,entity_id,definition));
 when 'staff' then
  result := jsonb_build_object('id',public.save_operational_staff(business,entity_id,definition));
 when 'exception' then
  result := jsonb_build_object('id',public.save_operational_exception(business,entity_id,definition));
 when 'settings' then
  result := jsonb_build_object('policyVersion',public.save_booking_settings(business,definition));
 end case;
 insert into private.onboarding_operation_receipts(actor_id,business_id,request_id,request_hash,response)
 values(actor,business,request_id,fingerprint,result);
 return result;
end;
$$;

create function public.save_onboarding_operation(
 business uuid, expected_actor uuid, request_id uuid, operation text,
 entity_id uuid, definition jsonb
) returns jsonb language sql security invoker set search_path='' as $$
 select private.save_onboarding_operation(business,expected_actor,request_id,operation,entity_id,definition);
$$;
revoke all on function private.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb),
 public.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function private.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb),
 public.save_onboarding_operation(uuid,uuid,uuid,text,uuid,jsonb) to authenticated;

create function private.onboarding_readiness(business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare missing text[]:='{}'; profile_ok boolean; inventory_ok boolean; hours_ok boolean;
begin
 if not private.has_business_role(business,array['owner']) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 profile_ok:=private.profile_ready(business);
 if not profile_ok then missing:=array_append(missing,'profile');end if;
 if not exists(select 1 from public.locations where business_id=business and active) then missing:=array_append(missing,'location');end if;
 if not exists(select 1 from public.services where business_id=business and active) then missing:=array_append(missing,'services');end if;
 if not exists(select 1 from public.staff where business_id=business and active) then missing:=array_append(missing,'staff');end if;
 select exists(select 1 from public.service_locations sl join public.staff_locations pl
   on pl.business_id=sl.business_id and pl.location_id=sl.location_id
   where sl.business_id=business and private.booking_inventory(business,sl.location_id,sl.service_id,pl.staff_id,false)) into inventory_ok;
 if not inventory_ok then missing:=array_append(missing,'assignments');end if;
 if not exists(select 1 from public.location_hours where business_id=business) then missing:=array_append(missing,'locationHours');end if;
 -- Canonical weekly unions, in a fixed complete Cyprus week, without transient
 -- closures/time off or occupied appointments. A fully booked week is still set up.
 -- Include eight days so Sunday-to-Monday intervals can span the week boundary.
 select exists(select 1 from public.service_locations sl
   join public.staff_locations pl on pl.business_id=sl.business_id and pl.location_id=sl.location_id
   join public.services s on s.business_id=sl.business_id and s.id=sl.service_id
   cross join lateral unnest(
    private.availability_working_windows(business,sl.location_id,null,'2026-01-05','2026-01-12')
    * private.availability_working_windows(business,sl.location_id,pl.staff_id,'2026-01-05','2026-01-12')) w
   where sl.business_id=business and private.booking_inventory(business,sl.location_id,sl.service_id,pl.staff_id,false)
    and extract(epoch from (upper(w)-lower(w))) >= 60*(s.duration_minutes+s.buffer_before_minutes+s.buffer_after_minutes)) into hours_ok;
 if not hours_ok then missing:=array_append(missing,'staffHours');end if;
 if not exists(select 1 from public.booking_settings where business_id=business) then missing:=array_append(missing,'settings');end if;
 return jsonb_build_object('profileReady',profile_ok,'configurationReady',cardinality(missing)=0,'missing',to_jsonb(missing));
end;
$$;
create function public.get_onboarding_readiness(business uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select private.onboarding_readiness(business);$$;
revoke all on function private.onboarding_readiness(uuid),public.get_onboarding_readiness(uuid) from public,anon,authenticated,service_role;
grant execute on function private.onboarding_readiness(uuid),public.get_onboarding_readiness(uuid) to authenticated;

-- No backfill, expiration, owner grants or changes to existing moderation.
commit;
