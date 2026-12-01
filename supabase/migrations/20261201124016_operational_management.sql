-- Stage 0.5. Forward-only; no appointments, slots or direct client mutation grants.
begin;
create function private.lock_operations(target uuid,roles text[] default array['owner','manager']) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not private.has_business_role(target,roles) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 perform 1 from public.businesses b where b.id=target and b.active and b.status<>'suspended' for update;
 if not found or not private.has_business_role(target,roles) then raise exception 'FORBIDDEN' using errcode='42501';end if;
end;$$;
create function private.check_operation_json(value jsonb,required text[],allowed text[]) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if value is null or jsonb_typeof(value)<>'object' or not(value ?& required)
 or exists(select 1 from jsonb_object_keys(value) k where not(k=any(allowed))) then
 raise exception 'VALIDATION' using errcode='22023';end if;
end;$$;
create function private.operation_ids(business uuid,items jsonb,relation text) returns uuid[]
language plpgsql security definer set search_path='' as $$
declare ids uuid[];matched integer;
begin
 if items is null or jsonb_typeof(items)<>'array' or jsonb_array_length(items)>100
 or relation not in ('locations','services','staff') then raise exception 'VALIDATION' using errcode='22023';end if;
 if exists(select 1 from jsonb_array_elements(items) i where jsonb_typeof(i)<>'string') then raise exception 'VALIDATION' using errcode='22023';end if;
 select coalesce(array_agg(v::uuid),'{}') into ids from jsonb_array_elements_text(items) v;
 if cardinality(ids)<>(select count(distinct id) from unnest(ids) id) then raise exception 'VALIDATION' using errcode='22023';end if;
 execute format('select count(*) from public.%I where business_id=$1 and active and id=any($2)',relation) into matched using business,ids;
 if matched<>cardinality(ids) then raise exception 'VALIDATION' using errcode='22023';end if;
 return ids;
end;$$;

create function public.save_operational_service(business uuid,service uuid,definition jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;locs uuid[];people uuid[];keys text[]:=array['name','description','categoryId','priceCents','durationMinutes','bufferBeforeMinutes','bufferAfterMinutes','active','locationIds','staffIds'];
begin
 perform private.lock_operations(business);
 perform private.check_operation_json(definition,keys,keys);
 if exists(select 1 from jsonb_each(definition) e where e.key in ('name','description','categoryId') and jsonb_typeof(e.value)<>'string')
 or exists(select 1 from jsonb_each(definition) e where e.key in ('priceCents','durationMinutes','bufferBeforeMinutes','bufferAfterMinutes') and (jsonb_typeof(e.value)<>'number' or e.value::text !~ '^[0-9]+$'))
 or jsonb_typeof(definition->'active')<>'boolean'
 or not exists(select 1 from public.categories c where c.id=(definition->>'categoryId')::uuid) then raise exception 'VALIDATION' using errcode='22023';end if;
 if service is not null and not exists(select 1 from public.services s where s.id=service and s.business_id=business) then raise exception 'VALIDATION' using errcode='22023';end if;
 locs:=private.operation_ids(business,definition->'locationIds','locations');people:=private.operation_ids(business,definition->'staffIds','staff');
 if exists(select 1 from unnest(people) p where not exists(select 1 from public.staff_locations sl where sl.business_id=business and sl.staff_id=p and sl.location_id=any(locs))) then raise exception 'VALIDATION' using errcode='22023';end if;
 result:=coalesce(service,gen_random_uuid());
 if service is null then
 insert into public.services(id,business_id,category_id,name,description,price_cents,duration_minutes,buffer_before_minutes,buffer_after_minutes,active)
 values(result,business,(definition->>'categoryId')::uuid,btrim(definition->>'name'),definition->>'description',(definition->>'priceCents')::integer,(definition->>'durationMinutes')::integer,(definition->>'bufferBeforeMinutes')::integer,(definition->>'bufferAfterMinutes')::integer,(definition->>'active')::boolean);
 else
 update public.services s set category_id=(definition->>'categoryId')::uuid,name=btrim(definition->>'name'),description=definition->>'description',price_cents=(definition->>'priceCents')::integer,duration_minutes=(definition->>'durationMinutes')::integer,buffer_before_minutes=(definition->>'bufferBeforeMinutes')::integer,buffer_after_minutes=(definition->>'bufferAfterMinutes')::integer,active=(definition->>'active')::boolean where s.id=result and s.business_id=business;
 end if;
 delete from public.service_locations sl where sl.business_id=business and sl.service_id=result and not(sl.location_id=any(locs));
 insert into public.service_locations(business_id,service_id,location_id) select business,result,id from unnest(locs) id on conflict(business_id,service_id,location_id) do nothing;
 delete from public.staff_services ss where ss.business_id=business and ss.service_id=result and not(ss.staff_id=any(people));
 insert into public.staff_services(business_id,service_id,staff_id) select business,result,id from unnest(people) id on conflict(business_id,staff_id,service_id) do nothing;
 return result;
end;$$;

create function public.save_operational_staff(business uuid,staff_member uuid,definition jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;linked uuid;locs uuid[];offers uuid[];keys text[]:=array['publicName','active','locationIds','serviceIds'];
begin
 perform private.lock_operations(business);
 perform private.check_operation_json(definition,keys,keys||array['userId']);
 if jsonb_typeof(definition->'publicName')<>'string' or jsonb_typeof(definition->'active')<>'boolean' then raise exception 'VALIDATION' using errcode='22023';end if;
 if staff_member is not null then
 select s.user_id into linked from public.staff s where s.id=staff_member and s.business_id=business;
 if not found then raise exception 'VALIDATION' using errcode='22023';end if;
 end if;
 if definition ? 'userId' then
 if not private.has_business_role(business,array['owner']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if jsonb_typeof(definition->'userId') not in ('null','string') then raise exception 'VALIDATION' using errcode='22023';end if;
 linked:=(definition->>'userId')::uuid;
 if linked is not null and not exists(select 1 from public.business_members m join auth.users u on u.id=m.user_id where m.business_id=business and m.user_id=linked and m.status='active' and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())) then raise exception 'VALIDATION' using errcode='22023';end if;
 end if;
 locs:=private.operation_ids(business,definition->'locationIds','locations');offers:=private.operation_ids(business,definition->'serviceIds','services');
 if exists(select 1 from unnest(offers) o where not exists(select 1 from public.service_locations sl where sl.business_id=business and sl.service_id=o and sl.location_id=any(locs))) then raise exception 'VALIDATION' using errcode='22023';end if;
 if exists(select 1 from public.staff_hours h where h.business_id=business and h.staff_id=staff_member and not(h.location_id=any(locs))) then raise exception 'CLEAR_HOURS_BEFORE_UNASSIGNING' using errcode='22023';end if;
 result:=coalesce(staff_member,gen_random_uuid());
 if staff_member is null then insert into public.staff(id,business_id,user_id,public_name,active) values(result,business,linked,btrim(definition->>'publicName'),(definition->>'active')::boolean);
 else update public.staff s set user_id=linked,public_name=btrim(definition->>'publicName'),active=(definition->>'active')::boolean where s.id=result and s.business_id=business;end if;
 delete from public.staff_services ss where ss.business_id=business and ss.staff_id=result and not(ss.service_id=any(offers));
 insert into public.staff_services(business_id,staff_id,service_id) select business,result,id from unnest(offers) id on conflict(business_id,staff_id,service_id) do nothing;
 delete from public.staff_locations sl where sl.business_id=business and sl.staff_id=result and not(sl.location_id=any(locs));
 insert into public.staff_locations(business_id,staff_id,location_id) select business,result,id from unnest(locs) id on conflict(business_id,staff_id,location_id) do nothing;
 return result;
end;$$;

create function public.replace_weekly_hours(business uuid,location uuid,staff_member uuid,intervals jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare item jsonb;day integer;a time;b time;piece record;
begin
 perform private.lock_operations(business);
 if not exists(select 1 from public.locations l where l.id=location and l.business_id=business and l.active) then raise exception 'VALIDATION' using errcode='22023';end if;
 if staff_member is not null and not exists(select 1 from public.staff s join public.staff_locations sl on sl.business_id=s.business_id and sl.staff_id=s.id where s.business_id=business and s.id=staff_member and s.active and sl.location_id=location) then raise exception 'VALIDATION' using errcode='22023';end if;
 if intervals is null or jsonb_typeof(intervals)<>'array' or jsonb_array_length(intervals)>98 then raise exception 'VALIDATION' using errcode='22023';end if;
 if staff_member is null then delete from public.location_hours h where h.business_id=business and h.location_id=location;
 else delete from public.staff_hours h where h.business_id=business and h.location_id=location and h.staff_id=staff_member;end if;
 for item in select value from jsonb_array_elements(intervals) loop
 perform private.check_operation_json(item,array['weekday','start','end'],array['weekday','start','end']);
 if jsonb_typeof(item->'weekday')<>'number' or item->>'weekday' !~ '^[0-6]$' or jsonb_typeof(item->'start')<>'string' or jsonb_typeof(item->'end')<>'string'
 or item->>'start' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or item->>'end' !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$' then raise exception 'VALIDATION' using errcode='22023';end if;
 day:=(item->>'weekday')::integer;a:=(item->>'start')::time;b:=(item->>'end')::time;
 if a=b then raise exception 'VALIDATION' using errcode='22023';end if;
 for piece in select day as d,a as s,case when b<a then '24:00'::time else b end as e
 union all select (day+1)%7,'00:00'::time,b where b<a and b>'00:00'::time loop
 if staff_member is null then insert into public.location_hours(business_id,location_id,weekday,local_start,local_end) values(business,location,piece.d,piece.s,piece.e);
 else insert into public.staff_hours(business_id,location_id,staff_id,weekday,local_start,local_end) values(business,location,staff_member,piece.d,piece.s,piece.e);end if;
 end loop;
 end loop;
 -- A multirange merges adjacent opening intervals while preserving actual breaks.
 if exists(select 1 from public.staff_hours h join public.staff s on s.id=h.staff_id and s.business_id=h.business_id
 where h.business_id=business and h.location_id=location and s.active and not coalesce((select range_agg(int4range(extract(epoch from lh.local_start)::integer,extract(epoch from lh.local_end)::integer,'[)')) from public.location_hours lh where lh.business_id=business and lh.location_id=location and lh.weekday=h.weekday) @> int4range(extract(epoch from h.local_start)::integer,extract(epoch from h.local_end)::integer,'[)'),false)) then raise exception 'OUTSIDE_OPENING_HOURS' using errcode='22023';end if;
end;$$;

create function private.cyprus_instant(value text,offset_minutes integer) returns timestamptz
language plpgsql stable security invoker set search_path='' as $$
declare wall timestamp;candidate timestamptz;result timestamptz;matches integer:=0;offset_value integer;
begin
 if value is null or value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$' then raise exception 'VALIDATION' using errcode='22023';end if;
 wall:=value::timestamp;
 if not isfinite(wall) or to_char(wall,'YYYY-MM-DD"T"HH24:MI')<>value then raise exception 'VALIDATION' using errcode='22023';end if;
 foreach offset_value in array array[120,180] loop
 if offset_minutes is not null and offset_minutes<>offset_value then continue;end if;
 candidate:=(wall-make_interval(mins=>offset_value)) at time zone 'UTC';
 if candidate at time zone 'Europe/Nicosia'=wall then matches:=matches+1;result:=candidate;end if;
 end loop;
 if matches<>1 then raise exception 'INVALID_OR_AMBIGUOUS_LOCAL_TIME' using errcode='22023';end if;
 return result;
end;$$;
create function public.save_operational_exception(business uuid,exception uuid,definition jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid:=coalesce(exception,gen_random_uuid());target uuid;a timestamptz;b timestamptz;kind text;keys text[]:=array['kind','targetId','startsLocal','endsLocal','startOffset','endOffset','reason'];
begin
 perform private.lock_operations(business);perform private.check_operation_json(definition,keys,keys);
 if exists(select 1 from jsonb_each(definition) e where e.key in ('kind','targetId','startsLocal','endsLocal','reason') and jsonb_typeof(e.value)<>'string')
 or exists(select 1 from jsonb_each(definition) e where e.key in ('startOffset','endOffset') and jsonb_typeof(e.value) not in ('null','number')) then raise exception 'VALIDATION' using errcode='22023';end if;
 target:=(definition->>'targetId')::uuid;kind:=definition->>'kind';
 a:=private.cyprus_instant(definition->>'startsLocal',(definition->>'startOffset')::integer);b:=private.cyprus_instant(definition->>'endsLocal',(definition->>'endOffset')::integer);
 if kind='location' then
 if not exists(select 1 from public.locations l where l.id=target and l.business_id=business and l.active) or (exception is not null and not exists(select 1 from public.closures c where c.id=exception and c.business_id=business and c.location_id=target)) then raise exception 'VALIDATION' using errcode='22023';end if;
 if exception is null then insert into public.closures(id,business_id,location_id,starts_at,ends_at,reason) values(result,business,target,a,b,definition->>'reason');
 else update public.closures c set starts_at=a,ends_at=b,reason=definition->>'reason' where c.id=result and c.business_id=business;end if;
 elsif kind='staff' then
 if not exists(select 1 from public.staff s where s.id=target and s.business_id=business and s.active) or (exception is not null and not exists(select 1 from public.staff_time_off t where t.id=exception and t.business_id=business and t.staff_id=target)) then raise exception 'VALIDATION' using errcode='22023';end if;
 if exception is null then insert into public.staff_time_off(id,business_id,staff_id,starts_at,ends_at,reason) values(result,business,target,a,b,definition->>'reason');
 else update public.staff_time_off t set starts_at=a,ends_at=b,reason=definition->>'reason' where t.id=result and t.business_id=business;end if;
 else raise exception 'VALIDATION' using errcode='22023';end if;
 return result;
end;$$;
create function public.remove_operational_exception(business uuid,exception uuid,kind text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private.lock_operations(business);
 if kind='location' then delete from public.closures c where c.business_id=business and c.id=exception;
 elsif kind='staff' then delete from public.staff_time_off t where t.business_id=business and t.id=exception;
 else raise exception 'VALIDATION' using errcode='22023';end if;
 if not found then raise exception 'VALIDATION' using errcode='22023';end if;
end;$$;
create function public.save_booking_settings(business uuid,settings jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare version integer;keys text[]:=array['leadMinutes','horizonDays','cancellationCutoffMinutes','slotStepMinutes'];
begin
 perform private.lock_operations(business,array['owner']);perform private.check_operation_json(settings,keys,keys);
 if exists(select 1 from jsonb_each(settings) e where jsonb_typeof(e.value)<>'number' or e.value::text !~ '^[0-9]+$') then raise exception 'VALIDATION' using errcode='22023';end if;
 insert into public.booking_settings(business_id,lead_minutes,horizon_days,cancellation_cutoff_minutes,slot_step_minutes)
 values(business,(settings->>'leadMinutes')::integer,(settings->>'horizonDays')::integer,(settings->>'cancellationCutoffMinutes')::integer,(settings->>'slotStepMinutes')::integer)
 on conflict(business_id) do update set lead_minutes=excluded.lead_minutes,horizon_days=excluded.horizon_days,cancellation_cutoff_minutes=excluded.cancellation_cutoff_minutes,slot_step_minutes=excluded.slot_step_minutes,policy_version=public.booking_settings.policy_version+1 returning policy_version into version;
 return version;
end;$$;

-- Restrict existing staff reads; membership does not authorize seeing other staff accounts.
create function private.operational_location_read(business uuid,location uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.has_business_role(business,array['owner','manager']) or exists(select 1 from public.staff_locations sl where sl.business_id=business and sl.location_id=location and private.is_own_staff(business,sl.staff_id));
$$;
create function private.operational_service_read(business uuid,service uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.has_business_role(business,array['owner','manager']) or exists(select 1 from public.staff_services ss where ss.business_id=business and ss.service_id=service and private.is_own_staff(business,ss.staff_id));
$$;
revoke all on function private.operational_location_read(uuid,uuid),private.operational_service_read(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.operational_location_read(uuid,uuid),private.operational_service_read(uuid,uuid) to authenticated;
drop policy tenant_read on public.locations;
create policy tenant_read on public.locations for select to authenticated using(private.operational_location_read(business_id,id));
drop policy tenant_read on public.services;
create policy tenant_read on public.services for select to authenticated using(private.operational_service_read(business_id,id));
drop policy tenant_read on public.location_hours;
create policy tenant_read on public.location_hours for select to authenticated using(private.operational_location_read(business_id,location_id));
drop policy tenant_read on public.service_locations;
create policy tenant_read on public.service_locations for select to authenticated using(private.operational_location_read(business_id,location_id) and private.operational_service_read(business_id,service_id));
drop policy tenant_read on public.booking_settings;
create policy tenant_read on public.booking_settings for select to authenticated using(private.has_business_role(business_id,array['owner','manager']));
drop policy tenant_read on public.staff;
create policy tenant_read on public.staff for select to authenticated using(private.has_business_role(business_id,array['owner','manager']) or private.is_own_staff(business_id,id));
drop policy tenant_read on public.staff_locations;
create policy tenant_read on public.staff_locations for select to authenticated using(private.has_business_role(business_id,array['owner','manager']) or private.is_own_staff(business_id,staff_id));
drop policy tenant_read on public.staff_services;
create policy tenant_read on public.staff_services for select to authenticated using(private.has_business_role(business_id,array['owner','manager']) or private.is_own_staff(business_id,staff_id));

create function public.get_operational_workspace(business uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare manager boolean;owner boolean;self uuid;role_name text;result jsonb;
begin
 if not private.has_business_role(business,array['owner','manager','staff']) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 select m.role into role_name from public.business_members m where m.business_id=business and m.user_id=auth.uid() and m.status='active';
 manager:=role_name in ('owner','manager');owner:=role_name='owner';
 select s.id into self from public.staff s where s.business_id=business and s.user_id=auth.uid() and s.active;
 select jsonb_build_object('role',role_name,
 'services',coalesce((select jsonb_agg(to_jsonb(s) order by s.name,s.id) from public.services s where s.business_id=business and (manager or exists(select 1 from public.staff_services ss where ss.business_id=business and ss.service_id=s.id and ss.staff_id=self))),'[]'::jsonb),
 'staff',coalesce((select jsonb_agg(case when owner then to_jsonb(s) else to_jsonb(s)-'user_id' end order by s.public_name,s.id) from public.staff s where s.business_id=business and (manager or s.id=self)),'[]'::jsonb),
 'locations',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at,l.id) from public.locations l where l.business_id=business and (manager or exists(select 1 from public.staff_locations sl where sl.business_id=business and sl.staff_id=self and sl.location_id=l.id))),'[]'::jsonb),
 'staffServices',coalesce((select jsonb_agg(to_jsonb(ss)) from public.staff_services ss where ss.business_id=business and (manager or ss.staff_id=self)),'[]'::jsonb),
 'staffLocations',coalesce((select jsonb_agg(to_jsonb(sl)) from public.staff_locations sl where sl.business_id=business and (manager or sl.staff_id=self)),'[]'::jsonb),
 'serviceLocations',coalesce((select jsonb_agg(to_jsonb(sl)) from public.service_locations sl where sl.business_id=business and (manager or exists(select 1 from public.staff_services ss where ss.business_id=business and ss.staff_id=self and ss.service_id=sl.service_id))),'[]'::jsonb),
 'locationHours',coalesce((select jsonb_agg(to_jsonb(h) order by h.weekday,h.local_start) from public.location_hours h where h.business_id=business and (manager or exists(select 1 from public.staff_locations sl where sl.business_id=business and sl.staff_id=self and sl.location_id=h.location_id))),'[]'::jsonb),
 'staffHours',coalesce((select jsonb_agg(to_jsonb(h) order by h.weekday,h.local_start) from public.staff_hours h where h.business_id=business and (manager or h.staff_id=self)),'[]'::jsonb),
 'closures',case when manager then coalesce((select jsonb_agg(to_jsonb(c) order by c.starts_at) from public.closures c where c.business_id=business),'[]'::jsonb) else '[]'::jsonb end,
 'timeOff',coalesce((select jsonb_agg(to_jsonb(t) order by t.starts_at) from public.staff_time_off t where t.business_id=business and (manager or t.staff_id=self)),'[]'::jsonb),
 'settings',case when manager then (select to_jsonb(s) from public.booking_settings s where s.business_id=business) else null end,
 'members',case when owner then coalesce((select jsonb_agg(jsonb_build_object('userId',m.user_id,'name',p.display_name,'role',m.role)) from public.business_members m join public.profiles p on p.id=m.user_id where m.business_id=business and m.status='active'),'[]'::jsonb) else '[]'::jsonb end) into result;
 return result;
end;$$;

-- Safe inventory contains no account identifiers, private contact data or schedules.
create function private.public_operations(target uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 with eligible as (
 select s.id as service_id,p.id as staff_id,l.id as location_id from public.services s
 join public.service_locations sl on sl.business_id=s.business_id and sl.service_id=s.id
 join public.locations l on l.business_id=sl.business_id and l.id=sl.location_id and l.active
 join public.staff_services ss on ss.business_id=s.business_id and ss.service_id=s.id
 join public.staff p on p.business_id=ss.business_id and p.id=ss.staff_id and p.active
 join public.staff_locations pl on pl.business_id=p.business_id and pl.staff_id=p.id and pl.location_id=l.id
 where s.business_id=target and s.active and private.public_eligible(target))
 select jsonb_build_object('services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'description',s.description,'categoryId',s.category_id,'priceCents',s.price_cents,'durationMinutes',s.duration_minutes,
 'staffIds',(select jsonb_agg(distinct e.staff_id) from eligible e where e.service_id=s.id),'locationIds',(select jsonb_agg(distinct e.location_id) from eligible e where e.service_id=s.id)) order by s.name,s.id) from public.services s where s.business_id=target and exists(select 1 from eligible e where e.service_id=s.id)),'[]'::jsonb),
 'staff',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.public_name,'serviceIds',(select jsonb_agg(distinct e.service_id) from eligible e where e.staff_id=p.id),'locationIds',(select jsonb_agg(distinct e.location_id) from eligible e where e.staff_id=p.id)) order by p.public_name,p.id) from public.staff p where p.business_id=target and exists(select 1 from eligible e where e.staff_id=p.id)),'[]'::jsonb));
$$;
-- Extend existing projection in place without changing its moderation/media decisions.
alter function private.business_projection(uuid,boolean) rename to business_profile_projection;
create function private.business_projection(target uuid,approved_only boolean) returns jsonb
language sql stable security definer set search_path='' as $$
 select private.business_profile_projection(target,approved_only)||private.public_operations(target);
$$;
revoke all on function private.lock_operations(uuid,text[]),private.check_operation_json(jsonb,text[],text[]),private.operation_ids(uuid,jsonb,text),private.cyprus_instant(text,integer),private.public_operations(uuid),private.business_projection(uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function public.save_operational_service(uuid,uuid,jsonb),public.save_operational_staff(uuid,uuid,jsonb),public.replace_weekly_hours(uuid,uuid,uuid,jsonb),public.save_operational_exception(uuid,uuid,jsonb),public.remove_operational_exception(uuid,uuid,text),public.save_booking_settings(uuid,jsonb),public.get_operational_workspace(uuid) from public,anon,authenticated,service_role;
grant execute on function public.save_operational_service(uuid,uuid,jsonb),public.save_operational_staff(uuid,uuid,jsonb),public.replace_weekly_hours(uuid,uuid,uuid,jsonb),public.save_operational_exception(uuid,uuid,jsonb),public.remove_operational_exception(uuid,uuid,text),public.save_booking_settings(uuid,jsonb),public.get_operational_workspace(uuid) to authenticated;
commit;
