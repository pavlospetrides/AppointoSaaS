-- PREPARED ONLY. Separate founder approval is required for permanent installation.
begin;
set local search_path='';

-- Append-only owner decisions. Exact canonical intervals bind each authorization;
-- changing a schedule cannot inherit a decision made for different hours.
create table private.staff_schedule_authorizations (
 id bigint generated always as identity primary key,
 business_id uuid not null references public.businesses(id) on delete cascade,
 location_id uuid not null,
 staff_id uuid not null,
 intervals jsonb not null check(jsonb_typeof(intervals)='array'),
 mode text not null check(mode in ('bookable','schedule-only','revoke')),
 authorized_by uuid not null references public.profiles(id),
 authorized_at timestamptz not null default clock_timestamp(),
 foreign key(business_id,location_id) references public.locations(business_id,id) on delete cascade,
 foreign key(business_id,staff_id) references public.staff(business_id,id) on delete cascade
);
create index on private.staff_schedule_authorizations(business_id,location_id,staff_id,id desc);
alter table private.staff_schedule_authorizations enable row level security;
alter table private.staff_schedule_authorizations force row level security;
revoke all on private.staff_schedule_authorizations from public,anon,authenticated,service_role;
revoke all on sequence private.staff_schedule_authorizations_id_seq from public,anon,authenticated,service_role;

create function private.staff_schedule_intervals(tenant uuid,place uuid,provider uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('weekday',h.weekday,'start',to_char(h.local_start,'HH24:MI'),'end',case when h.local_end='24:00'::time then '24:00' else to_char(h.local_end,'HH24:MI') end) order by h.weekday,h.local_start,h.local_end),'[]'::jsonb)
 from public.staff_hours h where h.business_id=tenant and h.location_id=place and h.staff_id=provider;
$$;
create function private.schedule_is_authorized(tenant uuid,place uuid,provider uuid,for_booking boolean default false) returns boolean
language sql stable security invoker set search_path='' as $$
 select coalesce((select (not for_booking or a.mode='bookable') and a.intervals=private.staff_schedule_intervals(tenant,place,provider)
 from private.staff_schedule_authorizations a where a.business_id=tenant and a.location_id=place and a.staff_id=provider order by a.id desc limit 1),false);
$$;
create function private.validate_schedule_authorizations(tenant uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare bad record;
begin
 select s.public_name,h.weekday,h.local_start,h.local_end,h.location_id,
  (select string_agg(lh.local_start::text||'–'||lh.local_end::text,', ' order by lh.local_start) from public.location_hours lh where lh.business_id=tenant and lh.location_id=h.location_id and lh.weekday=h.weekday) normal
 into bad from public.staff_hours h join public.staff s on s.business_id=h.business_id and s.id=h.staff_id
 where h.business_id=tenant and s.active
 and not private.schedule_is_authorized(tenant,h.location_id,h.staff_id)
 and not coalesce((select range_agg(int4range(extract(epoch from lh.local_start)::int,extract(epoch from lh.local_end)::int,'[)')) from public.location_hours lh where lh.business_id=tenant and lh.location_id=h.location_id and lh.weekday=h.weekday) @> int4range(extract(epoch from h.local_start)::int,extract(epoch from h.local_end)::int,'[)'),false)
 order by s.public_name,h.weekday,h.local_start limit 1;
 if found then raise exception 'OUTSIDE_OPENING_HOURS' using errcode='22023',
 detail=format('%s: weekday %s, %s–%s; normal business hours: %s; location %s',bad.public_name,bad.weekday,bad.local_start,bad.local_end,coalesce(bad.normal,'Closed'),bad.location_id),
 hint='Select this professional in Step 5 and explicitly approve the exact extended hours as the business owner.';end if;
end;$$;

-- Retain the reviewed parser, tenant/assignment checks, overlap constraints and
-- business lock. Only the atomic batch may defer the cross-target validation.
do $migration$
declare definition text;start_at int;end_at int;unchecked text;
begin
 definition=pg_get_functiondef('private.replace_weekly_hours(uuid,uuid,uuid,jsonb)'::regprocedure);
 start_at=strpos(definition,' -- A multirange merges adjacent opening intervals');
 end_at=strpos(definition,'end;$function$');
 if start_at=0 or end_at=0 or strpos(definition,'OUTSIDE_OPENING_HOURS')=0 then raise exception 'Weekly hours baseline mismatch';end if;
 unchecked=substring(definition from 1 for start_at-1)||substring(definition from end_at);
 execute replace(unchecked,'private.replace_weekly_hours(','private.replace_weekly_hours_unchecked(');
 execute substring(definition from 1 for start_at-1)||E' perform private.validate_schedule_authorizations(business);\n'||substring(definition from end_at);
 definition=pg_get_functiondef('private.validate_active_staff_hours()'::regprocedure);
 if strpos(definition,'not l.active or not coalesce')=0 then raise exception 'Reactivation baseline mismatch';end if;
 execute replace(definition,'not l.active or not coalesce','not l.active or not private.schedule_is_authorized(h.business_id,h.location_id,h.staff_id) and not coalesce');
end;$migration$;

-- Effective booking windows are distinct from public normal opening hours.
-- A provider without a matching bookable decision remains clipped to normal
-- hours, even if a different professional has been approved for the same day.
alter function private.availability_working_windows(uuid,uuid,uuid,date,date) rename to availability_raw_working_windows;
create function private.availability_working_windows(tenant uuid,place uuid,provider uuid,first_day date,last_day date) returns tstzmultirange
language plpgsql stable security invoker set search_path='' as $$
declare normal tstzmultirange;working tstzmultirange;person record;
begin
 normal=private.availability_raw_working_windows(tenant,place,null,first_day,last_day);
 if provider is not null then
  working=private.availability_raw_working_windows(tenant,place,provider,first_day,last_day);
  if private.schedule_is_authorized(tenant,place,provider,true) then return working;end if;
  return working*normal;
 end if;
 for person in select s.id from public.staff s join public.staff_locations sl on sl.business_id=s.business_id and sl.staff_id=s.id
 where s.business_id=tenant and sl.location_id=place and s.active and private.schedule_is_authorized(tenant,place,s.id,true) loop
  normal=normal+private.availability_raw_working_windows(tenant,place,person.id,first_day,last_day);
 end loop;
 return normal;
end;$$;

create or replace function private.save_onboarding_schedules(business uuid,expected_actor uuid,request_id uuid,definition jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare fingerprint text;previous private.onboarding_operation_receipts;target jsonb;result jsonb;place uuid;provider uuid;old_intervals jsonb;
begin
 if expected_actor is distinct from auth.uid() or not private.verified_actor() then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform private.lock_operations(business,array['owner']);
 if request_id is null or definition is null or jsonb_typeof(definition)<>'array' or jsonb_array_length(definition)<1 or jsonb_array_length(definition)>100 or octet_length(definition::text)>262144 then raise exception 'VALIDATION' using errcode='22023';end if;
 fingerprint=encode(extensions.digest(jsonb_build_object('operation','schedule-batch','definition',definition)::text,'sha256'),'hex');
 select r.* into previous from private.onboarding_operation_receipts r where r.actor_id=auth.uid() and r.business_id=business and r.request_id=save_onboarding_schedules.request_id;
 if found then if previous.request_hash<>fingerprint then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;return previous.response;end if;
 if (select count(distinct (value->>'locationId',value->>'staffId')) from jsonb_array_elements(definition))<>jsonb_array_length(definition) then raise exception 'DUPLICATE_SCHEDULE_TARGET' using errcode='22023';end if;
 for target in select value from jsonb_array_elements(definition) loop
  perform private.check_operation_json(target,array['locationId','staffId','intervals'],array['locationId','staffId','intervals','extendedHours']);
  if jsonb_typeof(target->'locationId') is distinct from 'string' or jsonb_typeof(target->'staffId') not in ('string','null') or jsonb_typeof(target->'intervals') is distinct from 'array' then raise exception 'VALIDATION' using errcode='22023';end if;
  place=(target->>'locationId')::uuid;provider=(target->>'staffId')::uuid;
  if target?'extendedHours' and (provider is null or jsonb_typeof(target->'extendedHours') is distinct from 'string' or target->>'extendedHours' not in ('bookable','schedule-only','revoke')) then raise exception 'VALIDATION' using errcode='22023';end if;
  old_intervals=private.staff_schedule_intervals(business,place,provider);
  if target->>'extendedHours'='revoke' and not private.schedule_is_authorized(business,place,provider) then raise exception 'AUTHORIZATION_NOT_FOUND' using errcode='22023';end if;
  perform private.replace_weekly_hours_unchecked(business,place,provider,target->'intervals');
  if target?'extendedHours' then
   if target->>'extendedHours'='revoke' and old_intervals<>private.staff_schedule_intervals(business,place,provider) then raise exception 'REVOKE_REQUIRES_SAVED_SCHEDULE' using errcode='22023';end if;
   insert into private.staff_schedule_authorizations(business_id,location_id,staff_id,intervals,mode,authorized_by)
   values(business,place,provider,private.staff_schedule_intervals(business,place,provider),target->>'extendedHours',auth.uid());
  end if;
 end loop;
 perform private.validate_schedule_authorizations(business);
 perform private.validate_booking_reservations(business);
 result=jsonb_build_object('saved',jsonb_array_length(definition));
 insert into private.onboarding_operation_receipts(actor_id,business_id,request_id,request_hash,response) values(auth.uid(),business,request_id,fingerprint,result);
 return result;
end;$$;

-- Owner-only projection. Managers/staff gain no approval data or privileges.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('public.get_operational_workspace(uuid)'::regprocedure);
 if strpos(definition,'return result;')=0 then raise exception 'Workspace baseline mismatch';end if;
 execute replace(definition,'return result;', $body$
 if owner then result=result||jsonb_build_object('scheduleAuthorizations',coalesce((select jsonb_agg(jsonb_build_object('locationId',a.location_id,'staffId',a.staff_id,'intervals',a.intervals,'mode',a.mode)) from (select distinct on(location_id,staff_id) * from private.staff_schedule_authorizations where business_id=business order by location_id,staff_id,id desc) a),'[]'::jsonb));end if;
 return result;$body$);
end;$migration$;

revoke all on function private.staff_schedule_intervals(uuid,uuid,uuid),private.schedule_is_authorized(uuid,uuid,uuid,boolean),private.validate_schedule_authorizations(uuid),private.replace_weekly_hours_unchecked(uuid,uuid,uuid,jsonb),private.availability_working_windows(uuid,uuid,uuid,date,date) from public,anon,authenticated,service_role;
-- Existing public/private entrypoint ACLs are retained by CREATE OR REPLACE.
commit;
