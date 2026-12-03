begin;
create trigger review_audit_append_only before update or delete on private.review_moderation_events for each row execute function private.append_only_booking();
create function private.guard_review() returns trigger language plpgsql security definer set search_path='' as $$
declare ap public.appointments;
begin
 if tg_op='INSERT' then
  select * into ap from public.appointments where id=new.appointment_id for update;
  if not found or ap.status<>'completed' or ap.source='manual' or ap.customer_user_id is null then raise exception 'FORBIDDEN' using errcode='42501';end if;
  new.business_id:=ap.business_id;new.customer_user_id:=ap.customer_user_id;
 elsif (to_jsonb(new)-array['response','response_by','response_at','status']) is distinct from (to_jsonb(old)-array['response','response_by','response_at','status']) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_review() from public,anon,authenticated,service_role;
create trigger review_integrity before insert or update on public.reviews for each row execute function private.guard_review();
-- Historical tenant affiliation also disqualifies an admin from moderating that tenant.
do $migration$ declare definition text; begin
 definition:=pg_get_functiondef('private.customer_account(jsonb)'::regprocedure);
 definition:=replace(definition,'private.has_business_role(item.business_id,array[''owner'',''manager'',''staff''])','exists(select 1 from public.business_members m where m.business_id=item.business_id and m.user_id=actor)');
 definition:=replace(definition,'not private.has_business_role(business_id,array[''owner'',''manager'',''staff''])','not exists(select 1 from public.business_members m where m.business_id=reviews.business_id and m.user_id=actor)');
 definition:=replace(definition,$old$private.review_projection(r)||jsonb_build_object('status',r.status) order by r.created_at desc,r.id desc),'[]') into result
  from (select * from public.reviews where not exists$old$,$new$private.review_projection(r)||jsonb_build_object('status',r.status,'reportReasons',coalesce((select jsonb_agg(distinct rp.reason order by rp.reason) from public.review_reports rp where rp.review_id=r.id),'[]')) order by r.created_at desc,r.id desc),'[]') into result
  from (select * from public.reviews where not exists$new$);
 execute definition;
end $migration$;
commit;
