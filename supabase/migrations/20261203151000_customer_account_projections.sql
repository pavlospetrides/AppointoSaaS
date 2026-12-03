begin;
-- Preserve the existing profile projection and add honest public aggregate metadata.
alter function private.business_projection(uuid,boolean) rename to business_projection_before_reviews;
create function private.business_projection(target uuid,approved_only boolean) returns jsonb language sql stable security definer set search_path='' as $$
 select private.business_projection_before_reviews(target,approved_only)||jsonb_build_object('reviewCount',a.total,'averageRating',a.average)
 from (select count(*)::integer total,round(avg(r.rating),2) average from public.reviews r where r.business_id=target and private.visible_review(r) and private.public_eligible(target)) a;
$$;
revoke all on function private.business_projection(uuid,boolean),private.business_projection_before_reviews(uuid,boolean) from public,anon,authenticated,service_role;
do $migration$ declare definition text; begin
 definition:=pg_get_functiondef('private.customer_account(jsonb)'::regprocedure);
 if strpos(definition,'if op=''favorites'' then')=0 then raise exception 'Account baseline mismatch';end if;
 definition:=replace(definition,'if op=''favorites'' then',$code$
 if op='favoriteStatus' then
  return jsonb_build_object('saved',exists(select 1 from public.favorites where user_id=actor and business_id=(payload->>'businessId')::uuid));
 elsif op='moderationReviews' then
  if not private.is_platform_admin() then raise exception 'FORBIDDEN' using errcode='42501';end if;
  select coalesce(jsonb_agg(private.review_projection(r)||jsonb_build_object('status',r.status) order by r.created_at desc,r.id desc),'[]') into result
  from (select * from public.reviews where not private.has_business_role(business_id,array['owner','manager','staff']) order by created_at desc,id desc limit lim offset off) r;
  return jsonb_build_object('reviews',result,'nextOffset',case when exists(select 1 from public.reviews where not private.has_business_role(business_id,array['owner','manager','staff']) offset off+lim) then off+lim else null end);
 elsif op='favorites' then
 $code$);
 execute definition;
end $migration$;
commit;
