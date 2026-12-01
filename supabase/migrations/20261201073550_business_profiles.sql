-- Stage 0.4: explicit projections and owner mutations; Storage remains private.
begin;
alter table public.businesses add column active boolean not null default true;
alter table public.business_media add column approved boolean not null default false,
  add column mime_type text not null default 'image/jpeg' check(mime_type in ('image/jpeg','image/png','image/webp')),
  add column byte_size integer not null default 1 check(byte_size between 1 and 5242880);
create unique index business_media_single_kind_idx on public.business_media(business_id,type) where type in ('logo','cover');
create index businesses_public_order_idx on public.businesses(lower(name),id) where status='published' and active;

create table private.publication_decisions(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses(id) on delete cascade,
 decision text not null check(decision in ('request','approve','reject','suspend','unpublish')),
 actor text not null check(length(btrim(actor)) between 1 and 200),reason text not null check(length(reason)<=2000),created_at timestamptz not null default now()
);
create index publication_decisions_business_idx on private.publication_decisions(business_id,created_at);
alter table private.publication_decisions enable row level security;
alter table private.publication_decisions force row level security;
revoke all on private.publication_decisions from public,anon,authenticated,service_role;
create table private.media_cleanup(
 object_path text primary key,business_id uuid not null references public.businesses(id) on delete cascade,
 created_at timestamptz not null default now(),available_after timestamptz not null default now(),check(object_path ~ ('^'||business_id::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$'))
);
create index media_cleanup_business_idx on private.media_cleanup(business_id);
alter table private.media_cleanup enable row level security;
alter table private.media_cleanup force row level security;
revoke all on private.media_cleanup from public,anon,authenticated,service_role;

create function private.business_projection(target uuid,approved_only boolean) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'description',b.description,'categoryId',b.category_id,
   'categorySlug',c.slug,'categoryName',jsonb_build_object('en',c.labels->>'en','el',c.labels->>'el'),
   'status',b.status,'verificationState',b.verification_state,
   'publicContact',jsonb_build_object('phone',coalesce(b.public_contact->>'phone',''),'email',coalesce(b.public_contact->>'email',''),'website',coalesce(b.public_contact->>'website','')),
   'location',(select jsonb_build_object('id',l.id,'address',l.address,'city',l.city,'district',l.district,'latitude',l.latitude,'longitude',l.longitude,'timezone',l.timezone)
      from public.locations l where l.business_id=b.id and (not approved_only or l.active) order by l.created_at,l.id limit 1),
   'media',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.type) order by m.sort_order,m.created_at,m.id)
     from public.business_media m where m.business_id=b.id and (not approved_only or m.approved)),'[]'::jsonb))
 from public.businesses b join public.categories c on c.id=b.category_id where b.id=target;
$$;
create function private.public_eligible(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.businesses b where b.id=target and b.status='published' and b.active
   and exists(select 1 from public.locations l where l.business_id=b.id and l.active));
$$;
create function public.list_public_categories() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'slug',slug,'name',jsonb_build_object('en',labels->>'en','el',labels->>'el')) order by slug,id),'[]'::jsonb) from public.categories;
$$;
create function public.get_public_business(business_slug text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare target uuid;
begin
 if business_slug is null or length(business_slug) not between 3 and 80 or business_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then return null; end if;
 select b.id into target from public.businesses b where b.slug=business_slug and private.public_eligible(b.id);
 return private.business_projection(target,true);
end;
$$;
create function public.list_public_businesses(search_text text default '',city_filter text default '',category_filter text default '',page_limit integer default 24,page_offset integer default 0)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if search_text is null or city_filter is null or category_filter is null or page_limit is null or page_offset is null
   or length(search_text)>100 or length(city_filter)>100 or length(category_filter)>80 or page_limit not between 1 and 100 or page_offset not between 0 and 10000
 then raise exception 'VALIDATION' using errcode='22023';end if;
 select coalesce(jsonb_agg(private.business_projection(matches.id,true) order by matches.name_order,matches.id),'[]'::jsonb) into result from (
   select b.id,lower(b.name) name_order from public.businesses b join public.categories c on c.id=b.category_id
   where private.public_eligible(b.id) and (btrim(search_text)='' or strpos(lower(b.name),lower(btrim(search_text)))>0)
   and (category_filter='' or c.slug=category_filter)
   and (btrim(city_filter)='' or exists(select 1 from public.locations l where l.business_id=b.id and l.active and lower(l.city)=lower(btrim(city_filter))))
   order by lower(b.name),b.id limit page_limit offset page_offset) matches;
 return result;
end;
$$;
create function public.get_owner_business(business uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not private.has_business_role(business,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return private.business_projection(business,false);
end;
$$;
create function private.require_draft_owner(target uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.businesses b where b.id=target and b.status='draft' for update;
 if not found or not private.has_business_role(target,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
end;
$$;
create function public.save_business_profile(business uuid,profile jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare loc jsonb;location_id uuid; v_latitude numeric;v_longitude numeric;
begin
 perform private.require_draft_owner(business);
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
$$;
create function private.profile_ready(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.businesses b where b.id=target and b.active and length(btrim(b.name))>=1 and length(btrim(b.description))>=20
   and b.slug !~ '^pending-' and length(coalesce(b.public_contact->>'phone',''))>=6 and exists(select 1 from public.locations l where l.business_id=b.id and l.active));
$$;
create function public.request_business_publication(business uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.require_draft_owner(business);
 if not private.profile_ready(business) then raise exception 'VALIDATION' using errcode='22023';end if;
 update public.businesses b set status='pending' where b.id=business;
 insert into private.publication_decisions(business_id,decision,actor,reason) values(business,'request',(select auth.uid())::text,'Owner publication request');
end;
$$;
create function public.unpublish_business(business uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.businesses b where b.id=business and b.status='published' for update;
 if not found or not private.has_business_role(business,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 update public.businesses b set status='draft' where b.id=business;
 update public.business_media m set approved=false where m.business_id=business;
 insert into private.publication_decisions(business_id,decision,actor,reason) values(business,'unpublish',(select auth.uid())::text,'Owner unpublish');
end;
$$;
create function private.decide_business_publication(business uuid,decision text,actor text,reason text) returns void language plpgsql security definer set search_path='' as $$
declare current_status text;
begin
 if actor is null or length(btrim(actor)) not between 1 and 200 or reason is null or length(btrim(reason)) not between 1 and 2000 or decision is null or decision not in ('approve','reject','suspend','unpublish') then raise exception 'VALIDATION' using errcode='22023';end if;
 select b.status into current_status from public.businesses b where b.id=business for update;
 if current_status is null or (decision in ('approve','reject') and current_status<>'pending') or (decision='unpublish' and current_status<>'published') then raise exception 'POLICY_VIOLATION' using errcode='22023';end if;
 if decision='approve' and not private.profile_ready(business) then raise exception 'VALIDATION' using errcode='22023';end if;
 update public.businesses b set status=case decision when 'approve' then 'published' when 'suspend' then 'suspended' else 'draft' end where b.id=business;
 update public.business_media m set approved=(decision='approve') where m.business_id=business;
 insert into private.publication_decisions(business_id,decision,actor,reason) values(business,decision,actor,reason);
end;
$$;

-- A trusted media operation carries the verified caller's actual session, then
-- rechecks it and live ownership under the same business lock as publication.
create function private.require_media_owner(target uuid,actor uuid,actor_session uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.businesses b where b.id=target and b.status='draft' for update;
 if not found or not exists(select 1 from public.business_members m join auth.users u on u.id=m.user_id join auth.sessions s on s.user_id=u.id
   where m.business_id=target and m.user_id=actor and m.role='owner' and m.status='active' and s.id=actor_session
   and (s.not_after is null or s.not_after>now()) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then raise exception 'FORBIDDEN' using errcode='42501';end if;
end;
$$;
create function public.reserve_business_media_upload(business uuid,actor uuid,actor_session uuid,media uuid,kind text,object_path text,mime_type text,byte_size integer) returns void language plpgsql security definer set search_path='' as $$
begin
 perform private.require_media_owner(business,actor,actor_session);
 if media is null or kind is null or kind not in ('logo','cover','gallery') or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or exists(select 1 from public.business_media m where m.object_key=object_path)
 then raise exception 'VALIDATION' using errcode='22023';end if;
 insert into private.media_cleanup(object_path,business_id,available_after) values(object_path,business,now()+interval '1 hour');
end;
$$;
create function public.commit_business_media(business uuid,actor uuid,actor_session uuid,media uuid,kind text,object_path text,mime_type text,byte_size integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare replaced jsonb;
begin
 perform private.require_media_owner(business,actor,actor_session);
 if media is null or kind is null or kind not in ('logo','cover','gallery') or byte_size is null or byte_size not between 1 and 5242880
   or mime_type is null or mime_type not in ('image/jpeg','image/png','image/webp')
   or object_path is null or object_path <> (business::text||'/'||media::text||(case mime_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
   or not exists(select 1 from storage.objects o where o.bucket_id='business-media' and o.name=object_path)
   or not exists(select 1 from private.media_cleanup q where q.object_path=commit_business_media.object_path and q.business_id=business and q.available_after>now())
 then raise exception 'VALIDATION' using errcode='22023';end if;
 if kind='gallery' and (select count(*) from public.business_media m where m.business_id=business and m.type='gallery')>=20 then raise exception 'VALIDATION' using errcode='22023';end if;
 select coalesce(jsonb_agg(m.object_key),'[]'::jsonb) into replaced from public.business_media m where m.business_id=business and m.type=kind and kind in ('logo','cover');
 insert into private.media_cleanup(object_path,business_id) select m.object_key,business from public.business_media m where m.business_id=business and m.type=kind and kind in ('logo','cover') on conflict do nothing;
 delete from public.business_media m where m.business_id=business and m.type=kind and kind in ('logo','cover');
 insert into public.business_media(id,business_id,object_key,type,mime_type,byte_size) values(media,business,object_path,kind,mime_type,byte_size);
 delete from private.media_cleanup q where q.object_path=commit_business_media.object_path;
 return jsonb_build_object('replacedPaths',replaced);
end;
$$;
create function public.remove_business_media(business uuid,actor uuid,actor_session uuid,media uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare target_path text;
begin
 perform private.require_media_owner(business,actor,actor_session);
 select m.object_key into target_path from public.business_media m where m.id=media and m.business_id=business;
 if target_path is null then raise exception 'FORBIDDEN' using errcode='42501';end if;
 insert into private.media_cleanup(object_path,business_id) values(target_path,business) on conflict do nothing;
 delete from public.business_media m where m.id=media and m.business_id=business;
 return jsonb_build_object('objectPath',target_path);
end;
$$;
create function public.get_business_media(media uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 select jsonb_build_object('objectPath',m.object_key,'mimeType',m.mime_type) into result from public.business_media m
 where m.id=media and ((m.approved and private.public_eligible(m.business_id)) or private.has_business_role(m.business_id,array['owner']));
 return result;
end;
$$;
create function public.list_media_cleanup(page_limit integer default 20) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if page_limit is null or page_limit not between 1 and 100 then raise exception 'VALIDATION' using errcode='22023';end if;
 return (select coalesce(jsonb_agg(q.object_path),'[]'::jsonb) from (select object_path from private.media_cleanup where available_after<=now() order by created_at,object_path limit page_limit) q);
end;
$$;
create function public.acknowledge_media_cleanup(object_path text) returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.business_media m where m.object_key=object_path) then raise exception 'POLICY_VIOLATION' using errcode='22023';end if;
 delete from private.media_cleanup q where q.object_path=acknowledge_media_cleanup.object_path;
end;
$$;

revoke all on function private.business_projection(uuid,boolean),private.public_eligible(uuid),private.require_draft_owner(uuid),private.profile_ready(uuid),private.decide_business_publication(uuid,text,text,text),private.require_media_owner(uuid,uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.list_public_categories(),public.get_public_business(text),public.list_public_businesses(text,text,text,integer,integer),public.get_owner_business(uuid),public.save_business_profile(uuid,jsonb),public.request_business_publication(uuid),public.unpublish_business(uuid),public.reserve_business_media_upload(uuid,uuid,uuid,uuid,text,text,text,integer),public.commit_business_media(uuid,uuid,uuid,uuid,text,text,text,integer),public.remove_business_media(uuid,uuid,uuid,uuid),public.get_business_media(uuid),public.list_media_cleanup(integer),public.acknowledge_media_cleanup(text) from public,anon,authenticated,service_role;
grant execute on function public.list_public_categories(),public.get_public_business(text),public.list_public_businesses(text,text,text,integer,integer),public.get_business_media(uuid) to anon,authenticated;
grant execute on function public.get_owner_business(uuid),public.save_business_profile(uuid,jsonb),public.request_business_publication(uuid),public.unpublish_business(uuid) to authenticated;
grant execute on function public.reserve_business_media_upload(uuid,uuid,uuid,uuid,text,text,text,integer),public.commit_business_media(uuid,uuid,uuid,uuid,text,text,text,integer),public.remove_business_media(uuid,uuid,uuid,uuid),public.list_media_cleanup(integer),public.acknowledge_media_cleanup(text) to service_role;
commit;
