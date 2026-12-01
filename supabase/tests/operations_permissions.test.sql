-- Rollback-only two-location regression: RPC and direct RLS must agree.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
insert into public.locations(id,business_id,address,city,district)
values('40000000-0000-4000-8000-000000000098','30000000-0000-4000-8000-000000000001','Fictional permission-test second location','Limassol','Limassol');
-- Alex qualifies for service 1 at location 1, but not service 2 or location 2.
insert into public.service_locations(business_id,service_id,location_id) values
('30000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000098'),
('30000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000098');
insert into public.business_members(business_id,user_id,role)
values('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','manager');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select is((select count(*)::integer from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl where sl->>'service_id'='50000000-0000-4000-8000-000000000001'),2,'Owner keeps both service locations');
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select is((select count(*)::integer from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl where sl->>'service_id'='50000000-0000-4000-8000-000000000001'),2,'Manager keeps both service locations');
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
select is((select count(*)::integer from public.service_locations where business_id='30000000-0000-4000-8000-000000000001'),1,'Direct staff RLS permits only the assigned service and location');
select is(jsonb_array_length(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations'),1,'Staff workspace also returns only the assigned service and location');
select ok(exists(select 1 from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl where sl->>'service_id'='50000000-0000-4000-8000-000000000001' and sl->>'location_id'='40000000-0000-4000-8000-000000000001'),'Staff retains its qualified service at its assigned location');
select ok(not exists(select 1 from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl where sl->>'location_id'='40000000-0000-4000-8000-000000000098'),'Qualified service at an unassigned same-business location is hidden');
select ok(not exists(select 1 from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl where sl->>'service_id'='50000000-0000-4000-8000-000000000002'),'Unqualified service remains hidden even at an assigned location');
select results_eq(
 $$select sl->>'service_id',sl->>'location_id' from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl order by 1,2$$,
 $$select service_id::text,location_id::text from public.service_locations where business_id='30000000-0000-4000-8000-000000000001' order by 1,2$$,
 'Workspace service-location pairs exactly match direct staff RLS');
reset role;
insert into public.staff_locations(business_id,staff_id,location_id)
values('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000098');
set local role authenticated;
select is(jsonb_array_length(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations'),2,'Assigning the second location makes both qualified service locations visible');
select results_eq(
 $$select sl->>'service_id',sl->>'location_id' from jsonb_array_elements(public.get_operational_workspace('30000000-0000-4000-8000-000000000001')->'serviceLocations') sl order by 1,2$$,
 $$select service_id::text,location_id::text from public.service_locations where business_id='30000000-0000-4000-8000-000000000001' order by 1,2$$,
 'Workspace and direct RLS still agree after the staff location assignment changes');
reset role;
select finish();
rollback;
