begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
select has_function('public','run_privacy_retention',array['uuid','text','uuid','boolean'],'Narrow retention boundary exists');
select lives_ok($$select private.consume_abuse('synthetic.test','invocation-rollback-only',2,60)$$,'First quota unit admitted');
select lives_ok($$select private.consume_abuse('synthetic.test','invocation-rollback-only',2,60)$$,'Second quota unit admitted');
select throws_ok($$select private.consume_abuse('synthetic.test','invocation-rollback-only',2,60)$$,'P0001','RATE_LIMITED','Atomic quota refuses overflow');
select is((select max(units) from private.abuse_windows where scope='synthetic.test' and subject='invocation-rollback-only'),2,'Denied quota cannot increment accepted units');
select ok(not has_function_privilege(r,'private.consume_abuse(text,text,integer,integer)','EXECUTE'),r||' cannot choose quota subject or limits') from unnest(array['anon','authenticated','service_role']) r;
select ok(not has_function_privilege(r,'public.run_privacy_retention(uuid,text,uuid,boolean)','EXECUTE'),r||' cannot execute retention') from unnest(array['anon','authenticated']) r;
select throws_ok($$select public.run_privacy_retention('10000000-0000-4000-8000-000000000003','unapproved',gen_random_uuid(),false)$$,'P0001','POLICY_VIOLATION','Unapproved destructive retention remains disabled');
insert into private.abuse_windows(scope,subject,window_start,units)
select 'availability',actor,floor(extract(epoch from clock_timestamp())/60)::bigint,240
from unnest(array['10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003']) actor
on conflict on constraint abuse_windows_pkey do update set units=240;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
select throws_ok($$select public.search_management_availability('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','{}')$$,'P0001','RATE_LIMITED','Direct management availability cannot bypass the actor quota');
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
set local role authenticated;
select throws_ok($$select public.search_reschedule_availability('90000000-0000-4000-8000-000000000001',1,'{}')$$,'P0001','RATE_LIMITED','Direct reschedule availability cannot bypass the actor quota');
reset role;
select * from finish();
rollback;
