-- Focused defaults/horizon correction; all mutations are synthetic and rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
set local timezone='UTC';
select no_plan();
update public.businesses set status='published',active=true where id='30000000-0000-4000-8000-000000000001';
update public.services set active=true,duration_minutes=30,buffer_before_minutes=0,buffer_after_minutes=0 where id='50000000-0000-4000-8000-000000000001';
delete from public.staff_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
delete from public.closures where business_id='30000000-0000-4000-8000-000000000001';
delete from public.staff_time_off where business_id='30000000-0000-4000-8000-000000000001';
insert into public.location_hours(business_id,location_id,weekday,local_start,local_end)
select '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',d,'08:00','12:00' from generate_series(0,6) d;
insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end)
select business_id,'60000000-0000-4000-8000-000000000001',location_id,weekday,local_start,local_end from public.location_hours where business_id='30000000-0000-4000-8000-000000000001';
create function pg_temp.policy_search(search_day date default '2026-12-07',clock_at timestamptz default '2026-12-07T06:00Z',extra jsonb default '{}') returns jsonb language sql as $$
select private.search_availability(jsonb_build_object('dateFrom',search_day,'dateTo',search_day,'serviceId','50000000-0000-4000-8000-000000000001','staffId','60000000-0000-4000-8000-000000000001','limit',50)||extra,clock_at);
$$;
-- Catch old ceiling as TAP failures so the remaining regressions also execute.
create function pg_temp.policy_count(search_day date,clock_at timestamptz,extra jsonb default '{}') returns integer language plpgsql as $$
begin return jsonb_array_length(pg_temp.policy_search(search_day,clock_at,extra)->'offers');exception when sqlstate '22023' then return -1;end;
$$;
-- No settings row: canonical fallback without writes during search.
delete from public.booking_settings where business_id='30000000-0000-4000-8000-000000000001';
select is(pg_temp.policy_search()->'offers'->0->>'localStart','2026-12-07T09:00','Missing settings use 60-minute lead');
select is(pg_temp.policy_search()->'offers'->1->>'localStart','2026-12-07T09:15','Missing settings use 15-minute grid');
select is(jsonb_array_length(pg_temp.policy_search()->'offers'),11,'Missing settings preserve otherwise eligible inventory');
select is((select count(*)::integer from public.booking_settings where business_id='30000000-0000-4000-8000-000000000001'),0,'Search defaults do not create a settings row');
select is(pg_temp.policy_count('2027-01-30','2026-12-01T06:00Z'),1,'Default horizon includes exactly the 60-day start boundary');
select is(pg_temp.policy_count('2027-01-31','2026-12-01T06:00Z'),0,'Default horizon excludes starts beyond 60 days');
-- Explicit policy overrides each default, including zero lead.
insert into public.booking_settings(business_id,lead_minutes,horizon_days,slot_step_minutes)
values('30000000-0000-4000-8000-000000000001',0,120,30);
select is(pg_temp.policy_search()->'offers'->0->>'localStart','2026-12-07T08:00','Explicit zero lead is preserved');
select is(pg_temp.policy_search()->'offers'->1->>'localStart','2026-12-07T08:30','Explicit 30-minute grid is preserved');
select is(jsonb_array_length(pg_temp.policy_search()->'offers'),8,'Explicit grid does not fall back to 15 minutes');
select lives_ok($$select pg_temp.policy_search('2027-02-01','2026-12-01T00:00Z')$$,'Configured horizon beyond 60 days can be searched');

select is(pg_temp.policy_count('2027-02-01','2026-12-01T00:00Z'),8,'120-day policy exposes day 62 inventory');
update public.booking_settings set horizon_days=30 where business_id='30000000-0000-4000-8000-000000000001';
select is(pg_temp.policy_count('2027-02-01','2026-12-01T00:00Z'),0,'Explicit shorter horizon still excludes day 62');
update public.booking_settings set horizon_days=90 where business_id='30000000-0000-4000-8000-000000000001';
select is(pg_temp.policy_count('2027-02-28','2026-12-01T00:00Z'),8,'90-day policy exposes day 89 inventory');
select is(pg_temp.policy_count('2027-03-01','2026-12-01T06:00Z'),1,'Explicit 90-day boundary is inclusive');
select is(pg_temp.policy_count('2027-03-02','2026-12-01T06:00Z'),0,'90-day policy excludes later starts without widening');
update public.booking_settings set horizon_days=365,slot_step_minutes=15 where business_id='30000000-0000-4000-8000-000000000001';
select is(pg_temp.policy_count('2027-12-01','2026-12-01T06:00Z'),1,'Maximum configured 365-day horizon is reachable');
select throws_ok($$select pg_temp.policy_search('2027-12-02','2026-12-01T06:00Z')$$,'22023','VALIDATION','Requests beyond maximum 365-day local date reject');
select is(pg_temp.policy_count('2027-02-01','2026-12-01T00:00Z','{"dateTo":"2027-02-07"}'),50,'Distant seven-day search retains 50-offer cap');
select is(pg_temp.policy_count('2027-02-01','2026-12-01T00:00Z','{"dateTo":"2027-02-08"}'),-1,'Distant eight-day window remains invalid');
select is(pg_temp.policy_count('2027-02-01','2026-12-01T00:00Z','{"limit":51}'),-1,'Distant search cannot bypass page cap');
-- Elapsed horizon must not depend on the caller's session timezone across DST.
set local timezone='Europe/Nicosia';
select is(pg_temp.policy_count('2027-03-01','2026-12-01T06:00Z'),15,'Maximum policy also works in non-UTC session');
update public.booking_settings set horizon_days=90 where business_id='30000000-0000-4000-8000-000000000001';
select is(pg_temp.policy_count('2027-04-01','2027-01-01T05:00Z'),1,'Horizon is elapsed UTC minutes across DST in non-UTC session');
select is(pg_temp.policy_count('2027-04-01','2027-01-01T05:00Z','{"timeFrom":"08:15"}'),0,'Starts after elapsed DST horizon remain excluded');
select finish();
rollback;
