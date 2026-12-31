-- PROPOSAL ONLY: execute manually only after founder approval. Never replay prior migrations.
-- Does not insert/update/delete existing business records. Private Storage/RLS is unchanged.
begin;
alter table public.business_media add column staff_id uuid;
alter table public.business_media add constraint business_media_professional_tenant_fk
 foreign key (business_id,staff_id) references public.staff(business_id,id);
alter table public.business_media drop constraint business_media_type_check;
alter table public.business_media add constraint business_media_type_check check(type in ('logo','cover','gallery','professional'));
alter table public.business_media add constraint business_media_professional_association_check
 check ((type='professional' and staff_id is not null) or (type<>'professional' and staff_id is null));
create unique index business_media_professional_single_idx on public.business_media(business_id,staff_id) where type='professional';
create function public.reserve_professional_photo_upload(business uuid,actor uuid,actor_session uuid,media uuid,professional uuid,object_path text,mime_type text,byte_size integer) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.require_media_owner(business,actor,actor_session);
 if professional is null or not exists(select 1 from public.staff s where s.id=professional and s.business_id=business and s.active)
 then raise exception 'FORBIDDEN' using errcode='42501';end if;

 if media is null or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or exists(select 1 from public.business_media m where m.object_key=object_path)
 then raise exception 'VALIDATION' using errcode='22023';end if;
 insert into private.media_cleanup(object_path,business_id,available_after) values(object_path,business,now()+interval '1 hour');
end;
$$;

create function public.commit_professional_photo(business uuid,actor uuid,actor_session uuid,media uuid,professional uuid,object_path text,mime_type text,byte_size integer) returns jsonb language plpgsql security definer set search_path='' as $$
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
 select coalesce(jsonb_agg(m.object_key),'[]'::jsonb) into replaced from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional;
 insert into private.media_cleanup(object_path,business_id) select m.object_key,business from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional on conflict do nothing;
 delete from public.business_media m where m.business_id=business and m.type='professional' and m.staff_id=professional;
 insert into public.business_media(id,business_id,object_key,type,mime_type,byte_size,staff_id) values(media,business,object_path,'professional',mime_type,byte_size,professional);
 delete from private.media_cleanup q where q.object_path=commit_professional_photo.object_path;
 return jsonb_build_object('replacedPaths',replaced);
end;
$$;

create or replace function private.business_profile_projection(target uuid,approved_only boolean) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'description',b.description,'categoryId',b.category_id,
   'categorySlug',c.slug,'categoryName',jsonb_build_object('en',c.labels->>'en','el',c.labels->>'el'),
   'status',b.status,'verificationState',b.verification_state,
   'publicContact',jsonb_build_object('phone',coalesce(b.public_contact->>'phone',''),'email',coalesce(b.public_contact->>'email',''),'website',coalesce(b.public_contact->>'website','')),
   'location',(select jsonb_build_object('id',l.id,'address',l.address,'city',l.city,'district',l.district,'latitude',l.latitude,'longitude',l.longitude,'timezone',l.timezone)
      from public.locations l where l.business_id=b.id and (not approved_only or l.active) order by l.created_at,l.id limit 1),
   'media',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.type,'staffId',m.staff_id) order by m.sort_order,m.created_at,m.id)
     from public.business_media m where m.business_id=b.id and (not approved_only or m.approved) and (m.staff_id is null or exists(select 1 from public.staff s where s.id=m.staff_id and s.business_id=m.business_id and s.active))),'[]'::jsonb))
 from public.businesses b join public.categories c on c.id=b.category_id where b.id=target;
$$;

create or replace function public.get_business_media(media uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 select jsonb_build_object('objectPath',m.object_key,'mimeType',m.mime_type) into result from public.business_media m
 where m.id=media and (m.staff_id is null or exists(select 1 from public.staff s where s.id=m.staff_id and s.business_id=m.business_id and s.active)) and ((m.approved and private.public_eligible(m.business_id)) or private.has_business_role(m.business_id,array['owner']));
 return result;
end;
$$;
revoke all on function public.reserve_professional_photo_upload(uuid,uuid,uuid,uuid,uuid,text,text,integer),public.commit_professional_photo(uuid,uuid,uuid,uuid,uuid,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.reserve_professional_photo_upload(uuid,uuid,uuid,uuid,uuid,text,text,integer),public.commit_professional_photo(uuid,uuid,uuid,uuid,uuid,text,text,integer) to service_role;
-- Existing media delivery grants and private helper ACLs remain unchanged by CREATE OR REPLACE.
notify pgrst,'reload schema';
commit;
