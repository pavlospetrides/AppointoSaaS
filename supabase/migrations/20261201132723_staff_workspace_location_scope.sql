-- Align the workspace projection with the direct service_locations SELECT policy.
-- CREATE OR REPLACE preserves the authenticated-only execution grant and RPC contract.
begin;
create or replace function public.get_operational_workspace(business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare manager boolean;owner boolean;self uuid;role_name text;result jsonb;
begin
 if not private.has_business_role(business,array['owner','manager','staff']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select m.role into role_name from public.business_members m where m.business_id=business and m.user_id=auth.uid() and m.status='active';
 manager:=role_name in ('owner','manager');owner:=role_name='owner';
 select s.id into self from public.staff s where s.business_id=business and s.user_id=auth.uid() and s.active;
 select jsonb_build_object('role',role_name,
 'services',coalesce((select jsonb_agg(to_jsonb(s) order by s.name,s.id) from public.services s where s.business_id=business and (manager or exists(select 1 from public.staff_services ss where ss.business_id=business and ss.service_id=s.id and ss.staff_id=self))),'[]'::jsonb),
 'staff',coalesce((select jsonb_agg(case when owner then to_jsonb(s) else to_jsonb(s)-'user_id' end order by s.public_name,s.id) from public.staff s where s.business_id=business and (manager or s.id=self)),'[]'::jsonb),
 'locations',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at,l.id) from public.locations l where l.business_id=business and (manager or exists(select 1 from public.staff_locations sl where sl.business_id=business and sl.staff_id=self and sl.location_id=l.id))),'[]'::jsonb),
 'staffServices',coalesce((select jsonb_agg(to_jsonb(ss)) from public.staff_services ss where ss.business_id=business and (manager or ss.staff_id=self)),'[]'::jsonb),
 'staffLocations',coalesce((select jsonb_agg(to_jsonb(sl)) from public.staff_locations sl where sl.business_id=business and (manager or sl.staff_id=self)),'[]'::jsonb),
 'serviceLocations',coalesce((select jsonb_agg(to_jsonb(sl)) from public.service_locations sl where sl.business_id=business and private.operational_location_read(sl.business_id,sl.location_id) and private.operational_service_read(sl.business_id,sl.service_id)),'[]'::jsonb),
 'locationHours',coalesce((select jsonb_agg(to_jsonb(h) order by h.weekday,h.local_start) from public.location_hours h where h.business_id=business and (manager or exists(select 1 from public.staff_locations sl where sl.business_id=business and sl.staff_id=self and sl.location_id=h.location_id))),'[]'::jsonb),
 'staffHours',coalesce((select jsonb_agg(to_jsonb(h) order by h.weekday,h.local_start) from public.staff_hours h where h.business_id=business and (manager or h.staff_id=self)),'[]'::jsonb),
 'closures',case when manager then coalesce((select jsonb_agg(to_jsonb(c) order by c.starts_at) from public.closures c where c.business_id=business),'[]'::jsonb) else '[]'::jsonb end,
 'timeOff',coalesce((select jsonb_agg(to_jsonb(t) order by t.starts_at) from public.staff_time_off t where t.business_id=business and (manager or t.staff_id=self)),'[]'::jsonb),
 'settings',case when manager then (select to_jsonb(s) from public.booking_settings s where s.business_id=business) else null end,
 'members',case when owner then coalesce((select jsonb_agg(jsonb_build_object('userId',m.user_id,'name',p.display_name,'role',m.role)) from public.business_members m join public.profiles p on p.id=m.user_id where m.business_id=business and m.status='active'),'[]'::jsonb) else '[]'::jsonb end) into result;
 return result;
end;$$;
commit;
