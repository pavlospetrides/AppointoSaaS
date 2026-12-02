begin;
set local search_path=public,extensions;
-- Status is independent of resource occupancy: completing at service end does
-- not erase cleanup. No wall-clock predicate belongs in an index constraint.
-- The table lock also prevents writes between inspection and constraint rebuild.
lock table public.appointments in access exclusive mode;
do $preflight$
begin
 if exists(select 1 from public.appointments a join public.appointments b
  on a.id<b.id and a.staff_id=b.staff_id
  and a.status in ('confirmed','completed') and b.status in ('confirmed','completed')
  and tstzrange(a.occupied_from,a.occupied_until,'[)') && tstzrange(b.occupied_from,b.occupied_until,'[)'))
 then raise exception 'Existing occupied-range overlap requires explicit resolution' using errcode='23514';end if;
end;$preflight$;
alter table public.appointments drop constraint appointments_no_overlap;
alter table public.appointments add constraint appointments_no_overlap
 exclude using gist(staff_id with =,tstzrange(occupied_from,occupied_until,'[)') with &&)
 where(status in ('confirmed','completed'));

create or replace function private.availability_booking_conflict(tenant uuid,provider uuid,occupied tstzrange)
returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.appointments a where a.business_id=tenant and a.staff_id=provider
  and a.status in ('confirmed','completed') and tstzrange(a.occupied_from,a.occupied_until,'[)') && occupied);
$$;
create or replace function private.booking_interval(tenant uuid,place uuid,provider uuid,occupied tstzrange,openings tstzmultirange,working tstzmultirange,ignore_id uuid default null)
returns boolean language sql stable set search_path='' as $$
 select coalesce(openings @> occupied and working @> occupied,false)
 and not exists(select 1 from public.closures x where x.business_id=tenant and x.location_id=place and tstzrange(x.starts_at,x.ends_at,'[)') && occupied)
 and not exists(select 1 from public.staff_time_off x where x.business_id=tenant and x.staff_id=provider and tstzrange(x.starts_at,x.ends_at,'[)') && occupied)
 and not exists(select 1 from public.appointments a where a.business_id=tenant and a.staff_id=provider
  and a.status in ('confirmed','completed') and (ignore_id is null or a.id<>ignore_id)
  and tstzrange(a.occupied_from,a.occupied_until,'[)') && occupied);
$$;
create or replace function private.validate_booking_reservations(tenant uuid) returns void language plpgsql set search_path='' as $$
declare a public.appointments;day date;at_time timestamptz=clock_timestamp();
begin
 for a in select * from public.appointments where business_id=tenant and status in ('confirmed','completed') and occupied_until>at_time order by id loop
  day=(a.starts_at at time zone 'Europe/Nicosia')::date;
  if not private.booking_inventory(tenant,a.location_id,a.service_id,a.staff_id,false)
   or not private.booking_interval(tenant,a.location_id,a.staff_id,tstzrange(a.occupied_from,a.occupied_until,'[)'),private.availability_working_windows(tenant,a.location_id,null,day-1,day+1),private.availability_working_windows(tenant,a.location_id,a.staff_id,day-1,day+1),a.id)
   then raise exception 'RESERVATION_CONFLICT' using errcode='22023';end if;
 end loop;
end;$$;
-- Cancellation and no-show intentionally release occupancy. Completion timing,
-- terminal-state immutability, RPC signatures, RLS/grants and outbox are unchanged.
commit;
