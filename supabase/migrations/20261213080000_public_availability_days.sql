-- PREPARED ONLY: founder approval is required before any hosted execution.
-- No table data, RLS policy, booking mutation or existing public RPC is changed.
begin;
set local search_path='';

-- Factor exactly the installed non-booking interval rules. Existing booking
-- callers retain their complete confirmed/completed occupied-range predicate.
do $migration$
declare definition text; schedule_rules text=$rules$coalesce(openings @> occupied and working @> occupied,false)
 and not exists(select 1 from public.closures x where x.business_id=tenant and x.location_id=place and tstzrange(x.starts_at,x.ends_at,'[)') && occupied)
 and not exists(select 1 from public.staff_time_off x where x.business_id=tenant and x.staff_id=provider and tstzrange(x.starts_at,x.ends_at,'[)') && occupied)$rules$;
begin
 definition=pg_get_functiondef('private.booking_interval(uuid,uuid,uuid,tstzrange,tstzmultirange,tstzmultirange,uuid)'::regprocedure);
 if strpos(definition,schedule_rules)=0 or strpos(definition,'a.status in (''confirmed'',''completed'')')=0 then raise exception 'Canonical interval baseline mismatch';end if;
 execute format('create function private.booking_schedule_interval(tenant uuid,place uuid,provider uuid,occupied tstzrange,openings tstzmultirange,working tstzmultirange) returns boolean language sql stable security invoker set search_path='''' as %L','select '||schedule_rules||';');
 execute replace(definition,schedule_rules,'private.booking_schedule_interval(tenant,place,provider,occupied,openings,working)');
end;$migration$;

-- A location-level closure classification never depends on selected staff.
-- Missing all weekly schedule information is unknown, not a confirmed closure.
create function private.location_availability_day(tenant uuid,place uuid,day date) returns text
language sql stable security invoker set search_path='' as $$
 with bounds as (select tstzrange(day::timestamp at time zone 'Europe/Nicosia',(day+1)::timestamp at time zone 'Europe/Nicosia','[)') span),
 blocked as (select coalesce(range_agg(tstzrange(c.starts_at,c.ends_at,'[)')),'{}'::tstzmultirange) spans from public.closures c,bounds b where c.business_id=tenant and c.location_id=place and tstzrange(c.starts_at,c.ends_at,'[)') && b.span)
 select case when blocked.spans @> bounds.span then 'closed'
 when not exists(select 1 from public.location_hours h where h.business_id=tenant and h.location_id=place) then 'unknown'
 when (private.availability_working_windows(tenant,place,null,day-1,day+1)*tstzmultirange(bounds.span))-blocked.spans='{}'::tstzmultirange then 'closed'
 else 'open' end from bounds,blocked;
$$;

-- One scheduler, one candidate CTE. Add a private projection mode to the exact
-- installed core, preserving its DST, grid, duration, buffers, policy, inventory,
-- scope, discovery, cursor and interval behavior for every existing caller.
do $migration$
declare definition text; summary_ctes text=$summary$
 ), summary_candidates as materialized (
  select (c.starts_at at time zone 'Europe/Nicosia')::date as candidate_day,
   bool_or(private.booking_inventory(business_id,location_id,service_id,staff_id,true) and private.booking_interval(business_id,location_id,staff_id,occupied,openings,working)) available,
   bool_or(private.booking_inventory(business_id,location_id,service_id,staff_id,true) and private.booking_schedule_interval(business_id,location_id,staff_id,occupied,openings,working)) otherwise_eligible
  from candidates c where day_summary group by 1
 ), summary_policy as materialized (select private.effective_booking_policy(business_filter) p),
 summary_days as (
  select to_char(first_day+i,'YYYY-MM-DD') date,
   case when (first_day+i+1)::timestamp at time zone 'Europe/Nicosia'<=server_now+make_interval(mins=>(p->>'leadMinutes')::integer)
     or (first_day+i)::timestamp at time zone 'Europe/Nicosia'>server_now+make_interval(mins=>(p->>'horizonDays')::integer*1440) then 'unavailable'
    when private.location_availability_day(business_filter,location_filter,first_day+i)='unknown' then 'unknown'
    when private.location_availability_day(business_filter,location_filter,first_day+i)='closed' then 'closed'
    when coalesce(c.available,false) then 'available'
    when coalesce(c.otherwise_eligible,false) then 'fully_booked'
    else 'unavailable' end state
  from generate_series(0,last_day-first_day) i cross join summary_policy
  left join summary_candidates c on c.candidate_day=first_day+i
 ), raw_offers as ($summary$;
begin
 definition=pg_get_functiondef('private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid,jsonb)'::regprocedure);
 if strpos(definition,'management_business uuid, discovery jsonb)')=0
 or strpos(definition,'last_day-first_day>6')=0 or strpos(definition,'), raw_offers as (')=0
 or strpos(definition,'select jsonb_build_object(''offers'',')=0 or strpos(definition,') into result;')=0
 or strpos(definition,'private.booking_interval(business_id,location_id,staff_id,occupied,openings,working,snapshot.id)')=0
 or strpos(definition,'server_now+make_interval(mins=>i.horizon_days*1440)')=0
 then raise exception 'Canonical availability baseline mismatch';end if;
 definition=replace(definition,'management_business uuid, discovery jsonb)','management_business uuid, discovery jsonb, day_summary boolean)');
 definition=replace(definition,'last_day-first_day>6','last_day-first_day>(case when day_summary then 30 else 6 end)');
 definition=replace(definition,'if last_day<(server_now','if not day_summary and last_day<(server_now');
 definition=replace(definition,'if last_day>((server_now+interval ''8760 hours'') at time zone ''Europe/Nicosia'')::date then',
  'if (case when day_summary then first_day else last_day end)>((server_now+interval ''8760 hours'') at time zone ''Europe/Nicosia'')::date then');
 definition=replace(definition,'), raw_offers as (',summary_ctes);
 definition=replace(definition,'select jsonb_build_object(''offers'',',
  'select case when day_summary then jsonb_build_object(''serverNow'',server_now,''timezone'',''Europe/Nicosia'',''days'',(select jsonb_agg(jsonb_build_object(''date'',date,''state'',state) order by date) from summary_days)) else jsonb_build_object(''offers'',');
 definition=replace(definition,') into result;',') end into result;');
 execute definition;
end;$migration$;
create or replace function private.search_scoped_booking_availability(filters jsonb,server_now timestamptz,snapshot public.appointments,management_business uuid,discovery jsonb) returns jsonb
language sql stable security invoker set search_path='' as $$select private.search_scoped_booking_availability(filters,server_now,snapshot,management_business,discovery,false);$$;

create function private.availability_days(filters jsonb,server_now timestamptz) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare tenant uuid;place uuid;service uuid;provider uuid;first_day date;last_day date;
begin
 if filters is null or jsonb_typeof(filters)<>'object'
 or not (filters ?& array['businessId','locationId','serviceId','dateFrom','dateTo'])
 or exists(select 1 from jsonb_object_keys(filters) k where k<>all(array['businessId','locationId','serviceId','staffId','dateFrom','dateTo'])) then raise exception 'VALIDATION' using errcode='22023';end if;
 begin
  if exists(select 1 from unnest(array['businessId','locationId','serviceId']) k where jsonb_typeof(filters->k) is distinct from 'string' or filters->>k !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')
  or (filters ? 'staffId' and filters->'staffId'<>'null'::jsonb and (jsonb_typeof(filters->'staffId')<>'string' or filters->>'staffId' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))
  or exists(select 1 from unnest(array['dateFrom','dateTo']) k where jsonb_typeof(filters->k) is distinct from 'string' or filters->>k !~ '^\d{4}-\d{2}-\d{2}$') then raise exception 'invalid';end if;
  tenant=(filters->>'businessId')::uuid;place=(filters->>'locationId')::uuid;service=(filters->>'serviceId')::uuid;provider=(filters->>'staffId')::uuid;
  first_day=(filters->>'dateFrom')::date;last_day=(filters->>'dateTo')::date;
  if not isfinite(first_day) or not isfinite(last_day) or first_day>last_day or last_day-first_day>30
   or first_day>((server_now+interval '8760 hours') at time zone 'Europe/Nicosia')::date then raise exception 'invalid';end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 -- Identical public inventory qualification to the offer engine; a foreign or
 -- unpublished scope returns no projection, never another tenant's closure.
 if not private.public_eligible(tenant) or not exists(select 1 from public.staff st where st.business_id=tenant and (provider is null or st.id=provider) and private.booking_inventory(tenant,place,service,st.id,true)) then return null;end if;
 return private.search_scoped_booking_availability(filters,server_now,null::public.appointments,null::uuid,null::jsonb,true);
end;$$;
create function public.get_availability_days(filters jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
begin
 -- A month costs up to 31 single-day classifications. Charge against the SAME
 -- existing availability bucket rather than adding a rate-limit bypass.
 for day_cost in 1..31 loop
  perform private.consume_abuse('availability',coalesce(auth.uid()::text,'anonymous'),case when auth.uid() is null then 2400 else 240 end,60);
 end loop;
 return private.availability_days(filters,statement_timestamp());
end;$$;
revoke all on function private.booking_schedule_interval(uuid,uuid,uuid,tstzrange,tstzmultirange,tstzmultirange),private.location_availability_day(uuid,uuid,date),private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid,jsonb,boolean),private.availability_days(jsonb,timestamptz),public.get_availability_days(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.get_availability_days(jsonb) to anon,authenticated;
comment on function public.get_availability_days(jsonb) is 'Bounded public calendar summary: only ordered date/state pairs and clock/timezone; max 31 dates, exact public inventory scope, same availability bucket charged 31 units. No private schedules or booking records.';
commit;
