-- Synthetic, rollback-only acceptance. No Auth writes or persistent fixture edits.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
select has_function('public','search_available_appointments',array['jsonb'],'Authoritative public search exists');
-- Canonical fixture IDs already owned by the synthetic development seed.
update public.businesses set status='published',active=true where id='30000000-0000-4000-8000-000000000001';
update public.services set active=true,price_cents=1500,duration_minutes=30,buffer_before_minutes=15,buffer_after_minutes=15 where id='50000000-0000-4000-8000-000000000001';
update public.services set price_cents=1000 where id='50000000-0000-4000-8000-000000000002';
update public.booking_settings set lead_minutes=60,horizon_days=365,slot_step_minutes=15 where business_id='30000000-0000-4000-8000-000000000001';
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values
('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'08:00','12:00'),
('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'13:00','17:00');
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select business_id,'60000000-0000-4000-8000-000000000001',location_id,weekday,local_start,local_end from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
create function pg_temp.search(extra jsonb default '{}', clock_at timestamptz default '2026-12-01T00:00Z') returns jsonb language sql as $$
select private.search_availability('{"dateFrom":"2026-12-07","dateTo":"2026-12-07","serviceId":"50000000-0000-4000-8000-000000000001","limit":50}'::jsonb||extra,clock_at);
$$;
select is(jsonb_array_length(pg_temp.search()->'offers'),26,'Two four-hour intervals with both 15-minute buffers produce 26 starts');
select is(pg_temp.search()->'offers'->0->>'localStart','2026-12-07T08:15','Opening buffer excludes 08:00');
select is(pg_temp.search()->'offers'->12->>'localStart','2026-12-07T11:15','Cleanup may end exactly at break boundary');
select is(pg_temp.search()->'offers'->13->>'localStart','2026-12-07T13:15','Break preserved including preparation buffer');
select is(jsonb_array_length(pg_temp.search('{"maxPriceCents":1500}')->'offers'),26,'EUR 15 includes selected service at exactly 1500');
select is(jsonb_array_length(pg_temp.search('{"maxPriceCents":1499}')->'offers'),0,'Cheaper unrelated service never admits expensive selected service');
select is(jsonb_array_length(pg_temp.search('{"staffId":"60000000-0000-4000-8000-000000000002"}')->'offers'),0,'Unqualified staff denied');
select is(jsonb_array_length(pg_temp.search('{"locationId":"40000000-0000-4000-8000-000000000002"}')->'offers'),0,'Cross-tenant association yields no inventory');
select is(jsonb_array_length(pg_temp.search('{"dateFrom":"2026-12-08","dateTo":"2026-12-08"}')->'offers'),0,'Closed weekday');
select is(jsonb_array_length(pg_temp.search('{"timeFrom":"11:15","timeTo":"13:16"}')->'offers'),2,'Local time range is start inclusive/end exclusive');
select is(jsonb_array_length(pg_temp.search('{}','2026-12-07T06:00Z')->'offers'),23,'Live lead excludes starts before 09:00 local');
select is(jsonb_array_length(pg_temp.search('{}','2026-12-08T00:00Z')->'offers'),0,'Past window returns no stale inventory');
select throws_ok($$select pg_temp.search('{"now":"2000-01-01"}')$$,'22023','VALIDATION','No caller supplied clock');
select throws_ok($$select pg_temp.search('{"dateFrom":"2026-02-30"}')$$,'22023','VALIDATION','Invalid calendar date');
select throws_ok($$select pg_temp.search('{"dateTo":"2026-12-14"}')$$,'22023','VALIDATION','Seven-day search cap');
select throws_ok($$select pg_temp.search('{"maxPriceCents":15.5}')$$,'22023','VALIDATION','No fractional cents');
select throws_ok($$select pg_temp.search('{"limit":51}')$$,'22023','VALIDATION','Page cap');
select throws_ok($$select pg_temp.search('{"timeFrom":"24:00"}')$$,'22023','VALIDATION','Bad time');
select throws_ok($$select pg_temp.search('{"sort":"random"}')$$,'22023','VALIDATION','Bad sort');
select throws_ok($$select pg_temp.search('{"staffId":"forged"}')$$,'22023','VALIDATION','Bad UUID');
select throws_ok($$select pg_temp.search('{"cursor":"garbage"}')$$,'22023','VALIDATION','Malformed cursor');
select throws_ok($$select pg_temp.search('{"timeTo":null}')$$,'22023','VALIDATION','Null timeTo rejected');
create temporary table pages as select pg_temp.search('{"limit":2}') p;
select is(jsonb_array_length(p->'offers'),2,'First page capped') from pages;
select ok(p->>'nextCursor' is not null,'More rows yield cursor') from pages;
select isnt(pg_temp.search(jsonb_build_object('limit',2,'cursor',p->>'nextCursor'))->'offers'->0,p->'offers'->1,'Keyset page advances') from pages;
select is(pg_temp.search(jsonb_build_object('limit',50,'cursor',p->>'nextCursor'))->'offers'->0->>'localStart','2026-12-07T08:45','Keyset continues exactly at third start') from pages;
select throws_ok(format('select pg_temp.search(%L)',jsonb_build_object('maxPriceCents',100,'cursor',p->>'nextCursor')),'22023','VALIDATION','Cursor bound to filters') from pages;
select throws_ok(format('select pg_temp.search(%L)',jsonb_build_object('cursor',encode(convert_to(((convert_from(decode(p->>'nextCursor','base64'),'UTF8')::jsonb)-'key')::text,'UTF8'),'base64'))),'22023','VALIDATION','Cursor missing required key rejected') from pages;
select ok(not (pg_temp.search()::text ~ 'user_id|reason|occupied|created_by|buffer|policy|customer'),'Public result has no private fields');
insert into public.closures(business_id,location_id,starts_at,ends_at,reason) values('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','2026-12-07T10:00+02','2026-12-07T10:15+02','PRIVATE closure');
select is(jsonb_array_length(pg_temp.search()->'offers'),22,'Closure overlaps full occupied range, permits adjacency');
insert into public.staff_time_off(business_id,staff_id,starts_at,ends_at,reason) values('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','2026-12-07T13:00+02','2026-12-07T17:00+02','PRIVATE absence');
select is(jsonb_array_length(pg_temp.search()->'offers'),9,'Staff time off removes only own occupied windows');
update public.services set active=false where id='50000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search()->'offers'),0,'Inactive service hidden');
update public.services set active=true where id='50000000-0000-4000-8000-000000000001';
update public.staff set active=false where id='60000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search()->'offers'),0,'Inactive staff hidden');
update public.staff set active=true where id='60000000-0000-4000-8000-000000000001';
update public.locations set active=false where id='40000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search()->'offers'),0,'Inactive location hidden');
update public.locations set active=true where id='40000000-0000-4000-8000-000000000001';
update public.businesses set status='draft' where id='30000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search()->'offers'),0,'Unpublished business hidden');
update public.businesses set status='published' where id='30000000-0000-4000-8000-000000000001';
select ok(not has_function_privilege('anon','private.search_availability(jsonb,timestamptz)','execute'),'Private clock entry denied anon');
select ok(not has_function_privilege('authenticated','private.search_availability(jsonb,timestamptz)','execute'),'Private clock entry denied authenticated');
set local role anon;
select lives_ok($$select public.search_available_appointments('{"dateFrom":"2026-12-07","dateTo":"2026-12-07"}')$$,'Guest public RPC callable');
select throws_ok($$select * from public.staff_time_off$$,'42501',null,'Guest cannot read private time off');
reset role;
set local role authenticated;
select lives_ok($$select public.search_available_appointments('{"dateFrom":"2026-12-07","dateTo":"2026-12-07"}')$$,'Authenticated public RPC callable');
reset role;
-- Additional boundary regressions, before DST fixtures reset schedules.
select throws_ok($$select pg_temp.search('{"limit":null}')$$,'22023','VALIDATION','Null limit cannot remove SQL cap');
select throws_ok($$select pg_temp.search('{"timeFrom":null}')$$,'22023','VALIDATION','Null local time rejected');
select throws_ok($$select pg_temp.search('{"sort":null}')$$,'22023','VALIDATION','Null sort rejected');
select throws_ok($$select pg_temp.search('{"dateTo":"2027-02-01"}')$$,'22023','VALIDATION','Oversized range rejected');
select throws_ok($$select pg_temp.search('{"dateFrom":"2027-12-02","dateTo":"2027-12-02"}')$$,'22023','VALIDATION','Global 365 day ceiling');
select throws_ok($$select pg_temp.search('{"dateTo":"2026-12-06"}')$$,'22023','VALIDATION','Reversed dates rejected');
select throws_ok($$select pg_temp.search('{"limit":"2"}')$$,'22023','VALIDATION','Numeric string limit rejected');
update public.booking_settings set horizon_days=1 where business_id='30000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search()->'offers'),0,'Tenant horizon independently enforced');
update public.booking_settings set horizon_days=365 where business_id='30000000-0000-4000-8000-000000000001';
delete from public.closures where business_id='30000000-0000-4000-8000-000000000001';
delete from public.staff_time_off where business_id='30000000-0000-4000-8000-000000000001';
insert into public.staff_services(business_id,staff_id,service_id) values('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select business_id,'60000000-0000-4000-8000-000000000002',location_id,weekday,local_start,local_end from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search()->'offers'),50,'Any staff returns qualified providers with capped results');
select is((select count(distinct o->>'staffId')::integer from jsonb_array_elements(pg_temp.search()->'offers') o),2,'Any staff explicitly identifies both providers');
select is(jsonb_array_length(pg_temp.search('{"staffId":"60000000-0000-4000-8000-000000000002"}')->'offers'),26,'Explicit staff narrows same canonical engine');
select is(jsonb_array_length(pg_temp.search('{"city":"Nicosia"}')->'offers'),0,'City filter strict');
select is(jsonb_array_length(pg_temp.search('{"district":"Nicosia"}')->'offers'),0,'District filter strict');
select is(jsonb_array_length(pg_temp.search('{"businessId":"30000000-0000-4000-8000-000000000002"}')->'offers'),0,'Unrelated business cannot borrow service');
update public.services set active=true,price_cents=1000,duration_minutes=30,buffer_before_minutes=0,buffer_after_minutes=0 where id='50000000-0000-4000-8000-000000000002';
select is(pg_temp.search('{"serviceId":null,"sort":"price"}')->'offers'->0->>'priceCents','1000','Price sort ranks exact selected service prices before time');
select ok(not exists(select 1 from jsonb_array_elements(pg_temp.search('{"serviceId":null,"maxPriceCents":1500}')->'offers') o where (o->>'priceCents')::integer>1500),'Budget holds for every unselected-service offer');
select is(jsonb_array_length(pg_temp.search('{"categoryId":"20000000-0000-4000-8000-000000000099"}')->'offers'),0,'Unknown category never widens search');
select is(pg_temp.search()->'offers',pg_temp.search()->'offers','Stable results under unchanged inventory');
select is(pg_temp.search('{"staffId":"60000000-0000-4000-8000-000000000001","limit":50}')->'nextCursor','null'::jsonb,'Final page has no cursor');
select throws_ok($$select pg_temp.search('{"timeFrom":"18:00","timeTo":"09:00"}')$$,'22023','VALIDATION','Reversed local times rejected');
select throws_ok($$select pg_temp.search('{"cursor":12}')$$,'22023','VALIDATION','Nonstring cursor rejected');
select throws_ok($$select pg_temp.search('{"maxPriceCents":"1500"}')$$,'22023','VALIDATION','String cents rejected');
select throws_ok($$select pg_temp.search('{"city":{}}')$$,'22023','VALIDATION','Object city rejected');
select throws_ok($$select pg_temp.search('{"dateFrom":null}')$$,'22023','VALIDATION','Null date rejected');
-- Sunday Cyprus transitions: spring 03:00 is absent; autumn 03:00 repeats.
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',0,'00:00','06:00');
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) values('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',0,'00:00','06:00');
update public.services set buffer_before_minutes=0,buffer_after_minutes=0 where id='50000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search('{"dateFrom":"2027-03-28","dateTo":"2027-03-28"}','2027-03-01')->'offers'),19,'Spring elapsed coverage is five hours');
select is(jsonb_array_length(pg_temp.search('{"dateFrom":"2027-03-28","dateTo":"2027-03-28","timeFrom":"03:00","timeTo":"04:00"}','2027-03-01')->'offers'),0,'Spring nonexistent local starts omitted');
select is(jsonb_array_length(pg_temp.search('{"dateFrom":"2027-10-31","dateTo":"2027-10-31"}','2027-10-01')->'offers'),27,'Autumn elapsed coverage is seven hours');
create temporary table fold as select pg_temp.search('{"dateFrom":"2027-10-31","dateTo":"2027-10-31","timeFrom":"03:00","timeTo":"04:00"}','2027-10-01') p;
select is(jsonb_array_length(p->'offers'),8,'Both autumn folds returned') from fold;
select is((select count(distinct o->>'startsAt')::integer from jsonb_array_elements(p->'offers') o),8,'Fold UTC identities are distinct') from fold;
select is((select count(distinct o->>'utcOffsetMinutes')::integer from jsonb_array_elements(p->'offers') o),2,'Both UTC offsets explicit') from fold;
-- Adjacent recurring pieces across midnight remain continuous.
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values
('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'23:00','24:00'),
('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',2,'00:00','01:00');
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select business_id,'60000000-0000-4000-8000-000000000001',location_id,weekday,local_start,local_end from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(pg_temp.search('{"timeFrom":"23:45"}')->'offers'),1,'Service may cross normalized midnight when coverage continuous');
select is(pg_temp.search('{"timeFrom":"23:45"}')->'offers'->0->>'endsAt','2026-12-07T22:15:00Z','Cross-midnight end remains exact UTC duration');

select finish();
rollback;
