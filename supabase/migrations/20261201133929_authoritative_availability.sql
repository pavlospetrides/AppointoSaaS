begin;
-- UTC minute coverage preserves spring gaps, both autumn folds, adjacency and
-- midnight splits. All source schedules are constrained to minute precision.
create function private.availability_working_windows(tenant uuid,place uuid,provider uuid,first_day date,last_day date)
returns tstzmultirange language sql stable security invoker set search_path='' as $$
 select coalesce(range_agg(tstzrange(t,t+interval '1 minute','[)')),'{}'::tstzmultirange)
 from generate_series((first_day::timestamp at time zone 'UTC')-interval '3 hours',
 ((last_day+1)::timestamp at time zone 'UTC')-interval '2 hours 1 minute',interval '1 minute') t
 where exists(
  select 1 from public.location_hours h where provider is null and h.business_id=tenant and h.location_id=place
   and h.weekday=extract(dow from t at time zone 'Europe/Nicosia')
   and (t at time zone 'Europe/Nicosia')::time>=h.local_start and (t at time zone 'Europe/Nicosia')::time<h.local_end
  union all
  select 1 from public.staff_hours h where provider is not null and h.business_id=tenant and h.location_id=place and h.staff_id=provider
   and h.weekday=extract(dow from t at time zone 'Europe/Nicosia')
   and (t at time zone 'Europe/Nicosia')::time>=h.local_start and (t at time zone 'Europe/Nicosia')::time<h.local_end
 );
$$;
-- No appointments exist at Stage 0.6. Stage 0.7 MUST replace this private read
-- hook with confirmed occupied-range overlap before enabling booking writes.
create function private.availability_booking_conflict(tenant uuid,provider uuid,occupied tstzrange)
returns boolean language sql stable security invoker set search_path='' as $$ select false $$;

create function private.search_availability(filters jsonb,server_now timestamptz)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
 q jsonb; first_day date; last_day date; from_time time; to_time time;
 business_filter uuid; location_filter uuid; service_filter uuid; staff_filter uuid; category_filter uuid;
 max_price integer; page_size integer; sort_mode text; fingerprint text; cursor_data jsonb; after_key text[];
 result jsonb; allowed text[]=array['dateFrom','dateTo','timeFrom','timeTo','city','district','categoryId','serviceId','businessId','locationId','staffId','maxPriceCents','sort','limit','cursor'];
begin
 -- Validate before casts/generation; SQL clients receive the same strict bounds as TS.
 if filters is null or jsonb_typeof(filters)<>'object' or exists(select 1 from jsonb_object_keys(filters) k where not k=any(allowed)) then raise exception 'VALIDATION' using errcode='22023';end if;
 q=jsonb_build_object('timeFrom','00:00','timeTo','24:00','city',null,'district',null,'categoryId',null,'serviceId',null,'businessId',null,'locationId',null,'staffId',null,'maxPriceCents',null,'sort','earliest','limit',20,'cursor',null)||filters;
 begin
  if exists(select 1 from unnest(array['dateFrom','dateTo','timeFrom','timeTo','sort','limit']) k where q->k='null'::jsonb) or jsonb_typeof(q->'dateFrom')<>'string' or jsonb_typeof(q->'dateTo')<>'string' or q->>'dateFrom' !~ '^\d{4}-\d{2}-\d{2}$' or q->>'dateTo' !~ '^\d{4}-\d{2}-\d{2}$'
   or jsonb_typeof(q->'timeFrom')<>'string' or jsonb_typeof(q->'timeTo')<>'string' or q->>'timeFrom' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or q->>'timeTo' !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$'
   or jsonb_typeof(q->'sort')<>'string' or q->>'sort' not in ('earliest','price')
   or jsonb_typeof(q->'limit')<>'number' or q->>'limit' !~ '^[0-9]+$'
   or (q->'maxPriceCents'<>'null'::jsonb and (jsonb_typeof(q->'maxPriceCents')<>'number' or q->>'maxPriceCents' !~ '^[0-9]+$'))
   or exists(select 1 from unnest(array['businessId','locationId','serviceId','staffId','categoryId']) k where q->k<>'null'::jsonb and (jsonb_typeof(q->k)<>'string' or q->>k !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'))
   or exists(select 1 from unnest(array['city','district']) k where q->k<>'null'::jsonb and (jsonb_typeof(q->k)<>'string' or length(btrim(q->>k)) not between 1 and 100))
  then raise exception 'invalid';end if;
  first_day=(q->>'dateFrom')::date;last_day=(q->>'dateTo')::date;from_time=(q->>'timeFrom')::time;to_time=(q->>'timeTo')::time;
  business_filter=(q->>'businessId')::uuid;location_filter=(q->>'locationId')::uuid;service_filter=(q->>'serviceId')::uuid;staff_filter=(q->>'staffId')::uuid;category_filter=(q->>'categoryId')::uuid;
  max_price=(q->>'maxPriceCents')::integer;page_size=(q->>'limit')::integer;sort_mode=q->>'sort';
  if first_day is null or last_day is null or first_day>last_day or last_day-first_day>6 or from_time>=to_time or page_size not between 1 and 50 or max_price not between 0 and 100000000
   or not isfinite(first_day) or not isfinite(last_day) then raise exception 'invalid';end if;
  if q->>'city' is not null then q=jsonb_set(q,'{city}',to_jsonb(btrim(q->>'city')));end if;
  if q->>'district' is not null then q=jsonb_set(q,'{district}',to_jsonb(btrim(q->>'district')));end if;
  fingerprint=md5((q-'cursor'-'limit')::text);
  if q->'cursor'<>'null'::jsonb then
   if jsonb_typeof(q->'cursor')<>'string' or length(q->>'cursor') not between 1 and 2048 then raise exception 'invalid';end if;
   cursor_data=convert_from(decode(q->>'cursor','base64'),'UTF8')::jsonb;
   if jsonb_typeof(cursor_data)<>'object' or cursor_data->>'q' is distinct from fingerprint or jsonb_typeof(cursor_data->'key')<>'array' or jsonb_array_length(cursor_data->'key')<>6
    or exists(select 1 from jsonb_array_elements(cursor_data->'key') k where jsonb_typeof(k)<>'string') then raise exception 'invalid';end if;
   select array_agg(value order by ordinality) into after_key from jsonb_array_elements_text(cursor_data->'key') with ordinality;
  end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 -- A stale date is an empty search. Global ceiling is 60 local days; tenant
 -- horizon remains independently enforced as an elapsed UTC bound.
 if last_day<(server_now at time zone 'Europe/Nicosia')::date then return jsonb_build_object('offers','[]'::jsonb,'nextCursor',null);end if;
 if last_day>(server_now at time zone 'Europe/Nicosia')::date+60 then raise exception 'VALIDATION' using errcode='22023';end if;
 with inventory as materialized (
  select b.id business_id,b.slug,b.name business_name,l.id location_id,l.city,l.district,s.id service_id,s.name service_name,s.price_cents,s.duration_minutes,s.buffer_before_minutes,s.buffer_after_minutes,
   st.id staff_id,st.public_name,bs.lead_minutes,bs.horizon_days,bs.slot_step_minutes
  from public.businesses b join public.locations l on l.business_id=b.id and l.active
  join public.service_locations sl on sl.business_id=b.id and sl.location_id=l.id
  join public.services s on s.business_id=b.id and s.id=sl.service_id and s.active
  join public.staff_services ss on ss.business_id=b.id and ss.service_id=s.id
  join public.staff st on st.business_id=b.id and st.id=ss.staff_id and st.active
  join public.staff_locations spl on spl.business_id=b.id and spl.staff_id=st.id and spl.location_id=l.id
  join public.booking_settings bs on bs.business_id=b.id
  where b.status='published' and b.active
   and (business_filter is null or b.id=business_filter) and (location_filter is null or l.id=location_filter)
   and (service_filter is null or s.id=service_filter) and (staff_filter is null or st.id=staff_filter) and (category_filter is null or s.category_id=category_filter)
   and (max_price is null or s.price_cents<=max_price)
   and (q->>'city' is null or lower(l.city)=lower(q->>'city')) and (q->>'district' is null or lower(l.district)=lower(q->>'district'))
 ), places as materialized (
  select business_id,location_id,private.availability_working_windows(business_id,location_id,null,first_day-1,last_day+1) openings from (select distinct business_id,location_id from inventory) p
 ), workers as materialized (
  select business_id,location_id,staff_id,private.availability_working_windows(business_id,location_id,staff_id,first_day-1,last_day+1) working from (select distinct business_id,location_id,staff_id from inventory) w
 ), candidates as (
  select i.*,v.starts_at,v.starts_at+make_interval(mins=>i.duration_minutes) ends_at,
   tstzrange(v.starts_at-make_interval(mins=>i.buffer_before_minutes),v.starts_at+make_interval(mins=>i.duration_minutes+i.buffer_after_minutes),'[)') occupied
  from inventory i join places p using(business_id,location_id) join workers w using(business_id,location_id,staff_id)
  cross join lateral generate_series(0,last_day-first_day) day_index
  cross join lateral generate_series(0,1439,i.slot_step_minutes) minute_index
  cross join (values(120),(180)) offsets(minutes)
  cross join lateral (select first_day+day_index+make_interval(mins=>minute_index) local_start) local_value
  cross join lateral (select (local_start-make_interval(mins=>offsets.minutes)) at time zone 'UTC' starts_at) v
  where local_start::time>=from_time and local_start::time<to_time
   and v.starts_at at time zone 'Europe/Nicosia'=local_start
   and v.starts_at>=server_now+make_interval(mins=>i.lead_minutes) and v.starts_at<=server_now+make_interval(days=>i.horizon_days)
   and p.openings @> tstzrange(v.starts_at-make_interval(mins=>i.buffer_before_minutes),v.starts_at+make_interval(mins=>i.duration_minutes+i.buffer_after_minutes),'[)')
   and w.working @> tstzrange(v.starts_at-make_interval(mins=>i.buffer_before_minutes),v.starts_at+make_interval(mins=>i.duration_minutes+i.buffer_after_minutes),'[)')
 ), offers as (
  select array[case when sort_mode='price' then lpad(price_cents::text,9,'0') else '0' end,to_char(starts_at at time zone 'UTC','YYYYMMDDHH24MISS'),business_id::text,location_id::text,service_id::text,staff_id::text] key,
   jsonb_build_object('businessId',business_id,'businessSlug',slug,'businessName',business_name,'locationId',location_id,'city',city,'district',district,'serviceId',service_id,'serviceName',service_name,'staffId',staff_id,'staffPublicName',public_name,
    'startsAt',to_char(starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'endsAt',to_char(ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'localStart',to_char(starts_at at time zone 'Europe/Nicosia','YYYY-MM-DD"T"HH24:MI'),'timezone','Europe/Nicosia','utcOffsetMinutes',(extract(epoch from ((starts_at at time zone 'Europe/Nicosia')-(starts_at at time zone 'UTC')))/60)::integer,'priceCents',price_cents,'durationMinutes',duration_minutes) dto
  from candidates c
  where not exists(select 1 from public.closures x where x.business_id=c.business_id and x.location_id=c.location_id and x.starts_at<upper(c.occupied) and x.ends_at>lower(c.occupied))
   and not exists(select 1 from public.staff_time_off x where x.business_id=c.business_id and x.staff_id=c.staff_id and x.starts_at<upper(c.occupied) and x.ends_at>lower(c.occupied))
   and not private.availability_booking_conflict(business_id,staff_id,occupied)
 ), page as materialized (select * from offers where after_key is null or key>after_key order by key limit page_size+1), visible as (select * from page order by key limit page_size)
 select jsonb_build_object('offers',coalesce((select jsonb_agg(dto order by key) from visible),'[]'::jsonb),
  'nextCursor',case when (select count(*) from page)>page_size then replace(encode(convert_to(jsonb_build_object('q',fingerprint,'key',(select to_jsonb(key) from visible order by key desc limit 1))::text,'UTF8'),'base64'),E'\n','') else null end) into result;
 return result;
end;
$$;
-- Deliberately anonymous, read-only public inventory boundary, like catalogue.
-- Definer is required because raw schedules/private absences are never granted.
create function public.search_available_appointments(filters jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select private.search_availability(filters,statement_timestamp());
$$;
revoke all on function private.availability_working_windows(uuid,uuid,uuid,date,date),private.availability_booking_conflict(uuid,uuid,tstzrange),private.search_availability(jsonb,timestamptz),public.search_available_appointments(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.search_available_appointments(jsonb) to anon,authenticated;
commit;
