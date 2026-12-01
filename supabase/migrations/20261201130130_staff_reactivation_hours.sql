-- Preserve schedule coverage when a provider is reactivated after openings changed.
begin;
create function private.validate_active_staff_hours() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.active and exists(select 1 from public.staff_hours h join public.locations l on l.business_id=h.business_id and l.id=h.location_id
 where h.business_id=new.business_id and h.staff_id=new.id and (not l.active or not coalesce((select range_agg(int4range(extract(epoch from lh.local_start)::integer,extract(epoch from lh.local_end)::integer,'[)')) from public.location_hours lh where lh.business_id=h.business_id and lh.location_id=h.location_id and lh.weekday=h.weekday) @> int4range(extract(epoch from h.local_start)::integer,extract(epoch from h.local_end)::integer,'[)'),false))) then raise exception 'OUTSIDE_OPENING_HOURS' using errcode='22023';end if;
 return new;
end;$$;
revoke all on function private.validate_active_staff_hours() from public,anon,authenticated,service_role;
create trigger validate_active_staff_hours after insert or update of active on public.staff for each row execute function private.validate_active_staff_hours();
commit;
