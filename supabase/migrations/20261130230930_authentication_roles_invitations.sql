-- Stage 0.3. Forward-only authentication and live tenant authorization.
begin;
set local search_path = public, extensions;

create table private.platform_admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  active boolean not null default true,
  provisioned_by text not null check (length(btrim(provisioned_by)) between 1 and 200),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table private.platform_admins enable row level security;
alter table private.platform_admins force row level security;
revoke all on private.platform_admins from public,anon,authenticated,service_role;
create trigger touch_row before update on private.platform_admins for each row execute function private.touch_row();

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  role text not null check (role in ('manager','staff')),
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  invited_email text not null check (invited_email = lower(btrim(invited_email)) and length(invited_email) between 3 and 254 and invited_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  invited_by uuid not null references public.profiles(id),
  expires_at timestamptz not null default (now()+interval '48 hours'),
  redeemed_at timestamptz, redeemed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '7 days'),
  check ((redeemed_at is null) = (redeemed_by is null))
);
create index invitations_business_created_idx on public.invitations(business_id,created_at desc);
create index invitations_invited_by_idx on public.invitations(invited_by);
create index invitations_redeemed_by_idx on public.invitations(redeemed_by);
alter table public.invitations enable row level security;
alter table public.invitations force row level security;
revoke all on public.invitations from public,anon,authenticated,service_role;
create trigger touch_row before update on public.invitations for each row execute function private.touch_row();

-- No role is derived from user-editable metadata. Helpers return only caller-scoped facts.
create function private.verified_actor() returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null
      and not coalesce(u.is_anonymous,false) and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;
create function private.is_platform_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select private.verified_actor() and exists (
    select 1 from private.platform_admins a where a.user_id = (select auth.uid()) and a.active
  );
$$;
create function private.has_business_role(target uuid, allowed_roles text[]) returns boolean language sql stable security definer set search_path = '' as $$
  select private.verified_actor() and exists (
    select 1 from public.business_members m where m.business_id = target and m.user_id = (select auth.uid())
      and m.status = 'active' and m.role = any(allowed_roles)
  );
$$;
create function private.is_own_staff(target uuid, staff_target uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_business_role(target,array['owner','manager','staff']) and exists (
    select 1 from public.staff s where s.id = staff_target and s.business_id = target and s.user_id = (select auth.uid()) and s.active
  );
$$;

create function private.create_auth_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare label text; preferred_locale text;
begin
  -- Auth-managed trigger only; its EXECUTE privilege is never granted to clients.
  label := left(coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'),''),'Rantelio member'),120);
  preferred_locale := case when new.raw_user_meta_data->>'locale' = 'el' then 'el' else 'en' end;
  insert into public.profiles(id,display_name,locale) values(new.id,label,preferred_locale) on conflict(id) do nothing;
  return new;
end;
$$;
create trigger rantelio_create_profile after insert on auth.users for each row execute function private.create_auth_profile();
insert into public.profiles(id,display_name,locale)
  select u.id,left(coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'),''),'Rantelio member'),120),case when u.raw_user_meta_data->>'locale' = 'el' then 'el' else 'en' end
  from auth.users u on conflict(id) do nothing;

grant usage on schema private to authenticated;
grant select on public.profiles to authenticated;
grant update(display_name,locale,phone,preferences) on public.profiles to authenticated;
create policy profile_self_read on public.profiles for select to authenticated using ((select auth.uid()) = id and (select private.verified_actor()));
create policy profile_self_update on public.profiles for update to authenticated
  using ((select auth.uid()) = id and (select private.verified_actor())) with check ((select auth.uid()) = id and (select private.verified_actor()));
grant select on public.categories to authenticated;
create policy verified_categories on public.categories for select to authenticated using ((select private.verified_actor()));
grant select on public.businesses,public.business_members to authenticated;
create policy tenant_business_read on public.businesses for select to authenticated using (private.has_business_role(id,array['owner','manager','staff']) or (select private.is_platform_admin()));
create policy scoped_memberships_read on public.business_members for select to authenticated
  using ((user_id = (select auth.uid()) and (select private.verified_actor())) or private.has_business_role(business_id,array['owner','manager']) or (select private.is_platform_admin()));

do $$
declare relation_name text;
begin
  foreach relation_name in array array['locations','services','staff','staff_services','staff_locations','service_locations','location_hours','booking_settings','business_media'] loop
    execute format('grant select on public.%I to authenticated',relation_name);
    execute format('create policy tenant_read on public.%I for select to authenticated using (private.has_business_role(business_id,array[''owner'',''manager'',''staff'']) or (select private.is_platform_admin()))',relation_name);
  end loop;
end;
$$;
grant select on public.staff_hours,public.staff_time_off,public.closures to authenticated;
create policy scoped_staff_hours on public.staff_hours for select to authenticated
  using (private.has_business_role(business_id,array['owner','manager']) or private.is_own_staff(business_id,staff_id) or (select private.is_platform_admin()));
create policy scoped_time_off on public.staff_time_off for select to authenticated
  using (private.has_business_role(business_id,array['owner','manager']) or private.is_own_staff(business_id,staff_id) or (select private.is_platform_admin()));
create policy manager_closures on public.closures for select to authenticated
  using (private.has_business_role(business_id,array['owner','manager']) or (select private.is_platform_admin()));
-- No inventory/schedule/membership write grants; no Storage guard is removed.

create function private.my_access() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  select jsonb_build_object('profile',jsonb_build_object('id',p.id,'displayName',p.display_name,'locale',p.locale),
    'platformAdmin',private.is_platform_admin(),
    'memberships',coalesce((select jsonb_agg(jsonb_build_object('businessId',m.business_id,'businessName',b.name,'role',m.role) order by b.name,m.id)
      from public.business_members m join public.businesses b on b.id = m.business_id where m.user_id = (select auth.uid()) and m.status = 'active'),'[]'::jsonb))
    into result from public.profiles p where p.id = (select auth.uid());
  return result;
end;
$$;
create function public.get_my_access() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.my_access(); $$;

create function private.begin_onboarding(business_name text, category uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare business uuid; actor uuid := (select auth.uid());
begin
  if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if business_name is null or char_length(btrim(business_name)) not between 1 and 160 or not exists(select 1 from public.categories where id = category) then raise exception 'VALIDATION' using errcode = '22023'; end if;
  -- One in-progress first-owner draft, serialized by caller; existing memberships are never elevated.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
  select b.id into business from public.businesses b join public.business_members m on m.business_id = b.id
    where b.created_by = actor and b.status = 'draft' and m.user_id = actor and m.role = 'owner' and m.status = 'active' order by b.created_at,b.id limit 1;
  if business is not null then return business; end if;
  business := gen_random_uuid();
  insert into public.businesses(id,slug,name,category_id,created_by) values (business,'pending-'||business::text,btrim(business_name),category,actor);
  insert into public.business_members(business_id,user_id,role) values (business,actor,'owner');
  return business;
end;
$$;
create function public.begin_business_onboarding(business_name text, category uuid) returns uuid language sql security invoker set search_path = '' as $$ select private.begin_onboarding(business_name,category); $$;

create function private.invite_member(business uuid, recipient text, requested_role text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare raw_token text; invitation uuid; normalized_email text := lower(btrim(recipient)); expiry timestamptz := now()+interval '48 hours';
begin
  if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform 1 from public.businesses where id = business and status <> 'suspended' for update;
  if not found or not (private.has_business_role(business,array['owner']) or (requested_role = 'staff' and private.has_business_role(business,array['manager']))) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if requested_role is null or requested_role not in ('manager','staff') or normalized_email is null or length(normalized_email) not between 3 and 254 or normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'VALIDATION' using errcode = '22023'; end if;
  raw_token := encode(extensions.gen_random_bytes(32),'hex');
  insert into public.invitations(business_id,role,token_hash,invited_email,invited_by,expires_at)
    values(business,requested_role,extensions.digest(raw_token,'sha256'),normalized_email,(select auth.uid()),expiry) returning id into invitation;
  -- Return once; no raw token is persisted. Delivery is a copied fragment link, not an email claim.
  return jsonb_build_object('id',invitation,'token',raw_token,'expiresAt',expiry);
end;
$$;
create function public.create_business_invitation(business uuid, recipient text, requested_role text) returns jsonb language sql security invoker set search_path = '' as $$ select private.invite_member(business,recipient,requested_role); $$;

create function private.accept_invitation(raw_token text) returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid; invitation public.invitations%rowtype; actor uuid := (select auth.uid()); actor_email text;
begin
  if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if raw_token is null or raw_token !~ '^[0-9a-f]{64}$' then raise exception 'INVITATION_INVALID' using errcode = '22023'; end if;
  select business_id into target from public.invitations where token_hash = extensions.digest(raw_token,'sha256');
  if target is null then raise exception 'INVITATION_INVALID' using errcode = '22023'; end if;
  perform 1 from public.businesses where id = target and status <> 'suspended' for update;
  if not found then raise exception 'INVITATION_INVALID' using errcode = '22023'; end if;
  select * into invitation from public.invitations where token_hash = extensions.digest(raw_token,'sha256') for update;
  select lower(email) into actor_email from auth.users where id = actor;
  if invitation.redeemed_at is not null or invitation.expires_at <= now() or invitation.invited_email <> actor_email
    or not (exists(select 1 from public.business_members where business_id = target and user_id = invitation.invited_by and status = 'active' and (role = 'owner' or (role = 'manager' and invitation.role = 'staff')))) then
    raise exception 'INVITATION_INVALID' using errcode = '22023';
  end if;
  if exists(select 1 from public.business_members where business_id = target and user_id = actor and status = 'active') then raise exception 'ALREADY_MEMBER' using errcode = '22023'; end if;
  insert into public.business_members(business_id,user_id,role,status) values (target,actor,invitation.role,'active')
    on conflict(business_id,user_id) do update set role = excluded.role,status = 'active';
  update public.invitations set redeemed_at = now(),redeemed_by = actor where id = invitation.id;
  return target;
end;
$$;
create function public.redeem_business_invitation(raw_token text) returns uuid language sql security invoker set search_path = '' as $$ select private.accept_invitation(raw_token); $$;

create function private.revoke_member(business uuid, member uuid) returns void language plpgsql security definer set search_path = '' as $$
declare member_role text;
begin
  if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform 1 from public.businesses where id = business for update;
  select role into member_role from public.business_members where business_id = business and user_id = member and status = 'active';
  if member_role is null or member_role = 'owner' or not (private.has_business_role(business,array['owner']) or (member_role = 'staff' and private.has_business_role(business,array['manager']))) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.business_members set status = 'inactive' where business_id = business and user_id = member;
end;
$$;
create function public.revoke_business_member(business uuid, member uuid) returns void language sql security invoker set search_path = '' as $$ select private.revoke_member(business,member); $$;

revoke all on all functions in schema private from public,anon,authenticated,service_role;
grant execute on function private.verified_actor(),private.is_platform_admin(),private.has_business_role(uuid,text[]),private.is_own_staff(uuid,uuid),private.my_access(),private.begin_onboarding(text,uuid),private.invite_member(uuid,text,text),private.accept_invitation(text),private.revoke_member(uuid,uuid) to authenticated;
revoke all on function public.get_my_access(),public.begin_business_onboarding(text,uuid),public.create_business_invitation(uuid,text,text),public.redeem_business_invitation(text),public.revoke_business_member(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_my_access(),public.begin_business_onboarding(text,uuid),public.create_business_invitation(uuid,text,text),public.redeem_business_invitation(text),public.revoke_business_member(uuid,uuid) to authenticated;
commit;
