-- Entire synthetic scale workload is invocation-local and rolled back.
update public.businesses set status='published',active=true where id='30000000-0000-4000-8000-000000000001';
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end)
select '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',d,'08:00','18:00' from generate_series(0,6) d;
create temporary table scale_staff as select gen_random_uuid() id from generate_series(1,100);
insert into public.staff(id,business_id,public_name) select id,'30000000-0000-4000-8000-000000000001','Fictional scale provider' from scale_staff;
insert into public.staff_locations(business_id,staff_id,location_id) select '30000000-0000-4000-8000-000000000001',id,'40000000-0000-4000-8000-000000000001' from scale_staff;
insert into public.staff_services(business_id,staff_id,service_id) select '30000000-0000-4000-8000-000000000001',id,'50000000-0000-4000-8000-000000000001' from scale_staff;
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select h.business_id,s.id,h.location_id,h.weekday,h.local_start,h.local_end from public.location_hours h cross join scale_staff s where h.business_id='30000000-0000-4000-8000-000000000001';
analyze public.staff;analyze public.staff_services;analyze public.staff_locations;analyze public.staff_hours;analyze public.location_hours;
