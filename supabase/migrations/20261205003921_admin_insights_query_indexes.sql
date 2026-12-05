begin;
create index appointments_platform_start on public.appointments(starts_at,status);
create index reviews_moderation_page on public.reviews(created_at desc,id);
create index notifications_platform_created on public.notifications(created_at);
-- Bounded public listing/setup context for pending publication review. No tenant
-- membership identities, private bookings or customer contact fields are exposed.
do $$ declare d text; begin
 d=pg_get_functiondef('private.admin_console_core(jsonb)'::regprocedure);
 if strpos(d,'''active'',v.active,')=0 then raise exception 'Admin projection baseline mismatch';end if;
 d=replace(d,'''active'',v.active,',$code$'active',v.active,
 'contact',concat_ws(' · ',nullif(v.public_contact->>'phone',''),nullif(v.public_contact->>'email',''),nullif(v.public_contact->>'website','')),
 'locationsInfo',coalesce((select jsonb_agg(x.label order by x.id) from(select l.id,concat_ws(' · ',l.address,l.city,l.district,l.timezone) label from public.locations l where l.business_id=v.id and l.active order by l.id limit 20)x),'[]'),
 'servicesInfo',coalesce((select jsonb_agg(x.label order by x.id) from(select s.id,s.name||' · '||s.duration_minutes||' min · EUR '||to_char(s.price_cents::numeric/100,'FM999999990.00') label from public.services s where s.business_id=v.id and s.active order by s.id limit 20)x),'[]'),
 'staffInfo',coalesce((select jsonb_agg(x.public_name order by x.id) from(select s.id,s.public_name from public.staff s where s.business_id=v.id and s.active order by s.id limit 20)x),'[]'),
 $code$);
 execute d;
end $$;
commit;
