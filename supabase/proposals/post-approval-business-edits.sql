-- PROPOSAL ONLY. DO NOT APPLY without separate authorization.
-- Inspected project: pdraombytacqqseueuvf. Install only after the installed
-- professional-photo and published-business-updates capability. One-time transition.
-- Preserve initial publication/verification, suspension, reports, RLS and all ACLs.
begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
-- Fail closed if any inspected function changed; never overwrite unknown code.
do $preflight$
begin

 if md5(pg_get_functiondef('public.save_business_profile(uuid,jsonb)'::regprocedure))<>'0901335f21dd2da34cb259feeb560d8f' then raise exception 'INSPECTED_FUNCTION_CHANGED: save_business_profile';end if;

 if md5(pg_get_functiondef('public.commit_business_media(uuid,uuid,uuid,uuid,text,text,text,integer)'::regprocedure))<>'b9c5d631274549ef4af008631f4f2440' then raise exception 'INSPECTED_FUNCTION_CHANGED: commit_business_media';end if;

 if md5(pg_get_functiondef('public.commit_professional_photo(uuid,uuid,uuid,uuid,uuid,text,text,integer)'::regprocedure))<>'90c8cf5509bf906f01626fd53fe808ee' then raise exception 'INSPECTED_FUNCTION_CHANGED: commit_professional_photo';end if;

 if md5(pg_get_functiondef('public.get_owner_business(uuid)'::regprocedure))<>'02ace02f6623c33f24ae4b7192a3a1c9' then raise exception 'INSPECTED_FUNCTION_CHANGED: get_owner_business';end if;

end;
$preflight$;

CREATE OR REPLACE FUNCTION public.save_business_profile(business uuid, profile jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform private.require_profile_owner(business);
 perform private.validate_business_profile(profile);
 if (select status from public.businesses where id=business)='published' and profile->'location'='null'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 if (select status from public.businesses where id=business)='published' and not exists(select 1 from private.publication_decisions d where d.business_id=business and d.decision='approve') then
  -- Legacy/unapproved publication retains its existing review gate.
  insert into private.business_profile_changes(business_id,profile,actor_id)
   values(business,profile,auth.uid())
   on conflict(business_id) do update set profile=excluded.profile,actor_id=excluded.actor_id,revision=gen_random_uuid(),updated_at=clock_timestamp();
 else
  perform private.apply_business_profile(business,profile);
  delete from private.business_profile_changes where business_id=business;
 end if;
 return public.get_owner_business(business);
end;
$function$;

CREATE OR REPLACE FUNCTION public.commit_business_media(business uuid, actor uuid, actor_session uuid, media uuid, kind text, object_path text, mime_type text, byte_size integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare replaced jsonb; publish_now boolean;
begin
 perform private.require_media_owner(business,actor,actor_session);
 publish_now:=exists(select 1 from private.publication_decisions d where d.business_id=business and d.decision='approve');
 if media is null or kind is null or kind not in ('logo','cover','gallery') or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or not exists(select 1 from storage.objects o where o.bucket_id='business-media' and o.name=object_path)
   or not exists(select 1 from private.media_cleanup q where q.object_path=commit_business_media.object_path and q.business_id=business and q.available_after>clock_timestamp())
 then raise exception 'VALIDATION' using errcode='22023';end if;
 if kind='gallery' and (select count(*) from public.business_media m where m.business_id=business and m.type='gallery')>=20 then raise exception 'VALIDATION' using errcode='22023';end if;
 select coalesce(jsonb_agg(m.object_key),'[]'::jsonb) into replaced from public.business_media m where m.business_id=business and m.type=kind and (publish_now or not m.approved) and kind in ('logo','cover');
 insert into private.media_cleanup(object_path,business_id) select m.object_key,business from public.business_media m where m.business_id=business and m.type=kind and (publish_now or not m.approved) and kind in ('logo','cover') on conflict do nothing;
 delete from public.business_media m where m.business_id=business and m.type=kind and (publish_now or not m.approved) and kind in ('logo','cover');
 insert into public.business_media(id,business_id,object_key,type,mime_type,byte_size,approved) values(media,business,object_path,kind,mime_type,byte_size,publish_now);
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
declare replaced jsonb; publish_now boolean;
begin
 perform private.require_media_owner(business,actor,actor_session);
 publish_now:=exists(select 1 from private.publication_decisions d where d.business_id=business and d.decision='approve');
 if professional is null or not exists(select 1 from public.staff s where s.id=professional and s.business_id=business and s.active)
 then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if media is null or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or not exists(select 1 from storage.objects o where o.bucket_id='business-media' and o.name=object_path)
   or not exists(select 1 from private.media_cleanup q where q.object_path=commit_professional_photo.object_path and q.business_id=business and q.available_after>now())
 then raise exception 'VALIDATION' using errcode='22023';end if;
 select coalesce(jsonb_agg(m.object_key),'[]'::jsonb) into replaced from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional and (publish_now or not m.approved);
 insert into private.media_cleanup(object_path,business_id) select m.object_key,business from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional and (publish_now or not m.approved) on conflict do nothing;
 delete from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional and (publish_now or not m.approved);
 insert into public.business_media(id,business_id,object_key,type,mime_type,byte_size,staff_id,approved) values(media,business,object_path,'professional',mime_type,byte_size,professional,publish_now);
 delete from private.media_cleanup q where q.object_path=commit_professional_photo.object_path;
 return jsonb_build_object('replacedPaths',replaced);
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_owner_business(business uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 return result||jsonb_build_object('postApprovalEditsEnabled',exists(
  select 1 from public.businesses b where b.id=business and b.active and b.status in ('draft','published') and exists(select 1 from private.publication_decisions d where d.business_id=business and d.decision='approve')));
end;
$function$;

-- Release only previously committed, still-stored media of active businesses
-- with an actual recorded initial approval. Draft/pending initial submissions,
-- suspended/inactive businesses and deleted/rejected objects remain untouched.
-- Existing profile drafts stay intact; the owner's next validated Save applies
-- them immediately and clears the old revision, without a second admin review.
do $transition$
declare target uuid;
begin
 for target in select b.id from public.businesses b
  where b.active and b.status in ('draft','published')
   and exists(select 1 from private.publication_decisions d where d.business_id=b.id and d.decision='approve')
  order by b.id for update of b
 loop
  insert into private.media_cleanup(object_path,business_id)
   select old.object_key,target from public.business_media old
   where old.business_id=target and old.approved and old.type in ('logo','cover','professional')
    and exists(select 1 from public.business_media pending
     join storage.objects o on o.bucket_id='business-media' and o.name=pending.object_key
     where pending.business_id=target and not pending.approved and pending.type=old.type
      and pending.staff_id is not distinct from old.staff_id)
   on conflict do nothing;
  delete from public.business_media old
   where old.business_id=target and old.approved and old.type in ('logo','cover','professional')
    and exists(select 1 from public.business_media pending
     join storage.objects o on o.bucket_id='business-media' and o.name=pending.object_key
     where pending.business_id=target and not pending.approved and pending.type=old.type
      and pending.staff_id is not distinct from old.staff_id);
  update public.business_media m set approved=true
   where m.business_id=target and not m.approved
    and exists(select 1 from storage.objects o where o.bucket_id='business-media' and o.name=m.object_key);
 end loop;
end;
$transition$;
-- CREATE OR REPLACE preserves the existing function ACLs. No grants, policies,
-- Storage bucket changes, initial publication decisions or verification updates.
commit;
