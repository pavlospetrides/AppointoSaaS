-- Hosted, rollback-only reproduction: real DB time, zero lead, five-minute grid.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
update public.businesses set active=true,status='published' where id='30000000-0000-4000-8000-000000000001';
update public.services set active=true,price_cents=1500,duration_minutes=5,buffer_before_minutes=0,buffer_after_minutes=30 where id='50000000-0000-4000-8000-000000000001';
insert into public.booking_settings(business_id,lead_minutes,horizon_days,cancellation_cutoff_minutes,slot_step_minutes)
values('30000000-0000-4000-8000-000000000001',0,60,0,5)
on conflict(business_id) do update set lead_minutes=0,horizon_days=60,cancellation_cutoff_minutes=0,slot_step_minutes=5;
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end)
select '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',d,'00:00','24:00' from generate_series(0,6) d;
insert into public.staff_services(business_id,staff_id,service_id) values('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000001') on conflict do nothing;
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select h.business_id,s.id,h.location_id,h.weekday,h.local_start,h.local_end from public.location_hours h cross join public.staff s where h.business_id='30000000-0000-4000-8000-000000000001' and s.business_id=h.business_id;
create temp table timing as select to_timestamp(floor(extract(epoch from clock_timestamp())/300)*300) anchor;
grant select on timing to anon,authenticated;
create function pg_temp.actor(n integer) returns void language sql as $$select set_config('request.jwt.claims',jsonb_build_object('sub','10000000-0000-4000-8000-'||lpad(n::text,12,'0'),'role','authenticated')::text,true)::text::void;$$;
create function pg_temp.at_minute(minutes integer) returns timestamptz language sql as $$select anchor+make_interval(mins=>minutes) from timing;$$;
create function pg_temp.input(minutes integer,key text,provider uuid default '60000000-0000-4000-8000-000000000001') returns jsonb language sql as $$
 select jsonb_build_object('serviceId','50000000-0000-4000-8000-000000000001','locationId','40000000-0000-4000-8000-000000000001','staffId',provider,'startsAt',to_char(pg_temp.at_minute(minutes) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'expectedPriceCents',1500,'idempotencyKey',key);
$$;
create function pg_temp.fixture(minutes integer,provider uuid default '60000000-0000-4000-8000-000000000001') returns uuid language sql as $$
 insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by)
 values('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',provider,'10000000-0000-4000-8000-000000000003','web',pg_temp.at_minute(minutes),pg_temp.at_minute(minutes+5),pg_temp.at_minute(minutes),pg_temp.at_minute(minutes+35),1500,5,0,30,'Fictional cleanup fixture','{"leadMinutes":0,"horizonDays":60,"slotStepMinutes":5,"cancellationCutoffMinutes":0,"policyVersion":1}','10000000-0000-4000-8000-000000000001') returning id;
$$;
create temp table results(label text primary key,data jsonb);
grant all on results to authenticated;
-- Always roll probes back, including an unexpected success on the broken schema.
create function pg_temp.overlap_probe(mode text) returns text language plpgsql as $$
begin
 begin
  if mode='constraint' then perform pg_temp.fixture(5);
  elsif mode='deactivate' then perform public.save_operational_staff('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','{"publicName":"Fictional cleanup provider","active":false,"locationIds":["40000000-0000-4000-8000-000000000001"],"serviceIds":["50000000-0000-4000-8000-000000000001"]}');
  elsif mode='reschedule' then perform public.reschedule_booking(jsonb_build_object('id',(select data->>'id' from results where label='move-source'),'expectedVersion',1,'startsAt',pg_temp.input(5,'unused')->>'startsAt','expectedPriceCents',1500,'idempotencyKey','cleanup-move-conflict'));
  else perform public.create_booking(pg_temp.input(5,'cleanup-overlap-01'));end if;
  raise exception 'Unexpected success, rollback probe';
 exception when others then return case when mode='deactivate' then sqlstate||':'||sqlerrm else sqlstate end;end;
end;$$;
insert into results select 'original',jsonb_build_object('id',pg_temp.fixture(-5));
select pg_temp.actor(1);
set local role authenticated;
insert into results select 'completed',public.update_booking_status(jsonb_build_object('id',(select data->>'id' from results where label='original'),'expectedVersion',1,'status','completed','idempotencyKey','cleanup-complete-01'));
select is((select data->>'status' from results where label='completed'),'completed','Normal completion at service end remains permitted');
select ok((select ends_at<=clock_timestamp() and occupied_until>clock_timestamp() from public.appointments where id=(select (data->>'id')::uuid from results where label='original')),'Completion occurs while real cleanup interval remains active');
select is(pg_temp.overlap_probe('deactivate'),'22023:RESERVATION_CONFLICT','Operational edits protect cleanup even when only a completed appointment remains');
reset role;
select ok(private.availability_booking_conflict('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',tstzrange(pg_temp.at_minute(5),pg_temp.at_minute(10),'[)')),'Legacy canonical conflict hook retains completed cleanup');
select ok(not private.booking_interval('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',tstzrange(pg_temp.at_minute(5),pg_temp.at_minute(10),'[)'),tstzmultirange(tstzrange(pg_temp.at_minute(-60),pg_temp.at_minute(240),'[)')),tstzmultirange(tstzrange(pg_temp.at_minute(-60),pg_temp.at_minute(240),'[)'))),'Shared booking interval retains completed cleanup');
create function pg_temp.public_offers() returns jsonb language sql as $$
 select public.search_available_appointments(jsonb_build_object('dateFrom',to_char(pg_temp.at_minute(5) at time zone 'Europe/Nicosia','YYYY-MM-DD'),'dateTo',to_char(pg_temp.at_minute(30) at time zone 'Europe/Nicosia','YYYY-MM-DD'),'serviceId','50000000-0000-4000-8000-000000000001','staffId','60000000-0000-4000-8000-000000000001','limit',50))->'offers';
$$;
set local role anon;
select ok(not exists(select 1 from jsonb_array_elements(pg_temp.public_offers()) o where (o->>'startsAt')::timestamptz=pg_temp.at_minute(5)),'Actual public RPC omits remaining cleanup slot');
select ok(exists(select 1 from jsonb_array_elements(pg_temp.public_offers()) o where (o->>'startsAt')::timestamptz=pg_temp.at_minute(30)),'Actual public RPC offers exact occupied boundary');
reset role;
select is(pg_temp.overlap_probe('constraint'),'23P01','Final exclusion rejects direct SQL overlapping completed cleanup');
select pg_temp.actor(3);
set local role authenticated;
select is(pg_temp.overlap_probe('booking'),'23P01','Customer booking overlapping remaining cleanup rejected');
insert into results select 'move-source',public.create_booking(pg_temp.input(150,'cleanup-move-source'));
select is(pg_temp.overlap_probe('reschedule'),'23P01','Reschedule cannot move into completed cleanup, without another target conflict');
select ok((select version=1 and starts_at=pg_temp.at_minute(150) from public.appointments where id=(select (data->>'id')::uuid from results where label='move-source')),'Failed reschedule preserves original start and version');
insert into results select 'boundary',public.create_booking(pg_temp.input(30,'cleanup-boundary-01'));
select is((select data->>'status' from results where label='boundary'),'confirmed','Booking accepted at exact completed occupied boundary');
insert into results select 'cancel-source',public.create_booking(pg_temp.input(90,'cleanup-cancel-source'));
insert into results select 'cancelled',public.cancel_booking(jsonb_build_object('id',(select data->>'id' from results where label='cancel-source'),'expectedVersion',1,'idempotencyKey','cleanup-cancel-01'));
select is((select data->>'status' from results where label='cancelled'),'cancelled','Valid cancellation still succeeds');
select lives_ok($$select public.create_booking(pg_temp.input(90,'cleanup-cancel-rebook'))$$,'Cancellation immediately releases full occupied interval');
select lives_ok($$select public.reschedule_booking(jsonb_build_object('id',(select data->>'id' from results where label='move-source'),'expectedVersion',1,'startsAt',pg_temp.input(155,'unused')->>'startsAt','expectedPriceCents',1500,'idempotencyKey','cleanup-move-self'))$$,'Reschedule still excludes its own occupied interval');
reset role;
select is((select count(*)::integer from private.booking_requests where idempotency_key in ('cleanup-overlap-01','cleanup-move-conflict')),0,'Cleanup conflict failures persist no success requests');
select is((select count(*)::integer from public.appointment_events where appointment_id=(select (data->>'id')::uuid from results where label='move-source')),2,'Only creation and successful reschedule append events');
insert into results select 'no-show-source',jsonb_build_object('id',pg_temp.fixture(0,'60000000-0000-4000-8000-000000000002'));
select pg_temp.actor(1);
set local role authenticated;
select lives_ok($$select public.update_booking_status(jsonb_build_object('id',(select data->>'id' from results where label='no-show-source'),'expectedVersion',1,'status','no_show','idempotencyKey','cleanup-no-show-01'))$$,'Authorized no-show remains permitted at/after start');
reset role;
select ok(not private.availability_booking_conflict('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002',tstzrange(pg_temp.at_minute(5),pg_temp.at_minute(10),'[)')),'No-show intentionally releases the remaining occupied range');
select pg_temp.actor(3);
set local role authenticated;
select lives_ok($$select public.create_booking(pg_temp.input(5,'cleanup-no-show-rebook','60000000-0000-4000-8000-000000000002'))$$,'Provider may accept a new booking after marking absent customer no-show');
reset role;
select * from finish();
rollback;
