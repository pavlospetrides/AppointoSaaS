begin;

-- Independent management/linked-provider authorization; customer ownership alone
-- never grants access to this business workspace.
create function private.calendar_role(tenant uuid,expected_actor uuid) returns text
language plpgsql stable security definer set search_path='' as $$
declare result text;
begin
 if not private.verified_actor() or expected_actor is distinct from auth.uid() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 select m.role into result from public.business_members m where m.business_id=tenant and m.user_id=auth.uid() and m.status='active';
 if result is null or (result='staff' and not exists(select 1 from public.staff s where s.business_id=tenant and s.user_id=auth.uid() and s.active)) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return result;
end;$$;

create function private.calendar_appointment(a public.appointments,management boolean) returns jsonb
language sql stable set search_path='' as $$
 select private.booking_dto(a)||jsonb_build_object('staffName',s.public_name,'address',l.address,'city',l.city,
 'customerName',case when a.source='manual' then case when management then c.contact_name else null end else p.display_name end,
 'contactPhone',case when management then c.contact_phone else null end,
 'occupiedFrom',a.occupied_from,'occupiedUntil',a.occupied_until,'cancelledAt',a.cancelled_at,'cancellationReason',a.cancellation_reason)
 from public.staff s join public.locations l on l.business_id=s.business_id
 left join public.profiles p on p.id=a.customer_user_id
 left join private.manual_booking_contacts c on c.appointment_id=a.id and c.business_id=a.business_id
 where s.id=a.staff_id and s.business_id=a.business_id and l.id=a.location_id;
$$;

create function public.get_business_calendar(filters jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare tenant uuid; actor uuid; scope text; first_day date; last_day date; from_utc timestamptz; until_utc timestamptz;
 page_size integer=100; page_offset integer=0; place uuid; provider uuid; service uuid; selected_status text; selected uuid; result jsonb;
begin
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 perform private.check_operation_json(filters,array['businessId','expectedActorId','dateFrom','dateTo'],array['businessId','expectedActorId','dateFrom','dateTo','locationId','staffId','serviceId','status','id','limit','offset']);
 begin
  tenant=(filters->>'businessId')::uuid;actor=(filters->>'expectedActorId')::uuid;
  if tenant is null or actor is null or filters->>'dateFrom' !~ '^\d{4}-\d{2}-\d{2}$' or filters->>'dateTo' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'invalid';end if;
  first_day=(filters->>'dateFrom')::date;last_day=(filters->>'dateTo')::date;
  if first_day is null or last_day is null or last_day-first_day not between 0 and 6 then raise exception 'invalid';end if;
  if filters ? 'limit' and (jsonb_typeof(filters->'limit')<>'number' or filters->>'limit' !~ '^[0-9]+$') or filters ? 'offset' and (jsonb_typeof(filters->'offset')<>'number' or filters->>'offset' !~ '^[0-9]+$') then raise exception 'invalid';end if;
  page_size=coalesce((filters->>'limit')::integer,100);page_offset=coalesce((filters->>'offset')::integer,0);
  if page_size not between 1 and 100 or page_offset not between 0 and 10000 then raise exception 'invalid';end if;
  place=(filters->>'locationId')::uuid;provider=(filters->>'staffId')::uuid;service=(filters->>'serviceId')::uuid;selected=(filters->>'id')::uuid;selected_status=filters->>'status';
  if selected_status is not null and selected_status not in ('confirmed','completed','cancelled','no_show') then raise exception 'invalid';end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 scope=private.calendar_role(tenant,actor);
 from_utc=first_day::timestamp at time zone 'Europe/Nicosia';until_utc=(last_day+1)::timestamp at time zone 'Europe/Nicosia';
 if place is not null and not exists(select 1 from public.locations where business_id=tenant and id=place and (scope<>'staff' or private.operational_location_read(tenant,id))) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if provider is not null and not exists(select 1 from public.staff where business_id=tenant and id=provider and (scope<>'staff' or private.is_own_staff(tenant,id))) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if service is not null and not exists(select 1 from public.services where business_id=tenant and id=service and (scope<>'staff' or private.operational_service_read(tenant,id))) then raise exception 'FORBIDDEN' using errcode='42501';end if;
 with scoped as materialized (
  select a.* from public.appointments a where a.business_id=tenant
  and (scope<>'staff' or private.is_own_staff(tenant,a.staff_id))
  and a.occupied_from<until_utc and a.occupied_until>from_utc
  and (place is null or a.location_id=place) and (provider is null or a.staff_id=provider)
  and (service is null or a.service_id=service) and (selected_status is null or a.status=selected_status) and (selected is null or a.id=selected)
 ), page as (select * from scoped order by starts_at,id limit page_size+1 offset page_offset),
 visible as (select * from page order by starts_at,id limit page_size)
 select jsonb_build_object('role',scope,'from',from_utc,'until',until_utc,
 'business',(select jsonb_build_object('name',name,'slug',slug,'published',active and status='published') from public.businesses where id=tenant),
 'appointments',coalesce((select jsonb_agg(private.calendar_appointment(v,scope<>'staff') order by starts_at,id) from visible v),'[]'::jsonb),
 'nextOffset',case when (select count(*) from page)>page_size then page_offset+page_size else null end,
 'summary',(select jsonb_build_object('total',count(*),'confirmed',count(*) filter(where status='confirmed'),'completed',count(*) filter(where status='completed'),
 'cancelled',count(*) filter(where status='cancelled'),'noShow',count(*) filter(where status='no_show'),
 'upcoming',count(*) filter(where status='confirmed' and starts_at>statement_timestamp()),
 'bookedValueCents',coalesce(sum(price_cents_snapshot) filter(where status in ('confirmed','completed')),0)) from scoped where starts_at>=from_utc and starts_at<until_utc)) into result;
 return result;
end;$$;

create function public.get_business_appointment(business uuid,appointment uuid,expected_actor uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare scope text; a public.appointments;
begin
 scope=private.calendar_role(business,expected_actor);
 select * into a from public.appointments where business_id=business and id=appointment and (scope<>'staff' or private.is_own_staff(business,staff_id));
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 return jsonb_build_object('appointment',private.calendar_appointment(a,scope<>'staff'),'events',coalesce((select jsonb_agg(jsonb_build_object('event',e.event,'version',e.version,'at',e.created_at) order by e.version desc) from (select event,version,created_at from public.appointment_events where business_id=business and appointment_id=appointment order by version desc limit 50) e),'[]'::jsonb));
end;$$;

create function public.get_business_customers(filters jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare tenant uuid; scope text; term text; page_size integer; page_offset integer; result jsonb;
begin
 perform private.check_operation_json(filters,array['businessId','expectedActorId'],array['businessId','expectedActorId','search','limit','offset']);
 begin
  tenant=(filters->>'businessId')::uuid;term=coalesce(filters->>'search','');
  page_size=coalesce((filters->>'limit')::integer,50);page_offset=coalesce((filters->>'offset')::integer,0);
  if tenant is null or length(term)>100 or page_size not between 1 and 50 or page_offset not between 0 and 10000
   or filters ? 'limit' and (jsonb_typeof(filters->'limit')<>'number' or filters->>'limit' !~ '^[0-9]+$') or filters ? 'offset' and (jsonb_typeof(filters->'offset')<>'number' or filters->>'offset' !~ '^[0-9]+$') then raise exception 'invalid';end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 scope=private.calendar_role(tenant,(filters->>'expectedActorId')::uuid);
 if scope='staff' then raise exception 'FORBIDDEN' using errcode='42501';end if;
 with customers as (
  select coalesce(a.customer_user_id,a.id) id,case when a.customer_user_id is null then c.contact_name else p.display_name end name,
  case when a.customer_user_id is null then c.contact_phone else null end phone,a.customer_user_id is null manual,max(a.starts_at) last_appointment,count(*) appointments
  from public.appointments a left join public.profiles p on p.id=a.customer_user_id left join private.manual_booking_contacts c on c.business_id=a.business_id and c.appointment_id=a.id
  where a.business_id=tenant group by coalesce(a.customer_user_id,a.id),p.display_name,c.contact_name,c.contact_phone,a.customer_user_id is null
 ), page as (select * from customers where strpos(lower(coalesce(name,'')||' '||coalesce(phone,'')),lower(term))>0 order by id limit page_size+1 offset page_offset), visible as (select * from page order by id limit page_size)
 select jsonb_build_object('customers',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'phone',phone,'manual',manual,'lastAppointment',last_appointment,'appointments',appointments) order by id) from visible),'[]'::jsonb),'nextOffset',case when (select count(*) from page)>page_size then page_offset+page_size else null end) into result;
 return result;
end;$$;

revoke all on function private.calendar_role(uuid,uuid),private.calendar_appointment(public.appointments,boolean) from public,anon,authenticated,service_role;
revoke all on function public.get_business_calendar(jsonb),public.get_business_appointment(uuid,uuid,uuid),public.get_business_customers(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.get_business_calendar(jsonb),public.get_business_appointment(uuid,uuid,uuid),public.get_business_customers(jsonb) to authenticated;
commit;
