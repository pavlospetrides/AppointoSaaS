-- Stage 0.2 foundation for the founder-pinned synthetic Cloud development project.
-- No public catalogue, auth workflows, scheduling RPCs or appointments yet.
begin;
set local search_path = public, extensions;
set local timezone = 'UTC';
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
create schema if not exists private;
revoke create on schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
revoke all on schema private from public, anon, authenticated, service_role;
alter default privileges in schema public revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated, service_role;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  locale text not null default 'en' check (locale in ('en','el')),
  phone text check (phone is null or char_length(phone) between 5 and 32),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  labels jsonb not null check (jsonb_typeof(labels) = 'object' and labels ?& array['en','el'] and jsonb_typeof(labels->'en') = 'string' and jsonb_typeof(labels->'el') = 'string' and length(labels->>'en') > 0 and length(labels->>'el') > 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  category_id uuid not null references public.categories(id),
  status text not null default 'draft' check (status in ('draft','pending','published','suspended')),
  verification_state text not null default 'unverified' check (verification_state in ('unverified','pending','verified','rejected')),
  public_contact jsonb not null default '{}'::jsonb check (jsonb_typeof(public_contact) = 'object'),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index businesses_category_id_idx on public.businesses(category_id);
create index businesses_created_by_idx on public.businesses(created_by);

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  role text not null check (role in ('owner','manager','staff')),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,user_id)
);
create index business_members_user_id_idx on public.business_members(user_id);
create index business_members_active_owners_idx on public.business_members(business_id) where role = 'owner' and status = 'active';

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  address text not null check (char_length(btrim(address)) between 1 and 300),
  city text not null check (char_length(btrim(city)) between 1 and 100),
  district text not null check (char_length(btrim(district)) between 1 and 100),
  latitude numeric(9,6) check (latitude between -90 and 90),
  longitude numeric(9,6) check (longitude between -180 and 180),
  timezone text not null default 'Europe/Nicosia' check (timezone = 'Europe/Nicosia'),
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,id), check ((latitude is null) = (longitude is null))
);
create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid not null references public.categories(id),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  price_cents integer not null check (price_cents between 0 and 100000000),
  duration_minutes integer not null check (duration_minutes between 1 and 720),
  buffer_before_minutes integer not null default 0 check (buffer_before_minutes between 0 and 240),
  buffer_after_minutes integer not null default 0 check (buffer_after_minutes between 0 and 240),
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,id), check (duration_minutes + buffer_before_minutes + buffer_after_minutes <= 1440)
);
create index services_category_id_idx on public.services(category_id);
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid references public.profiles(id),
  public_name text not null check (char_length(btrim(public_name)) between 1 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,id), unique(business_id,user_id)
);
create index staff_user_id_idx on public.staff(user_id);

create table public.staff_services (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  staff_id uuid not null, service_id uuid not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,staff_id,service_id),
  foreign key(business_id,staff_id) references public.staff(business_id,id) on delete cascade,
  foreign key(business_id,service_id) references public.services(business_id,id) on delete cascade
);
create index staff_services_service_idx on public.staff_services(business_id,service_id);
create table public.staff_locations (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  staff_id uuid not null, location_id uuid not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,staff_id,location_id),
  foreign key(business_id,staff_id) references public.staff(business_id,id) on delete cascade,
  foreign key(business_id,location_id) references public.locations(business_id,id) on delete cascade
);
create index staff_locations_location_idx on public.staff_locations(business_id,location_id);
create table public.service_locations (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  service_id uuid not null, location_id uuid not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(business_id,service_id,location_id),
  foreign key(business_id,service_id) references public.services(business_id,id) on delete cascade,
  foreign key(business_id,location_id) references public.locations(business_id,id) on delete cascade
);
create index service_locations_location_idx on public.service_locations(business_id,location_id);

create table public.location_hours (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  location_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  local_start time not null, local_end time not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(business_id,location_id) references public.locations(business_id,id) on delete cascade,
  check (local_start < local_end),
  check (extract(second from local_start) = 0 and extract(second from local_end) = 0),
  exclude using gist (location_id with =, weekday with =, int4range(extract(epoch from local_start)::integer,extract(epoch from local_end)::integer,'[)') with &&)
);
create index location_hours_location_idx on public.location_hours(business_id,location_id);
create table public.staff_hours (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  staff_id uuid not null, location_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  local_start time not null, local_end time not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(business_id,staff_id,location_id) references public.staff_locations(business_id,staff_id,location_id) on delete cascade,
  check (local_start < local_end),
  check (extract(second from local_start) = 0 and extract(second from local_end) = 0),
  -- Staff cannot be assigned overlapping recurring intervals across locations.
  exclude using gist (staff_id with =, weekday with =, int4range(extract(epoch from local_start)::integer,extract(epoch from local_end)::integer,'[)') with &&)
);
create index staff_hours_assignment_idx on public.staff_hours(business_id,staff_id,location_id);
create index staff_hours_location_idx on public.staff_hours(business_id,location_id);
create table public.closures (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  location_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null,
  reason text not null default '' check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(business_id,location_id) references public.locations(business_id,id) on delete cascade,
  check (starts_at < ends_at and isfinite(starts_at) and isfinite(ends_at))
);
create index closures_location_window_idx on public.closures(business_id,location_id,starts_at,ends_at);
create table public.staff_time_off (
  id uuid primary key default gen_random_uuid(), business_id uuid not null,
  staff_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null,
  reason text not null default '' check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(business_id,staff_id) references public.staff(business_id,id) on delete cascade,
  check (starts_at < ends_at and isfinite(starts_at) and isfinite(ends_at))
);
create index staff_time_off_staff_window_idx on public.staff_time_off(business_id,staff_id,starts_at,ends_at);
create table public.booking_settings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  lead_minutes integer not null default 60 check (lead_minutes between 0 and 43200),
  horizon_days integer not null default 60 check (horizon_days between 1 and 365),
  cancellation_cutoff_minutes integer not null default 1440 check (cancellation_cutoff_minutes between 0 and 43200),
  slot_step_minutes integer not null default 15 check (slot_step_minutes between 5 and 60 and 60 % slot_step_minutes = 0),
  policy_version integer not null default 1 check (policy_version > 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (lead_minutes < horizon_days * 1440)
);
create table public.business_media (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  object_key text not null unique,
  type text not null check (type in ('logo','cover','gallery')),
  sort_order integer not null default 0 check (sort_order between 0 and 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (object_key ~ ('^' || business_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'))
);
create index business_media_business_order_idx on public.business_media(business_id,sort_order);

create function private.touch_row() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at
    or (to_jsonb(new)->'business_id') is distinct from (to_jsonb(old)->'business_id') then
    raise exception 'Record identity and tenant are immutable' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create function private.require_active_owner() returns trigger language plpgsql security invoker set search_path = '' as $$
declare target uuid;
begin
  if tg_table_name = 'businesses' then target := new.id;
  else target := coalesce(new.business_id,old.business_id); end if;
  -- Serialize owner checks, and skip businesses removed with their memberships.
  perform 1 from public.businesses where id = target for update;
  if found and not exists (select 1 from public.business_members where business_id = target and role = 'owner' and status = 'active') then
    raise exception 'Business requires an active owner' using errcode = '23514';
  end if;
  return null;
end;
$$;
create constraint trigger businesses_require_owner after insert or update on public.businesses
  deferrable initially deferred for each row execute function private.require_active_owner();
create constraint trigger memberships_require_owner after insert or update or delete on public.business_members
  deferrable initially deferred for each row execute function private.require_active_owner();

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','categories','businesses','business_members','locations','services','staff','staff_services','staff_locations','service_locations','location_hours','staff_hours','closures','staff_time_off','booking_settings','business_media'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('alter table public.%I force row level security',table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role',table_name);
    execute format('create trigger touch_row before update on public.%I for each row execute function private.touch_row()',table_name);
  end loop;
end;
$$;
revoke all on all functions in schema private from public, anon, authenticated, service_role;
-- No permissive client policies or grants yet. Even authenticated owners are denied.
-- Stage 0.3 introduces live membership authorization; catalogue/upload access is later.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('business-media','business-media',false,5242880,array['image/jpeg','image/png','image/webp']);
-- A restrictive guard also blocks this bucket if unrelated permissive policies exist.
create policy rantelio_media_denied on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'business-media') with check (bucket_id <> 'business-media');
create policy rantelio_bucket_denied on storage.buckets as restrictive for all to anon, authenticated
  using (id <> 'business-media') with check (id <> 'business-media');
commit;
