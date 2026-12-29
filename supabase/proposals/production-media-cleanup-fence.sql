-- PROPOSAL ONLY: no automatic installation. Current inspected development baseline 2026-12-29.
-- Preserve approval policy, initial verification, tenant/session checks, quotas and Storage privacy.
-- All four original functions must still match. Application/worker adoption is a separate release gate.
begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
do $preflight$ begin
 if md5(pg_get_functiondef('public.reserve_business_media_upload(uuid, uuid, uuid, uuid, text, text, text, integer)'::regprocedure))<>'2f21688077ec020ac99d0887794e8e59' then raise exception 'INSPECTED_FUNCTION_CHANGED: reserve_business_media_upload';end if;
 if md5(pg_get_functiondef('public.reserve_professional_photo_upload(uuid, uuid, uuid, uuid, uuid, text, text, integer)'::regprocedure))<>'b165903c23ad55a74db3a2f3b70e9dba' then raise exception 'INSPECTED_FUNCTION_CHANGED: reserve_professional_photo_upload';end if;
 if md5(pg_get_functiondef('public.commit_business_media(uuid, uuid, uuid, uuid, text, text, text, integer)'::regprocedure))<>'7adae5db104f4624b6af9e836fc45c9f' then raise exception 'INSPECTED_FUNCTION_CHANGED: commit_business_media';end if;
 if md5(pg_get_functiondef('public.commit_professional_photo(uuid, uuid, uuid, uuid, uuid, text, text, integer)'::regprocedure))<>'b0d860b0e4c285fce51624c89e37f6c3' then raise exception 'INSPECTED_FUNCTION_CHANGED: commit_professional_photo';end if;
end $preflight$;

create table private.media_tombstones(
 object_path text primary key,
 business_id uuid not null references public.businesses(id) on delete cascade,
 media_id uuid not null,
 unique(business_id,media_id),
 retired_at timestamptz not null default clock_timestamp(),
 check (object_path ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.(jpg|png|webp)$')
);
alter table private.media_tombstones enable row level security;
revoke all on private.media_tombstones from public,anon,authenticated,service_role;
create index media_tombstones_business on private.media_tombstones(business_id);
CREATE OR REPLACE FUNCTION public.reserve_business_media_upload(business uuid, actor uuid, actor_session uuid, media uuid, kind text, object_path text, mime_type text, byte_size integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform private.require_media_owner(business,actor,actor_session);
 if exists(select 1 from private.media_tombstones t where t.business_id=business and t.media_id=media) then raise exception 'MEDIA_OPERATION_RETIRED' using errcode='PT409';end if;
 perform private.consume_abuse('media.upload',actor::text,20,3600);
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
 if exists(select 1 from private.media_tombstones t where t.business_id=business and t.media_id=media) then raise exception 'MEDIA_OPERATION_RETIRED' using errcode='PT409';end if;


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
 if exists(select 1 from private.media_tombstones t where t.business_id=business and t.media_id=media) then raise exception 'MEDIA_OPERATION_RETIRED' using errcode='PT409';end if;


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
 if exists(select 1 from private.media_tombstones t where t.business_id=business and t.media_id=media) then raise exception 'MEDIA_OPERATION_RETIRED' using errcode='PT409';end if;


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
-- Claim and permanently fence expired/replaced identities before any Storage delete.
-- Business-first lock order matches reserve/commit. Retried workers can only delete retired paths.
create function public.claim_media_cleanup(page_limit integer default 20)
returns jsonb language plpgsql security definer set search_path='' as $claim$
declare item record; paths jsonb:='[]'::jsonb;
begin
 if page_limit is null or page_limit not between 1 and 100 then raise exception 'VALIDATION' using errcode='22023';end if;
 -- Re-enqueue any late Storage write to a retired identity. Never delete Storage metadata in SQL.
 insert into private.media_cleanup(object_path,business_id,available_after)
 select o.name,t.business_id,clock_timestamp() from storage.objects o join private.media_tombstones t
  on o.bucket_id='business-media' and o.name like t.business_id::text||'/'||t.media_id::text||'.%'
 where not exists(select 1 from private.media_cleanup q where q.object_path=o.name)
  and not exists(select 1 from public.business_media m where m.object_key=o.name)
 limit page_limit on conflict do nothing;
 for item in select q.object_path,q.business_id from private.media_cleanup q
  where q.available_after<=clock_timestamp() order by q.created_at,q.object_path limit page_limit
 loop
  perform 1 from public.businesses b where b.id=item.business_id for update skip locked;
  if not found then continue;end if;
  if exists(select 1 from private.media_cleanup q where q.object_path=item.object_path and q.available_after<=clock_timestamp())
   and not exists(select 1 from public.business_media m where m.object_key=item.object_path) then
   insert into private.media_tombstones(object_path,business_id,media_id) values(item.object_path,item.business_id,split_part(split_part(item.object_path,'/',2),'.',1)::uuid) on conflict do nothing;
   paths:=paths||jsonb_build_array(item.object_path);
  end if;
 end loop;
 return paths;
end $claim$;
revoke all on function public.claim_media_cleanup(integer) from public,anon,authenticated;
grant execute on function public.claim_media_cleanup(integer) to service_role;
-- Existing read-only list and acknowledge RPCs remain unchanged. Production workers MUST use claim, never list.

create function public.media_recovery_capability() returns integer
 language sql stable security definer set search_path='' as $cap$ select 1; $cap$;
revoke all on function public.media_recovery_capability() from public,anon,authenticated;
grant execute on function public.media_recovery_capability() to service_role;

-- Positive retirement proof. Business lock serializes with every reservation/commit.
-- An active upload is retired only for an explicit replacement/cancel/missing-file request.
create function public.recover_business_media_upload(business uuid,actor uuid,actor_session uuid,media uuid,kind text,professional uuid,mime_type text,retire_active boolean default false)
 returns jsonb language plpgsql security definer set search_path='' as $recover$
declare object_path text; attached public.business_media;
begin
 perform private.require_media_owner(business,actor,actor_session);
 perform private.consume_abuse('media.recovery',actor::text,60,3600);
 if media is null or kind not in ('logo','cover','gallery','professional') or kind is null
  or mime_type not in ('image/jpeg','image/png','image/webp') or mime_type is null or retire_active is null
  or (kind='professional') is distinct from (professional is not null)
  or professional is not null and not exists(select 1 from public.staff s where s.id=professional and s.business_id=business and s.active)
 then raise exception 'VALIDATION' using errcode='22023';end if;
 select * into attached from public.business_media m where m.id=media and m.business_id=business;
 if found then
  if attached.type<>kind or attached.staff_id is distinct from professional then raise exception 'FORBIDDEN' using errcode='42501';end if;
  return jsonb_build_object('id',media,'state','committed');
 end if;
 if exists(select 1 from private.media_tombstones t where t.business_id=business and t.media_id=media) then return jsonb_build_object('id',media,'state','retired');end if;
 if not retire_active and exists(select 1 from private.media_cleanup q where q.business_id=business
  and q.object_path like business::text||'/'||media::text||'.%' and q.available_after>clock_timestamp()) then
  return jsonb_build_object('id',media,'state','active');
 end if;
 object_path:=business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end);
 insert into private.media_tombstones(object_path,business_id,media_id) values(object_path,business,media) on conflict do nothing;
 insert into private.media_cleanup(object_path,business_id,available_after) values(object_path,business,clock_timestamp()) on conflict do nothing;
 return jsonb_build_object('id',media,'state','retired');
end $recover$;
revoke all on function public.recover_business_media_upload(uuid,uuid,uuid,uuid,text,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.recover_business_media_upload(uuid,uuid,uuid,uuid,text,uuid,text,boolean) to service_role;
commit;
