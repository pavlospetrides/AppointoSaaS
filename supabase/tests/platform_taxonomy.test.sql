-- Run only after founder-approved migration application. Everything rolls back.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
grant usage on schema extensions to anon,authenticated;
select no_plan();

select is(jsonb_array_length(public.list_platform_categories()),15,'Thirteen platform categories and two distinct legacy categories');
select is((select array_agg(item->>'slug' order by ordinal) from jsonb_array_elements(public.list_platform_categories()) with ordinality as x(item,ordinal)),array['barbers','hair-salons','beauty','nails','massage','nutritionists','fitness','dental','physiotherapy','wellness','tutors','pets','other-services','hair','learning'],'Explicit stable display order');
select is((select id::text from public.categories where slug='hair'),'20000000-0000-4000-8000-000000000001','Original Hair identifier retained');
select is((select labels from public.categories where slug='hair'),'{"en":"Hair","el":"Μαλλιά"}'::jsonb,'Original Hair labels retained without narrowing');
select is((select id::text from public.categories where slug='fitness'),'20000000-0000-4000-8000-000000000002','Original Fitness identifier retained');
select is((select labels from public.categories where slug='fitness'),'{"en":"Fitness","el":"Άσκηση"}'::jsonb,'Original Fitness labels retained');
select is((select count(*) from private.platform_category_metadata m join public.categories c on c.id=m.category_id where m.legacy and c.slug in ('hair','learning')),2::bigint,'Legacy categories are separately selectable');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='private.platform_category_metadata'::regclass),'Metadata has forced RLS');
select ok(not has_table_privilege(r,'private.platform_category_metadata','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'),'No direct metadata grants for '||r) from unnest(array['anon','authenticated','service_role']) r;
select ok(not has_function_privilege('service_role','public.list_platform_categories()','execute'),'Service role is not given a new API');
select ok(not has_function_privilege('anon','private.marketplace_match(public.businesses,public.locations,public.services,jsonb)','execute'),'Private matcher stays inaccessible');
select ok(not exists(select 1 from jsonb_array_elements(public.list_platform_categories()) item cross join lateral jsonb_object_keys(item) k where k<>all(array['id','slug','name','displayOrder','icon','legacy'])),'Projection contains only public taxonomy metadata');
select ok(not exists(select 1 from jsonb_array_elements(public.list_platform_categories()) item left join public.categories c on c.id=(item->>'id')::uuid where c.id is null or c.slug<>item->>'slug' or c.labels<>item->'name'),'Every public category identifier and label comes from its actual FK target');
select is(private.marketplace_normalize('Κουρείο koureio barber'),'hair hair hair','Existing free-text barber aliases preserved');
select is(private.marketplace_normalize('Μαθήματα mathimata learning'),'learning learning learning','Existing learning aliases preserved');

set local role anon;
select lives_ok($$select public.list_platform_categories()$$,'Anonymous permanent taxonomy read');
select throws_ok($$select * from private.platform_category_metadata$$,'42501',null,'Anonymous cannot read private metadata table');
reset role;
set local role authenticated;
select lives_ok($$select public.list_platform_categories()$$,'Authenticated permanent taxonomy read');
select throws_ok($$insert into public.categories(slug,labels) values('unauthorized','{"en":"No","el":"Όχι"}')$$,'42501',null,'Clients cannot insert categories');
reset role;

-- Use only the original fictional published fixture, without inventing businesses.
-- Existing eligibility and service/staff/location relationships stay intact.
create temporary table taxonomy_offer as
select b.id business_id,l.id location_id,s.id service_id
from public.businesses b join public.locations l on l.business_id=b.id
join public.services s on s.business_id=b.id
where b.id='30000000-0000-4000-8000-000000000001'
and private.marketplace_match(b,l,s,'{"category":"hair"}') limit 1;
select is((select count(*) from taxonomy_offer),1::bigint,'Existing Hair inventory still matches its canonical category');
select ok(not private.marketplace_match(b,l,s,jsonb_build_object('category',tested.slug)),'Hair service does not bleed into '||tested.slug)
from taxonomy_offer o join public.businesses b on b.id=o.business_id join public.locations l on l.id=o.location_id join public.services s on s.id=o.service_id
cross join unnest(array['barbers','hair-salons','nutritionists','tutors','learning']) tested(slug);
select is(public.search_marketplace('{"category":"nutritionists"}')->>'state','no_businesses','Empty Nutritionists canonical marketplace query returns no unrelated inventory');
select is(public.search_marketplace('{"category":"barbers"}')->>'state','no_businesses','Empty Barbers canonical marketplace query does not alias to Hair');
select ok(private.marketplace_match(b,l,s,'{"category":"koureio"}'),'Noncanonical Greeklish category alias keeps legacy behavior')
from taxonomy_offer o join public.businesses b on b.id=o.business_id join public.locations l on l.id=o.location_id join public.services s on s.id=o.service_id;
select ok(not private.marketplace_match(b,jsonb_populate_record(l,'{"latitude":null,"longitude":null}'),s,'{"category":"hair","sort":"distance"}'),'Distance sorting excludes coordinate-free location composites')
from taxonomy_offer o join public.businesses b on b.id=o.business_id join public.locations l on l.id=o.location_id join public.services s on s.id=o.service_id;
select ok(private.marketplace_match(b,jsonb_populate_record(l,'{"latitude":null,"longitude":null}'),s,'{"category":"hair","sort":"relevance"}'),'Relevance keeps eligible coordinate-free location composites')
from taxonomy_offer o join public.businesses b on b.id=o.business_id join public.locations l on l.id=o.location_id join public.services s on s.id=o.service_id;

-- A read-only composite row copy exercises the new classification without
-- updating any existing business/service, even temporarily.
select ok(private.marketplace_match(b,l,jsonb_populate_record(s,jsonb_build_object('category_id',(select id from public.categories where slug='nutritionists'))),'{"category":"nutritionists"}'),'Nutritionists service composite matches its actual category')
from taxonomy_offer o join public.businesses b on b.id=o.business_id join public.locations l on l.id=o.location_id join public.services s on s.id=o.service_id;
select ok(not private.marketplace_match(b,l,jsonb_populate_record(s,jsonb_build_object('category_id',(select id from public.categories where slug='nutritionists'))),'{"category":"hair"}'),'Nutritionists service composite does not leak into Hair')
from taxonomy_offer o join public.businesses b on b.id=o.business_id join public.locations l on l.id=o.location_id join public.services s on s.id=o.service_id;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select lives_ok($$select public.begin_business_onboarding('Fictional taxonomy onboarding',(select id from public.categories where slug='nutritionists'))$$,'Existing onboarding accepts actual Nutritionists identifier');
reset role;
select ok(exists(select 1 from public.businesses b join public.categories c on c.id=b.category_id where b.created_by='10000000-0000-4000-8000-000000000003' and b.name='Fictional taxonomy onboarding' and c.slug='nutritionists' and b.status='draft'),'New onboarding draft stores the canonical FK without publishing inventory');
select * from finish();
rollback;
