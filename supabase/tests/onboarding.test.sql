-- D0.2.1 SQL acceptance. Run against reviewed migration in rollback-only probe.
-- SQL role tests do not establish generated-link/browser/native acceptance.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
grant usage on schema extensions to anon,authenticated;
select no_plan();

select set_config('d021.actor',gen_random_uuid()::text,true);
select set_config('d021.other',gen_random_uuid()::text,true);
select set_config('d021.request',gen_random_uuid()::text,true);
select set_config('d021.staffRequest',gen_random_uuid()::text,true);
select set_config('d021.settingsRequest',gen_random_uuid()::text,true);
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 select current_setting('d021.actor')::uuid,'d021-'||current_setting('d021.actor')||'@rantelio.invalid',clock_timestamp(),'{"display_name":"Invocation-owned SQL fixture"}';
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 select current_setting('d021.other')::uuid,'d021-'||current_setting('d021.other')||'@rantelio.invalid',clock_timestamp(),'{"display_name":"Invocation-owned outsider"}';
select set_config('d021.category',(select id::text from public.categories order by id limit 1),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('d021.actor'),'role','authenticated')::text,true);
set local role authenticated;
select set_config('d021.business',public.begin_business_onboarding('Invocation-owned D021 fixture',current_setting('d021.category')::uuid)::text,true);
select set_config('d021.definition',jsonb_build_object('name','Fictional test service','description','SQL fixture only',
 'categoryId',current_setting('d021.category'),'priceCents',2500,'durationMinutes',30,
 'bufferBeforeMinutes',5,'bufferAfterMinutes',10,'active',true,'locationIds','[]'::jsonb,'staffIds','[]'::jsonb)::text,true);
select set_config('d021.result',public.save_onboarding_operation(current_setting('d021.business')::uuid,
 current_setting('d021.actor')::uuid,current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)::text,true);
select is(public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb),current_setting('d021.result')::jsonb,'Lost-response replay returns the same service ID');
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',null,jsonb_set(current_setting('d021.definition')::jsonb,'{priceCents}','3000'))$q$,
 '22023','IDEMPOTENCY_CONFLICT','Same key cannot be reused with changed definition');
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.other')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Forged actor is denied before replay');
select throws_ok($q$select * from private.onboarding_operation_receipts$q$,'42501',null,'Caller cannot read receipts directly');
select throws_ok($q$insert into private.onboarding_operation_receipts(actor_id,business_id,request_id,request_hash,response)
 values(current_setting('d021.actor')::uuid,current_setting('d021.business')::uuid,gen_random_uuid(),repeat('0',64),'{}')$q$,'42501',null,'Caller cannot forge receipts');
select set_config('d021.staffDefinition','{"publicName":"Fictional staff","active":true,"locationIds":[],"serviceIds":[]}',true);
select set_config('d021.staffResult',public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.staffRequest')::uuid,'staff',null,current_setting('d021.staffDefinition')::jsonb)::text,true);
select is(public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.staffRequest')::uuid,'staff',null,current_setting('d021.staffDefinition')::jsonb),current_setting('d021.staffResult')::jsonb,'Staff replay returns the same ID');
select set_config('d021.settings','{"leadMinutes":60,"horizonDays":60,"cancellationCutoffMinutes":1440,"slotStepMinutes":15}',true);
select set_config('d021.policyResult',public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.settingsRequest')::uuid,'settings',null,current_setting('d021.settings')::jsonb)::text,true);
select is(public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.settingsRequest')::uuid,'settings',null,current_setting('d021.settings')::jsonb),current_setting('d021.policyResult')::jsonb,'Settings replay retains policy version');
reset role;
select is((select count(*)::integer from public.services where business_id=current_setting('d021.business')::uuid),1,'Exactly one service persisted');
select is((select count(*)::integer from public.staff where business_id=current_setting('d021.business')::uuid),1,'Exactly one staff profile persisted');
select is((select count(*)::integer from private.onboarding_operation_receipts where business_id=current_setting('d021.business')::uuid),3,'One receipt per successful operation');

select set_config('d021.invalidRequest',gen_random_uuid()::text,true);
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.invalidRequest')::uuid,'service',null,jsonb_set(current_setting('d021.definition')::jsonb,'{durationMinutes}','0'))$q$,'23514',null,'Canonical validation still rejects zero duration');
reset role;
select is((select count(*)::integer from private.onboarding_operation_receipts where request_id=current_setting('d021.invalidRequest')::uuid),0,'Rejected mutation does not burn a receipt');
select is((select count(*)::integer from public.services where business_id=current_setting('d021.business')::uuid),1,'Rejected mutation creates no service');
set local role authenticated;
select lives_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.invalidRequest')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'Corrected payload succeeds with the unconsumed key');
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'staff',null,current_setting('d021.staffDefinition')::jsonb)$q$,'22023','IDEMPOTENCY_CONFLICT','Reusing a key for another operation conflicts');
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',(current_setting('d021.result')::jsonb->>'id')::uuid,current_setting('d021.definition')::jsonb)$q$,'22023','IDEMPOTENCY_CONFLICT','Reusing a key with a changed entity conflicts');
select lives_ok($q$select public.save_business_profile(current_setting('d021.business')::uuid,
 jsonb_build_object('name','Fictional onboarding business','slug','d021-'||current_setting('d021.business'),
 'description','Fictional business for rollback-only onboarding acceptance.','categoryId',current_setting('d021.category'),
 'phone','+35722000000','email','','website','','location',jsonb_build_object('address','Fictional street 1','city','Limassol','district','Limassol','latitude',null,'longitude',null,'timezone','Europe/Nicosia')))$q$,'Existing profile RPC persists initial location');
select set_config('d021.location',public.get_owner_business(current_setting('d021.business')::uuid)->'location'->>'id',true);
select lives_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,gen_random_uuid(),'service',
 (current_setting('d021.result')::jsonb->>'id')::uuid,jsonb_set(current_setting('d021.definition')::jsonb,'{locationIds}',jsonb_build_array(current_setting('d021.location'))))$q$,'Service editing assigns a valid location');
select lives_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,gen_random_uuid(),'staff',
 (current_setting('d021.staffResult')::jsonb->>'id')::uuid,current_setting('d021.staffDefinition')::jsonb||jsonb_build_object('locationIds',jsonb_build_array(current_setting('d021.location')),
 'serviceIds',jsonb_build_array(current_setting('d021.result')::jsonb->>'id'),'userId',current_setting('d021.actor')))$q$,'Explicit solo-owner bookable profile preserves membership linking rules');
select is((public.get_onboarding_readiness(current_setting('d021.business')::uuid)->>'profileReady')::boolean,true,'Profile readiness uses existing canonical check');
select is((public.get_onboarding_readiness(current_setting('d021.business')::uuid)->>'configurationReady')::boolean,false,'Profile alone does not establish operational readiness');
select lives_ok($q$select public.replace_weekly_hours(current_setting('d021.business')::uuid,current_setting('d021.location')::uuid,null,
 '[{"weekday":1,"start":"09:00","end":"13:00"},{"weekday":1,"start":"15:00","end":"19:00"}]')$q$,'Location split shifts persist with a real break');
select lives_ok($q$select public.replace_weekly_hours(current_setting('d021.business')::uuid,current_setting('d021.location')::uuid,(current_setting('d021.staffResult')::jsonb->>'id')::uuid,
 '[{"weekday":1,"start":"09:00","end":"12:00"},{"weekday":1,"start":"15:00","end":"18:00"}]')$q$,'Individual staff schedule persists within openings');
select is((public.get_onboarding_readiness(current_setting('d021.business')::uuid)->>'configurationReady')::boolean,true,'Qualified inventory, continuous weekly hours and policies establish configuration readiness');
select set_config('d021.exceptionRequest',gen_random_uuid()::text,true);
select set_config('d021.exception',jsonb_build_object('kind','location','targetId',current_setting('d021.location'),'startsLocal','2027-01-04T09:00','endsLocal','2027-01-04T19:00','startOffset',null,'endOffset',null,'reason','Fictional closure')::text,true);
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,current_setting('d021.exceptionRequest')::uuid,
 'exception',null,jsonb_set(current_setting('d021.exception')::jsonb,'{endsLocal}','"2027-01-04T08:00"'))$q$,'23514',null,'Invalid exception rolls back');
select set_config('d021.exceptionResult',public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,current_setting('d021.exceptionRequest')::uuid,
 'exception',null,current_setting('d021.exception')::jsonb)::text,true);
select is(public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,current_setting('d021.exceptionRequest')::uuid,
 'exception',null,current_setting('d021.exception')::jsonb),current_setting('d021.exceptionResult')::jsonb,'Corrected exception key creates once and replays its ID');
select is((public.get_onboarding_readiness(current_setting('d021.business')::uuid)->>'configurationReady')::boolean,true,'Temporary closure does not erase structural setup');
select is(public.get_owner_business(current_setting('d021.business')::uuid)->>'status','draft','Readiness never publishes a draft');
select lives_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,gen_random_uuid(),'exception',null,
 current_setting('d021.exception')::jsonb||jsonb_build_object('kind','staff','targetId',current_setting('d021.staffResult')::jsonb->>'id','reason','Fictional time off'))$q$,'Individual time off uses canonical exception rules');
select is((public.get_onboarding_readiness(current_setting('d021.business')::uuid)->>'configurationReady')::boolean,true,'Staff time off does not erase structural setup');
select lives_ok($q$select public.replace_weekly_hours(current_setting('d021.business')::uuid,current_setting('d021.location')::uuid,(current_setting('d021.staffResult')::jsonb->>'id')::uuid,
 '[{"weekday":1,"start":"09:00","end":"09:30"}]')$q$,'Shorter staff interval can be stored canonically');
select is((public.get_onboarding_readiness(current_setting('d021.business')::uuid)->>'configurationReady')::boolean,false,'Duration plus before/after buffers require sufficient continuous working time');
select lives_ok($q$select public.replace_weekly_hours(current_setting('d021.business')::uuid,current_setting('d021.location')::uuid,(current_setting('d021.staffResult')::jsonb->>'id')::uuid,
 '[{"weekday":1,"start":"09:00","end":"12:00"},{"weekday":1,"start":"15:00","end":"18:00"}]')$q$,'Restored split shifts restore sufficient booking coverage');
select throws_ok($q$select public.save_onboarding_operation(gen_random_uuid(),current_setting('d021.actor')::uuid,gen_random_uuid(),'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Forged business ID rejected');
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,gen_random_uuid(),'service',gen_random_uuid(),current_setting('d021.definition')::jsonb)$q$,'22023',null,'Unknown or foreign service entity cannot be edited');
reset role;
select is((select count(*)::integer from public.location_hours where business_id=current_setting('d021.business')::uuid),2,'Two daily location intervals retained');
select is((select count(*)::integer from public.staff_hours where business_id=current_setting('d021.business')::uuid),2,'Two individual staff intervals retained');
select is((select count(*)::integer from public.closures where business_id=current_setting('d021.business')::uuid),1,'Exactly one closure after replay');
select is((select duration_minutes+buffer_before_minutes+buffer_after_minutes from public.services where id=(current_setting('d021.result')::jsonb->>'id')::uuid),45,'Canonical service duration and buffers preserved');
select ok(private.booking_inventory(current_setting('d021.business')::uuid,current_setting('d021.location')::uuid,(current_setting('d021.result')::jsonb->>'id')::uuid,(current_setting('d021.staffResult')::jsonb->>'id')::uuid,false),'Onboarding relationships form a canonical eligible draft offer');
select ok(not private.booking_inventory(current_setting('d021.business')::uuid,current_setting('d021.location')::uuid,(current_setting('d021.result')::jsonb->>'id')::uuid,(current_setting('d021.staffResult')::jsonb->>'id')::uuid,true),'Draft remains ineligible for public discovery');

-- No fresh session claim is needed for the administrator-only SQL role harness;
-- explicit missing session IDs still prove the live-session rejection boundary.
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('d021.actor'),'role','authenticated','session_id',gen_random_uuid())::text,true);
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Unknown or revoked session cannot replay a receipt');
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('d021.actor'),'role','authenticated')::text,true);
update auth.users set email_confirmed_at=null where id=current_setting('d021.actor')::uuid;
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Unconfirmed account cannot replay');
reset role;
update auth.users set email_confirmed_at=clock_timestamp() where id=current_setting('d021.actor')::uuid;
insert into public.business_members(business_id,user_id,role) values(current_setting('d021.business')::uuid,current_setting('d021.other')::uuid,'staff');
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('d021.other'),'role','authenticated','user_metadata',jsonb_build_object('role','owner','onboarding_intent','professional'))::text,true);
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.other')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Staff metadata cannot elevate to owner');
select throws_ok($q$select public.get_onboarding_readiness(current_setting('d021.business')::uuid)$q$,'42501',null,'Staff cannot read the owner setup projection');
reset role;
update public.business_members set role='manager' where business_id=current_setting('d021.business')::uuid and user_id=current_setting('d021.other')::uuid;
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.other')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Manager retains existing operations but cannot use owner-only onboarding wrapper');
reset role;
delete from public.business_members where business_id=current_setting('d021.business')::uuid and user_id=current_setting('d021.other')::uuid;

-- Live authorization must run even for a known, previously successful key.
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('d021.other'),'role','authenticated')::text,true);
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.other')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Nonmember cannot replay another business request');
reset role;
update public.business_members set status='inactive' where business_id=current_setting('d021.business')::uuid and user_id=current_setting('d021.actor')::uuid;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('d021.actor'),'role','authenticated')::text,true);
set local role authenticated;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Revoked owner cannot replay a receipt');
reset role;
set local role anon;
select throws_ok($q$select public.save_onboarding_operation(current_setting('d021.business')::uuid,current_setting('d021.actor')::uuid,
 current_setting('d021.request')::uuid,'service',null,current_setting('d021.definition')::jsonb)$q$,'42501',null,'Anonymous mutation denied');
reset role;
select finish();
rollback;
