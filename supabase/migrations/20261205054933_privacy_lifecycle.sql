begin;
-- Spending obligations must survive Auth deletion. Existing ledger values are unchanged.
alter table private.ai_requests drop constraint ai_requests_actor_fkey;
alter table private.ai_requests add constraint ai_requests_actor_fkey foreign key(actor) references auth.users(id) on delete restrict;
create table private.privacy_workflows (
 request_id uuid primary key references public.customer_requests(id),
 state text not null default 'received' check(state in ('received','reviewing','approved','executing','completed','refused','blocked')),
 reason text not null default '' check(length(reason)<=500), policy_version text,
 confirmed_at timestamptz, expires_at timestamptz, download_until timestamptz,
 updated_at timestamptz not null default clock_timestamp()
);
create table private.privacy_audit (
 id uuid primary key default gen_random_uuid(), request_id uuid references public.customer_requests(id),
 actor_id uuid not null references public.profiles(id), action text not null,
 previous_state text, new_state text not null, reason text not null check(length(reason)<=500),
 correlation_id uuid not null unique, created_at timestamptz not null default clock_timestamp()
);
create index privacy_audit_request on private.privacy_audit(request_id,created_at,id);
create trigger privacy_audit_append_only before update or delete on private.privacy_audit for each row execute function private.append_only_booking();
create table private.privacy_deletions (
 user_id uuid primary key references public.profiles(id), request_id uuid not null unique references public.customer_requests(id),
 executor_id uuid not null references public.profiles(id), executor_session uuid not null, contact_email text,
 execution_id uuid not null unique default gen_random_uuid(),
 state text not null default 'executing' check(state in ('executing','completed')),
 created_at timestamptz not null default clock_timestamp(), completed_at timestamptz
);
create table private.consent_history (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id),
 purpose text not null check(purpose in ('policy_notice','email_notifications','push_notifications')),
 policy_version text not null, granted boolean not null,
 retry_key uuid not null, created_at timestamptz not null default clock_timestamp(), unique(user_id,retry_key)
);
create index consent_history_user on private.consent_history(user_id,created_at,id);
create trigger consent_history_append_only before update or delete on private.consent_history for each row execute function private.append_only_booking();
create table private.abuse_windows (
 scope text not null, subject text not null, window_start bigint not null, units integer not null check(units>0),
 primary key(scope,subject,window_start)
);
create table private.privacy_retention_settings (
 singleton boolean primary key default true check(singleton), enabled boolean not null default false,
 approved_policy_revision text, check(not enabled or approved_policy_revision is not null)
);
insert into private.privacy_retention_settings default values;
do $$declare t text;begin
 foreach t in array array['privacy_workflows','privacy_audit','privacy_deletions','consent_history','abuse_windows','privacy_retention_settings'] loop
 execute format('alter table private.%I enable row level security',t);
 execute format('alter table private.%I force row level security',t);
 execute format('revoke all on private.%I from public,anon,authenticated,service_role',t);
 end loop;
end$$;

-- Preserve the function OID: existing RLS expressions depend on it.
do $$declare definition text;begin
 definition=pg_get_functiondef('private.verified_actor()'::regprocedure);
 if position('select (select auth.uid()) is not null' in definition)=0 then raise exception 'Actor definition mismatch';end if;
 execute replace(definition,'select (select auth.uid()) is not null','select not exists(select 1 from private.privacy_deletions d where d.user_id=auth.uid()) and (select auth.uid()) is not null');
end$$;
alter function private.verified_actor() volatile;

create function private.consume_abuse(scope text,subject text,maximum integer,seconds integer) returns void language plpgsql volatile security definer set search_path='' as $$
declare bucket bigint; admitted integer;
begin
 if scope is null or subject is null or maximum not between 1 and 10000 or seconds not between 1 and 86400 then raise exception 'VALIDATION';end if;
 bucket=floor(extract(epoch from clock_timestamp())/seconds)::bigint;
 insert into private.abuse_windows as w(scope,subject,window_start,units) values(scope,subject,bucket,1)
 on conflict on constraint abuse_windows_pkey do update set units=w.units+1 where w.units<maximum returning units into admitted;
 if admitted is null then raise exception 'RATE_LIMITED' using errcode='P0001',hint='Retry after the current time window; no request was accepted.';end if;
end$$;
create function private.privacy_recent_actor(expected uuid) returns void language plpgsql volatile security definer set search_path='' as $$
begin
 if expected is distinct from auth.uid() or not private.verified_actor() then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and (s.not_after is null or s.not_after>clock_timestamp()))
 or not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr')='array' then auth.jwt()->'amr' else '[]'::jsonb end) m
 where m->>'method' in ('password','totp','mfa/totp') and m->>'timestamp' ~ '^[0-9]{1,12}$'
 and (m->>'timestamp')::numeric between extract(epoch from clock_timestamp())-900 and extract(epoch from clock_timestamp())+30)
 then raise exception 'RECENT_AUTH_REQUIRED' using errcode='42501';end if;
end$$;
create function private.privacy_request_projection(r public.customer_requests,w private.privacy_workflows) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'kind',r.kind,'state',coalesce(w.state,case r.status when 'resolved' then 'completed' when 'declined' then 'refused' when 'processing' then 'reviewing' else 'received' end),
 'reason',coalesce(w.reason,''),'createdAt',r.created_at,'expiresAt',w.expires_at);
$$;
create function private.privacy_export_rows(actor uuid,category text,page_offset integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if category='profile' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('id',p.id,'displayName',p.display_name,'phone',p.phone,'locale',p.locale,'preferences',p.preferences,'createdAt',p.created_at,'email',u.email) x from public.profiles p join auth.users u on u.id=p.id where p.id=actor offset page_offset limit 101)q;
 elsif category='consents' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('purpose',purpose,'policyVersion',policy_version,'granted',granted,'createdAt',created_at)x from private.consent_history where user_id=actor order by created_at,id offset page_offset limit 101)q;
 elsif category='bookings' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('id',id,'reference',reference,'businessId',business_id,'serviceName',service_name_snapshot,'status',status,'startsAt',starts_at,'endsAt',ends_at,'priceCents',price_cents_snapshot,'durationMinutes',duration_minutes_snapshot,'policy',policy_snapshot,'createdAt',created_at,'source',source)x from public.appointments where customer_user_id=actor order by created_at,id offset page_offset limit 101)q;
 elsif category='reviews' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('id',id,'appointmentId',appointment_id,'businessId',business_id,'rating',rating,'body',body,'status',status,'response',response,'createdAt',created_at)x from public.reviews where customer_user_id=actor order by created_at,id offset page_offset limit 101)q;
 elsif category='favorites' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('businessId',business_id,'createdAt',created_at)x from public.favorites where user_id=actor order by created_at,business_id offset page_offset limit 101)q;
 elsif category='notifications' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('id',id,'businessId',business_id,'appointmentId',appointment_id,'audience',audience,'kind',kind,'createdAt',created_at,'readAt',read_at)x from public.notifications where user_id=actor order by created_at,id offset page_offset limit 101)q;
 elsif category='requests' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('id',r.id,'kind',r.kind,'body',r.body,'status',r.status,'createdAt',r.created_at,'privacyState',w.state,'reason',w.reason)x from public.customer_requests r left join private.privacy_workflows w on w.request_id=r.id where r.user_id=actor order by r.created_at,r.id offset page_offset limit 101)q;
 elsif category='memberships' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('businessId',business_id,'role',role,'status',status,'createdAt',created_at)x from public.business_members where user_id=actor order by created_at,business_id offset page_offset limit 101)q;
 elsif category='invitations' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('id',i.id,'businessId',i.business_id,'role',i.role,'expiresAt',i.expires_at,'redeemedAt',i.redeemed_at)x from public.invitations i where i.invited_email=(select lower(email) from auth.users where id=actor) order by i.created_at,i.id offset page_offset limit 101)q;
 elsif category='usage' then
 select coalesce(jsonb_agg(x),'[]') into result from(select jsonb_build_object('aiRequests',count(*),'reservedMicroeur',coalesce(sum(reserved_microeur),0),'providerEnabled',false)x from private.ai_requests where actor=privacy_export_rows.actor offset page_offset limit 101)q;
 else raise exception 'VALIDATION' using errcode='22023';end if;
 return result;
end$$;

-- Privacy command implementations are defined below; all grants are explicit at the end.
create function private.privacy_account(payload jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid();op text:=payload->>'operation';off integer:=0;request_row public.customer_requests;w private.privacy_workflows;result jsonb;expires timestamptz;category text;
begin
 if not private.verified_actor() or payload->>'expectedActorId' is distinct from actor::text then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>4096 then raise exception 'VALIDATION' using errcode='22023';end if;
 if payload ? 'offset' and (jsonb_typeof(payload->'offset')<>'number' or payload->>'offset'!~'^[0-9]+$') then raise exception 'VALIDATION' using errcode='22023';end if;
 off=coalesce((payload->>'offset')::integer,0);if off not between 0 and 10000 then raise exception 'VALIDATION' using errcode='22023';end if;
 if op='requests' then
 if (payload-array['operation','expectedActorId','offset'])<>'{}'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 perform private.consume_abuse('privacy.read',actor::text,120,60);
 select coalesce(jsonb_agg(private.privacy_request_projection(q,wf) order by q.created_at desc,q.id),'[]') into result from(select * from public.customer_requests where user_id=actor and kind<>'support' order by created_at desc,id offset off limit 20)q left join private.privacy_workflows wf on wf.request_id=q.id;
 return jsonb_build_object('requests',result,'nextOffset',case when exists(select 1 from public.customer_requests where user_id=actor and kind<>'support' offset off+20) then off+20 else null end);
 elsif op in ('submit','acknowledge') then
 if payload->'confirmation' is distinct from 'true'::jsonb or payload->>'policyVersion' is distinct from '2026-12-05' or (payload-array['operation','expectedActorId','kind','retryKey','confirmation','policyVersion'])<>'{}'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 perform private.privacy_recent_actor(actor);
 perform 1 from public.profiles where id=actor for update;perform private.privacy_recent_actor(actor);
 if op='acknowledge' then
 perform private.consume_abuse('privacy.acknowledge',actor::text,20,86400);
 insert into private.consent_history(user_id,purpose,policy_version,granted,retry_key) values(actor,'policy_notice','2026-12-05',true,(payload->>'retryKey')::uuid) on conflict do nothing;
 if not exists(select 1 from private.consent_history where user_id=actor and retry_key=(payload->>'retryKey')::uuid and purpose='policy_notice' and policy_version='2026-12-05' and granted) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 return jsonb_build_object('accepted',true);
 end if;
 if coalesce(payload->>'kind','') not in ('data_access','export','deletion') or payload->>'retryKey' is null then raise exception 'VALIDATION' using errcode='22023';end if;
 select * into request_row from public.customer_requests where user_id=actor and retry_key=(payload->>'retryKey')::uuid;
 if request_row.id is not null then
 if request_row.kind is distinct from payload->>'kind' then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 select * into w from private.privacy_workflows where request_id=request_row.id;
 if w.confirmed_at is null then raise exception 'CONFIRMATION_REQUIRED';end if;
 return jsonb_build_object('accepted',true,'requestId',request_row.id,'state',w.state);
 end if;
 perform private.consume_abuse('privacy.submit',actor::text,5,86400);
 insert into public.customer_requests(user_id,retry_key,kind) values(actor,(payload->>'retryKey')::uuid,payload->>'kind') returning * into request_row;
 insert into private.privacy_workflows(request_id,policy_version,confirmed_at) values(request_row.id,'2026-12-05',clock_timestamp());
 insert into private.privacy_audit(request_id,actor_id,action,new_state,reason,correlation_id) values(request_row.id,actor,'submitted','received','Explicit owner confirmation',(payload->>'retryKey')::uuid);
 return jsonb_build_object('accepted',true,'requestId',request_row.id,'state','received');
 elsif op='export' then
 if (payload-array['operation','expectedActorId','requestId','category','offset'])<>'{}'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 perform private.privacy_recent_actor(actor);perform private.consume_abuse('privacy.export',actor::text,180,60);
 select * into request_row from public.customer_requests where id=(payload->>'requestId')::uuid and user_id=actor and kind in ('data_access','export') for update;
 if request_row.id is null then raise exception 'NOT_FOUND';end if;
 perform private.privacy_recent_actor(actor);
 select * into w from private.privacy_workflows where request_id=request_row.id for update;
 if w.state not in ('approved','completed') or w.expires_at is null or w.expires_at<=clock_timestamp() then raise exception 'EXPORT_EXPIRED';end if;
 if w.download_until is null then update private.privacy_workflows set download_until=least(expires_at,clock_timestamp()+interval '10 minutes') where request_id=w.request_id returning * into w;end if;
 if w.download_until<=clock_timestamp() then raise exception 'EXPORT_EXPIRED';end if;
 category=payload->>'category';result=private.privacy_export_rows(actor,category,off);
 if octet_length(result::text)>1048576 or (off=10000 and jsonb_array_length(result)>100) then raise exception 'EXPORT_TOO_LARGE';end if;
 expires=w.download_until;
 return jsonb_build_object('format','rantelio-personal-data-v1','category',category,'generatedAt',clock_timestamp(),'expiresAt',expires,'rows',(select coalesce(jsonb_agg(value order by ordinality),'[]') from jsonb_array_elements(result) with ordinality where ordinality<=100),'nextOffset',case when jsonb_array_length(result)>100 then off+100 else null end);
 elsif op='completeExport' then
 if (payload-array['operation','expectedActorId','requestId'])<>'{}'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 perform private.privacy_recent_actor(actor);
 select * into request_row from public.customer_requests where id=(payload->>'requestId')::uuid and user_id=actor and kind in ('data_access','export') for update;
 if request_row.id is null then raise exception 'NOT_FOUND';end if;
 perform private.privacy_recent_actor(actor);
 select * into w from private.privacy_workflows where request_id=request_row.id for update;
 if w.state not in ('approved','completed') or w.download_until is null or w.download_until<=clock_timestamp() then raise exception 'EXPORT_EXPIRED';end if;
 if w.state='approved' then
 update private.privacy_workflows set state='completed',updated_at=clock_timestamp() where request_id=w.request_id;
 update public.customer_requests set status='resolved' where id=w.request_id;
 insert into private.privacy_audit(request_id,actor_id,action,previous_state,new_state,reason,correlation_id) values(w.request_id,actor,'export_acknowledged','approved','completed','Owner acknowledged receiving JSON export',gen_random_uuid());
 end if;
 return jsonb_build_object('accepted',true,'requestId',request_row.id,'state','completed');
 end if;
 raise exception 'VALIDATION' using errcode='22023';
end$$;
create function public.privacy_account(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.privacy_account(payload);$$;

-- Independent notification choices are not marketing consent or a blanket lawful basis.
create function private.record_preference_history() returns trigger language plpgsql security definer set search_path='' as $$
declare key text;
begin
 foreach key in array array['emailNotifications','pushNotifications'] loop
 if coalesce((new.preferences->>key)::boolean,false) is distinct from coalesce((old.preferences->>key)::boolean,false) then
 insert into private.consent_history(user_id,purpose,policy_version,granted,retry_key) values(new.id,case key when 'emailNotifications' then 'email_notifications' else 'push_notifications' end,'2026-12-05',coalesce((new.preferences->>key)::boolean,false),gen_random_uuid());end if;
 end loop;return new;
end$$;
create trigger record_preference_history after update of preferences on public.profiles for each row execute function private.record_preference_history();

create function private.privacy_deletion_blockers(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.business_members where user_id=target and status='active')
 or exists(select 1 from public.staff where user_id=target and active)
 or exists(select 1 from public.businesses where created_by=target and status<>'suspended')
 or exists(select 1 from public.appointments where (customer_user_id=target or staff_id in(select id from public.staff where user_id=target)) and status='confirmed')
 or exists(select 1 from private.platform_admins where user_id=target and active);
$$;
create function private.privacy_admin(payload jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid();op text:=payload->>'operation';off integer;target uuid;request_row public.customer_requests;w private.privacy_workflows;next_state text;reason text;correlation uuid;result jsonb;d private.privacy_deletions;prior private.privacy_audit;
begin
 perform private.require_admin(actor);
 if payload->>'expectedActorId' is distinct from actor::text then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if payload is null or jsonb_typeof(payload)<>'object' or octet_length(payload::text)>4096 then raise exception 'VALIDATION' using errcode='22023';end if;
 perform private.consume_abuse('privacy.admin',actor::text,60,60);
 if op='queue' then
 if (payload-array['operation','expectedActorId','offset'])<>'{}'::jsonb or (payload?'offset' and (jsonb_typeof(payload->'offset')<>'number' or payload->>'offset'!~'^[0-9]+$')) then raise exception 'VALIDATION' using errcode='22023';end if;
 off=coalesce((payload->>'offset')::integer,0);if off not between 0 and 10000 then raise exception 'VALIDATION' using errcode='22023';end if;
 -- Routing facts only: no user identifier, email, body, or personal export.
 select coalesce(jsonb_agg(private.privacy_request_projection(q,wf) order by q.created_at,q.id),'[]') into result from(select * from public.customer_requests where kind<>'support' order by created_at,id offset off limit 20)q left join private.privacy_workflows wf on wf.request_id=q.id;
 return jsonb_build_object('requests',result,'nextOffset',case when exists(select 1 from public.customer_requests where kind<>'support' offset off+20) then off+20 else null end);
 elsif op='retentionDryRun' then
 if (payload-array['operation','expectedActorId'])<>'{}'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 return jsonb_build_object('enabled',(select enabled from private.privacy_retention_settings),'counts',jsonb_build_object('expiredExportWindows',(select count(*) from private.privacy_workflows where expires_at<clock_timestamp()),'expiredAbuseWindows',0));
 end if;
 if op is null or op not in ('review','executeDeletion') or payload->'confirmation' is distinct from 'true'::jsonb or jsonb_typeof(payload->'expectedState') is distinct from 'string' or length(btrim(coalesce(payload->>'reason',''))) not between 1 and 500 or payload->>'correlationId' is null
 or (payload-array['operation','expectedActorId','requestId','expectedState','reason','correlationId','confirmation','action'])<>'{}'::jsonb then raise exception 'VALIDATION' using errcode='22023';end if;
 target=(payload->>'requestId')::uuid;reason=btrim(payload->>'reason');correlation=(payload->>'correlationId')::uuid;
 select * into request_row from public.customer_requests where id=target and kind<>'support';
 if request_row.id is null then raise exception 'NOT_FOUND';end if;
 -- Same business-first order as booking; never silently cancel or transfer responsibilities.
 perform 1 from public.businesses b where b.created_by=request_row.user_id or exists(select 1 from public.business_members m where m.business_id=b.id and m.user_id=request_row.user_id) or exists(select 1 from public.appointments a where a.business_id=b.id and a.customer_user_id=request_row.user_id) order by b.id for update;
 perform 1 from public.profiles where id=request_row.user_id for update;
 perform 1 from public.customer_requests where id=target for update;
 perform private.require_admin(actor);
 if request_row.user_id=actor then raise exception 'POLICY_VIOLATION';end if;
 insert into private.privacy_workflows(request_id) values(target) on conflict do nothing;
 select * into w from private.privacy_workflows where request_id=target for update;
 select * into prior from private.privacy_audit where correlation_id=correlation;
 if prior.id is not null then
 if prior.request_id is distinct from target or prior.actor_id<>actor or prior.reason<>reason or prior.action<>(case when op='executeDeletion' then 'deletion_started' else payload->>'action' end) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 if op='review' then return jsonb_build_object('accepted',true,'requestId',target,'state',w.state);end if;
 elsif w.state is distinct from payload->>'expectedState' then raise exception 'STALE_STATE';end if;
 if op='review' then
 if payload->>'action'='review' and w.state='received' then next_state='reviewing';
 elsif payload->>'action'='approve' and w.state='reviewing' and w.confirmed_at is not null then next_state='approved';
 elsif payload->>'action'='refuse' and w.state in ('received','reviewing','approved','blocked') then next_state='refused';
 else raise exception 'POLICY_VIOLATION';end if;
 update private.privacy_workflows set state=next_state,reason=privacy_admin.reason,expires_at=case when next_state='approved' and request_row.kind<>'deletion' then clock_timestamp()+interval '24 hours' else null end,updated_at=clock_timestamp() where request_id=target;
 update public.customer_requests set status=case when next_state='refused' then 'declined' else 'processing' end where id=target;
 insert into private.privacy_audit(request_id,actor_id,action,previous_state,new_state,reason,correlation_id) values(target,actor,payload->>'action',w.state,next_state,reason,correlation);
 return jsonb_build_object('accepted',true,'requestId',target,'state',next_state);
 end if;
 if request_row.kind<>'deletion' or w.confirmed_at is null or w.state not in ('approved','executing','completed') then raise exception 'POLICY_VIOLATION';end if;
 select * into d from private.privacy_deletions where user_id=request_row.user_id;
 if d.user_id is not null and d.request_id<>target then raise exception 'POLICY_VIOLATION';end if;
 if d.state='completed' then return jsonb_build_object('accepted',true,'requestId',target,'state','completed');end if;
 if private.privacy_deletion_blockers(request_row.user_id) then raise exception 'OPERATIONAL_RESPONSIBILITIES';end if;
 if d.user_id is null then
 insert into private.privacy_deletions(user_id,request_id,executor_id,executor_session,contact_email) values(request_row.user_id,target,actor,(auth.jwt()->>'session_id')::uuid,(select lower(email) from auth.users where id=request_row.user_id)) returning * into d;
 update private.privacy_workflows set state='executing',reason=privacy_admin.reason,updated_at=clock_timestamp() where request_id=target;
 insert into private.privacy_audit(request_id,actor_id,action,previous_state,new_state,reason,correlation_id) values(target,actor,'deletion_started',w.state,'executing',reason,correlation);
 else
 update private.privacy_deletions set executor_id=actor,executor_session=(auth.jwt()->>'session_id')::uuid where user_id=d.user_id returning * into d;
 end if;
 perform private.require_admin(actor);
 return jsonb_build_object('requestId',target,'state','executing','executionId',d.execution_id,'targetUserId',d.user_id);
end$$;
create function public.privacy_admin(payload jsonb) returns jsonb language sql volatile security invoker set search_path='' as $$select private.privacy_admin(payload);$$;

create function private.privacy_executor_valid(d private.privacy_deletions) returns boolean language sql volatile security definer set search_path='' as $$
 select exists(select 1 from private.platform_admins p join auth.users u on u.id=p.user_id join auth.sessions s on s.user_id=u.id join auth.mfa_factors f on f.user_id=u.id and f.id=s.factor_id
 where p.user_id=d.executor_id and p.active and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp()) and s.id=d.executor_session and s.aal='aal2' and (s.not_after is null or s.not_after>clock_timestamp()) and f.status='verified')
 and not exists(select 1 from private.privacy_deletions x where x.user_id=d.executor_id);
$$;
-- Integrity exception only permits erasing author text under a reviewed deletion fence.
create or replace function private.guard_review() returns trigger language plpgsql security definer set search_path='' as $$
declare ap public.appointments;
begin
 if tg_op='INSERT' then
 select * into ap from public.appointments where id=new.appointment_id for update;
 if not found or ap.status<>'completed' or ap.source='manual' or ap.customer_user_id is null then raise exception 'FORBIDDEN' using errcode='42501';end if;
 new.business_id=ap.business_id;new.customer_user_id=ap.customer_user_id;
 elsif (to_jsonb(new)-array['response','response_by','response_at','status']) is distinct from (to_jsonb(old)-array['response','response_by','response_at','status']) then
 if not (new.body='' and new.status='removed' and (to_jsonb(new)-array['body','response','response_by','response_at','status'])=(to_jsonb(old)-array['body','response','response_by','response_at','status']) and exists(select 1 from private.privacy_deletions where user_id=old.customer_user_id and state='executing')) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 end if;return new;
end$$;
create function public.finish_privacy_deletion(request uuid,execution uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare d private.privacy_deletions;
begin
 select * into d from private.privacy_deletions where request_id=request and execution_id=execution;
 if d.user_id is null or not private.privacy_executor_valid(d) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.businesses b where b.created_by=d.user_id or exists(select 1 from public.business_members m where m.business_id=b.id and m.user_id=d.user_id) or exists(select 1 from public.appointments a where a.business_id=b.id and a.customer_user_id=d.user_id) order by b.id for update;
 perform 1 from public.profiles where id=d.user_id for update;
 select * into d from private.privacy_deletions where request_id=request and execution_id=execution for update;
 if not private.privacy_executor_valid(d) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if d.state='completed' then return jsonb_build_object('accepted',true,'requestId',request,'state','completed');end if;
 if private.privacy_deletion_blockers(d.user_id) then raise exception 'OPERATIONAL_RESPONSIBILITIES';end if;
 if not exists(select 1 from auth.users where id=d.user_id and deleted_at is not null) or exists(select 1 from auth.sessions where user_id=d.user_id) then raise exception 'AUTH_DELETION_PENDING';end if;
 update public.profiles set display_name='Deleted account',phone=null,preferences='{}',locale='en' where id=d.user_id;
 delete from public.favorites where user_id=d.user_id;
 update private.notification_deliveries set token_snapshot=null,status=case when status in ('pending','sending','receipt_pending') then 'suppressed' else status end,claim_id=null,lease_until=null where notification_id in(select id from public.notifications where user_id=d.user_id);
 update private.push_devices set token='ExpoPushToken[deleted]',installation_id=gen_random_uuid(),session_id=gen_random_uuid(),active=false where user_id=d.user_id;
 delete from private.push_devices p where user_id=d.user_id and not exists(select 1 from private.notification_deliveries n where n.device_id=p.id);
 update private.notification_outbox set status='superseded',claim_id=null,lease_until=null where recipient=d.user_id and status='pending';
 update public.reviews set body='',status='removed' where customer_user_id=d.user_id;
 update public.reviews set response='',response_by=null,response_at=null where response_by=d.user_id;
 update public.customer_requests set body='' where user_id=d.user_id;
 update private.management_intents set payload=payload-array['contactName','contactPhone'] where actor_id=d.user_id;
 update public.staff set public_name='Former team member' where user_id=d.user_id and not active;
 update public.invitations set invited_email='deleted-'||d.user_id::text||'@rantelio.invalid',expires_at=least(expires_at,clock_timestamp()) where lower(invited_email)=d.contact_email;
 update private.privacy_workflows set state='completed',updated_at=clock_timestamp() where request_id=request;
 update public.customer_requests set status='resolved' where id=request;
 update private.privacy_deletions set state='completed',contact_email=null,completed_at=clock_timestamp() where user_id=d.user_id;
 insert into private.privacy_audit(request_id,actor_id,action,previous_state,new_state,reason,correlation_id) values(request,d.executor_id,'deletion_completed','executing','completed','Auth soft deletion verified; optional data erased; required pseudonymous history retained',gen_random_uuid());
 return jsonb_build_object('accepted',true,'requestId',request,'state','completed');
end$$;

do $$declare definition text;begin
 definition=pg_get_functiondef('private.customer_account(jsonb)'::regprocedure);
 execute replace(definition,'FUNCTION private.customer_account(','FUNCTION private.customer_account_before_privacy(');
end$$;
create or replace function private.customer_account(payload jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare op text:=payload->>'operation';result jsonb;
begin
 if not private.verified_actor() or payload->>'expectedActorId' is distinct from auth.uid()::text then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if op='request' and payload->>'kind'<>'support' then return private.privacy_account(payload-'body'||jsonb_build_object('operation','submit'));end if;
 perform private.consume_abuse(case when op='request' then 'support' when op in ('review','report') then 'reviews' else 'account' end,auth.uid()::text,case when op='request' then 5 when op in ('review','report') then 20 else 120 end,case when op in ('request','review','report') then 86400 else 60 end);
 result=private.customer_account_before_privacy(payload);return result;
end$$;
revoke all on function private.customer_account_before_privacy(jsonb) from public,anon,authenticated,service_role;
revoke all on function private.privacy_account(jsonb),public.privacy_account(jsonb),private.privacy_admin(jsonb),public.privacy_admin(jsonb),private.customer_account(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.privacy_account(jsonb),public.privacy_account(jsonb),private.privacy_admin(jsonb),public.privacy_admin(jsonb),private.customer_account(jsonb) to authenticated;
revoke all on function public.finish_privacy_deletion(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.finish_privacy_deletion(uuid,uuid) to service_role;
revoke all on function private.consume_abuse(text,text,integer,integer),private.privacy_recent_actor(uuid),private.privacy_request_projection(public.customer_requests,private.privacy_workflows),private.privacy_export_rows(uuid,text,integer),private.record_preference_history(),private.privacy_deletion_blockers(uuid),private.privacy_executor_valid(private.privacy_deletions) from public,anon,authenticated,service_role;
commit;
