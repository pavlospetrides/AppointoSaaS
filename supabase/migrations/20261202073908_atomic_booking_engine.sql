begin;
set local search_path=public,extensions;

create table public.appointments (
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.businesses(id),
 location_id uuid not null, service_id uuid not null, staff_id uuid not null,
 customer_user_id uuid references public.profiles(id),
 status text not null default 'confirmed' check(status in ('confirmed','cancelled','completed','no_show')),
 source text not null check(source in ('web','mobile','manual')),
 starts_at timestamptz not null, ends_at timestamptz not null, occupied_from timestamptz not null, occupied_until timestamptz not null,
 price_cents_snapshot integer not null check(price_cents_snapshot between 0 and 100000000),
 duration_minutes_snapshot integer not null check(duration_minutes_snapshot between 1 and 720),
 buffer_before_minutes_snapshot integer not null check(buffer_before_minutes_snapshot between 0 and 240),
 buffer_after_minutes_snapshot integer not null check(buffer_after_minutes_snapshot between 0 and 240),
 service_name_snapshot text not null check(length(btrim(service_name_snapshot)) between 1 and 160),
 policy_snapshot jsonb not null check(jsonb_typeof(policy_snapshot)='object' and policy_snapshot ?& array['leadMinutes','horizonDays','slotStepMinutes','cancellationCutoffMinutes','policyVersion']),
 reference uuid not null unique default gen_random_uuid(), version integer not null default 1 check(version>0),
 created_by uuid not null references public.profiles(id), created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp(),
 cancelled_by uuid references public.profiles(id), cancelled_at timestamptz, cancellation_reason text check(length(cancellation_reason)<=300),
 unique(business_id,id),
 foreign key(business_id,location_id) references public.locations(business_id,id),
 foreign key(business_id,service_id) references public.services(business_id,id),
 foreign key(business_id,staff_id) references public.staff(business_id,id),
 check(source='manual' or customer_user_id is not null),
 check(isfinite(starts_at) and isfinite(ends_at) and isfinite(occupied_from) and isfinite(occupied_until)),
 check(ends_at=starts_at+make_interval(mins=>duration_minutes_snapshot)),
 check(occupied_from=starts_at-make_interval(mins=>buffer_before_minutes_snapshot)),
 check(occupied_until=ends_at+make_interval(mins=>buffer_after_minutes_snapshot)),
 check((status='cancelled' and cancelled_at is not null and cancelled_by is not null) or (status<>'cancelled' and cancelled_at is null and cancelled_by is null and cancellation_reason is null)),
 check((policy_snapshot->>'leadMinutes')::integer between 0 and 43200 and (policy_snapshot->>'horizonDays')::integer between 1 and 365 and (policy_snapshot->>'slotStepMinutes')::integer between 5 and 60 and 60%(policy_snapshot->>'slotStepMinutes')::integer=0 and (policy_snapshot->>'cancellationCutoffMinutes')::integer between 0 and 43200 and (policy_snapshot->>'policyVersion')::integer>=0),
 constraint appointments_no_overlap exclude using gist(staff_id with =,tstzrange(occupied_from,occupied_until,'[)') with &&) where(status='confirmed')
);
create index appointments_customer_time on public.appointments(customer_user_id,starts_at,id);
create index appointments_business_time on public.appointments(business_id,starts_at,id);
create index appointments_location on public.appointments(business_id,location_id);
create index appointments_service on public.appointments(business_id,service_id);
create index appointments_staff_time on public.appointments(business_id,staff_id,starts_at);
create index appointments_created_by on public.appointments(created_by);
create index appointments_cancelled_by on public.appointments(cancelled_by);

create table public.appointment_events (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, appointment_id uuid not null,
 actor_id uuid not null references public.profiles(id), event text not null check(event in ('created','cancelled','rescheduled','completed','no_show')),
 version integer not null check(version>0), previous_state jsonb, new_state jsonb not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(appointment_id,version), foreign key(business_id,appointment_id) references public.appointments(business_id,id)
);
create index appointment_events_business on public.appointment_events(business_id,appointment_id);
create index appointment_events_actor on public.appointment_events(actor_id);
create table private.manual_booking_contacts (
 appointment_id uuid primary key, business_id uuid not null,
 contact_name text not null check(length(btrim(contact_name)) between 1 and 120),
 contact_phone text not null check(length(btrim(contact_phone)) between 5 and 32),
 foreign key(business_id,appointment_id) references public.appointments(business_id,id)
);
create index manual_contacts_business on private.manual_booking_contacts(business_id,appointment_id);
create table private.booking_requests (
 actor_id uuid not null references public.profiles(id), operation text not null check(operation in ('create_booking','create_manual_booking','cancel_booking','reschedule_booking','update_booking_status')),
 idempotency_key text not null check(length(idempotency_key) between 8 and 128), request_hash text not null check(length(request_hash)=64),
 business_id uuid not null, appointment_id uuid not null, response jsonb not null, created_at timestamptz not null default clock_timestamp(),
 primary key(actor_id,operation,idempotency_key), foreign key(business_id,appointment_id) references public.appointments(business_id,id)
);
create index booking_requests_appointment on private.booking_requests(business_id,appointment_id);
create table private.notification_outbox (
 id uuid primary key default gen_random_uuid(), business_id uuid not null, appointment_id uuid not null, event_version integer not null,
 recipient uuid references public.profiles(id), audience text not null check(audience in ('customer','business')),
 channel text not null default 'in_app' check(channel='in_app'), kind text not null check(kind in ('created','cancelled','rescheduled','completed','no_show','reminder')),
 scheduled_at timestamptz not null, status text not null default 'pending' check(status in ('pending','superseded','sent','failed')),
 attempts integer not null default 0 check(attempts between 0 and 20), next_attempt_at timestamptz, lease_until timestamptz,
 dedupe_key text not null unique, created_at timestamptz not null default clock_timestamp(),
 foreign key(business_id,appointment_id) references public.appointments(business_id,id),
 foreign key(appointment_id,event_version) references public.appointment_events(appointment_id,version)
);
create index outbox_pending on private.notification_outbox(scheduled_at,id) where status='pending';
create index outbox_appointment on private.notification_outbox(business_id,appointment_id);
create index outbox_event on private.notification_outbox(appointment_id,event_version);
create index outbox_recipient on private.notification_outbox(recipient);

create function private.appointment_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if (to_jsonb(new)-array['staff_id','starts_at','ends_at','occupied_from','occupied_until','status','version','updated_at','cancelled_by','cancelled_at','cancellation_reason'])
 is distinct from (to_jsonb(old)-array['staff_id','starts_at','ends_at','occupied_from','occupied_until','status','version','updated_at','cancelled_by','cancelled_at','cancellation_reason'])
 or new.version<>old.version+1 or old.status<>'confirmed' then raise exception 'INVALID_STATUS_TRANSITION' using errcode='22023';end if;
 new.updated_at=clock_timestamp(); return new;
end;$$;
create trigger appointment_guard before update or delete on public.appointments for each row execute function private.appointment_guard();
create function private.append_only_booking() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'FORBIDDEN' using errcode='42501';end;$$;
create trigger append_only_events before update or delete on public.appointment_events for each row execute function private.append_only_booking();
create trigger append_only_requests before update or delete on private.booking_requests for each row execute function private.append_only_booking();

create function private.appointment_read(tenant uuid,customer uuid,provider uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.verified_actor() and (customer=(select auth.uid()) or private.has_business_role(tenant,array['owner','manager']) or private.is_own_staff(tenant,provider));
$$;
alter table public.appointments enable row level security;
alter table public.appointment_events enable row level security;
alter table private.manual_booking_contacts enable row level security;
alter table private.booking_requests enable row level security;
alter table private.notification_outbox enable row level security;
alter table public.appointments force row level security;
alter table public.appointment_events force row level security;
alter table private.manual_booking_contacts force row level security;
alter table private.booking_requests force row level security;
alter table private.notification_outbox force row level security;
revoke all on public.appointments,public.appointment_events,private.manual_booking_contacts,private.booking_requests,private.notification_outbox from public,anon,authenticated,service_role;
grant select on public.appointments,public.appointment_events to authenticated;
create policy appointments_read on public.appointments for select to authenticated using(private.appointment_read(business_id,customer_user_id,staff_id));
create policy appointment_events_read on public.appointment_events for select to authenticated using(exists(select 1 from public.appointments a where a.id=appointment_id and a.business_id=appointment_events.business_id));

create or replace function private.availability_booking_conflict(tenant uuid,provider uuid,occupied tstzrange) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.appointments a where a.business_id=tenant and a.staff_id=provider and a.status='confirmed' and tstzrange(a.occupied_from,a.occupied_until,'[)') && occupied);
$$;

-- Canonical inventory and interval rules, shared by search and mutations. Search
-- supplies its already-computed schedule unions to avoid recomputing per slot.
create function private.booking_inventory(tenant uuid,place uuid,offer uuid,provider uuid,published boolean) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.businesses b
 join public.locations l on l.business_id=b.id and l.id=place and l.active
 join public.services s on s.business_id=b.id and s.id=offer and s.active
 join public.staff st on st.business_id=b.id and st.id=provider and st.active
 join public.service_locations sl on sl.business_id=b.id and sl.location_id=l.id and sl.service_id=s.id
 join public.staff_locations spl on spl.business_id=b.id and spl.staff_id=st.id and spl.location_id=l.id
 join public.staff_services ss on ss.business_id=b.id and ss.staff_id=st.id and ss.service_id=s.id
 where b.id=tenant and b.active and b.status<>'suspended' and (not published or b.status='published'));
$$;
create function private.booking_interval(tenant uuid,place uuid,provider uuid,occupied tstzrange,openings tstzmultirange,working tstzmultirange,ignore_id uuid default null) returns boolean language sql stable set search_path='' as $$
 select coalesce(openings @> occupied and working @> occupied,false)
 and not exists(select 1 from public.closures x where x.business_id=tenant and x.location_id=place and tstzrange(x.starts_at,x.ends_at,'[)') && occupied)
 and not exists(select 1 from public.staff_time_off x where x.business_id=tenant and x.staff_id=provider and tstzrange(x.starts_at,x.ends_at,'[)') && occupied)
 and not exists(select 1 from public.appointments a where a.business_id=tenant and a.staff_id=provider and a.status='confirmed' and (ignore_id is null or a.id<>ignore_id) and tstzrange(a.occupied_from,a.occupied_until,'[)') && occupied);
$$;
-- Forward-only replacement of the installed availability definition, keeping
-- corrected defaults, horizon, cursors and public DTOs byte-for-byte intact.
do $migration$
declare definition text; old_filter text;
begin
 definition=pg_get_functiondef('private.search_availability(jsonb,timestamptz)'::regprocedure);
 old_filter=$old$where not exists(select 1 from public.closures x where x.business_id=c.business_id and x.location_id=c.location_id and x.starts_at<upper(c.occupied) and x.ends_at>lower(c.occupied))
   and not exists(select 1 from public.staff_time_off x where x.business_id=c.business_id and x.staff_id=c.staff_id and x.starts_at<upper(c.occupied) and x.ends_at>lower(c.occupied))
   and not private.availability_booking_conflict(business_id,staff_id,occupied)$old$;
 if position(old_filter in definition)=0 then raise exception 'Availability integration definition mismatch';end if;
 definition=replace(definition,'i.*,v.starts_at','i.*,p.openings,w.working,v.starts_at');
 definition=replace(definition,old_filter,'where private.booking_inventory(business_id,location_id,service_id,staff_id,true) and private.booking_interval(business_id,location_id,staff_id,occupied,openings,working)');
 execute definition;
end;$migration$;

create function private.booking_dto(a public.appointments) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',a.id,'businessId',a.business_id,'locationId',a.location_id,'serviceId',a.service_id,'staffId',a.staff_id,'status',a.status,'source',a.source,
 'startsAt',to_char(a.starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),'endsAt',to_char(a.ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'),
 'priceCents',a.price_cents_snapshot,'durationMinutes',a.duration_minutes_snapshot,'bufferBeforeMinutes',a.buffer_before_minutes_snapshot,'bufferAfterMinutes',a.buffer_after_minutes_snapshot,
 'serviceName',a.service_name_snapshot,'reference',a.reference,'version',a.version,'policy',a.policy_snapshot);
$$;
create function private.booking_record(a public.appointments,event_name text,previous jsonb,at_time timestamptz) returns void language plpgsql set search_path='' as $$
begin
 insert into public.appointment_events(business_id,appointment_id,actor_id,event,version,previous_state,new_state,created_at)
 values(a.business_id,a.id,auth.uid(),event_name,a.version,previous,private.booking_dto(a),at_time);
 if event_name<>'created' then update private.notification_outbox set status='superseded',lease_until=null where appointment_id=a.id and status='pending' and kind='reminder';end if;
 insert into private.notification_outbox(business_id,appointment_id,event_version,recipient,audience,kind,scheduled_at,dedupe_key)
 select a.business_id,a.id,a.version,r.recipient,r.audience,event_name,at_time,a.id::text||':'||a.version||':'||r.audience||':'||event_name
 from (select a.customer_user_id recipient,'customer' audience where a.customer_user_id is not null union all select null::uuid,'business') r;
 if a.status='confirmed' and a.starts_at-interval '24 hours'>at_time then
 insert into private.notification_outbox(business_id,appointment_id,event_version,recipient,audience,kind,scheduled_at,dedupe_key)
 values(a.business_id,a.id,a.version,a.customer_user_id,case when a.customer_user_id is null then 'business' else 'customer' end,'reminder',a.starts_at-interval '24 hours',a.id::text||':'||a.version||':reminder');
 end if;
end;$$;

-- One transactional engine; public wrappers expose only their fixed operation.
create function private.mutate_booking(operation text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid; tenant uuid; a public.appointments; s public.services; prior jsonb; response jsonb; request private.booking_requests;
 q jsonb; key text; hash text; at_time timestamptz; start_time timestamptz; provider uuid; selected uuid; place uuid; offer uuid; expected integer;
 policy jsonb; occupied tstzrange; day date; lead integer; horizon integer; grid integer; manual boolean; manager boolean;
 allowed text[]; required text[]; target_status text;
begin
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 actor=auth.uid(); manual=operation='create_manual_booking';
 if operation in ('create_booking','create_manual_booking') then
  required=array['serviceId','locationId','startsAt','expectedPriceCents','idempotencyKey'];
  allowed=required||array['staffId'];
  if manual then required=required||array['contactName','contactPhone'];allowed=allowed||array['contactName','contactPhone'];else allowed=allowed||array['source'];end if;
 else
  required=array['id','expectedVersion','idempotencyKey']; allowed=required;
  if operation='cancel_booking' then allowed=allowed||array['reason'];
  elsif operation='reschedule_booking' then required=required||array['startsAt','expectedPriceCents'];allowed=required||array['staffId'];
  elsif operation='update_booking_status' then required=required||array['status'];allowed=required;
  else raise exception 'VALIDATION' using errcode='22023';end if;
 end if;
 perform private.check_operation_json(payload,required,allowed);
 begin
  if exists(select 1 from unnest(required) k where payload->k='null'::jsonb) then raise exception 'invalid';end if;
  if jsonb_typeof(payload->'idempotencyKey')<>'string' or length(payload->>'idempotencyKey') not between 8 and 128 then raise exception 'invalid';end if;
  key=payload->>'idempotencyKey';q=payload-'idempotencyKey';
  if operation in ('create_booking','create_manual_booking','reschedule_booking') then
   if jsonb_typeof(payload->'startsAt')<>'string' or payload->>'startsAt' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(Z|[+-]\d{2}:\d{2})$'
    or jsonb_typeof(payload->'expectedPriceCents')<>'number' or payload->>'expectedPriceCents' !~ '^[0-9]+$' then raise exception 'invalid';end if;
   start_time=(payload->>'startsAt')::timestamptz; expected=(payload->>'expectedPriceCents')::integer;
   if not isfinite(start_time) or expected not between 0 and 100000000 then raise exception 'invalid';end if;
   provider=(payload->>'staffId')::uuid;
   if payload ? 'staffId' and jsonb_typeof(payload->'staffId') not in ('null','string') then raise exception 'invalid';end if;
   q=jsonb_set(q,'{startsAt}',to_jsonb(to_char(start_time at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"')))||jsonb_build_object('staffId',provider);
  end if;
  if operation in ('create_booking','create_manual_booking') then
   offer=(payload->>'serviceId')::uuid;place=(payload->>'locationId')::uuid;
   if offer is null or place is null then raise exception 'invalid';end if;
   q=q||jsonb_build_object('serviceId',offer,'locationId',place);
   if manual then
    if jsonb_typeof(payload->'contactName')<>'string' or length(btrim(payload->>'contactName')) not between 1 and 120 or jsonb_typeof(payload->'contactPhone')<>'string' or length(btrim(payload->>'contactPhone')) not between 5 and 32 then raise exception 'invalid';end if;
    q=q||jsonb_build_object('contactName',btrim(payload->>'contactName'),'contactPhone',btrim(payload->>'contactPhone'));
   else
    q=q||jsonb_build_object('source',coalesce(payload->>'source','web'));
    if q->>'source' not in ('web','mobile') then raise exception 'invalid';end if;
   end if;
   select business_id into tenant from public.services where id=offer;
  else
   if jsonb_typeof(payload->'expectedVersion')<>'number' or payload->>'expectedVersion' !~ '^[1-9][0-9]*$' or (payload->>'expectedVersion')::integer<1 then raise exception 'invalid';end if;
   q=q||jsonb_build_object('id',(payload->>'id')::uuid);
   select * into a from public.appointments where id=(payload->>'id')::uuid;
   tenant=a.business_id;
   if operation='cancel_booking' then
    if payload ? 'reason' and jsonb_typeof(payload->'reason') not in ('string','null') then raise exception 'invalid';end if;
    if length(payload->>'reason')>300 then raise exception 'invalid';end if;
    q=q||jsonb_build_object('reason',nullif(btrim(payload->>'reason'),''));
   end if;
   if operation='update_booking_status' and (jsonb_typeof(payload->'status')<>'string' or payload->>'status' not in ('completed','no_show')) then raise exception 'invalid';end if;
  end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 if tenant is null then raise exception 'FORBIDDEN' using errcode='42501';end if;
 -- Business first; volatile engine obtains fresh snapshots after any wait.
 perform 1 from public.businesses where id=tenant for update;
 at_time=clock_timestamp();
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 manager=private.has_business_role(tenant,array['owner','manager']);
 if manual and not manager then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if operation not in ('create_booking','create_manual_booking') then
  select * into a from public.appointments where id=(payload->>'id')::uuid and business_id=tenant for update;
  if not found or not (manager or a.customer_user_id=actor) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if operation='update_booking_status' and not manager then raise exception 'FORBIDDEN' using errcode='42501';end if;
 end if;
 hash=encode(extensions.digest(convert_to(q::text,'UTF8'),'sha256'),'hex');
 -- Serialize actor/op/key even across distinct businesses; nonblocking admission
 -- avoids taking a cross-business lock out of order. Uncertain concurrent retry
 -- receives TEMPORARY_FAILURE and can retry the identical key safely.
 if not pg_try_advisory_xact_lock(hashtextextended(actor::text||operation||key,0)) then raise exception 'TEMPORARY_FAILURE' using errcode='40001';end if;
 select * into request from private.booking_requests r where r.actor_id=actor and r.operation=mutate_booking.operation and r.idempotency_key=key;
 if found then
  if request.request_hash<>hash then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
  return request.response;
 end if;
 if not exists(select 1 from public.businesses where id=tenant and active and status<>'suspended' and (operation<>'create_booking' or status='published')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if operation in ('create_booking','create_manual_booking') then
  select * into s from public.services where id=offer and business_id=tenant and active;
  if not found then raise exception 'SLOT_TAKEN' using errcode='23P01';end if;
  if expected<>s.price_cents then raise exception 'PRICE_CHANGED' using errcode='22023';end if;
  select jsonb_build_object('leadMinutes',lead_minutes,'horizonDays',horizon_days,'slotStepMinutes',slot_step_minutes,'cancellationCutoffMinutes',cancellation_cutoff_minutes,'policyVersion',policy_version) into policy from public.booking_settings where business_id=tenant;
  policy=coalesce(policy,'{"leadMinutes":60,"horizonDays":60,"slotStepMinutes":15,"cancellationCutoffMinutes":1440,"policyVersion":0}'::jsonb);
  a.business_id=tenant;a.service_id=offer;a.location_id=place;a.price_cents_snapshot=s.price_cents;a.duration_minutes_snapshot=s.duration_minutes;
  a.buffer_before_minutes_snapshot=s.buffer_before_minutes;a.buffer_after_minutes_snapshot=s.buffer_after_minutes;a.service_name_snapshot=s.name;a.policy_snapshot=policy;
 else
  if a.version<>(payload->>'expectedVersion')::integer then raise exception 'VERSION_CONFLICT' using errcode='40001';end if;
  if a.status<>'confirmed' then raise exception 'INVALID_STATUS_TRANSITION' using errcode='22023';end if;
  prior=private.booking_dto(a);
  if operation in ('cancel_booking','reschedule_booking') and (a.starts_at<=at_time or (not manager and a.starts_at-at_time<make_interval(mins=>(a.policy_snapshot->>'cancellationCutoffMinutes')::integer))) then raise exception 'CANCELLATION_NOT_ALLOWED' using errcode='22023';end if;
 end if;
 if operation in ('create_booking','create_manual_booking','reschedule_booking') then
  if operation='reschedule_booking' and expected<>a.price_cents_snapshot then raise exception 'PRICE_CHANGED' using errcode='22023';end if;
  lead=(a.policy_snapshot->>'leadMinutes')::integer;horizon=(a.policy_snapshot->>'horizonDays')::integer;grid=(a.policy_snapshot->>'slotStepMinutes')::integer;
  if start_time<at_time+make_interval(mins=>lead) or start_time>at_time+make_interval(mins=>horizon*1440)
   or extract(second from start_time)<>0 or (extract(hour from start_time at time zone 'Europe/Nicosia')::integer*60+extract(minute from start_time at time zone 'Europe/Nicosia')::integer)%grid<>0 then raise exception 'SLOT_TAKEN' using errcode='23P01';end if;
  if operation='reschedule_booking' and provider is null then provider=a.staff_id;end if;
  occupied=tstzrange(start_time-make_interval(mins=>a.buffer_before_minutes_snapshot),start_time+make_interval(mins=>a.duration_minutes_snapshot+a.buffer_after_minutes_snapshot),'[)');
  day=(start_time at time zone 'Europe/Nicosia')::date;
  perform 1 from public.staff st where st.business_id=tenant and (provider is null or st.id=provider) order by st.id for update;
  select st.id into selected from public.staff st where st.business_id=tenant and (provider is null or st.id=provider)
   and private.booking_inventory(tenant,a.location_id,a.service_id,st.id,operation='create_booking')
   and private.booking_interval(tenant,a.location_id,st.id,occupied,
    private.availability_working_windows(tenant,a.location_id,null,day-1,day+1),private.availability_working_windows(tenant,a.location_id,st.id,day-1,day+1),a.id)
   order by st.id limit 1;
  if selected is null then raise exception 'SLOT_TAKEN' using errcode='23P01';end if;
 end if;
 if operation in ('create_booking','create_manual_booking') then
  insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by,created_at,updated_at)
  values(tenant,place,offer,selected,case when manual then null else actor end,case when manual then 'manual' else q->>'source' end,start_time,start_time+make_interval(mins=>a.duration_minutes_snapshot),lower(occupied),upper(occupied),a.price_cents_snapshot,a.duration_minutes_snapshot,a.buffer_before_minutes_snapshot,a.buffer_after_minutes_snapshot,a.service_name_snapshot,a.policy_snapshot,actor,at_time,at_time) returning * into a;
  if manual then insert into private.manual_booking_contacts(appointment_id,business_id,contact_name,contact_phone) values(a.id,tenant,q->>'contactName',q->>'contactPhone');end if;
  perform private.booking_record(a,'created',null,at_time);
 elsif operation='reschedule_booking' then
  update public.appointments set staff_id=selected,starts_at=start_time,ends_at=start_time+make_interval(mins=>a.duration_minutes_snapshot),occupied_from=lower(occupied),occupied_until=upper(occupied),version=version+1 where id=a.id returning * into a;
  perform private.booking_record(a,'rescheduled',prior,at_time);
 else
  target_status=case when operation='cancel_booking' then 'cancelled' else payload->>'status' end;
  if target_status='completed' and at_time<a.ends_at or target_status='no_show' and at_time<a.starts_at then raise exception 'INVALID_STATUS_TRANSITION' using errcode='22023';end if;
  update public.appointments set status=target_status,version=version+1,cancelled_by=case when target_status='cancelled' then actor end,cancelled_at=case when target_status='cancelled' then at_time end,cancellation_reason=case when target_status='cancelled' then q->>'reason' end where id=a.id returning * into a;
  perform private.booking_record(a,target_status,prior,at_time);
 end if;
 response=private.booking_dto(a);
 insert into private.booking_requests(actor_id,operation,idempotency_key,request_hash,business_id,appointment_id,response) values(actor,operation,key,hash,tenant,a.id,response);
 return response;
exception
 when exclusion_violation then raise exception 'SLOT_TAKEN' using errcode='23P01';
 when unique_violation then raise exception 'TEMPORARY_FAILURE' using errcode='40001';
 when check_violation or foreign_key_violation or not_null_violation or invalid_text_representation or datetime_field_overflow or numeric_value_out_of_range then raise exception 'VALIDATION' using errcode='22023';
end;$$;

create function public.create_booking(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.mutate_booking('create_booking',payload);$$;
create function public.create_manual_booking(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.mutate_booking('create_manual_booking',payload);$$;
create function public.cancel_booking(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.mutate_booking('cancel_booking',payload);$$;
create function public.reschedule_booking(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.mutate_booking('reschedule_booking',payload);$$;
create function public.update_booking_status(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.mutate_booking('update_booking_status',payload);$$;

-- Contacts are separately authorized and never appear in confirmation/search.
create function public.get_manual_booking_contact(appointment uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 select jsonb_build_object('name',c.contact_name,'phone',c.contact_phone) into result from private.manual_booking_contacts c where c.appointment_id=appointment and private.has_business_role(c.business_id,array['owner','manager']);
 if result is null then raise exception 'FORBIDDEN' using errcode='42501';end if;return result;
end;$$;

create function private.validate_booking_reservations(tenant uuid) returns void language plpgsql set search_path='' as $$
declare a public.appointments;day date;at_time timestamptz=clock_timestamp();
begin
 for a in select * from public.appointments where business_id=tenant and status='confirmed' and occupied_until>at_time order by id loop
  day=(a.starts_at at time zone 'Europe/Nicosia')::date;
  if not private.booking_inventory(tenant,a.location_id,a.service_id,a.staff_id,false)
   or not private.booking_interval(tenant,a.location_id,a.staff_id,tstzrange(a.occupied_from,a.occupied_until,'[)'),private.availability_working_windows(tenant,a.location_id,null,day-1,day+1),private.availability_working_windows(tenant,a.location_id,a.staff_id,day-1,day+1),a.id)
   then raise exception 'RESERVATION_CONFLICT' using errcode='22023';end if;
 end loop;
end;$$;
-- Wrap actual current operational implementations, including Stage 0.5 fixes.
-- Validate after all child writes, before returning, under their business lock.
do $wrappers$
declare f record;args text;call_args text;return_type text;
begin
 for f in select p.oid,p.proname,p.proargnames from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any(array['save_operational_service','save_operational_staff','replace_weekly_hours','save_operational_exception','remove_operational_exception','save_booking_settings']) loop
  args=pg_get_function_arguments(f.oid);return_type=pg_get_function_result(f.oid);
  select string_agg(quote_ident(x),',' order by i) into call_args from unnest(f.proargnames) with ordinality u(x,i);
  execute format('alter function %s set schema private',f.oid::regprocedure);
  execute format('create function public.%I(%s) returns %s language plpgsql security definer set search_path='''' as $body$ declare result %s; begin %s private.%I(%s); perform private.validate_booking_reservations(business); %s end;$body$',
   f.proname,args,return_type,case when return_type='void' then 'integer' else return_type end,case when return_type='void' then 'perform' else 'result:=' end,f.proname,call_args,case when return_type='void' then 'return;' else 'return result;' end);
  execute format('revoke all on function private.%I(%s) from public,anon,authenticated,service_role',f.proname,pg_get_function_identity_arguments(f.oid));
 end loop;
end;$wrappers$;

-- All private helpers are denied by default. Only the authenticated dispatcher
-- (with fixed operation whitelist) and the narrow RLS predicate need execute.
revoke all on function private.mutate_booking(text,jsonb),private.appointment_read(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.mutate_booking(text,jsonb),private.appointment_read(uuid,uuid,uuid) to authenticated;
do $grants$
declare f record;
begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any(array['create_booking','create_manual_booking','cancel_booking','reschedule_booking','update_booking_status','get_manual_booking_contact','save_operational_service','save_operational_staff','replace_weekly_hours','save_operational_exception','remove_operational_exception','save_booking_settings']) loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.oid::regprocedure);
 execute format('grant execute on function %s to authenticated',f.oid::regprocedure);
 end loop;
end;$grants$;
commit;
