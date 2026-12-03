begin;
-- Service-only admission. No configuration or usage data in exposed tables.
create table private.ai_settings (
 singleton boolean primary key default true check(singleton), enabled boolean not null default false,
 user_daily integer not null default 20 check(user_daily between 1 and 1000),
 user_minute integer not null default 3 check(user_minute between 1 and 20),
 global_minute integer not null default 20 check(global_minute between 1 and 200),
 daily_budget_microeur bigint not null default 0 check(daily_budget_microeur between 0 and 1000000000),
 input_microeur_per_token integer not null default 100 check(input_microeur_per_token between 1 and 1000000),
 output_microeur_per_token integer not null default 100 check(output_microeur_per_token between 1 and 1000000)
);
insert into private.ai_settings(singleton) values(true);
create table private.ai_requests (
 request_id uuid primary key, actor uuid not null references auth.users(id) on delete cascade,
 actor_session uuid not null, created_at timestamptz not null default clock_timestamp(),
 deadline timestamptz not null default clock_timestamp()+interval '25 seconds',
 reserved_microeur bigint not null check(reserved_microeur>0),
 outcome text not null default 'reserved' check(outcome in ('reserved','results','clarification','no_results','unavailable')),
 input_tokens integer check(input_tokens between 0 and 40000), output_tokens integer check(output_tokens between 0 and 1200),
 latency_ms integer check(latency_ms between 0 and 60000)
);
create index ai_requests_actor_time_idx on private.ai_requests(actor,created_at);
create index ai_requests_time_idx on private.ai_requests(created_at);
alter table private.ai_settings enable row level security;
alter table private.ai_settings force row level security;
alter table private.ai_requests enable row level security;
alter table private.ai_requests force row level security;
revoke all on private.ai_settings,private.ai_requests from public,anon,authenticated,service_role;

create function private.ai_actor(actor uuid,actor_session uuid) returns boolean language sql volatile security definer set search_path='' as $$
 select actor is not null and actor_session is not null and exists(
 select 1 from auth.users u join auth.sessions s on s.user_id=u.id join public.profiles p on p.id=u.id
 where u.id=actor and s.id=actor_session and u.email_confirmed_at is not null
 and not coalesce(u.is_anonymous,false) and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=clock_timestamp()) and (s.not_after is null or s.not_after>clock_timestamp()));
$$;
create function public.ai_search_context() returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); actor_session uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if not private.ai_actor(actor,actor_session) then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 return jsonb_build_object('actor',actor,'session',actor_session,'now',clock_timestamp());
end;$$;
create function public.reserve_ai_search(actor uuid,actor_session uuid,request_id uuid) returns boolean language plpgsql volatile security definer set search_path='' as $$
declare settings private.ai_settings; now_at timestamptz; day_start timestamptz; amount bigint;
begin
 if actor is null or actor_session is null or request_id is null then return false;end if;
 -- One transaction-wide lock makes global and user admission atomic across workers.
 perform pg_advisory_xact_lock(12012026);
 select * into settings from private.ai_settings where singleton for update;
 now_at=clock_timestamp();day_start=date_trunc('day',now_at at time zone 'UTC') at time zone 'UTC';
 if not settings.enabled or not private.ai_actor(actor,actor_session) then return false;end if;
 amount=40000::bigint*settings.input_microeur_per_token+1200::bigint*settings.output_microeur_per_token;
 if exists(select 1 from private.ai_requests r where r.actor=reserve_ai_search.actor and r.outcome='reserved' and r.deadline>now_at)
 or (select count(*) from private.ai_requests r where r.actor=reserve_ai_search.actor and r.created_at>=day_start)>=settings.user_daily
 or (select count(*) from private.ai_requests r where r.actor=reserve_ai_search.actor and r.created_at>now_at-interval '1 minute')>=settings.user_minute
 or (select count(*) from private.ai_requests r where r.created_at>now_at-interval '1 minute')>=settings.global_minute
 or coalesce((select sum(r.reserved_microeur) from private.ai_requests r where r.created_at>=day_start),0)+amount>settings.daily_budget_microeur then return false;end if;
 insert into private.ai_requests(request_id,actor,actor_session,created_at,deadline,reserved_microeur) values(request_id,actor,actor_session,now_at,now_at+interval '25 seconds',amount);
 return true;
end;$$;
create function public.finish_ai_search(actor uuid,actor_session uuid,request_id uuid,outcome text,input_tokens integer,output_tokens integer,latency_ms integer) returns void language plpgsql volatile security definer set search_path='' as $$
begin
 -- Reservations are never refunded. Uncertain provider outcomes retain full cost.
 update private.ai_requests r set outcome=finish_ai_search.outcome,input_tokens=finish_ai_search.input_tokens,output_tokens=finish_ai_search.output_tokens,latency_ms=finish_ai_search.latency_ms
 where r.request_id=finish_ai_search.request_id and r.actor=finish_ai_search.actor and r.actor_session=finish_ai_search.actor_session and r.outcome='reserved';
end;$$;
create function public.search_ai_appointments(request_id uuid,filters jsonb) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); actor_session uuid:=(auth.jwt()->>'session_id')::uuid; q jsonb; page jsonb; offers jsonb; now_at timestamptz:=clock_timestamp();
begin
 if not private.ai_actor(actor,actor_session) then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 if not exists(select 1 from private.ai_requests r where r.request_id=search_ai_appointments.request_id and r.actor=search_ai_appointments.actor and r.actor_session=search_ai_appointments.actor_session and r.outcome='reserved' and r.deadline>clock_timestamp())
 or not exists(select 1 from private.ai_settings where enabled) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if filters is null or jsonb_typeof(filters)<>'object' or octet_length(filters::text)>8192
 or exists(select 1 from jsonb_object_keys(filters) k where k<>all(array['service','category','city','district','dateFrom','dateTo','timeFrom','timeTo','maxPriceCents','businessId','staffId','serviceId','categoryId','sort','cursor','limit']))
 or not (filters ?& array['service','category','city','district','dateFrom','dateTo','timeFrom','timeTo','maxPriceCents','businessId','staffId','serviceId','categoryId','sort','cursor','limit'])
 or exists(select 1 from unnest(array['service','category','city','district']) k where filters->k<>'null'::jsonb and (jsonb_typeof(filters->k)<>'string' or length(btrim(filters->>k)) not between 1 and 100))
 or not (jsonb_typeof(filters->'limit')='number' and filters->>'limit'~'^[0-9]+$' and (filters->>'limit')::int between 1 and 10)
 or (coalesce(filters->>'service',filters->>'serviceId',filters->>'category',filters->>'categoryId') is null)
 or (coalesce(filters->>'city',filters->>'district',filters->>'businessId') is null)
 then raise exception 'VALIDATION' using errcode='22023';end if;
 q=filters-'service'-'category';
 -- Alias-aware city/district matching belongs to the existing marketplace matcher.
 q=jsonb_set(jsonb_set(q,'{city}','null'::jsonb),'{district}','null'::jsonb);
 page=private.search_scoped_booking_availability(q,now_at,null,null,
 jsonb_build_object('service',filters->'service','category',filters->'category','city',filters->'city','district',filters->'district','maxPriceCents',filters->'maxPriceCents','sort',filters->'sort'));
 select coalesce(jsonb_agg(jsonb_build_object('offer',o.dto,'averageRating',p.dto->'averageRating','reviewCount',p.dto->'reviewCount') order by o.ord),'[]'::jsonb) into offers
 from jsonb_array_elements(page->'offers') with ordinality o(dto,ord)
 cross join lateral (select private.business_projection((o.dto->>'businessId')::uuid,true) dto) p;
 if not private.ai_actor(actor,actor_session) then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 return jsonb_build_object('offers',offers,'nextCursor',page->'nextCursor');
end;$$;
revoke all on function private.ai_actor(uuid,uuid),public.ai_search_context(),public.reserve_ai_search(uuid,uuid,uuid),public.finish_ai_search(uuid,uuid,uuid,text,integer,integer,integer),public.search_ai_appointments(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ai_search_context(),public.search_ai_appointments(uuid,jsonb) to authenticated;
grant execute on function public.reserve_ai_search(uuid,uuid,uuid),public.finish_ai_search(uuid,uuid,uuid,text,integer,integer,integer) to service_role;
commit;
