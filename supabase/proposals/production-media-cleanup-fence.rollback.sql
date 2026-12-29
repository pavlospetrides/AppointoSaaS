-- PROPOSAL ONLY. Stop all upload and cleanup workers first. Refuse an unsafe downgrade after any path was retired.
begin;
set local lock_timeout='3s';
do $guard$ begin
 if exists(select 1 from private.media_tombstones) then raise exception 'RETIRED_IDENTITIES_EXIST: keep fencing and roll forward';end if;
end $guard$;
CREATE OR REPLACE FUNCTION public.reserve_business_media_upload(business uuid, actor uuid, actor_session uuid, media uuid, kind text, object_path text, mime_type text, byte_size integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform private.require_media_owner(business,actor,actor_session); perform private.consume_abuse('media.upload',actor::text,20,3600);
 if media is null or kind is null or kind not in ('logo','cover','gallery') or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or exists(select 1 from public.business_media m where m.object_key=object_path)
 then raise exception 'VALIDATION' using errcode='22023';end if;
 insert into private.media_cleanup(object_path,business_id,available_after) values(object_path,business,clock_timestamp()+interval '1 hour');
end;
$function$
;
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



$function$
;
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

$function$
;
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

$function$
;
drop function public.claim_media_cleanup(integer);
drop function public.recover_business_media_upload(uuid,uuid,uuid,uuid,text,uuid,text,boolean);
drop function public.media_recovery_capability();
drop table private.media_tombstones;
commit;
