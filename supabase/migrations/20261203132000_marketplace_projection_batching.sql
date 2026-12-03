begin;
-- Project full public profiles only AFTER grouping and the bounded page.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('public.search_marketplace(jsonb)'::regprocedure);
 if strpos(definition,'jsonb_build_object(''business'',private.business_projection(b.id,true),''service''')=0 then raise exception 'Marketplace baseline mismatch';end if;
 definition=replace(definition,'jsonb_build_object(''business'',private.business_projection(b.id,true),''service''',
 'jsonb_build_object(''businessId'',b.id,''service''');
 definition=replace(definition,'jsonb_agg(dto order by key) from page',
 'jsonb_agg((dto-''businessId'')||jsonb_build_object(''business'',private.business_projection((dto->>''businessId'')::uuid,true)) order by key) from page');
 execute definition;
end;$migration$;
create function public.list_marketplace_categories() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'slug',c.slug,'name',jsonb_build_object('en',c.labels->>'en','el',c.labels->>'el')) order by c.slug,c.id),'[]'::jsonb)
 from public.categories c where exists(select 1 from public.businesses b join public.locations l on l.business_id=b.id join public.services s on s.business_id=b.id and s.category_id=c.id where private.marketplace_match(b,l,s,'{}'));
$$;
revoke all on function public.list_marketplace_categories() from public,anon,authenticated,service_role;
grant execute on function public.list_marketplace_categories() to anon,authenticated;
commit;
