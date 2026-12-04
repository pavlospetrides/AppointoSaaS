begin;

-- Booking events/reminder scheduling remain exclusively in private.booking_record.
alter table private.notification_outbox add column claim_id uuid;
create index outbox_due on private.notification_outbox(coalesce(next_attempt_at,scheduled_at),id) where status='pending';

create table public.notifications (
 id uuid primary key default gen_random_uuid(), outbox_id uuid not null references private.notification_outbox(id),
 user_id uuid not null references public.profiles(id), business_id uuid not null references public.businesses(id),
 appointment_id uuid not null references public.appointments(id), audience text not null check(audience in ('customer','business')),
 kind text not null check(kind in ('created','cancelled','rescheduled','completed','no_show','reminder')),
 created_at timestamptz not null default clock_timestamp(), read_at timestamptz,
 unique(outbox_id,user_id)
);
create index notifications_inbox on public.notifications(user_id,created_at desc,id desc);
create index notifications_unread on public.notifications(user_id,id) where read_at is null;
create index notifications_business on public.notifications(business_id,appointment_id);
create index notifications_appointment on public.notifications(appointment_id);

create table private.push_devices (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id),
 installation_id uuid not null, session_id uuid not null, token text not null check(token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{1,200}\]$'),
 platform text not null check(platform in ('ios','android')), active boolean not null default true,
 updated_at timestamptz not null default clock_timestamp(), unique(user_id,installation_id)
);
create index push_devices_session on private.push_devices(session_id) where active;
create unique index push_devices_active_token on private.push_devices(token) where active;

create table private.notification_settings (
 singleton boolean primary key default true check(singleton), worker_enabled boolean not null default true,
 scheduler_enabled boolean not null default false, email_enabled boolean not null default false, push_enabled boolean not null default false
);
insert into private.notification_settings default values;
create table private.notification_deliveries (
 id uuid primary key default gen_random_uuid(), notification_id uuid not null references public.notifications(id),
 device_id uuid references private.push_devices(id), channel text not null check(channel in ('email','push')),
 status text not null default 'pending' check(status in ('pending','sending','sent','receipt_pending','failed','suppressed','uncertain')),
 attempts integer not null default 0 check(attempts between 0 and 5), next_attempt_at timestamptz not null default clock_timestamp(),
 claim_id uuid, lease_until timestamptz, ticket text check(length(ticket)<=200), token_snapshot text,
 unique nulls not distinct(notification_id,channel,device_id), check((channel='push')=(device_id is not null))
);
create index notification_deliveries_due on private.notification_deliveries(next_attempt_at,id) where status in ('pending','sending','receipt_pending');
create index notification_deliveries_device on private.notification_deliveries(device_id);
create table private.notification_delivery_evidence (
 id bigint generated always as identity primary key, outbox_id uuid references private.notification_outbox(id),
 delivery_id uuid references private.notification_deliveries(id), claim_id uuid not null,
 outcome text not null check(outcome in ('in_app','retry','permanent','uncertain','sent','ticket','invalid','suppressed','lease_recovered','receipt_expired')),
 created_at timestamptz not null default clock_timestamp(), check((outbox_id is null)<>(delivery_id is null))
);
create index notification_evidence_outbox on private.notification_delivery_evidence(outbox_id);
create index notification_evidence_delivery on private.notification_delivery_evidence(delivery_id);
create trigger notification_evidence_append_only before update or delete on private.notification_delivery_evidence for each row execute function private.append_only_booking();

alter table public.notifications enable row level security;
alter table public.notifications force row level security;
alter table private.push_devices enable row level security;
alter table private.push_devices force row level security;
alter table private.notification_settings enable row level security;
alter table private.notification_settings force row level security;
alter table private.notification_deliveries enable row level security;
alter table private.notification_deliveries force row level security;
alter table private.notification_delivery_evidence enable row level security;
alter table private.notification_delivery_evidence force row level security;
revoke all on public.notifications,private.push_devices,private.notification_settings,private.notification_deliveries,private.notification_delivery_evidence from public,anon,authenticated,service_role;
revoke all on sequence private.notification_delivery_evidence_id_seq from public,anon,authenticated,service_role;

create function private.notification_visible(n public.notifications) returns boolean language sql stable set search_path='' as $$
 select n.user_id=auth.uid() and exists(select 1 from public.appointments a where a.id=n.appointment_id and a.business_id=n.business_id
 and ((n.audience='customer' and a.customer_user_id=auth.uid()) or (n.audience='business' and (private.has_business_role(a.business_id,array['owner','manager']) or private.is_own_staff(a.business_id,a.staff_id)))));
$$;
create function private.notification_center(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); op text:=payload->>'operation'; allowed text[]; lim integer; off integer; items jsonb; total integer; n uuid; install uuid; tok text; sid uuid;
begin
 if not private.verified_actor() or payload->>'expectedActorId' is distinct from actor::text then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if jsonb_typeof(payload)<>'object' then raise exception 'VALIDATION';end if;
 allowed=case op when 'inbox' then array['limit','offset','businessId'] when 'read' then array['id','read'] when 'readAll' then array['businessId'] when 'resolve' then array['id'] when 'registerDevice' then array['installationId','token','platform'] when 'removeDevice' then array['installationId'] else null end;
 if allowed is null or exists(select 1 from jsonb_object_keys(payload) k where k<>all(allowed||array['operation','expectedActorId'])) then raise exception 'VALIDATION';end if;
 if payload ? 'businessId' and (jsonb_typeof(payload->'businessId')<>'string' or not private.has_business_role((payload->>'businessId')::uuid,array['owner','manager','staff'])) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if op='inbox' then
  lim=coalesce((payload->>'limit')::integer,20);off=coalesce((payload->>'offset')::integer,0);
  if lim not between 1 and 50 or off not between 0 and 10000 or (payload ? 'limit' and jsonb_typeof(payload->'limit')<>'number') or (payload ? 'offset' and jsonb_typeof(payload->'offset')<>'number') then raise exception 'VALIDATION';end if;
  select coalesce(jsonb_agg(x.dto order by x.created_at desc,x.id desc),'[]'::jsonb) into items from (
   select n.created_at,n.id,jsonb_build_object('id',n.id,'appointmentId',n.appointment_id,'businessId',case when n.audience='business' then n.business_id else null end,'kind',n.kind,'createdAt',n.created_at,'read',n.read_at is not null) dto
   from public.notifications n where private.notification_visible(n) and (not(payload ? 'businessId') or n.business_id=(payload->>'businessId')::uuid and n.audience='business') order by n.created_at desc,n.id desc limit lim offset off
  ) x;
  select count(*) into total from public.notifications n where private.notification_visible(n) and n.read_at is null and (not(payload ? 'businessId') or n.business_id=(payload->>'businessId')::uuid and n.audience='business');
  return jsonb_build_object('items',items,'unread',total,'nextOffset',case when jsonb_array_length(items)=lim and off+lim<=10000 then off+lim else null end);
 elsif op in ('read','resolve') then
  n=(payload->>'id')::uuid;
  if n is null or not exists(select 1 from public.notifications x where x.id=n and private.notification_visible(x)) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if op='resolve' then return (select jsonb_build_object('appointmentId',x.appointment_id,'businessId',case when x.audience='business' then x.business_id else null end) from public.notifications x where x.id=n);end if;
  if jsonb_typeof(payload->'read') is distinct from 'boolean' then raise exception 'VALIDATION';end if;
  update public.notifications x set read_at=case when (payload->>'read')::boolean then clock_timestamp() else null end where x.id=n;
 elsif op='readAll' then
  update public.notifications x set read_at=clock_timestamp() where private.notification_visible(x) and read_at is null and (not(payload ? 'businessId') or x.business_id=(payload->>'businessId')::uuid and x.audience='business');
 elsif op in ('registerDevice','removeDevice') then
  install=(payload->>'installationId')::uuid;sid=(auth.jwt()->>'session_id')::uuid;
  if install is null or sid is null or not exists(select 1 from auth.sessions s where s.id=sid and s.user_id=actor and (s.not_after is null or s.not_after>clock_timestamp())) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,1414));
  if op='removeDevice' then update private.push_devices set active=false where user_id=actor and installation_id=install;
  else
   tok=payload->>'token';
   if tok is null or tok !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{1,200}\]$' or payload->>'platform' not in ('ios','android') or not(payload ? 'platform') then raise exception 'VALIDATION';end if;
   -- Token ownership cannot be transferred by another account. Logout removes the old registration.
   if exists(select 1 from private.push_devices where token=tok and user_id<>actor and active and exists(select 1 from auth.sessions s where s.id=session_id and (s.not_after is null or s.not_after>clock_timestamp()))) then raise exception 'FORBIDDEN' using errcode='42501';end if;
   update private.push_devices set active=false where token=tok and user_id<>actor;
   if (select count(*) from private.push_devices where user_id=actor and active and installation_id<>install)>=10 then raise exception 'VALIDATION';end if;
   insert into private.push_devices(user_id,installation_id,session_id,token,platform) values(actor,install,sid,tok,payload->>'platform')
   on conflict(user_id,installation_id) do update set token=excluded.token,platform=excluded.platform,session_id=excluded.session_id,active=true,updated_at=clock_timestamp();
  end if;
 end if;
 if not private.verified_actor() then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return jsonb_build_object('accepted',true);
end;$$;
create function public.notification_center(payload jsonb) returns jsonb language sql set search_path='' as $$select private.notification_center(payload);$$;
revoke all on function private.notification_visible(public.notifications),private.notification_center(jsonb),public.notification_center(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.notification_center(jsonb),public.notification_center(jsonb) to authenticated;

-- Version validation suppresses obsolete event delivery as well as obsolete reminders.
create function private.notification_current(o private.notification_outbox) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.appointments a join public.appointment_events e on e.appointment_id=a.id and e.version=o.event_version
 where a.id=o.appointment_id and a.business_id=o.business_id and a.version=o.event_version
 and (o.kind<>'reminder' or a.status='confirmed' and a.starts_at>clock_timestamp() and o.scheduled_at=a.starts_at-interval '24 hours'));
$$;
create function private.notification_worker(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare op text:=payload->>'operation'; job uuid; claim uuid; o private.notification_outbox; d private.notification_deliveries; n public.notifications; a public.appointments; p public.profiles; device private.push_devices; result jsonb; outcome text; current_time timestamptz:=clock_timestamp(); recipients uuid[]; who uuid;
begin
 if jsonb_typeof(payload) is distinct from 'object' or op is null or op not in ('claim','deliver','fail','claimExternal','prepare','settle','receipts','receipt') or exists(select 1 from jsonb_object_keys(payload) k where k<>all(array['operation','id','claimId','outcome','ticket'])) then raise exception 'VALIDATION';end if;
 if not exists(select 1 from private.notification_settings where worker_enabled) then return '[]'::jsonb;end if;
 if op='claim' then
  -- SKIP LOCKED + fresh random identity prevents concurrent or stale acknowledgements.
  with picked as (select id from private.notification_outbox where status='pending' and scheduled_at<=current_time and coalesce(next_attempt_at,scheduled_at)<=current_time and (lease_until is null or lease_until<=current_time) order by coalesce(next_attempt_at,scheduled_at),id limit 20 for update skip locked),
  changed as (update private.notification_outbox x set claim_id=gen_random_uuid(),lease_until=current_time+interval '60 seconds',attempts=x.attempts+1 from picked where x.id=picked.id and x.attempts<5 returning x.id,x.claim_id)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'claimId',claim_id)),'[]'::jsonb) into result from changed;
  update private.notification_outbox set status='failed',lease_until=null where status='pending' and attempts>=5 and lease_until<=current_time;
  return result;
 elsif op='claimExternal' then
  -- Once a provider call may have started, crash recovery never blindly resends it.
  with expired as (update private.notification_deliveries set status='uncertain',lease_until=null where status='sending' and lease_until<=current_time returning id,claim_id)
  insert into private.notification_delivery_evidence(delivery_id,claim_id,outcome) select id,claim_id,'uncertain' from expired;
  with picked as (select x.id from private.notification_deliveries x,private.notification_settings s where x.status='pending' and x.attempts<5 and x.next_attempt_at<=current_time and (x.lease_until is null or x.lease_until<=current_time) and ((x.channel='email' and s.email_enabled) or (x.channel='push' and s.push_enabled)) order by x.next_attempt_at,x.id limit 20 for update of x skip locked),
  changed as (update private.notification_deliveries x set claim_id=gen_random_uuid(),lease_until=current_time+interval '60 seconds',attempts=x.attempts+1 from picked where x.id=picked.id returning x.id,x.claim_id)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'claimId',claim_id)),'[]'::jsonb) into result from changed;
  update private.notification_deliveries set status='failed',lease_until=null where status='pending' and attempts>=5 and lease_until<=current_time;
  return result;
 elsif op='receipts' then
  with expired as(update private.notification_deliveries set status='uncertain',lease_until=null where status='receipt_pending' and next_attempt_at<current_time-interval '24 hours' returning id,coalesce(claim_id,gen_random_uuid()) cid)
  insert into private.notification_delivery_evidence(delivery_id,claim_id,outcome) select id,cid,'receipt_expired' from expired;
  with picked as(select id from private.notification_deliveries where status='receipt_pending' and next_attempt_at<=current_time and (lease_until is null or lease_until<=current_time) order by next_attempt_at,id limit 20 for update skip locked),
  changed as(update private.notification_deliveries x set claim_id=gen_random_uuid(),lease_until=current_time+interval '60 seconds' from picked where x.id=picked.id returning x.id,x.claim_id,x.ticket)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'claimId',claim_id,'ticket',ticket)),'[]'::jsonb) into result from changed;return result;
 end if;
 job=(payload->>'id')::uuid;claim=(payload->>'claimId')::uuid;
 if job is null or claim is null then raise exception 'VALIDATION';end if;
 if op in ('deliver','fail') then
  select * into o from private.notification_outbox where id=job;
  -- Business-first order matches booking transactions, avoiding outbox/appointment deadlocks.
  perform 1 from public.businesses where id=o.business_id for update;
  perform 1 from public.appointments where id=o.appointment_id for share;
  select * into o from private.notification_outbox where id=job for update;
  if o.id is null or o.status<>'pending' or o.claim_id is distinct from claim or o.lease_until is null or o.lease_until<=clock_timestamp() then return null;end if;
  if op='fail' then
   update private.notification_outbox set status=case when attempts>=5 then 'failed' else 'pending' end,next_attempt_at=clock_timestamp()+make_interval(secs=>least(3600,30*power(2,attempts-1)::integer)),lease_until=null,claim_id=null where id=job;
   insert into private.notification_delivery_evidence(outbox_id,claim_id,outcome) values(job,claim,'retry');return jsonb_build_object('accepted',true);
  end if;
  if not private.notification_current(o) then update private.notification_outbox set status='superseded',lease_until=null,claim_id=null where id=job;insert into private.notification_delivery_evidence(outbox_id,claim_id,outcome) values(job,claim,'suppressed');return null;end if;
  select * into a from public.appointments where id=o.appointment_id;
  if o.audience='customer' then recipients=array[a.customer_user_id];
  else select array_agg(m.user_id) into recipients from public.business_members m where m.business_id=a.business_id and m.status='active' and (m.role in ('owner','manager') or exists(select 1 from public.staff st where st.id=a.staff_id and st.business_id=a.business_id and st.user_id=m.user_id and st.active));end if;
  if coalesce(cardinality(recipients),0)>100 then raise exception 'RECIPIENT_LIMIT';end if;
  foreach who in array coalesce(recipients,array[]::uuid[]) loop
   if who is null then continue;end if;
   insert into public.notifications(outbox_id,user_id,business_id,appointment_id,audience,kind) values(o.id,who,o.business_id,o.appointment_id,o.audience,o.kind) on conflict(outbox_id,user_id) do nothing;
   select * into n from public.notifications where outbox_id=o.id and user_id=who;
   select * into p from public.profiles where id=who;
   if coalesce((p.preferences->>'emailNotifications')::boolean,false) then insert into private.notification_deliveries(notification_id,channel) values(n.id,'email') on conflict do nothing;end if;
   if coalesce((p.preferences->>'pushNotifications')::boolean,false) then insert into private.notification_deliveries(notification_id,channel,device_id) select n.id,'push',x.id from private.push_devices x join auth.sessions s on s.id=x.session_id and s.user_id=x.user_id where x.user_id=who and x.active and (s.not_after is null or s.not_after>clock_timestamp()) on conflict do nothing;end if;
  end loop;
  update private.notification_outbox set status='sent',lease_until=null,claim_id=null where id=job;
  insert into private.notification_delivery_evidence(outbox_id,claim_id,outcome) values(job,claim,'in_app');return jsonb_build_object('accepted',true);
 end if;
 -- External preflight and receipt settlement share the same fenced lease contract.
 select * into d from private.notification_deliveries where id=job;
 select * into n from public.notifications where id=d.notification_id;
 perform 1 from public.businesses where id=n.business_id for update;
 perform 1 from public.appointments where id=n.appointment_id for share;
 select * into d from private.notification_deliveries where id=job for update;
 if d.id is null or d.claim_id is distinct from claim or d.lease_until is null or d.lease_until<=clock_timestamp() or d.status not in ('pending','sending','receipt_pending') then return null;end if;
 if op='prepare' then
  if d.status<>'pending' then return null;end if;
  select * into o from private.notification_outbox where id=n.outbox_id;
  select * into p from public.profiles where id=n.user_id;
  select * into a from public.appointments where id=n.appointment_id;
  if not private.notification_current(o) or not exists(select 1 from auth.users u where u.id=n.user_id and (u.banned_until is null or u.banned_until<clock_timestamp()))
   or not(case when n.audience='customer' then a.customer_user_id=n.user_id else exists(select 1 from public.business_members m where m.business_id=n.business_id and m.user_id=n.user_id and m.status='active' and (m.role in ('owner','manager') or exists(select 1 from public.staff st where st.id=a.staff_id and st.user_id=m.user_id and st.active))) end)
   or not coalesce((p.preferences->>case when d.channel='push' then 'pushNotifications' else 'emailNotifications' end)::boolean,false) then
   update private.notification_deliveries set status='suppressed',lease_until=null where id=job;insert into private.notification_delivery_evidence(delivery_id,claim_id,outcome) values(job,claim,'suppressed');return null;
  end if;
  if not exists(select 1 from private.notification_settings where case when d.channel='email' then email_enabled else push_enabled end) then update private.notification_deliveries set lease_until=null,next_attempt_at=clock_timestamp()+interval '60 seconds' where id=job;return null;end if;
  if d.channel='push' then
   select * into device from private.push_devices x where x.id=d.device_id and x.active and x.user_id=n.user_id and exists(select 1 from auth.sessions s where s.id=x.session_id and s.user_id=x.user_id and (s.not_after is null or s.not_after>clock_timestamp()));
   if device.id is null then update private.notification_deliveries set status='suppressed',lease_until=null where id=job;return null;end if;
   result=jsonb_build_object('recipient',device.token);
  else result=(select jsonb_build_object('recipient',email) from auth.users where id=n.user_id and email_confirmed_at is not null);end if;
  if result is null then update private.notification_deliveries set status='failed',lease_until=null where id=job;return null;end if;
  update private.notification_deliveries set status='sending',token_snapshot=device.token where id=job;
  return result||jsonb_build_object('id',d.id,'notificationId',n.id,'channel',d.channel,'kind',n.kind,'locale',p.locale);
 elsif op='settle' then
  if d.status<>'sending' then return null;end if;
  outcome=payload->>'outcome';
  if outcome is null or outcome not in ('sent','ticket','invalid','retry','permanent','uncertain') or (outcome='ticket' and (d.channel<>'push' or coalesce(length(payload->>'ticket'),0) not between 1 and 200)) then raise exception 'VALIDATION';end if;
  update private.notification_deliveries set status=case outcome when 'ticket' then 'receipt_pending' when 'sent' then 'sent' when 'retry' then case when attempts>=5 then 'failed' else 'pending' end when 'uncertain' then 'uncertain' else 'failed' end,
   ticket=case when outcome='ticket' then payload->>'ticket' else ticket end,lease_until=null,next_attempt_at=clock_timestamp()+case when outcome='ticket' then interval '15 minutes' else make_interval(secs=>least(3600,30*power(2,attempts-1)::integer)) end where id=job;
 elsif op='receipt' then
  if d.status<>'receipt_pending' then return null;end if;
  outcome=payload->>'outcome';if outcome is null or outcome not in ('sent','invalid','retry','permanent') then raise exception 'VALIDATION';end if;
  update private.notification_deliveries set status=case outcome when 'retry' then 'receipt_pending' when 'sent' then 'sent' else 'failed' end,lease_until=null where id=job;
 else raise exception 'VALIDATION';end if;
 if outcome='invalid' then update private.push_devices set active=false where id=d.device_id and token=d.token_snapshot;end if;
 insert into private.notification_delivery_evidence(delivery_id,claim_id,outcome) values(job,claim,outcome);
 return jsonb_build_object('accepted',true);
end;$$;
create function public.notification_worker(payload jsonb) returns jsonb language sql set search_path='' as $$select private.notification_worker(payload);$$;
revoke all on function private.notification_current(private.notification_outbox),private.notification_worker(jsonb),public.notification_worker(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.notification_worker(jsonb),public.notification_worker(jsonb) to service_role;

-- Guarded development-only scheduler: no public invocation RPC and no inline secret.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create function private.notification_tick() returns void language plpgsql security definer set search_path='' as $$
declare secret text;
begin
 if not exists(select 1 from private.notification_settings where scheduler_enabled and worker_enabled) then return;end if;
 select decrypted_secret into secret from vault.decrypted_secrets where name='rantelio_notification_worker_key';
 if secret is null then return;end if;
 perform net.http_post(url:='https://pdraombytacqqseueuvf.supabase.co/functions/v1/notification-worker',headers:=jsonb_build_object('Content-Type','application/json','apikey',secret),body:='{}'::jsonb,timeout_milliseconds:=45000);
end;$$;
revoke all on function private.notification_tick() from public,anon,authenticated,service_role;
select cron.schedule('rantelio-development-notifications','* * * * *','select private.notification_tick()');
commit;
