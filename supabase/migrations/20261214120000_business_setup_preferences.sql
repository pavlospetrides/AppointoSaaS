-- D0.2.2. Prepare/review/ROLLBACK-test only; separate founder approval required
-- before permanent execution. Existing D0.2.1 migration is not replayed.
begin;
create table private.business_setup_preferences (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 team_mode text check(team_mode in ('solo','team')),
 card_style jsonb not null default '{"background":"#f5f1e8","text":"#171b26","pattern":"#3645d8","strap":"#20273b"}'::jsonb,
 updated_at timestamptz not null default clock_timestamp()
);
alter table private.business_setup_preferences enable row level security;
alter table private.business_setup_preferences force row level security;
revoke all on private.business_setup_preferences from public,anon,authenticated,service_role;

create function private.card_luminance(color text) returns double precision
language sql immutable strict set search_path='' as $$
 select sum(weight*case when c<=0.04045 then c/12.92 else power((c+0.055)/1.055,2.4) end)
 from (select get_byte(decode(substr(color,2),'hex'),i)::double precision/255 c,
 case i when 0 then 0.2126 when 1 then 0.7152 else 0.0722 end weight from generate_series(0,2)i)s;
$$;
revoke all on function private.card_luminance(text) from public,anon,authenticated,service_role;

create function private.business_setup_preferences(business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not private.verified_actor() or not private.has_business_role(business,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select jsonb_build_object('teamMode',p.team_mode,'cardStyle',p.card_style) into result from private.business_setup_preferences p where p.business_id=business;
 return coalesce(result,'{"teamMode":null,"cardStyle":{"background":"#f5f1e8","text":"#171b26","pattern":"#3645d8","strap":"#20273b"}}'::jsonb);
end;$$;
create function public.get_business_setup_preferences(business uuid) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.business_setup_preferences(business); $$;

create function private.save_business_setup_preferences(business uuid,expected_actor uuid,team_mode text,card_style jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b double precision;t double precision;
begin
 if expected_actor is distinct from auth.uid() or not private.verified_actor() then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform private.lock_operations(business,array['owner']);
 if team_mode is not null and team_mode not in ('solo','team') then raise exception 'VALIDATION' using errcode='22023';end if;
 if team_mode='solo' and (select count(*) from public.staff s where s.business_id=business and s.active)>1 then raise exception 'TEAM_EXISTS' using errcode='22023';end if;
 if card_style is not null then
  if jsonb_typeof(card_style)<>'object' or (select count(*) from jsonb_object_keys(card_style))<>4 or not(card_style?&array['background','text','pattern','strap']) or exists(select 1 from jsonb_each(card_style) v where jsonb_typeof(v.value)<>'string' or (v.value#>>'{}')!~'^#[0-9a-fA-F]{6}$') then raise exception 'INVALID_CARD_COLORS' using errcode='22023';end if;
  b:=private.card_luminance(card_style->>'background');t:=private.card_luminance(card_style->>'text');
  if (greatest(b,t)+0.05)/(least(b,t)+0.05)<4.5 then raise exception 'CARD_TEXT_CONTRAST' using errcode='22023';end if;
 end if;
 insert into private.business_setup_preferences(business_id,team_mode) values(business,team_mode) on conflict do nothing;
 update private.business_setup_preferences p set team_mode=coalesce(save_business_setup_preferences.team_mode,p.team_mode),card_style=coalesce(save_business_setup_preferences.card_style,p.card_style),updated_at=clock_timestamp() where p.business_id=business;
 return private.business_setup_preferences(business);
end;$$;
create function public.save_business_setup_preferences(business uuid,expected_actor uuid,team_mode text default null,card_style jsonb default null) returns jsonb
language sql security invoker set search_path='' as $$ select private.save_business_setup_preferences(business,expected_actor,team_mode,card_style); $$;

create function private.save_onboarding_schedules(business uuid,expected_actor uuid,request_id uuid,definition jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare fingerprint text;previous private.onboarding_operation_receipts;target jsonb;result jsonb;
begin
 if expected_actor is distinct from auth.uid() or not private.verified_actor() then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform private.lock_operations(business,array['owner']);
 if request_id is null or jsonb_typeof(definition)<>'array' or jsonb_array_length(definition)<1 or jsonb_array_length(definition)>100 or octet_length(definition::text)>262144 then raise exception 'VALIDATION' using errcode='22023';end if;
 fingerprint:=encode(extensions.digest(jsonb_build_object('operation','schedule-batch','definition',definition)::text,'sha256'),'hex');
 select r.* into previous from private.onboarding_operation_receipts r where r.actor_id=auth.uid() and r.business_id=business and r.request_id=save_onboarding_schedules.request_id;
 if found then if previous.request_hash<>fingerprint then raise exception 'IDEMPOTENCY_CONFLICT' using errcode='22023';end if;return previous.response;end if;
 if (select count(distinct (value->>'locationId',value->>'staffId')) from jsonb_array_elements(definition))<>jsonb_array_length(definition) then raise exception 'DUPLICATE_SCHEDULE_TARGET' using errcode='22023';end if;
 for target in select value from jsonb_array_elements(definition) loop
  if jsonb_typeof(target)<>'object' or (select count(*) from jsonb_object_keys(target))<>3 or not(target?&array['locationId','staffId','intervals']) or jsonb_typeof(target->'intervals')<>'array' or jsonb_array_length(target->'intervals')>98 then raise exception 'VALIDATION' using errcode='22023';end if;
  perform public.replace_weekly_hours(business,(target->>'locationId')::uuid,(target->>'staffId')::uuid,target->'intervals');
 end loop;
 result:=jsonb_build_object('saved',jsonb_array_length(definition));
 insert into private.onboarding_operation_receipts(actor_id,business_id,request_id,request_hash,response) values(auth.uid(),business,request_id,fingerprint,result);
 return result;
end;$$;
create function public.save_onboarding_schedules(business uuid,expected_actor uuid,request_id uuid,definition jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.save_onboarding_schedules(business,expected_actor,request_id,definition); $$;

revoke all on function private.business_setup_preferences(uuid),public.get_business_setup_preferences(uuid),private.save_business_setup_preferences(uuid,uuid,text,jsonb),public.save_business_setup_preferences(uuid,uuid,text,jsonb),private.save_onboarding_schedules(uuid,uuid,uuid,jsonb),public.save_onboarding_schedules(uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.business_setup_preferences(uuid),public.get_business_setup_preferences(uuid),private.save_business_setup_preferences(uuid,uuid,text,jsonb),public.save_business_setup_preferences(uuid,uuid,text,jsonb),private.save_onboarding_schedules(uuid,uuid,uuid,jsonb),public.save_onboarding_schedules(uuid,uuid,uuid,jsonb) to authenticated;
commit;
