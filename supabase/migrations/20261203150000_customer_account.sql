-- Stage 1.1. Narrow RPC-only writes; clients never acquire table mutation grants.
begin;
create table public.favorites (
 user_id uuid not null references public.profiles(id) on delete cascade,
 business_id uuid not null references public.businesses(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,business_id)
);
create index favorites_business_idx on public.favorites(business_id);
create table public.reviews (
 id uuid primary key default gen_random_uuid(), appointment_id uuid not null unique references public.appointments(id),
 customer_user_id uuid not null references public.profiles(id), business_id uuid not null references public.businesses(id),
 rating integer not null check(rating between 1 and 5), body text not null default '' check(length(body)<=2000),
 status text not null default 'visible' check(status in ('visible','hidden','rejected','removed')),
 response text not null default '' check(length(response)<=2000), response_by uuid references public.profiles(id),
 response_at timestamptz, created_at timestamptz not null default clock_timestamp()
);
create index reviews_business_page_idx on public.reviews(business_id,created_at desc,id desc);
create index reviews_customer_idx on public.reviews(customer_user_id);
create index reviews_response_by_idx on public.reviews(response_by);
create table public.review_reports (
 id uuid primary key default gen_random_uuid(), review_id uuid not null references public.reviews(id),
 reporter_id uuid not null references public.profiles(id), reason text not null check(reason in ('abuse','spam','personal_information','other')),
 created_at timestamptz not null default now(), unique(review_id,reporter_id)
);
create index review_reports_reporter_idx on public.review_reports(reporter_id);
create table private.review_moderation_events (
 id uuid primary key default gen_random_uuid(), review_id uuid not null references public.reviews(id),
 actor_id uuid not null references public.profiles(id), old_status text not null, new_status text not null,
 reason text not null check(length(btrim(reason)) between 1 and 500), created_at timestamptz not null default clock_timestamp()
);
create index review_moderation_review_idx on private.review_moderation_events(review_id);
create index review_moderation_actor_idx on private.review_moderation_events(actor_id);
create table public.customer_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 retry_key uuid not null, kind text not null check(kind in ('support','data_access','export','deletion')),
 body text not null default '' check(length(body)<=2000), status text not null default 'received' check(status in ('received','processing','resolved','declined')),
 created_at timestamptz not null default now(), unique(user_id,retry_key)
);
do $$ declare t text; begin
 foreach t in array array['favorites','reviews','review_reports','customer_requests'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('alter table public.%I force row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;
alter table private.review_moderation_events enable row level security;
alter table private.review_moderation_events force row level security;
revoke all on private.review_moderation_events from public,anon,authenticated,service_role;

-- No public account identifiers, appointment references, names or contact data.
create function private.review_projection(r public.reviews) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',r.id,'rating',r.rating,'body',r.body,'createdAt',r.created_at,'verifiedAppointment',true,
 'response',nullif(r.response,''),'responseAt',r.response_at);
$$;
create function private.visible_review(r public.reviews) returns boolean language sql stable security invoker set search_path='' as $$
 select r.status='visible' and exists(select 1 from public.appointments a where a.id=r.appointment_id
 and a.customer_user_id=r.customer_user_id and a.business_id=r.business_id and a.status='completed' and a.source<>'manual');
$$;
create function private.public_reviews(target uuid,page_limit integer,page_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; total integer; average numeric;
begin
 if page_limit not between 1 and 20 or page_offset not between 0 and 10000 then raise exception 'VALIDATION';end if;
 if not coalesce(private.public_eligible(target),false) then return null;end if;
 select count(*)::integer,round(avg(r.rating),2) into total,average from public.reviews r where r.business_id=target and private.visible_review(r);
 select coalesce(jsonb_agg(private.review_projection(p) order by p.created_at desc,p.id desc),'[]') into result
 from (select r.* from public.reviews r where r.business_id=target and private.visible_review(r) order by r.created_at desc,r.id desc limit page_limit offset page_offset) p;
 return jsonb_build_object('average',average,'count',total,'reviews',result,'nextOffset',case when page_offset+page_limit<total then page_offset+page_limit else null end);
end $$;
create function public.get_public_reviews(business uuid,page_limit integer default 10,page_offset integer default 0) returns jsonb language sql stable security invoker set search_path='' as $$
 select private.public_reviews(business,page_limit,page_offset);
$$;

create function private.customer_account(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); op text:=payload->>'operation'; target uuid; item public.reviews; ap public.appointments;
 p public.profiles; request_row public.customer_requests; result jsonb; lim integer:=coalesce((payload->>'limit')::integer,20);
 off integer:=coalesce((payload->>'offset')::integer,0); value text; prefs jsonb;
begin
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 if payload->>'expectedActorId' is distinct from actor::text then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>12000 or lim not between 1 and 50 or off not between 0 and 10000 then raise exception 'VALIDATION';end if;
 if op='favorites' then
  select coalesce(jsonb_agg(jsonb_build_object('businessId',f.business_id,'business',case when private.public_eligible(f.business_id) then private.business_projection(f.business_id,true) else null end) order by f.created_at desc,f.business_id),'[]') into result
  from (select * from public.favorites where user_id=actor order by created_at desc,business_id limit lim offset off) f;
  return jsonb_build_object('favorites',result,'nextOffset',case when exists(select 1 from public.favorites where user_id=actor offset off+lim) then off+lim else null end);
 elsif op='favorite' then
  target:=(payload->>'businessId')::uuid;
  if jsonb_typeof(payload->'saved') is distinct from 'boolean' then raise exception 'VALIDATION';end if;
  if (payload->>'saved')::boolean then
   perform 1 from public.businesses where id=target for share;
   if not coalesce(private.public_eligible(target),false) then raise exception 'NOT_FOUND';end if;
   insert into public.favorites(user_id,business_id) values(actor,target) on conflict do nothing;
  else delete from public.favorites where user_id=actor and business_id=target;end if;
  return jsonb_build_object('accepted',true);
 elsif op='profile' then
  select * into p from public.profiles where id=actor;
  return jsonb_build_object('displayName',p.display_name,'locale',p.locale,'preferences',jsonb_build_object(
   'appearance',coalesce(p.preferences->>'appearance','system'),'city',coalesce(p.preferences->>'city',''),
   'emailNotifications',coalesce((p.preferences->>'emailNotifications')::boolean,false),'pushNotifications',coalesce((p.preferences->>'pushNotifications')::boolean,false)));
 elsif op='saveProfile' then
  value:=btrim(payload->>'displayName'); prefs:=payload->'preferences';
  if value is null or length(value) not between 1 and 120 or coalesce(payload->>'locale','') not in ('en','el')
   or jsonb_typeof(prefs) is distinct from 'object' or coalesce(prefs->>'appearance','') not in ('system','light','dark')
   or jsonb_typeof(prefs->'city') is distinct from 'string' or length(prefs->>'city')>100
   or jsonb_typeof(prefs->'emailNotifications') is distinct from 'boolean' or jsonb_typeof(prefs->'pushNotifications') is distinct from 'boolean'
   or (prefs-array['appearance','city','emailNotifications','pushNotifications'])<>'{}'::jsonb then raise exception 'VALIDATION';end if;
  update public.profiles set display_name=value,locale=payload->>'locale',preferences=preferences||prefs where id=actor;
  return jsonb_build_object('accepted',true);
 elsif op='reviewEligibility' then
  select * into ap from public.appointments where id=(payload->>'appointmentId')::uuid and customer_user_id=actor;
  if not found then raise exception 'NOT_FOUND';end if;
  select * into item from public.reviews where appointment_id=ap.id;
  return jsonb_build_object('eligible',ap.status='completed' and ap.source<>'manual' and item.id is null,
   'review',case when item.id is null then null else private.review_projection(item)||jsonb_build_object('status',item.status) end);
 elsif op='review' then
  -- The appointment lock serializes eligibility with lifecycle writes and duplicate submissions.
  select * into ap from public.appointments where id=(payload->>'appointmentId')::uuid for update;
  if not found or ap.customer_user_id is distinct from actor or ap.status<>'completed' or ap.source='manual' then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if jsonb_typeof(payload->'rating') is distinct from 'number' or (payload->>'rating') !~ '^[1-5]$' or jsonb_typeof(payload->'body') is distinct from 'string' or length(payload->>'body')>2000 then raise exception 'VALIDATION';end if;
  insert into public.reviews(appointment_id,customer_user_id,business_id,rating,body) values(ap.id,actor,ap.business_id,(payload->>'rating')::integer,payload->>'body');
  return jsonb_build_object('accepted',true);
 elsif op='businessReviews' then
  target:=(payload->>'businessId')::uuid;
  if not private.has_business_role(target,array['owner','manager']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  select coalesce(jsonb_agg(private.review_projection(r)||jsonb_build_object('status',r.status) order by r.created_at desc,r.id desc),'[]') into result
  from (select * from public.reviews where business_id=target order by created_at desc,id desc limit lim offset off) r;
  return jsonb_build_object('reviews',result,'nextOffset',case when exists(select 1 from public.reviews where business_id=target offset off+lim) then off+lim else null end);
 elsif op in ('respond','report','moderate') then
  select * into item from public.reviews where id=(payload->>'reviewId')::uuid for update;
  if not found then raise exception 'NOT_FOUND';end if;
  if op='respond' then
   if not private.has_business_role(item.business_id,array['owner','manager']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if jsonb_typeof(payload->'body') is distinct from 'string' or length(payload->>'body')>2000 then raise exception 'VALIDATION';end if;
   update public.reviews set response=payload->>'body',response_by=actor,response_at=clock_timestamp() where id=item.id;
  elsif op='report' then
   if not (item.customer_user_id=actor or private.has_business_role(item.business_id,array['owner','manager']) or (private.public_eligible(item.business_id) and private.visible_review(item))) then raise exception 'FORBIDDEN';end if;
   if coalesce(payload->>'reason','') not in ('abuse','spam','personal_information','other') then raise exception 'VALIDATION';end if;
   insert into public.review_reports(review_id,reporter_id,reason) values(item.id,actor,payload->>'reason') on conflict do nothing;
  else
   if not private.is_platform_admin() or private.has_business_role(item.business_id,array['owner','manager','staff']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
   if coalesce(payload->>'status','') not in ('visible','hidden','rejected','removed') or length(btrim(coalesce(payload->>'reason',''))) not between 1 and 500 then raise exception 'VALIDATION';end if;
   insert into private.review_moderation_events(review_id,actor_id,old_status,new_status,reason) values(item.id,actor,item.status,payload->>'status',payload->>'reason');
   update public.reviews set status=payload->>'status' where id=item.id;
  end if;
  return jsonb_build_object('accepted',true);
 elsif op='requests' then
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'status',r.status,'createdAt',r.created_at) order by r.created_at desc,r.id),'[]') into result
  from (select * from public.customer_requests where user_id=actor order by created_at desc,id limit lim offset off) r;
  return jsonb_build_object('requests',result,'nextOffset',case when exists(select 1 from public.customer_requests where user_id=actor offset off+lim) then off+lim else null end);
 elsif op='request' then
  if coalesce(payload->>'kind','') not in ('support','data_access','export','deletion') or jsonb_typeof(payload->'body') is distinct from 'string' or length(payload->>'body')>2000 or payload->>'retryKey' is null then raise exception 'VALIDATION';end if;
  insert into public.customer_requests(user_id,retry_key,kind,body) values(actor,(payload->>'retryKey')::uuid,payload->>'kind',payload->>'body') on conflict do nothing;
  select * into request_row from public.customer_requests where user_id=actor and retry_key=(payload->>'retryKey')::uuid;
  if request_row.kind<>payload->>'kind' or request_row.body<>payload->>'body' then raise exception 'IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('accepted',true);
 end if;
 raise exception 'VALIDATION';
end $$;
create function public.customer_account(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select private.customer_account(payload);$$;
revoke all on function private.review_projection(public.reviews),private.visible_review(public.reviews),private.public_reviews(uuid,integer,integer),private.customer_account(jsonb),public.customer_account(jsonb),public.get_public_reviews(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function private.public_reviews(uuid,integer,integer),public.get_public_reviews(uuid,integer,integer) to anon,authenticated;
grant usage on schema private to anon;
grant execute on function private.customer_account(jsonb),public.customer_account(jsonb) to authenticated;
commit;
