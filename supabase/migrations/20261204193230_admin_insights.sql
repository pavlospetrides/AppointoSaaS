begin;
create table private.admin_audit (
 id uuid primary key default gen_random_uuid(), actor_id uuid not null references public.profiles(id),
 action text not null check(length(action) between 1 and 40), target_id uuid not null,
 previous_state jsonb not null, new_state jsonb not null,
 reason text not null check(length(btrim(reason)) between 1 and 500),
 request_id uuid not null unique, created_at timestamptz not null default clock_timestamp()
);
create index admin_audit_page on private.admin_audit(created_at desc,id);
create index admin_audit_target on private.admin_audit(target_id,created_at desc);
create index admin_audit_actor on private.admin_audit(actor_id);
create table private.report_resolutions (
 report_id uuid primary key references public.review_reports(id), actor_id uuid not null references public.profiles(id),
 reason text not null check(length(btrim(reason)) between 1 and 500), created_at timestamptz not null default clock_timestamp()
);
create index report_resolutions_actor on private.report_resolutions(actor_id);
alter table private.admin_audit enable row level security;
alter table private.admin_audit force row level security;
alter table private.report_resolutions enable row level security;
alter table private.report_resolutions force row level security;
revoke all on private.admin_audit,private.report_resolutions from public,anon,authenticated,service_role;
create trigger admin_audit_append_only before update or delete on private.admin_audit for each row execute function private.append_only_booking();
create trigger report_resolution_append_only before update or delete on private.report_resolutions for each row execute function private.append_only_booking();
create index review_reports_page on public.review_reports(created_at desc,id);
create index customer_requests_queue on public.customer_requests(status,created_at desc,id);
create index appointments_business_customer on public.appointments(business_id,customer_user_id,starts_at);

-- Membership is separate from assurance so an authorized AAL1 administrator can enroll.
create function private.admin_assured() returns boolean language sql stable security definer set search_path='' as $$
 select private.is_platform_admin() and coalesce(auth.jwt()->>'aal'='aal2',false) and exists(
 select 1 from auth.sessions s join auth.mfa_factors f on f.id=s.factor_id and f.user_id=s.user_id and f.status='verified'
 where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and s.aal='aal2'
 and (s.not_after is null or s.not_after>clock_timestamp()));
$$;
create function private.require_admin(expected uuid) returns void language plpgsql stable security definer set search_path='' as $$
begin
 if expected is distinct from auth.uid() or not private.admin_assured() then raise exception 'FORBIDDEN' using errcode='42501';end if;
end $$;

-- Strip broad table browsing inherited from the foundational admin role. Existing
-- tenant policies remain authoritative, including linked-staff restrictions.
do $$ declare p record; begin
 for p in select schemaname,tablename,policyname,qual from pg_policies where schemaname='public' and qual like '%is_platform_admin()%' loop
  execute format('alter policy %I on %I.%I using (%s)',p.policyname,p.schemaname,p.tablename,replace(p.qual,'private.is_platform_admin()','false'));
 end loop;
end $$;
-- Old admin account commands cannot bypass assurance, locking or the new audit contract.
do $$ declare d text; begin
 d=pg_get_functiondef('private.customer_account(jsonb)'::regprocedure);
 d=replace(d,'if op=''favoriteStatus'' then','if op in (''moderate'',''moderationReviews'') then raise exception ''FORBIDDEN'' using errcode=''42501'';end if; if op=''favoriteStatus'' then');
 execute d;
end $$;

create function private.admin_inventory_ready(tenant uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.services v join public.service_locations vl on vl.business_id=v.business_id and vl.service_id=v.id
 join public.locations l on l.business_id=vl.business_id and l.id=vl.location_id and l.active
 join public.staff_locations sl on sl.business_id=l.business_id and sl.location_id=l.id
 join public.staff s on s.business_id=sl.business_id and s.id=sl.staff_id and s.active
 join public.staff_services ss on ss.business_id=s.business_id and ss.staff_id=s.id and ss.service_id=v.id
 where v.business_id=tenant and v.active and
 (private.availability_working_windows(tenant,l.id,null,(clock_timestamp() at time zone 'Europe/Nicosia')::date,(clock_timestamp() at time zone 'Europe/Nicosia')::date+6)
 * private.availability_working_windows(tenant,l.id,s.id,(clock_timestamp() at time zone 'Europe/Nicosia')::date,(clock_timestamp() at time zone 'Europe/Nicosia')::date+6))<>'{}'::tstzmultirange);
$$;
create function private.insights_dates(payload jsonb) returns tstzrange language plpgsql immutable set search_path='' as $$
declare f date; t date;
begin
 if coalesce(payload->>'dateFrom','') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(payload->>'dateTo','') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'VALIDATION';end if;
 f=(payload->>'dateFrom')::date;t=(payload->>'dateTo')::date;
 if t-f not between 0 and 92 then raise exception 'VALIDATION';end if;
 return tstzrange(f::timestamp at time zone 'Europe/Nicosia',(t+1)::timestamp at time zone 'Europe/Nicosia','[)');
end $$;
create function private.appointment_metrics(tenant uuid,window_range tstzrange,place uuid,provider uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('total',count(*),'confirmed',count(*) filter(where status='confirmed'),'completed',count(*) filter(where status='completed'),
 'cancelled',count(*) filter(where status='cancelled'),'noShow',count(*) filter(where status='no_show'),
 'bookedValueCents',coalesce(sum(price_cents_snapshot) filter(where status in ('confirmed','completed')),0),
 'completedValueCents',coalesce(sum(price_cents_snapshot) filter(where status='completed'),0),
 'cancellationRate',count(*) filter(where status='cancelled')::numeric/nullif(count(*),0),
 'noShowRate',count(*) filter(where status='no_show')::numeric/nullif(count(*) filter(where status in ('completed','no_show')),0))
 from public.appointments where (tenant is null or business_id=tenant) and starts_at<@window_range and (place is null or location_id=place) and (provider is null or staff_id=provider);
$$;

create function private.admin_console(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid=auth.uid(); op text=payload->>'operation'; target uuid; tenant uuid; lim integer=coalesce((payload->>'limit')::integer,20);
 off integer=coalesce((payload->>'offset')::integer,0); term text=coalesce(payload->>'search',''); filter text=coalesce(payload->>'status','');
 result jsonb; old_state text; new_state text; decision text; reason text=btrim(payload->>'reason'); correlation uuid;
 b public.businesses; r public.reviews; report public.review_reports; support public.customer_requests; w tstzrange;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>8000 then raise exception 'VALIDATION';end if;
 if payload->>'expectedActorId' is distinct from actor::text or not private.is_platform_admin() then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if op='access' then
  perform private.check_operation_json(payload,array['operation','expectedActorId'],array['operation','expectedActorId']);
  if not exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=actor and (s.not_after is null or s.not_after>clock_timestamp())) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  return jsonb_build_object('assured',private.admin_assured());
 end if;
 perform private.require_admin(actor);
 if lim not between 1 and 50 or off not between 0 and 10000 or length(term)>100 or length(filter)>30 then raise exception 'VALIDATION';end if;
 if op='dashboard' then
  perform private.check_operation_json(payload,array['operation','expectedActorId','dateFrom','dateTo'],array['operation','expectedActorId','dateFrom','dateTo']);w=private.insights_dates(payload);
  return jsonb_build_object('eligibleBusinesses',(select count(*) from public.businesses where active),
   'publishedBusinesses',(select count(*) from public.businesses where active and status='published'),
   'draftBusinesses',(select count(*) from public.businesses where status='draft'),'pendingBusinesses',(select count(*) from public.businesses where status='pending'),
   'suspendedBusinesses',(select count(*) from public.businesses where status='suspended'),
   'activeCustomers',(select count(distinct customer_user_id) from public.appointments where starts_at<@w and status in ('confirmed','completed') and source<>'manual'),
   'appointments',private.appointment_metrics(null,w,null,null),'pendingModeration',(select count(*) from public.businesses where status='pending'),
   'openReports',(select count(*) from public.review_reports rp where not exists(select 1 from private.report_resolutions rr where rr.report_id=rp.id)),
   'openSupport',(select count(*) from public.customer_requests where status in ('received','processing')),
   'notificationFailures',(select count(*) from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where d.status in ('failed','uncertain') and n.created_at<@w),
   'searchConversion',null,'aiSuccess',null);
 elsif op in ('businesses','reviews','reports','support','audit') then
  perform private.check_operation_json(payload,array['operation','expectedActorId'],array['operation','expectedActorId','limit','offset','search','status','targetId','action']);
  if op='businesses' then
   with page as (select x.* from public.businesses x where (filter='' or x.status=filter) and strpos(lower(x.name||' '||x.slug),lower(term))>0 order by x.id limit lim+1 offset off),visible as(select * from page order by id limit lim)
   select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'slug',v.slug,'description',v.description,'status',v.status,'active',v.active,
    'profileReady',private.profile_ready(v.id),'inventoryReady',private.admin_inventory_ready(v.id),
    'locations',(select count(*) from public.locations where business_id=v.id and active),'services',(select count(*) from public.services where business_id=v.id and active),'staff',(select count(*) from public.staff where business_id=v.id and active),
    'decisions',coalesce((select jsonb_agg(jsonb_build_object('decision',d.decision,'reason',d.reason,'at',d.created_at) order by d.created_at desc) from(select * from private.publication_decisions where business_id=v.id order by created_at desc limit 10)d),'[]')) order by v.id) from visible v),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
  elsif op='reviews' then
   with page as(select x.* from public.reviews x where (filter='' or x.status=filter) and not exists(select 1 from public.business_members m where m.business_id=x.business_id and m.user_id=actor) order by x.created_at desc,x.id limit lim+1 offset off), visible as(select * from page order by created_at desc,id limit lim)
   select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'businessId',v.business_id,'businessName',b.name,'rating',v.rating,'body',v.body,'status',v.status,'reportCount',(select count(*) from public.review_reports where review_id=v.id),'at',v.created_at) order by v.created_at desc,v.id) from visible v join public.businesses b on b.id=v.business_id),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
  elsif op='reports' then
   with page as(select x.*,v.body,v.rating,v.status review_status,b.name,case when rr.report_id is null then 'open' else 'resolved' end resolution from public.review_reports x join public.reviews v on v.id=x.review_id join public.businesses b on b.id=v.business_id left join private.report_resolutions rr on rr.report_id=x.id
   where (filter='' or filter=case when rr.report_id is null then 'open' else 'resolved' end) and not exists(select 1 from public.business_members m where m.business_id=v.business_id and m.user_id=actor) order by x.created_at desc,x.id limit lim+1 offset off),visible as(select * from page order by created_at desc,id limit lim)
   select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'reviewId',v.review_id,'businessName',v.name,'body',v.body,'rating',v.rating,'reviewStatus',v.review_status,'reason',v.reason,'status',v.resolution,'at',v.created_at) order by v.created_at desc,v.id) from visible v),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
  elsif op='support' then
   -- Free-text bodies can contain unsolicited personal data; triage exposes only routing facts.
   with page as(select x.* from public.customer_requests x where filter='' or x.status=filter order by x.created_at desc,x.id limit lim+1 offset off),visible as(select * from page order by created_at desc,id limit lim)
   select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'kind',v.kind,'status',v.status,'at',v.created_at) order by v.created_at desc,v.id) from visible v),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
  else
   with page as(select x.* from private.admin_audit x where (payload->>'targetId' is null or x.target_id=(payload->>'targetId')::uuid) and (coalesce(payload->>'action','')='' or x.action=payload->>'action') order by x.created_at desc,x.id limit lim+1 offset off),visible as(select * from page order by created_at desc,id limit lim)
   select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'actorId',v.actor_id,'action',v.action,'targetId',v.target_id,'previous',v.previous_state,'next',v.new_state,'reason',v.reason,'at',v.created_at,'requestId',v.request_id) order by v.created_at desc,v.id) from visible v),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
  end if;
  return result;
 end if;
 perform private.check_operation_json(payload,array['operation','expectedActorId','id','reason','requestId','expectedState'],array['operation','expectedActorId','id','reason','requestId','expectedState','action','status']);
 if reason is null or length(reason) not between 1 and 500 then raise exception 'VALIDATION';end if;
 target=(payload->>'id')::uuid;correlation=(payload->>'requestId')::uuid;
 if op='businessAction' then
  select * into b from public.businesses where id=target for update;
  perform private.require_admin(actor);if b.id is null then raise exception 'NOT_FOUND';end if;
  old_state=b.status;decision=payload->>'action';
  if exists(select 1 from public.business_members m where m.business_id=b.id and m.user_id=actor) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  if old_state is distinct from payload->>'expectedState' then raise exception 'STALE_STATE';end if;
  if decision='restore' then
   if old_state<>'suspended' or not b.active or not private.profile_ready(target) or not private.admin_inventory_ready(target) then raise exception 'POLICY_VIOLATION';end if;
   -- Restoration returns to owner review, never silently republishes.
   update public.businesses set status='pending' where id=target;
   insert into private.publication_decisions(business_id,decision,actor,reason) values(target,'request',actor::text,reason);
  else
   if decision='suspend' and old_state='suspended' then raise exception 'POLICY_VIOLATION';end if;
   if decision='approve' and not private.admin_inventory_ready(target) then raise exception 'POLICY_VIOLATION';end if;
   perform private.decide_business_publication(target,decision,actor::text,reason);
  end if;
  select status into new_state from public.businesses where id=target;
 elsif op in ('reviewAction','resolveReport') then
  if op='resolveReport' then select * into report from public.review_reports where id=target;tenant=(select business_id from public.reviews where id=report.review_id);
  else tenant=(select business_id from public.reviews where id=target);end if;
  perform 1 from public.businesses where id=tenant for update;
  perform private.require_admin(actor);
  if tenant is null then raise exception 'NOT_FOUND';end if;
  if exists(select 1 from public.business_members m where m.business_id=tenant and m.user_id=actor) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  select * into r from public.reviews where id=case when op='resolveReport' then report.review_id else target end for update;
  if op='reviewAction' then
   old_state=r.status;new_state=payload->>'status';
   if old_state is distinct from payload->>'expectedState' then raise exception 'STALE_STATE';end if;
   if new_state not in ('visible','hidden') or new_state=old_state or (new_state='visible' and old_state<>'hidden') then raise exception 'POLICY_VIOLATION';end if;
   insert into private.review_moderation_events(review_id,actor_id,old_status,new_status,reason) values(r.id,actor,old_state,new_state,reason);
   update public.reviews set status=new_state where id=r.id;
  else
   if exists(select 1 from private.report_resolutions where report_id=target) or payload->>'expectedState'<>'open' then raise exception 'STALE_STATE';end if;
   old_state='open';new_state='resolved';insert into private.report_resolutions(report_id,actor_id,reason) values(target,actor,reason);
  end if;
 elsif op='supportAction' then
  select * into support from public.customer_requests where id=target for update;
  perform private.require_admin(actor);
  if support.id is null then raise exception 'NOT_FOUND';end if;
  -- Privacy execution belongs to Stage1.6. No account data is read or changed here.
  if support.kind<>'support' then raise exception 'POLICY_VIOLATION';end if;
  old_state=support.status;new_state=payload->>'status';
  if old_state is distinct from payload->>'expectedState' then raise exception 'STALE_STATE';end if;
  if old_state not in ('received','processing') or new_state not in ('processing','resolved','declined') or new_state=old_state then raise exception 'POLICY_VIOLATION';end if;
  update public.customer_requests set status=new_state where id=target;
 else raise exception 'VALIDATION';end if;
 perform private.require_admin(actor);
 insert into private.admin_audit(actor_id,action,target_id,previous_state,new_state,reason,request_id)
 values(actor,case when op='businessAction' then 'business.'||decision else op end,target,jsonb_build_object('status',old_state),jsonb_build_object('status',new_state),reason,correlation);
 return jsonb_build_object('accepted',true);
end $$;
create function public.admin_console(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select private.admin_console(payload);$$;

-- Current schedules are authoritative only for current/future planning. Historical
-- windows return unavailable rather than infer an unrecorded schedule history.
create function private.insights_utilization(tenant uuid,w tstzrange,place uuid,provider uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s record; l record; available tstzmultirange; combined tstzmultirange; exceptions tstzmultirange; occupied tstzmultirange;
 available_seconds numeric=0; occupied_seconds numeric=0; f date=(lower(w) at time zone 'Europe/Nicosia')::date; t date=((upper(w) at time zone 'Europe/Nicosia')::date)-1;
begin
 if f<(statement_timestamp() at time zone 'Europe/Nicosia')::date then return jsonb_build_object('rate',null,'availableMinutes',null,'occupiedMinutes',null,'reason','historical_schedule_unavailable');end if;
 for s in select id from public.staff where business_id=tenant and active and (provider is null or id=provider) loop
  combined='{}'::tstzmultirange;
  for l in select x.id from public.locations x join public.staff_locations sl on sl.business_id=x.business_id and sl.location_id=x.id and sl.staff_id=s.id where x.business_id=tenant and x.active and (place is null or x.id=place) loop
   available=private.availability_working_windows(tenant,l.id,null,f,t)*private.availability_working_windows(tenant,l.id,s.id,f,t);
   select coalesce(range_agg(tstzrange(starts_at,ends_at,'[)')),'{}'::tstzmultirange) into exceptions from public.closures where business_id=tenant and (location_id is null or location_id=l.id) and starts_at<upper(w) and ends_at>lower(w);
   combined=combined+(available-exceptions);
  end loop;
  select coalesce(range_agg(tstzrange(starts_at,ends_at,'[)')),'{}'::tstzmultirange) into exceptions from public.staff_time_off where business_id=tenant and staff_id=s.id and starts_at<upper(w) and ends_at>lower(w);
  combined=(combined-exceptions)*tstzmultirange(w);
  select coalesce(range_agg(tstzrange(occupied_from,occupied_until,'[)')),'{}'::tstzmultirange) into occupied from public.appointments where business_id=tenant and staff_id=s.id and status in ('confirmed','completed','no_show') and occupied_from<upper(w) and occupied_until>lower(w) and (place is null or location_id=place);
  select available_seconds+coalesce(sum(extract(epoch from upper(v)-lower(v))),0) into available_seconds from unnest(combined) v;
  select occupied_seconds+coalesce(sum(extract(epoch from upper(v)-lower(v))),0) into occupied_seconds from unnest(combined*occupied) v;
 end loop;
 return jsonb_build_object('rate',occupied_seconds/nullif(available_seconds,0),'availableMinutes',available_seconds/60,'occupiedMinutes',occupied_seconds/60,'reason',case when available_seconds=0 then 'zero_availability' else null end);
end $$;

create function private.business_insights(payload jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare tenant uuid=(payload->>'businessId')::uuid; actor uuid=(payload->>'expectedActorId')::uuid; role text; op text=payload->>'operation';
 place uuid=(payload->>'locationId')::uuid; provider uuid=(payload->>'staffId')::uuid; customer uuid=(payload->>'customerId')::uuid; w tstzrange;
 lim integer=coalesce((payload->>'limit')::integer,20); off integer=coalesce((payload->>'offset')::integer,0); term text=coalesce(payload->>'search',''); result jsonb;
begin
 if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>8000 or lim not between 1 and 50 or off not between 0 and 10000 or length(term)>100 then raise exception 'VALIDATION';end if;
 role=private.calendar_role(tenant,actor);
 if role not in ('owner','manager') then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if op='metrics' then
  perform private.check_operation_json(payload,array['operation','businessId','expectedActorId','dateFrom','dateTo'],array['operation','businessId','expectedActorId','dateFrom','dateTo','locationId','staffId']);
  w=private.insights_dates(payload);
  if place is not null and not exists(select 1 from public.locations where id=place and business_id=tenant) or provider is not null and not exists(select 1 from public.staff where id=provider and business_id=tenant) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  with scoped as materialized(select * from public.appointments where business_id=tenant and starts_at<@w and (place is null or location_id=place) and (provider is null or staff_id=provider)),
  customers as(select customer_user_id,count(*) n from scoped where customer_user_id is not null and status in ('confirmed','completed') group by customer_user_id)
  select jsonb_build_object('from',lower(w),'until',upper(w),'summary',private.appointment_metrics(tenant,w,place,provider),
   'repeatCustomers',(select count(*) from customers where n>=2),'customers',(select count(*) from customers),'repeatCustomerRate',(select count(*) filter(where n>=2)::numeric/nullif(count(*),0) from customers),
   'utilization',private.insights_utilization(tenant,w,place,provider),
   'trends',(select jsonb_agg(jsonb_build_object('date',d::text,'appointments',(select count(*) from scoped a where (a.starts_at at time zone 'Europe/Nicosia')::date=d)) order by d) from (select (payload->>'dateFrom')::date+i d from generate_series(0,(payload->>'dateTo')::date-(payload->>'dateFrom')::date)i)days),
   'services',coalesce((select jsonb_agg(jsonb_build_object('id',service_id,'name',name,'appointments',n) order by n desc,service_id) from(select a.service_id,max(a.service_name_snapshot) name,count(*) n from scoped a group by a.service_id order by n desc,a.service_id limit 200)v),'[]'),
   'staff',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',public_name) order by id) from(select id,public_name from public.staff where business_id=tenant order by id limit 200)s),'[]'),
   'locations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',address) order by id) from(select id,address from public.locations where business_id=tenant order by id limit 200)l),'[]')) into result;
 elsif op='customers' then
  perform private.check_operation_json(payload,array['operation','businessId','expectedActorId'],array['operation','businessId','expectedActorId','limit','offset','search']);
  with related as(select a.customer_user_id id,p.display_name name,count(*) appointments,max(a.starts_at) filter(where a.starts_at<=statement_timestamp()) last_appointment,count(*) filter(where a.status='confirmed' and a.starts_at>statement_timestamp()) upcoming,count(*) filter(where a.status in ('confirmed','completed'))>=2 repeat
   from public.appointments a join public.profiles p on p.id=a.customer_user_id where a.business_id=tenant group by a.customer_user_id,p.display_name),page as(select * from related where strpos(lower(coalesce(name,'')),lower(term))>0 order by id limit lim+1 offset off),visible as(select * from page order by id limit lim)
  select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'appointments',appointments,'lastAppointment',last_appointment,'upcoming',upcoming,'repeat',repeat) order by id) from visible),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
 elsif op='history' then
  perform private.check_operation_json(payload,array['operation','businessId','expectedActorId','customerId'],array['operation','businessId','expectedActorId','customerId','limit','offset']);
  if not exists(select 1 from public.appointments where business_id=tenant and customer_user_id=customer) then raise exception 'FORBIDDEN' using errcode='42501';end if;
  with page as(select a.* from public.appointments a where a.business_id=tenant and a.customer_user_id=customer order by a.starts_at desc,a.id limit lim+1 offset off),visible as(select * from page order by starts_at desc,id limit lim)
  select jsonb_build_object('rows',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'startsAt',v.starts_at,'status',v.status,'service',v.service_name_snapshot,'staff',s.public_name) order by v.starts_at desc,v.id) from visible v join public.staff s on s.id=v.staff_id and s.business_id=tenant),'[]'),'nextOffset',case when (select count(*) from page)>lim then off+lim else null end) into result;
 else raise exception 'VALIDATION';end if;
 return result;
end $$;
create function public.business_insights(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$select private.business_insights(payload);$$;
revoke all on function private.admin_assured(),private.require_admin(uuid),private.admin_inventory_ready(uuid),private.insights_dates(jsonb),private.appointment_metrics(uuid,tstzrange,uuid,uuid),private.insights_utilization(uuid,tstzrange,uuid,uuid),private.admin_console(jsonb),private.business_insights(jsonb),public.admin_console(jsonb),public.business_insights(jsonb) from public,anon,authenticated,service_role;
grant execute on function private.admin_console(jsonb),private.business_insights(jsonb),public.admin_console(jsonb),public.business_insights(jsonb) to authenticated;
commit;
