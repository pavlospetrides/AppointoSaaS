-- PROPOSAL ONLY: manual installation requires founder confirmation.
-- Prerequisites: installed professional-photo and extended-hours objects.
-- Install AFTER onboarding-optional-description.sql. Never replay old migrations.
begin;

create table private.business_profile_changes (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 revision uuid not null default gen_random_uuid(),
 profile jsonb not null check (jsonb_typeof(profile)='object'),
 actor_id uuid not null references public.profiles(id) on delete cascade,
 updated_at timestamptz not null default clock_timestamp()
);
alter table private.business_profile_changes enable row level security;
revoke all on private.business_profile_changes from public,anon,authenticated,service_role;

-- Only an existing live owner can stage changes. Publication and verification
-- remain admin-controlled. Business-first locks serialize editing and review.
create function private.require_profile_owner(target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.businesses where id=target and active and status in ('draft','published') for update;
 if not found or not private.has_business_role(target,array['owner']) then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
end;
$$;
revoke all on function private.require_profile_owner(uuid) from public,anon,authenticated,service_role;

-- Existing validation/application helpers are inserted below. They are private
-- and have no client/service-role EXECUTE grant.
CREATE OR REPLACE FUNCTION private.validate_business_profile(profile jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare loc jsonb;location_id uuid; v_latitude numeric;v_longitude numeric;
begin

 if profile is null or jsonb_typeof(profile)<>'object' or not(profile ?& array['name','slug','description','categoryId','phone','email','website','location'])
   or exists(select 1 from jsonb_object_keys(profile) k where k not in ('name','slug','description','categoryId','phone','email','website','location'))
   or exists(select 1 from jsonb_each(profile) e where e.key<>'location' and jsonb_typeof(e.value)<>'string')
   or length(btrim(profile->>'name')) not between 1 and 160 or length(profile->>'slug') not between 3 and 80
   or profile->>'slug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(profile->>'description')>4000
   or profile->>'categoryId' !~ '^[0-9a-f-]{36}$'
   or length(profile->>'phone')>40 or ((profile->>'phone')<>'' and (profile->>'phone') !~ '^\+?[0-9 ()-]{6,40}$')
   or length(profile->>'email')>254 or ((profile->>'email')<>'' and (profile->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
   or length(profile->>'website')>500 or ((profile->>'website')<>'' and ((profile->>'website') !~ '^https?://[^[:space:]/@]+([/:?#][^[:space:]]*)?$' or (profile->>'website') ~ '^https?://[^/]*@'))
 then raise exception 'VALIDATION' using errcode='22023';end if;
 if not exists(select 1 from public.categories c where c.id=(profile->>'categoryId')::uuid) then raise exception 'VALIDATION' using errcode='22023';end if;
 loc:=profile->'location';
 if loc<>'null'::jsonb then
   if jsonb_typeof(loc)<>'object' or not(loc ?& array['address','city','district','latitude','longitude','timezone'])
     or exists(select 1 from jsonb_object_keys(loc) k where k not in ('address','city','district','latitude','longitude','timezone'))
     or exists(select 1 from jsonb_each(loc) e where e.key in ('address','city','district','timezone') and jsonb_typeof(e.value)<>'string')
     or length(btrim(loc->>'address')) not between 1 and 300 or length(btrim(loc->>'city')) not between 1 and 100
     or length(btrim(loc->>'district')) not between 1 and 100 or loc->>'timezone'<>'Europe/Nicosia'
     or jsonb_typeof(loc->'latitude') not in ('number','null') or jsonb_typeof(loc->'longitude') not in ('number','null')
     or ((loc->>'latitude') is null)<>((loc->>'longitude') is null)
   then raise exception 'VALIDATION' using errcode='22023';end if;
   v_latitude:=(loc->>'latitude')::numeric;v_longitude:=(loc->>'longitude')::numeric;
   if v_latitude not between -90 and 90 or v_longitude not between -180 and 180 then raise exception 'VALIDATION' using errcode='22023';end if;
 end if;
end;
$function$;
revoke all on function private.validate_business_profile(jsonb) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION private.apply_business_profile(business uuid, profile jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare loc jsonb;location_id uuid; v_latitude numeric;v_longitude numeric;
begin
 -- Only guarded owner/review functions can execute this private helper.
 if profile is null or jsonb_typeof(profile)<>'object' or not(profile ?& array['name','slug','description','categoryId','phone','email','website','location'])
   or exists(select 1 from jsonb_object_keys(profile) k where k not in ('name','slug','description','categoryId','phone','email','website','location'))
   or exists(select 1 from jsonb_each(profile) e where e.key<>'location' and jsonb_typeof(e.value)<>'string')
   or length(btrim(profile->>'name')) not between 1 and 160 or length(profile->>'slug') not between 3 and 80
   or profile->>'slug' !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(profile->>'description')>4000
   or profile->>'categoryId' !~ '^[0-9a-f-]{36}$'
   or length(profile->>'phone')>40 or ((profile->>'phone')<>'' and (profile->>'phone') !~ '^\+?[0-9 ()-]{6,40}$')
   or length(profile->>'email')>254 or ((profile->>'email')<>'' and (profile->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
   or length(profile->>'website')>500 or ((profile->>'website')<>'' and ((profile->>'website') !~ '^https?://[^[:space:]/@]+([/:?#][^[:space:]]*)?$' or (profile->>'website') ~ '^https?://[^/]*@'))
 then raise exception 'VALIDATION' using errcode='22023';end if;
 if not exists(select 1 from public.categories c where c.id=(profile->>'categoryId')::uuid) then raise exception 'VALIDATION' using errcode='22023';end if;
 loc:=profile->'location';
 if loc<>'null'::jsonb then
   if jsonb_typeof(loc)<>'object' or not(loc ?& array['address','city','district','latitude','longitude','timezone'])
     or exists(select 1 from jsonb_object_keys(loc) k where k not in ('address','city','district','latitude','longitude','timezone'))
     or exists(select 1 from jsonb_each(loc) e where e.key in ('address','city','district','timezone') and jsonb_typeof(e.value)<>'string')
     or length(btrim(loc->>'address')) not between 1 and 300 or length(btrim(loc->>'city')) not between 1 and 100
     or length(btrim(loc->>'district')) not between 1 and 100 or loc->>'timezone'<>'Europe/Nicosia'
     or jsonb_typeof(loc->'latitude') not in ('number','null') or jsonb_typeof(loc->'longitude') not in ('number','null')
     or ((loc->>'latitude') is null)<>((loc->>'longitude') is null)
   then raise exception 'VALIDATION' using errcode='22023';end if;
   v_latitude:=(loc->>'latitude')::numeric;v_longitude:=(loc->>'longitude')::numeric;
   if v_latitude not between -90 and 90 or v_longitude not between -180 and 180 then raise exception 'VALIDATION' using errcode='22023';end if;
   select l.id into location_id from public.locations l where l.business_id=business order by l.created_at,l.id limit 1;
   if location_id is null then
     insert into public.locations(business_id,address,city,district,latitude,longitude) values(business,btrim(loc->>'address'),btrim(loc->>'city'),btrim(loc->>'district'),v_latitude,v_longitude);
   else
     update public.locations l set address=btrim(loc->>'address'),city=btrim(loc->>'city'),district=btrim(loc->>'district'),latitude=v_latitude,longitude=v_longitude,active=true where l.id=location_id and l.business_id=business;
   end if;
 end if;
 update public.businesses b set name=btrim(profile->>'name'),slug=profile->>'slug',description=profile->>'description',category_id=(profile->>'categoryId')::uuid,
   public_contact=jsonb_build_object('phone',btrim(profile->>'phone'),'email',profile->>'email','website',profile->>'website') where b.id=business;
 return private.business_projection(business,false);
end;
$function$;
revoke all on function private.apply_business_profile(uuid,jsonb) from public,anon,authenticated,service_role;


create or replace function public.get_owner_business(business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; change private.business_profile_changes; category public.categories;
begin
 if not private.has_business_role(business,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 result:=private.business_projection(business,false);
 if result is null then return null;end if;
 select * into change from private.business_profile_changes where business_id=business;
 if found then
  select * into category from public.categories where id=(change.profile->>'categoryId')::uuid;
  result:=result||jsonb_build_object('name',change.profile->>'name','slug',change.profile->>'slug',
   'description',change.profile->>'description','categoryId',category.id,'categorySlug',category.slug,
   'categoryName',jsonb_build_object('en',category.labels->>'en','el',category.labels->>'el'),
   'publicContact',jsonb_build_object('phone',change.profile->>'phone','email',change.profile->>'email','website',change.profile->>'website'),
   'location',case when change.profile->'location'='null'::jsonb then result->'location' else (result->'location')||(change.profile->'location') end,
   'pendingProfileRevision',change.revision);
 end if;
 -- For each single-photo slot the owner sees their pending replacement, while
 -- public projections continue to see the previously approved attachment.
 result:=result||jsonb_build_object('editingEnabled',true,'media',coalesce((
  select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.type,'staffId',m.staff_id,'approved',m.approved) order by m.sort_order,m.created_at,m.id)
  from public.business_media m where m.business_id=business
   and (m.staff_id is null or exists(select 1 from public.staff s where s.id=m.staff_id and s.business_id=business and s.active))
   and (m.type='gallery' or not m.approved or not exists(select 1 from public.business_media pending
    where pending.business_id=business and pending.type=m.type and pending.staff_id is not distinct from m.staff_id and not pending.approved))
 ),'[]'::jsonb));
 return result;
end;
$$;

create or replace function public.save_business_profile(business uuid,profile jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform private.require_profile_owner(business);
 perform private.validate_business_profile(profile);
 if (select status from public.businesses where id=business)='published' then
  -- Keep approved content, active locations, services, appointments and public
  -- status unchanged until an independent AAL2 admin reviews this revision.
  if profile->'location'='null'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
  insert into private.business_profile_changes(business_id,profile,actor_id)
   values(business,profile,auth.uid())
   on conflict(business_id) do update set profile=excluded.profile,actor_id=excluded.actor_id,revision=gen_random_uuid(),updated_at=clock_timestamp();
 else
  perform private.apply_business_profile(business,profile);
  delete from private.business_profile_changes where business_id=business;
 end if;
 return public.get_owner_business(business);
end;
$$;

-- Two independent uniqueness slots: one public approved attachment and one
-- pending replacement. Existing rows already satisfy these stronger keys.
drop index public.business_media_single_kind_idx;
create unique index business_media_single_kind_idx on public.business_media(business_id,type,approved) where type in ('logo','cover');
drop index public.business_media_professional_single_idx;
create unique index business_media_professional_single_idx on public.business_media(business_id,staff_id,approved) where type='professional';

CREATE OR REPLACE FUNCTION private.require_media_owner(target uuid, actor uuid, actor_session uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform 1 from public.businesses b where b.id=target and b.active and b.status in ('draft','published') for update;
 if not found or not exists(select 1 from public.business_members m join auth.users u on u.id=m.user_id join auth.sessions s on s.user_id=u.id
   where m.business_id=target and m.user_id=actor and m.role='owner' and m.status='active' and s.id=actor_session
   and not exists(select 1 from private.privacy_deletions d where d.user_id=actor)
   and (s.not_after is null or s.not_after>clock_timestamp()) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())) then raise exception 'FORBIDDEN' using errcode='42501';end if;
end;
$function$;
CREATE OR REPLACE FUNCTION public.commit_business_media(business uuid, actor uuid, actor_session uuid, media uuid, kind text, object_path text, mime_type text, byte_size integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare replaced jsonb;
begin
 perform private.require_media_owner(business,actor,actor_session);
 if media is null or kind is null or kind not in ('logo','cover','gallery') or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or not exists(select 1 from storage.objects o where o.bucket_id='business-media' and o.name=object_path)
   or not exists(select 1 from private.media_cleanup q where q.object_path=commit_business_media.object_path and q.business_id=business and q.available_after>clock_timestamp())
 then raise exception 'VALIDATION' using errcode='22023';end if;
 if kind='gallery' and (select count(*) from public.business_media m where m.business_id=business and m.type='gallery')>=20 then raise exception 'VALIDATION' using errcode='22023';end if;
 select coalesce(jsonb_agg(m.object_key),'[]'::jsonb) into replaced from public.business_media m where m.business_id=business and m.type=kind and not m.approved and kind in ('logo','cover');
 insert into private.media_cleanup(object_path,business_id) select m.object_key,business from public.business_media m where m.business_id=business and m.type=kind and not m.approved and kind in ('logo','cover') on conflict do nothing;
 delete from public.business_media m where m.business_id=business and m.type=kind and not m.approved and kind in ('logo','cover');
 insert into public.business_media(id,business_id,object_key,type,mime_type,byte_size) values(media,business,object_path,kind,mime_type,byte_size);
 delete from private.media_cleanup q where q.object_path=commit_business_media.object_path;
 return jsonb_build_object('replacedPaths',replaced);
end;
$function$;
CREATE OR REPLACE FUNCTION public.commit_professional_photo(business uuid, actor uuid, actor_session uuid, media uuid, professional uuid, object_path text, mime_type text, byte_size integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

declare replaced jsonb;

begin

 perform private.require_media_owner(business,actor,actor_session);

 if professional is null or not exists(select 1 from public.staff s where s.id=professional and s.business_id=business and s.active)

 then raise exception 'FORBIDDEN' using errcode='42501';end if;



 if media is null or byte_size is null or byte_size not between 1 and 5242880

   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')

   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))

   or not exists(select 1 from storage.objects o where o.bucket_id='business-media' and o.name=object_path)

   or not exists(select 1 from private.media_cleanup q where q.object_path=commit_professional_photo.object_path and q.business_id=business and q.available_after>now())

 then raise exception 'VALIDATION' using errcode='22023';end if;

 select coalesce(jsonb_agg(m.object_key),'[]'::jsonb) into replaced from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional and not m.approved;

 insert into private.media_cleanup(object_path,business_id) select m.object_key,business from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional on conflict do nothing;

 delete from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional and not m.approved;

 insert into public.business_media(id,business_id,object_key,type,mime_type,byte_size,staff_id) values(media,business,object_path,'professional',mime_type,byte_size,professional);

 delete from private.media_cleanup q where q.object_path=commit_professional_photo.object_path;

 return jsonb_build_object('replacedPaths',replaced);

end;

$function$;
CREATE OR REPLACE FUNCTION public.reserve_professional_photo_upload(business uuid, actor uuid, actor_session uuid, media uuid, professional uuid, object_path text, mime_type text, byte_size integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

begin

 perform private.require_media_owner(business,actor,actor_session);
 perform private.consume_abuse('media.upload',actor::text,20,3600);

 if professional is null or not exists(select 1 from public.staff s where s.id=professional and s.business_id=business and s.active)

 then raise exception 'FORBIDDEN' using errcode='42501';end if;



 if media is null or byte_size is null or byte_size not between 1 and 5242880

   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')

   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))

   or exists(select 1 from public.business_media m where m.object_key=object_path)

 then raise exception 'VALIDATION' using errcode='22023';end if;

 insert into private.media_cleanup(object_path,business_id,available_after) values(object_path,business,now()+interval '1 hour');

end;

$function$;


-- Review has its own existing-admin/AAL2 endpoint; membership in the reviewed
-- business is forbidden, including inactive membership, as in admin_console.
create function private.business_update_review(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid=auth.uid(); business uuid=(payload->>'businessId')::uuid;
 op text=payload->>'operation'; target uuid; pending private.business_profile_changes;
 media_row public.business_media; prior public.business_media; result jsonb; review_reason text=btrim(payload->>'reason');
begin
 perform private.require_admin((payload->>'expectedActorId')::uuid);
 perform private.consume_abuse('admin',actor::text,120,60);
 if op='changes' then
  perform private.check_operation_json(payload,array['operation','expectedActorId','businessId'],array['operation','expectedActorId','businessId']);
 else
  perform private.check_operation_json(payload,array['operation','expectedActorId','businessId','id','action','reason','requestId'],array['operation','expectedActorId','businessId','id','action','reason','requestId']);
 end if;
 perform 1 from public.businesses where id=business for update;
 if not found then raise exception 'NOT_FOUND';end if;
 perform private.require_admin(actor);
 if exists(select 1 from public.business_members where business_id=business and user_id=actor) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if op='changes' then
  return jsonb_build_object('profile',(select jsonb_build_object('id',revision,'profile',profile) from private.business_profile_changes where business_id=business),
   'media',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',type,'staffId',staff_id,'approved',approved) order by created_at,id) from public.business_media candidate where business_id=business and (candidate.staff_id is null or exists(select 1 from public.staff s where s.id=candidate.staff_id and s.business_id=business and s.active))),'[]'::jsonb));
 end if;
 if op not in ('profileDecision','mediaDecision') or payload->>'action' not in ('approve','reject') or review_reason is null or length(review_reason) not between 1 and 500 then raise exception 'VALIDATION';end if;
 target:=(payload->>'id')::uuid;
 -- Replays return the original decision only for the same actor/target/action.
 if exists(select 1 from private.admin_audit where request_id=(payload->>'requestId')::uuid) then
  if not exists(select 1 from private.admin_audit where request_id=(payload->>'requestId')::uuid and actor_id=actor and target_id=target and action=op||'.'||(payload->>'action') and admin_audit.reason=review_reason) then raise exception 'STALE_STATE';end if;
  return jsonb_build_object('accepted',true);
 end if;
 if (select status from public.businesses where id=business)<>'published' then raise exception 'STALE_STATE';end if;
 if op='profileDecision' then
  select * into pending from private.business_profile_changes where business_id=business and revision=target;
  if not found then raise exception 'STALE_STATE';end if;
  if payload->>'action'='approve' then
   perform private.apply_business_profile(business,pending.profile);
   if not private.profile_ready(business) then raise exception 'POLICY_VIOLATION';end if;
  end if;
  delete from private.business_profile_changes where business_id=business;
 else
  select * into media_row from public.business_media where id=target and business_id=business and not approved;
  if not found or (media_row.staff_id is not null and not exists(select 1 from public.staff where id=media_row.staff_id and business_id=business and active)) then raise exception 'STALE_STATE';end if;
  if payload->>'action'='approve' then
   for prior in select * from public.business_media where business_id=business and type=media_row.type and staff_id is not distinct from media_row.staff_id and approved and type<>'gallery' loop
    insert into private.media_cleanup(object_path,business_id) values(prior.object_key,business) on conflict do nothing;
    delete from public.business_media where id=prior.id;
   end loop;
   update public.business_media set approved=true where id=target;
  else
   insert into private.media_cleanup(object_path,business_id) values(media_row.object_key,business) on conflict do nothing;
   delete from public.business_media where id=target;
  end if;
 end if;
 perform private.require_admin(actor);
 insert into private.admin_audit(actor_id,action,target_id,previous_state,new_state,reason,request_id)
  values(actor,op||'.'||(payload->>'action'),target,jsonb_build_object('status','pending'),jsonb_build_object('status',payload->>'action'),review_reason,(payload->>'requestId')::uuid);
 return jsonb_build_object('accepted',true);
end;
$$;
revoke all on function private.business_update_review(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.business_update_review(jsonb) to authenticated;
create function public.business_update_review(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$select private.business_update_review(payload);$$;
revoke all on function public.business_update_review(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.business_update_review(jsonb) to authenticated;

-- Keep approval/read authority in the database even though the API uses a
-- server-only Storage client. Admin image reads require live AAL2 and no tenant conflict.
CREATE OR REPLACE FUNCTION public.get_business_media(media uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$

declare result jsonb;

begin

 select jsonb_build_object('objectPath',m.object_key,'mimeType',m.mime_type) into result from public.business_media m

 where m.id=media and (m.staff_id is null or exists(select 1 from public.staff s where s.id=m.staff_id and s.business_id=m.business_id and s.active)) and ((m.approved and private.public_eligible(m.business_id)) or private.has_business_role(m.business_id,array['owner']) or (private.admin_assured() and not exists(select 1 from public.business_members member where member.business_id=m.business_id and member.user_id=auth.uid())));

 return result;

end;

$function$;

-- Preserve archived approvals through withdrawal/suspension and safe republication.
CREATE OR REPLACE FUNCTION public.unpublish_business(business uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform 1 from public.businesses b where b.id=business and b.status='published' for update;
 if not found or not private.has_business_role(business,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 update public.businesses b set status='draft' where b.id=business;
 -- Existing approved content stays archived; public_eligible hides drafts.
 insert into private.publication_decisions(business_id,decision,actor,reason) values(business,'unpublish',(select auth.uid())::text,'Owner unpublish');
end;
$function$;
CREATE OR REPLACE FUNCTION private.decide_business_publication(business uuid, decision text, actor text, reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare current_status text;
begin
 if actor is null or length(btrim(actor)) not between 1 and 200 or reason is null or length(btrim(reason)) not between 1 and 2000 or decision is null or decision not in ('approve','reject','suspend','unpublish') then raise exception 'VALIDATION' using errcode='22023';end if;
 select b.status into current_status from public.businesses b where b.id=business for update;
 if current_status is null or (decision in ('approve','reject') and current_status<>'pending') or (decision='unpublish' and current_status<>'published') then raise exception 'POLICY_VIOLATION' using errcode='22023';end if;
 if decision='approve' and not private.profile_ready(business) then raise exception 'VALIDATION' using errcode='22023';end if;
 update public.businesses b set status=case decision when 'approve' then 'published' when 'suspend' then 'suspended' else 'draft' end where b.id=business;
 if decision='approve' then
  insert into private.media_cleanup(object_path,business_id)
   select old.object_key,business from public.business_media old where old.business_id=business and old.approved and old.type<>'gallery'
    and exists(select 1 from public.business_media pending where pending.business_id=business and not pending.approved and pending.type=old.type and pending.staff_id is not distinct from old.staff_id) on conflict do nothing;
  delete from public.business_media old where old.business_id=business and old.approved and old.type<>'gallery'
    and exists(select 1 from public.business_media pending where pending.business_id=business and not pending.approved and pending.type=old.type and pending.staff_id is not distinct from old.staff_id);
  update public.business_media set approved=true where business_id=business;
 end if;
 insert into private.publication_decisions(business_id,decision,actor,reason) values(business,decision,actor,reason);
end;
$function$;
CREATE OR REPLACE FUNCTION private.save_onboarding_operation(business uuid, expected_actor uuid, request_id uuid, operation text, entity_id uuid, definition jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 fingerprint text;
 previous private.onboarding_operation_receipts;
 result jsonb;
begin
 if actor is null or expected_actor is distinct from actor
    or not private.verified_actor() then
  raise exception 'FORBIDDEN' using errcode='42501';
 end if;
 if business is null or request_id is null or operation is null
    or operation not in ('service','staff','exception','settings')
    or definition is null or jsonb_typeof(definition)<>'object'
    or octet_length(definition::text)>32768
    or (operation='settings' and entity_id is not null) then
  raise exception 'VALIDATION' using errcode='22023';
 end if;

 -- Serializes same-business callers, including concurrent replays. The helper
 -- verifies the caller's active owner/manager membership before AND after waiting.
 perform private.lock_operations(business,array['owner','manager']);
 fingerprint := encode(extensions.digest(
  jsonb_build_object('operation',operation,'entityId',entity_id,'definition',definition)::text,
  'sha256'),'hex');
 select r.* into previous from private.onboarding_operation_receipts r
  where r.actor_id=actor and r.business_id=business
    and r.request_id=save_onboarding_operation.request_id;
 if found then
  if previous.request_hash<>fingerprint then
   raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';
  end if;
  return previous.response;
 end if;

 -- Call public canonical wrappers, retaining reservation validation, tenant
 -- relationships, identity-linking rules and the existing scheduling engine.
 case operation
 when 'service' then
  result := jsonb_build_object('id',public.save_operational_service(business,entity_id,definition));
 when 'staff' then
  result := jsonb_build_object('id',public.save_operational_staff(business,entity_id,definition));
 when 'exception' then
  result := jsonb_build_object('id',public.save_operational_exception(business,entity_id,definition));
 when 'settings' then
  result := jsonb_build_object('policyVersion',public.save_booking_settings(business,definition));
 end case;
 insert into private.onboarding_operation_receipts(actor_id,business_id,request_id,request_hash,response)
 values(actor,business,request_id,fingerprint,result);
 return result;
end;
$function$;
CREATE OR REPLACE FUNCTION private.save_onboarding_schedules(business uuid, expected_actor uuid, request_id uuid, definition jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

declare fingerprint text;previous private.onboarding_operation_receipts;target jsonb;result jsonb;place uuid;provider uuid;old_intervals jsonb;

begin

 if expected_actor is distinct from auth.uid() or not private.verified_actor() then raise exception 'FORBIDDEN' using errcode='42501';end if;

 perform private.lock_operations(business,array['owner','manager']);
 if not private.has_business_role(business,array['owner']) and jsonb_typeof(definition)='array' then
  if exists(select 1 from jsonb_array_elements(definition) t where t ? 'extendedHours') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 end if;

 if request_id is null or definition is null or jsonb_typeof(definition)<>'array' or jsonb_array_length(definition)<1 or jsonb_array_length(definition)>100 or octet_length(definition::text)>262144 then raise exception 'VALIDATION' using errcode='22023';end if;

 fingerprint=encode(extensions.digest(jsonb_build_object('operation','schedule-batch','definition',definition)::text,'sha256'),'hex');

 select r.* into previous from private.onboarding_operation_receipts r where r.actor_id=auth.uid() and r.business_id=business and r.request_id=save_onboarding_schedules.request_id;

 if found then if previous.request_hash<>fingerprint then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;return previous.response;end if;

 if (select count(distinct (value->>'locationId',value->>'staffId')) from jsonb_array_elements(definition))<>jsonb_array_length(definition) then raise exception 'DUPLICATE_SCHEDULE_TARGET' using errcode='22023';end if;

 for target in select value from jsonb_array_elements(definition) loop

  perform private.check_operation_json(target,array['locationId','staffId','intervals'],array['locationId','staffId','intervals','extendedHours']);

  if jsonb_typeof(target->'locationId') is distinct from 'string' or jsonb_typeof(target->'staffId') not in ('string','null') or jsonb_typeof(target->'intervals') is distinct from 'array' then raise exception 'VALIDATION' using errcode='22023';end if;

  place=(target->>'locationId')::uuid;provider=(target->>'staffId')::uuid;

  if target?'extendedHours' and (provider is null or jsonb_typeof(target->'extendedHours') is distinct from 'string' or target->>'extendedHours' not in ('bookable','schedule-only','revoke')) then raise exception 'VALIDATION' using errcode='22023';end if;

  old_intervals=private.staff_schedule_intervals(business,place,provider);

  if target->>'extendedHours'='revoke' and not private.schedule_is_authorized(business,place,provider) then raise exception 'AUTHORIZATION_NOT_FOUND' using errcode='22023';end if;

  perform private.replace_weekly_hours_unchecked(business,place,provider,target->'intervals');

  if target?'extendedHours' then

   if target->>'extendedHours'='revoke' and old_intervals<>private.staff_schedule_intervals(business,place,provider) then raise exception 'REVOKE_REQUIRES_SAVED_SCHEDULE' using errcode='22023';end if;

   insert into private.staff_schedule_authorizations(business_id,location_id,staff_id,intervals,mode,authorized_by)

   values(business,place,provider,private.staff_schedule_intervals(business,place,provider),target->>'extendedHours',auth.uid());

  end if;

 end loop;

 perform private.validate_schedule_authorizations(business);

 perform private.validate_booking_reservations(business);

 result=jsonb_build_object('saved',jsonb_array_length(definition));

 insert into private.onboarding_operation_receipts(actor_id,business_id,request_id,request_hash,response) values(auth.uid(),business,request_id,fingerprint,result);

 return result;

end;$function$;

commit;
