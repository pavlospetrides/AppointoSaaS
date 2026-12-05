begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();
-- Every fixture mutation below rolls back. Only pre-existing fictional fixture
-- identifiers are referenced; no customer/account deletion or auth API mutation.
create temp table security_clock_fixture(token text,session uuid,media uuid,path text);
insert into security_clock_fixture(token,session,media) values(encode(extensions.gen_random_bytes(32),'hex'),gen_random_uuid(),gen_random_uuid());
update security_clock_fixture set path='30000000-0000-4000-8000-000000000001/'||media::text||'.png';
grant select on security_clock_fixture to authenticated,service_role;
update public.businesses set status='draft' where id='30000000-0000-4000-8000-000000000001';
insert into auth.sessions(id,user_id,created_at,updated_at,not_after)
select session,'10000000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp(),clock_timestamp()+interval '1 hour' from security_clock_fixture;
insert into public.invitations(business_id,role,token_hash,invited_email,invited_by,created_at,expires_at)
select '30000000-0000-4000-8000-000000000001','staff',extensions.digest(token,'sha256'),'fictional-4@rantelio.invalid','10000000-0000-4000-8000-000000000001',clock_timestamp(),clock_timestamp()+interval '100 milliseconds' from security_clock_fixture;
select pg_sleep(0.15);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select throws_ok($$select public.redeem_business_invitation((select token from security_clock_fixture))$$,'22023','INVITATION_INVALID','Invitation expired after transaction began cannot be redeemed');
reset role;
select ok(not has_function_privilege('anon','public.redeem_business_invitation(text)','EXECUTE'),'Anonymous invitation redemption remains forbidden');
select ok(has_function_privilege('authenticated','public.redeem_business_invitation(text)','EXECUTE'),'Authenticated invitation API remains available');
select ok(not has_function_privilege('authenticated','public.reserve_business_media_upload(uuid,uuid,uuid,uuid,text,text,text,integer)','EXECUTE'),'Client cannot forge service media ownership');
select ok(not has_function_privilege('service_role','private.require_media_owner(uuid,uuid,uuid)','EXECUTE'),'Media authorization helper stays internal');
select ok(has_function_privilege('service_role','public.reserve_business_media_upload(uuid,uuid,uuid,uuid,text,text,text,integer)','EXECUTE'),'Trusted media reservation grant retained');

-- The reservation deadline must advance even inside an older transaction.
insert into storage.objects(bucket_id,name) select 'business-media',path from security_clock_fixture;
insert into private.media_cleanup(object_path,business_id,available_after)
select path,'30000000-0000-4000-8000-000000000001',clock_timestamp()+interval '100 milliseconds' from security_clock_fixture;
select pg_sleep(0.15);
set local role service_role;
select throws_ok($$select public.commit_business_media('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',(select session from security_clock_fixture),(select media from security_clock_fixture),'gallery',(select path from security_clock_fixture),'image/png',100)$$,'22023','VALIDATION','A reservation expired after transaction start cannot be committed');
reset role;
update auth.sessions set not_after=clock_timestamp()+interval '100 milliseconds' where id=(select session from security_clock_fixture);
select pg_sleep(0.15);
set local role service_role;
select throws_ok($$select public.reserve_business_media_upload('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',(select session from security_clock_fixture),(select media from security_clock_fixture),'gallery',(select path from security_clock_fixture),'image/png',100)$$,'42501','FORBIDDEN','A media session expired after transaction began is rejected');
reset role;
select * from finish();
rollback;
