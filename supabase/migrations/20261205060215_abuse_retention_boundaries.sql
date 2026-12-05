begin;
alter table private.abuse_windows add column expires_at timestamptz not null default clock_timestamp()+interval '2 days';
create index abuse_windows_expiry on private.abuse_windows(expires_at);

-- Every authenticated write serializes on its actor profile. Recheck after a wait,
-- before accepting the row: deletion cannot race a first association in a new tenant.
create function private.live_actor_write() returns trigger language plpgsql volatile security definer set search_path='' as $$
begin
 if current_setting('role',true)='authenticated' then
 perform 1 from public.profiles where id=auth.uid() for key share;
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 end if;
 return new;
end$$;
do $$declare t text;begin
 foreach t in array array['profiles','businesses','business_members','invitations','appointments','reviews','review_reports','favorites','customer_requests'] loop
 execute format('create trigger security_live_actor_write before insert or update on public.%I for each row execute function private.live_actor_write()',t);
 end loop;
end$$;
create trigger security_live_actor_write before insert or update on private.push_devices for each row execute function private.live_actor_write();
revoke all on function private.live_actor_write() from public,anon,authenticated,service_role;

-- Preserve each original entry point's identity and revoke bypass grants on copies.
do $$declare definition text;begin
 definition=pg_get_functiondef('public.search_marketplace(jsonb)'::regprocedure);
 execute replace(definition,'FUNCTION public.search_marketplace(','FUNCTION private.search_marketplace_before_abuse(');
 definition=pg_get_functiondef('public.search_available_appointments(jsonb)'::regprocedure);
 execute replace(definition,'FUNCTION public.search_available_appointments(','FUNCTION private.search_available_before_abuse(');
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 if position('actor=auth.uid(); manual=' in definition)=0 then raise exception 'Booking abuse anchor mismatch';end if;
 execute replace(definition,'actor=auth.uid(); manual=','actor=auth.uid(); perform private.consume_abuse(''booking'',actor::text,60,60); manual=');
 definition=pg_get_functiondef('private.accept_invitation(text)'::regprocedure);
 if position('if raw_token is null' in definition)=0 then raise exception 'Invitation abuse anchor mismatch';end if;
 execute replace(definition,'if raw_token is null','perform private.consume_abuse(''invitation.redeem'',auth.uid()::text,10,3600); if raw_token is null');
 definition=pg_get_functiondef('private.invite_member(uuid,text,text)'::regprocedure);
 execute replace(definition,'raw_token := encode(','perform private.consume_abuse(''invitation.issue'',auth.uid()::text,30,3600); raw_token := encode(');
 definition=pg_get_functiondef('private.admin_console(jsonb)'::regprocedure);
 -- Its validation wrapper delegates to the canonical core. Rate limit only AAL2 work.
 if position('private.admin_console_core(payload)' in definition)=0 then raise exception 'Admin abuse anchor mismatch';end if;
 execute replace(definition,'return private.admin_console_core(payload);','perform private.consume_abuse(''admin'',auth.uid()::text,120,60); return private.admin_console_core(payload);');
 definition=pg_get_functiondef('public.reserve_business_media_upload(uuid,uuid,uuid,uuid,text,text,text,integer)'::regprocedure);
 if position('perform private.require_media_owner(business,actor,actor_session);' in definition)=0 then raise exception 'Media quota anchor mismatch';end if;
 execute replace(definition,'perform private.require_media_owner(business,actor,actor_session);','perform private.require_media_owner(business,actor,actor_session); perform private.consume_abuse(''media.upload'',actor::text,20,3600);');
 definition=pg_get_functiondef('private.ai_actor(uuid,uuid)'::regprocedure);
 if position('select actor is not null' in definition)=0 then raise exception 'AI actor fence anchor mismatch';end if;
 execute replace(definition,'select actor is not null','select not exists(select 1 from private.privacy_deletions d where d.user_id=actor) and actor is not null');
 definition=pg_get_functiondef('private.notification_worker(jsonb)'::regprocedure);
 if position('if who is null then continue;end if;' in definition)=0 or position('if not private.notification_current(o) or not exists' in definition)=0 then raise exception 'Notification deletion fence anchor mismatch';end if;
 definition=replace(definition,'if who is null then continue;end if;','if who is null or exists(select 1 from private.privacy_deletions x where x.user_id=who) or not exists(select 1 from auth.users u where u.id=who and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())) then continue;end if;');
 execute replace(definition,'if not private.notification_current(o) or not exists','if exists(select 1 from private.privacy_deletions x where x.user_id=n.user_id) or not private.notification_current(o) or not exists');
end$$;
create or replace function public.search_marketplace(filters jsonb default '{}') returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform private.consume_abuse('marketplace',coalesce(auth.uid()::text,'anonymous'),case when auth.uid() is null then 2400 else 240 end,60);
 return private.search_marketplace_before_abuse(filters);
end$$;
create or replace function public.search_available_appointments(filters jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
begin
 perform private.consume_abuse('availability',coalesce(auth.uid()::text,'anonymous'),case when auth.uid() is null then 2400 else 240 end,60);
 return private.search_available_before_abuse(filters);
end$$;
revoke all on function private.search_marketplace_before_abuse(jsonb),private.search_available_before_abuse(jsonb) from public,anon,authenticated,service_role;

create table private.retention_runs (
 execution_id uuid primary key, subject uuid not null references public.profiles(id), policy_revision text,
 dry_run boolean not null, affected integer not null check(affected between 0 and 500), created_at timestamptz not null default clock_timestamp()
);
alter table private.retention_runs enable row level security;
alter table private.retention_runs force row level security;
revoke all on private.retention_runs from public,anon,authenticated,service_role;
create trigger retention_runs_append_only before update or delete on private.retention_runs for each row execute function private.append_only_booking();
-- Disabled by default. Even with approved policy, only a completed reviewed deletion
-- may lose expired abuse counters; no global or unscoped personal-data cleanup exists.
create function public.run_privacy_retention(subject uuid,policy_revision text,execution uuid,dry_run boolean default true) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare count_rows integer;prior private.retention_runs;
begin
 if subject is null or execution is null or dry_run is null then raise exception 'VALIDATION';end if;
 if not dry_run and not exists(select 1 from private.privacy_retention_settings where enabled and approved_policy_revision=run_privacy_retention.policy_revision) then raise exception 'POLICY_VIOLATION';end if;
 if not exists(select 1 from private.privacy_deletions where user_id=subject and state='completed') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(execution::text,1606));
 select * into prior from private.retention_runs where execution_id=execution;
 if prior.execution_id is not null then
 if prior.subject<>subject or prior.policy_revision is distinct from policy_revision or prior.dry_run<>dry_run then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 return jsonb_build_object('dryRun',dry_run,'affected',prior.affected);
 end if;
 if dry_run then select count(*) into count_rows from(select 1 from private.abuse_windows where abuse_windows.subject=run_privacy_retention.subject::text and expires_at<clock_timestamp() limit 500)x;
 else
 with picked as(select scope,abuse_windows.subject,window_start from private.abuse_windows where abuse_windows.subject=run_privacy_retention.subject::text and expires_at<clock_timestamp() order by expires_at,scope,window_start limit 500 for update skip locked),deleted as(delete from private.abuse_windows w using picked p where (w.scope,w.subject,w.window_start)=(p.scope,p.subject,p.window_start) returning 1) select count(*) into count_rows from deleted;
 end if;
 insert into private.retention_runs(execution_id,subject,policy_revision,dry_run,affected) values(execution,subject,policy_revision,dry_run,count_rows);
 return jsonb_build_object('dryRun',dry_run,'affected',count_rows);
end$$;
revoke all on function public.run_privacy_retention(uuid,text,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.run_privacy_retention(uuid,text,uuid,boolean) to service_role;
commit;
