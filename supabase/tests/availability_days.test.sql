-- Founder-approved focused acceptance; all writes below are rollback-only.
-- Uses isolated synthetic fixture changes in this transaction; every change,
-- appointment and abuse counter is rolled back. No external provider calls.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
select has_function('public','get_availability_days',array['jsonb'],'Minimal public day summary exists');
-- Every mutable row belongs to this invocation-only tenant. Existing users are
-- referenced for FKs only; no existing business/service/schedule row is modified.
insert into public.businesses(id,slug,name,description,category_id,status,active,created_by)
values('30000000-0000-4000-8000-000000001011','d011-calendar-acceptance','Fictional D011 Calendar','Rollback-only calendar fixture','20000000-0000-4000-8000-000000000001','published',true,'10000000-0000-4000-8000-000000000001');
insert into public.business_members(business_id,user_id,role,status) values('30000000-0000-4000-8000-000000001011','10000000-0000-4000-8000-000000000001','owner','active');
insert into public.locations(id,business_id,address,city,district,timezone) values('40000000-0000-4000-8000-000000001011','30000000-0000-4000-8000-000000001011','Fictional acceptance address','Limassol','Limassol','Europe/Nicosia');
insert into public.services(id,business_id,category_id,name,price_cents,duration_minutes) values('50000000-0000-4000-8000-000000001011','30000000-0000-4000-8000-000000001011','20000000-0000-4000-8000-000000000001','Fictional calendar service',1500,30);
insert into public.staff(id,business_id,public_name) values('60000000-0000-4000-8000-000000001011','30000000-0000-4000-8000-000000001011','Fictional calendar professional');
insert into public.staff_services(business_id,staff_id,service_id) values('30000000-0000-4000-8000-000000001011','60000000-0000-4000-8000-000000001011','50000000-0000-4000-8000-000000001011');
insert into public.staff_locations(business_id,staff_id,location_id) values('30000000-0000-4000-8000-000000001011','60000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011');
insert into public.service_locations(business_id,service_id,location_id) values('30000000-0000-4000-8000-000000001011','50000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011');
insert into public.booking_settings(business_id,lead_minutes,horizon_days,slot_step_minutes) values('30000000-0000-4000-8000-000000001011',60,365,15);

update public.businesses set status='published',active=true where id='30000000-0000-4000-8000-000000001011';
update public.services set active=true,duration_minutes=30,buffer_before_minutes=0,buffer_after_minutes=0 where id='50000000-0000-4000-8000-000000001011';
update public.staff set active=true where id='60000000-0000-4000-8000-000000001011';
update public.locations set active=true where id='40000000-0000-4000-8000-000000001011';
update public.booking_settings set lead_minutes=60,horizon_days=365,slot_step_minutes=15 where business_id='30000000-0000-4000-8000-000000001011';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000001011';
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000001011';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values('30000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011',1,'09:00','10:00');
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) values('30000000-0000-4000-8000-000000001011','60000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011',1,'09:00','10:00');
create function pg_temp.days(extra jsonb default '{}',at_time timestamptz default '2030-01-01T00:00Z') returns jsonb language sql as $$
 select private.availability_days('{"businessId":"30000000-0000-4000-8000-000000001011","locationId":"40000000-0000-4000-8000-000000001011","serviceId":"50000000-0000-4000-8000-000000001011","staffId":"60000000-0000-4000-8000-000000001011","dateFrom":"2030-01-07","dateTo":"2030-01-07"}'::jsonb||extra,at_time);
$$;
select is(pg_temp.days()->'days'->0->>'state','available','Scheduled eligible starts are available');
select is(pg_temp.days()->'days'->0->>'date','2030-01-07','Calendar uses exact Cyprus local dates');
select is(pg_temp.days()->>'timezone','Europe/Nicosia','Summary declares authoritative timezone');
select is(pg_temp.days('{"dateTo":"2030-01-08"}')->'days'->1->>'state','closed','Weekly closed date stays present');
select is(jsonb_array_length(pg_temp.days('{"dateFrom":"2030-01-01","dateTo":"2030-01-31"}')->'days'),31,'Whole month is complete and not offer-page bounded');
select throws_ok($$select pg_temp.days('{"dateFrom":"2030-01-01","dateTo":"2030-02-01"}')$$,'22023','VALIDATION','A 32-day range is rejected');
select throws_ok($$select pg_temp.days('{"dateFrom":"2030-02-30"}')$$,'22023','VALIDATION','Invalid dates rejected');
select throws_ok($$select pg_temp.days('{"cursor":"forged"}')$$,'22023','VALIDATION','Public summaries cannot inject cursors');
select throws_ok($$select pg_temp.days('{"locationId":null}')$$,'22023','VALIDATION','Location is required');
select throws_ok($$select pg_temp.days('{"staffId":9}')$$,'22023','VALIDATION','Staff has strict nullable UUID typing');
select throws_ok($$select pg_temp.days('{"serverNow":"1900-01-01"}')$$,'22023','VALIDATION','Public clients cannot supply a clock');
select is(pg_temp.days('{"locationId":"40000000-0000-4000-8000-000000000002"}'),null::jsonb,'Foreign location cannot leak closure information');
select is(pg_temp.days('{"serviceId":"50000000-0000-4000-8000-000000000099"}'),null::jsonb,'Unknown service never broadens scope');
select is(pg_temp.days('{}','2030-01-08T00:00Z')->'days'->0->>'state','unavailable','Past date is not classified as closed or fully booked');
select is(pg_temp.days('{}','2030-01-07T08:00Z')->'days'->0->>'state','unavailable','Elapsed booking lead is not full booking');
insert into public.staff_time_off(business_id,staff_id,starts_at,ends_at,reason) values('30000000-0000-4000-8000-000000001011','60000000-0000-4000-8000-000000001011','2030-01-07T00:00+02','2030-01-08T00:00+02','PRIVATE staff absence');
select is(pg_temp.days()->'days'->0->>'state','unavailable','Staff time off does not close the business');
delete from public.staff_time_off where business_id='30000000-0000-4000-8000-000000001011' and starts_at='2030-01-07T00:00+02';
insert into public.closures(business_id,location_id,starts_at,ends_at,reason) values('30000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011','2030-01-07T00:00+02','2030-01-08T00:00+02','PRIVATE holiday');
select is(pg_temp.days()->'days'->0->>'state','closed','Explicit full-day holiday closure');
delete from public.closures where business_id='30000000-0000-4000-8000-000000001011' and starts_at='2030-01-07T00:00+02';
update public.services set duration_minutes=120 where id='50000000-0000-4000-8000-000000001011';
select is(pg_temp.days()->'days'->0->>'state','unavailable','Service too long to fit is not full booking');
update public.services set duration_minutes=30 where id='50000000-0000-4000-8000-000000001011';
update public.services set buffer_before_minutes=20,buffer_after_minutes=20 where id='50000000-0000-4000-8000-000000001011';
select is(pg_temp.days()->'days'->0->>'state','unavailable','Canonical duration plus buffers must fit the operating interval');
update public.services set buffer_before_minutes=0,buffer_after_minutes=0 where id='50000000-0000-4000-8000-000000001011';
insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by)
values('30000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011','50000000-0000-4000-8000-000000001011','60000000-0000-4000-8000-000000001011','10000000-0000-4000-8000-000000000003','web','2030-01-07T09:00+02','2030-01-07T10:00+02','2030-01-07T09:00+02','2030-01-07T10:00+02',1500,60,0,0,'PRIVATE synthetic appointment','{"leadMinutes":60,"horizonDays":365,"slotStepMinutes":15,"cancellationCutoffMinutes":1440,"policyVersion":1}','10000000-0000-4000-8000-000000000003');
select is(pg_temp.days()->'days'->0->>'state','fully_booked','Only occupied booking removes otherwise eligible candidates');
select ok(not (pg_temp.days()::text ~ 'PRIVATE|customer|staffId|startsAt|occupied|reason|policy'),'Only minimal public date states leave the server');
select is(jsonb_array_length(private.search_availability('{"businessId":"30000000-0000-4000-8000-000000001011","serviceId":"50000000-0000-4000-8000-000000001011","staffId":"60000000-0000-4000-8000-000000001011","dateFrom":"2030-01-07","dateTo":"2030-01-07"}','2030-01-01T00:00Z')->'offers'),0,'Existing offer path shares occupancy rules');
select throws_ok($$select private.search_availability('{"dateFrom":"2030-01-01","dateTo":"2030-01-31"}','2030-01-01T00:00Z')$$,'22023','VALIDATION','Existing offer API still rejects whole months');
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000001011';
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000001011';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end)
select '30000000-0000-4000-8000-000000001011','40000000-0000-4000-8000-000000001011',d,'09:00','17:00' from generate_series(0,6) d;
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select business_id,'60000000-0000-4000-8000-000000001011',location_id,weekday,local_start,local_end from public.location_hours where business_id='30000000-0000-4000-8000-000000001011';
select is(jsonb_array_length(private.search_availability('{"businessId":"30000000-0000-4000-8000-000000001011","serviceId":"50000000-0000-4000-8000-000000001011","dateFrom":"2030-01-07","dateTo":"2030-01-13","limit":50}','2030-01-01T00:00Z')->'offers'),50,'Offer pages remain capped at 50');
select is((select count(*)::integer from jsonb_array_elements(pg_temp.days('{"dateFrom":"2030-01-01","dateTo":"2030-01-31"}')->'days') d where d->>'state'='available'),31,'Later dates stay available after an earlier offer page has reached 50');
-- A DST-crossing policy is elapsed minutes, not a local calendar interval.
set local timezone='Europe/Nicosia';
update public.booking_settings set horizon_days=1 where business_id='30000000-0000-4000-8000-000000001011';
update public.location_hours set local_start='00:00',local_end='01:00' where business_id='30000000-0000-4000-8000-000000001011';
update public.staff_hours set local_start='00:00',local_end='01:00' where business_id='30000000-0000-4000-8000-000000001011';
select is(pg_temp.days('{"dateFrom":"2030-04-01","dateTo":"2030-04-01"}','2030-03-30T21:30Z')->'days'->0->>'state','available','Spring DST preserves the canonical elapsed 1440-minute horizon');
update public.booking_settings set horizon_days=365 where business_id='30000000-0000-4000-8000-000000001011';
set local timezone='UTC';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000001011';
select is(pg_temp.days()->'days'->0->>'state','unknown','Missing all weekly schedule evidence stays unknown');
select ok(not has_function_privilege('anon','private.availability_days(jsonb,timestamptz)','execute'),'Anonymous caller cannot inject private clock');
select ok(not has_function_privilege('authenticated','private.search_scoped_booking_availability(jsonb,timestamptz,public.appointments,uuid,jsonb,boolean)','execute'),'Private projection mode cannot be called by customers');
select ok(has_function_privilege('anon','public.get_availability_days(jsonb)','execute'),'Guest summary RPC allowed');
select ok(has_function_privilege('authenticated','public.get_availability_days(jsonb)','execute'),'Customer summary RPC allowed');
select ok(not has_function_privilege('service_role','public.get_availability_days(jsonb)','execute'),'No additional service-role public privilege');
select matches(pg_get_functiondef('public.get_availability_days(jsonb)'::regprocedure),'consume_abuse\(''availability''','Day summaries use the existing availability limiter');
set local role anon;
select lives_ok($$select public.get_availability_days(jsonb_build_object('businessId','30000000-0000-4000-8000-000000001011','locationId','40000000-0000-4000-8000-000000001011','serviceId','50000000-0000-4000-8000-000000001011','dateFrom',(statement_timestamp() at time zone 'Europe/Nicosia')::date::text,'dateTo',(statement_timestamp() at time zone 'Europe/Nicosia')::date::text))$$,'Guest may call the bounded definer projection');
select throws_ok($$select * from public.staff_time_off$$,'42501',null,'Private staff absences remain inaccessible');
select throws_ok($$select * from public.appointments$$,'42501',null,'Guest cannot read appointments');
reset role;
set local role authenticated;
select lives_ok($$select public.get_availability_days(jsonb_build_object('businessId','30000000-0000-4000-8000-000000001011','locationId','40000000-0000-4000-8000-000000001011','serviceId','50000000-0000-4000-8000-000000001011','dateFrom',(statement_timestamp() at time zone 'Europe/Nicosia')::date::text,'dateTo',(statement_timestamp() at time zone 'Europe/Nicosia')::date::text))$$,'Authenticated role uses the same public projection');
reset role;
select * from finish();
rollback;
