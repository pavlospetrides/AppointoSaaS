-- Empty replacements may clear retained hours for inactive assigned providers.
begin;
create or replace function public.replace_weekly_hours(business uuid,location uuid,staff_member uuid,intervals jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item jsonb;day integer;a time;b time;piece record;
begin
 perform private.lock_operations(business);
 if not exists(select 1 from public.locations l where l.id=location and l.business_id=business and l.active) then raise exception 'VALIDATION' using errcode='22023';end if;
 if staff_member is not null and not exists(select 1 from public.staff s join public.staff_locations sl on sl.business_id=s.business_id and sl.staff_id=s.id where s.business_id=business and s.id=staff_member and (s.active or intervals='[]'::jsonb) and sl.location_id=location) then raise exception 'VALIDATION' using errcode='22023';end if;
 if intervals is null or jsonb_typeof(intervals)<>'array' or jsonb_array_length(intervals)>98 then raise exception 'VALIDATION' using errcode='22023';end if;
 if staff_member is null then delete from public.location_hours h where h.business_id=business and h.location_id=location;
 else delete from public.staff_hours h where h.business_id=business and h.location_id=location and h.staff_id=staff_member;end if;
 for item in select value from jsonb_array_elements(intervals) loop
 perform private.check_operation_json(item,array['weekday','start','end'],array['weekday','start','end']);
 if jsonb_typeof(item->'weekday')<>'number' or item->>'weekday' !~ '^[0-6]$' or jsonb_typeof(item->'start')<>'string' or jsonb_typeof(item->'end')<>'string'
 or item->>'start' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or item->>'end' !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$' then raise exception 'VALIDATION' using errcode='22023';end if;
 day:=(item->>'weekday')::integer;a:=(item->>'start')::time;b:=(item->>'end')::time;
 if a=b then raise exception 'VALIDATION' using errcode='22023';end if;
 for piece in select day as d,a as s,case when b<a then '24:00'::time else b end as e
 union all select (day+1)%7,'00:00'::time,b where b<a and b>'00:00'::time loop
 if staff_member is null then insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values(business,location,piece.d,piece.s,piece.e);
 else insert into public.staff_hours(business_id,location_id,staff_id,weekday,local_start,local_end) values(business,location,staff_member,piece.d,piece.s,piece.e);end if;
 end loop;
 end loop;
 -- A multirange merges adjacent opening intervals while preserving actual breaks.
 if exists(select 1 from public.staff_hours h join public.staff s on s.id=h.staff_id and s.business_id=h.business_id
 where h.business_id=business and h.location_id=location and s.active and not coalesce((select range_agg(int4range(extract(epoch from lh.local_start)::integer,extract(epoch from lh.local_end)::integer,'[)')) from public.location_hours lh where lh.business_id=business and lh.location_id=location and lh.weekday=h.weekday) @> int4range(extract(epoch from h.local_start)::integer,extract(epoch from h.local_end)::integer,'[)'),false)) then raise exception 'OUTSIDE_OPENING_HOURS' using errcode='22023';end if;
end;$$;

commit;
