begin;
-- Measured scale plan showed repeated schedule index probes dominated runtime.
-- Read the week's rows once and expand only those intervals; round-trips still
-- preserve both DST folds, omit gaps and union adjacent/midnight coverage.
create or replace function private.availability_working_windows(tenant uuid,place uuid,provider uuid,first_day date,last_day date)
returns tstzmultirange language sql stable security invoker set search_path='' as $$
 with hours as materialized (
  select weekday,local_start,local_end from public.location_hours h where provider is null and h.business_id=tenant and h.location_id=place
  union all
  select weekday,local_start,local_end from public.staff_hours h where provider is not null and h.business_id=tenant and h.location_id=place and h.staff_id=provider
 ), days as (select first_day+i as local_day from generate_series(0,last_day-first_day) i)
 select coalesce(range_agg(tstzrange(t,t+interval '1 minute','[)')),'{}'::tstzmultirange)
 from days d join hours h on h.weekday=extract(dow from d.local_day)
 cross join lateral generate_series(((d.local_day+h.local_start) at time zone 'UTC')-interval '3 hours',
 ((d.local_day+h.local_end) at time zone 'UTC')-interval '2 hours 1 minute',interval '1 minute') t
 where t at time zone 'Europe/Nicosia'>=d.local_day+h.local_start and t at time zone 'Europe/Nicosia'<d.local_day+h.local_end;
$$;
commit;
