-- Execute only against the pinned synthetic development database. All fixtures/grants roll back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
grant usage on schema extensions to anon, authenticated;
select no_plan();

select is((select count(*) from pg_tables where schemaname = 'public' and tablename not in ('invitations','appointments','appointment_events','favorites','reviews','review_reports','customer_requests','notifications')),16::bigint,'All 16 foundation tables retained; only authorized Stage 0.3/0.7/1.1/1.4 additions');
select is((select count(*) from public.businesses where slug in ('fictional-cedar-studio','fictional-orbit-coaching')),2::bigint,'Two original unrelated synthetic businesses retained');
select is((select count(distinct user_id) from public.business_members where role = 'owner' and status = 'active' and business_id in ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002')),2::bigint,'Separate original active owners');
select is((select count(*) from public.profiles where preferences->>'synthetic' = 'true'),6::bigint,'Original six seed profiles retained');
select is((select count(*) from public.staff),4::bigint,'Multiple staff per business');
select is((select count(*) from public.services),4::bigint,'Multiple priced services per business');
select ok((select bool_and(email like '%@rantelio.invalid' and raw_app_meta_data->>'rantelio_stage_0_2_synthetic' = 'true' and exists(select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email')) from auth.users u where id in (select id from public.profiles where preferences->>'synthetic' = 'true')),'Supported Auth Admin fixtures have reserved emails, trusted synthetic markers and email identities');
select ok((select count(*) = 6 from public.profiles where preferences->>'synthetic' = 'true'),'Original profiles explicitly synthetic');
select ok((select bool_and(name like 'Fictional %' and (status = 'draft' or (id='30000000-0000-4000-8000-000000000001' and status='published' and verification_state='unverified'))) from public.businesses),'Only controlled fictional Stage 0.4 demo is published; no false verification');
select is((select count(distinct weekday) from public.location_hours),2::bigint,'Distinct recurring schedules');
select is((select labels->>'el' from public.categories where slug = 'hair'),'Μαλλιά','Greek seed labels preserved');
select ok((select bool_and(timezone = 'Europe/Nicosia') from public.locations),'Cyprus scheduling zone');
select is((select starts_at from public.closures limit 1),'2026-12-24T22:00:00Z'::timestamptz,'Local closure stored as UTC instant');
select ok((select bool_and(created_at = '2026-11-30T00:00:00Z'::timestamptz) from public.services),'Deterministic seed audit timestamps');

select ok(c.relrowsecurity and c.relforcerowsecurity,format('%I has enabled and forced RLS',c.relname))
from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r';
select ok(not has_table_privilege(r.role,c.oid,case when r.role = 'authenticated' then 'INSERT,DELETE,TRUNCATE,REFERENCES,TRIGGER' else 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER' end),format('%s has no table grants on %I',r.role,c.relname))
from pg_class c join pg_namespace n on n.oid = c.relnamespace
cross join (values ('anon'),('authenticated'),('service_role')) r(role)
where n.nspname = 'public' and c.relkind = 'r';
select ok(not has_schema_privilege('anon','public','CREATE') and not has_schema_privilege('authenticated','public','CREATE'),'Clients cannot create exposed tables/functions');
select ok(not has_table_privilege('authenticated','private.platform_admins','SELECT,INSERT,UPDATE,DELETE'),'Private platform roles are not a client API');
select ok((not p.prosecdef or p.proname = 'require_active_owner') and p.proconfig @> array['search_path=""'],format('%I has reviewed authority and empty search_path',p.proname))
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname in ('touch_row','require_active_owner');
select ok(not has_function_privilege('authenticated',p.oid,'EXECUTE'),format('%I has no client execution grant',p.proname))
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname in ('touch_row','require_active_owner');

select throws_ok($$insert into public.profiles(id,display_name) values ('ffffffff-ffff-4fff-8fff-ffffffffffff','Unknown user')$$,'23503',null,'Profiles require an Auth user');
select throws_ok($$insert into public.staff_services(business_id,staff_id,service_id) values ('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000003')$$,'23503',null,'Cannot assign a different tenant service');
select throws_ok($$insert into public.staff_locations(business_id,staff_id,location_id) values ('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002')$$,'23503',null,'Cannot assign staff to another tenant location');
select throws_ok($$insert into public.service_locations(business_id,service_id,location_id) values ('30000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002')$$,'23503',null,'Cannot assign service to another tenant location');
select throws_ok($$insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) values ('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002',3,'09:00','10:00')$$,'23503',null,'Working hours require a same-tenant staff-location assignment');
select throws_ok($$insert into public.business_members(business_id,user_id,role) values ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner')$$,'23505',null,'Duplicate memberships rejected');
select throws_ok($$update public.services set price_cents = -1$$,'23514',null,'Negative prices rejected');
select throws_ok($$update public.services set price_cents = 100000001$$,'23514',null,'Out-of-bounds prices rejected');
select throws_ok($$update public.services set duration_minutes = 0$$,'23514',null,'Zero duration rejected');
select throws_ok($$update public.services set duration_minutes = 721$$,'23514',null,'Out-of-bounds duration rejected');
select throws_ok($$update public.services set buffer_before_minutes = -1$$,'23514',null,'Negative buffers rejected');
select throws_ok($$update public.services set business_id = '30000000-0000-4000-8000-000000000002'$$,'23514',null,'Tenant identity is immutable');
select throws_ok($$update public.location_hours set local_end = local_start$$,'23514',null,'Empty schedule intervals rejected');
select throws_ok($$insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'11:00','13:00')$$,'23P01',null,'Overlapping location intervals rejected');
select lives_ok($$insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values ('30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'12:00','13:00')$$,'Adjacent half-open intervals accepted');
select throws_ok($$insert into public.staff_hours(business_id,staff_id,location_id,weekday,local_start,local_end) values ('30000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'11:00','13:00')$$,'23P01',null,'Overlapping staff intervals rejected');
select throws_ok($$update public.closures set ends_at = starts_at$$,'23514',null,'Invalid closure window rejected');
select throws_ok($$update public.staff_time_off set ends_at = starts_at$$,'23514',null,'Invalid time-off window rejected');
select throws_ok($$update public.booking_settings set slot_step_minutes = 7$$,'23514',null,'Invalid slot grid rejected');
select throws_ok($$insert into public.categories(slug,labels) values ('missing-label','{"en":"Only English"}')$$,'23514',null,'Both category translations required');
select throws_ok($$insert into public.business_media(business_id,object_key,type) values ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002/10000000-0000-4000-8000-000000000001.png','cover')$$,'23514',null,'Media metadata cannot reference another tenant prefix');
select throws_ok($$do $test$ begin update public.business_members set status = 'inactive' where business_id = '30000000-0000-4000-8000-000000000001' and role = 'owner'; set constraints all immediate; end $test$;$$,'23514',null,'Cannot remove the last active owner');
select throws_ok($$do $test$ begin insert into public.businesses(slug,name,category_id,created_by) values ('no-owner','Fictional orphan','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'); set constraints all immediate; end $test$;$$,'23514',null,'New businesses must acquire an owner before commit');

set local role anon;
select throws_ok('select * from public.profiles','42501',null,'Anonymous private read rejected');
select throws_ok('select * from public.services','42501',null,'No public inventory projection exposed yet');
select throws_ok($$insert into public.categories(slug,labels) values ('forged','{}')$$,'42501',null,'Anonymous mutation rejected');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","user_metadata":{"role":"owner","business_id":"30000000-0000-4000-8000-000000000002"}}',true);
select is((select count(*) from public.business_members where business_id = '30000000-0000-4000-8000-000000000002'),0::bigint,'Editable metadata cannot grant unrelated membership visibility');
select throws_ok($$update public.business_members set role = 'owner'$$,'42501',null,'Self-elevation rejected');
select throws_ok('select private.require_active_owner()','42501',null,'Private trigger helpers cannot be called by clients');
reset role;

-- Defense-in-depth: deliberately widen grants inside this rollback-only test.
-- RLS must still deny access even if a future grant is accidentally added.
grant select,insert,update,delete on all tables in schema public to anon, authenticated;
set local role anon;
select is((select count(*) from public.profiles),0::bigint,'RLS still hides private profiles after SELECT grant');
select throws_ok($$insert into public.categories(slug,labels) values ('forged','{"en":"x","el":"x"}')$$,'42501',null,'RLS still rejects anonymous writes after INSERT grant');
reset role;
set local role authenticated;
select is((select count(*) from public.businesses where id = '30000000-0000-4000-8000-000000000002'),0::bigint,'Forged owner metadata grants no unrelated tenant visibility');
select is((select count(*) from public.profiles),1::bigint,'Verified owner can access only its own profile');
select throws_ok($$insert into public.business_members(business_id,user_id,role) values ('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','owner')$$,'42501',null,'RLS blocks forged cross-tenant membership after grant');
reset role;

select ok((select not public and file_size_limit = 5242880 and allowed_mime_types = array['image/jpeg','image/png','image/webp'] from storage.buckets where id = 'business-media'),'Private image-only bucket, 5 MiB cap');
select ok((select count(*) = 2 and bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'storage' and c.relname in ('objects','buckets')),'Managed Storage tables have RLS enabled');
insert into storage.objects(bucket_id,name) values ('business-media','30000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000001.png');
grant select,insert,update,delete on storage.objects,storage.buckets to anon,authenticated;
create policy test_permissive_objects on storage.objects for all to anon,authenticated using (true) with check (true);
create policy test_permissive_buckets on storage.buckets for all to anon,authenticated using (true) with check (true);
set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'business-media'),0::bigint,'Anonymous cannot list/read private media despite permissive test policy');
select is((select count(*) from storage.buckets where id = 'business-media'),0::bigint,'Anonymous cannot manage private bucket');
reset role;
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'business-media'),0::bigint,'Authenticated owner cannot read draft media before upload authorization stage');
select throws_ok($$insert into storage.objects(bucket_id,name) values ('business-media','forged.png')$$,'42501',null,'Client uploads remain denied');
select is((select count(*) from storage.buckets where id = 'business-media'),0::bigint,'Client cannot manage bucket visibility');
reset role;
select * from finish();
rollback;
