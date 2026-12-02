begin;

-- Safe public projection of actual eligible triples. No private schedule rows.
create function private.effective_booking_policy(tenant uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('leadMinutes',coalesce(bs.lead_minutes,60),'horizonDays',coalesce(bs.horizon_days,60),
 'slotStepMinutes',coalesce(bs.slot_step_minutes,15),'cancellationCutoffMinutes',coalesce(bs.cancellation_cutoff_minutes,1440),'policyVersion',coalesce(bs.policy_version,0))
 from (select tenant id) t left join public.booking_settings bs on bs.business_id=t.id;
$$;
create function public.get_booking_inventory(business uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when exists(select 1 from public.businesses b where b.id=business and b.active and b.status='published') then
 jsonb_build_object('businessId',business,'serverNow',statement_timestamp(),'policy',private.effective_booking_policy(business),
 'options',coalesce((select jsonb_agg(jsonb_build_object('locationId',l.id,'address',l.address,'city',l.city,'district',l.district,
 'serviceId',s.id,'serviceName',s.name,'description',s.description,'priceCents',s.price_cents,'durationMinutes',s.duration_minutes,
 'staffId',st.id,'staffName',st.public_name) order by l.id,s.id,st.id)
 from public.locations l join public.service_locations sl on sl.business_id=l.business_id and sl.location_id=l.id
 join public.services s on s.business_id=l.business_id and s.id=sl.service_id
 join public.staff_services ss on ss.business_id=l.business_id and ss.service_id=s.id
 join public.staff st on st.business_id=l.business_id and st.id=ss.staff_id
 where l.business_id=business and private.booking_inventory(business,l.id,s.id,st.id,true)),'[]'::jsonb)) else null end;
$$;

-- Even an owner acting as a customer receives ONLY their own bookings.
create function public.get_customer_appointments(filters jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q jsonb; page_size integer; page_offset integer; selected uuid; result jsonb;
begin
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 perform private.check_operation_json(filters,array[]::text[],array['id','offset','limit','view']);
 q=jsonb_build_object('offset',0,'limit',20,'view','all')||filters;
 begin
  if jsonb_typeof(q->'limit')<>'number' or jsonb_typeof(q->'offset')<>'number' or q->>'limit' !~ '^[0-9]+$' or q->>'offset' !~ '^[0-9]+$'
   or q->>'view' not in ('all','upcoming','past','cancelled') or jsonb_typeof(q->'view')<>'string' then raise exception 'invalid';end if;
  page_size=(q->>'limit')::integer;page_offset=(q->>'offset')::integer;selected=(q->>'id')::uuid;
  if page_size not between 1 and 50 or page_offset not between 0 and 10000 then raise exception 'invalid';end if;
 exception when others then raise exception 'VALIDATION' using errcode='22023';end;
 with page as materialized (
  select a.*,b.name business_name,b.slug business_slug,l.address,l.city,st.public_name staff_name
  from public.appointments a join public.businesses b on b.id=a.business_id
  join public.locations l on l.business_id=a.business_id and l.id=a.location_id
  join public.staff st on st.business_id=a.business_id and st.id=a.staff_id
  where a.customer_user_id=(select auth.uid()) and (selected is null or a.id=selected)
   and (q->>'view'='all' or q->>'view'='upcoming' and a.status='confirmed' and a.ends_at>statement_timestamp()
    or q->>'view'='past' and (a.status<>'confirmed' or a.ends_at<=statement_timestamp())
    or q->>'view'='cancelled' and a.status='cancelled')
  order by a.starts_at desc,a.id desc limit page_size+1 offset page_offset
 ), visible as (select * from page order by starts_at desc,id desc limit page_size)
 select jsonb_build_object('appointments',coalesce((select jsonb_agg(private.booking_dto(a)||jsonb_build_object(
  'businessName',v.business_name,'businessSlug',v.business_slug,'address',v.address,'city',v.city,'staffName',v.staff_name)
  order by v.starts_at desc,v.id desc) from visible v join public.appointments a on a.id=v.id),'[]'::jsonb),
 'nextOffset',case when (select count(*) from page)>page_size then page_offset+page_size else null end) into result;
 return result;
end;$$;

-- Refactor the installed search into ONE core, retaining its exact validation,
-- DST, pagination and canonical interval helpers. Public search is a wrapper.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.search_availability(jsonb,timestamptz)'::regprocedure);
 if position('private.booking_interval(business_id,location_id,staff_id,occupied,openings,working)' in definition)=0
  or position('s.price_cents,s.duration_minutes,s.buffer_before_minutes,s.buffer_after_minutes' in definition)=0 then
  raise exception 'Canonical availability definition mismatch';end if;
 definition=replace(definition,'private.search_availability(filters jsonb, server_now timestamp with time zone)',
  'private.search_booking_availability(filters jsonb, server_now timestamp with time zone, snapshot public.appointments)');
 definition=replace(definition,'s.name service_name,s.price_cents,s.duration_minutes,s.buffer_before_minutes,s.buffer_after_minutes',
  'coalesce(snapshot.service_name_snapshot,s.name) service_name,coalesce(snapshot.price_cents_snapshot,s.price_cents) price_cents,coalesce(snapshot.duration_minutes_snapshot,s.duration_minutes) duration_minutes,coalesce(snapshot.buffer_before_minutes_snapshot,s.buffer_before_minutes) buffer_before_minutes,coalesce(snapshot.buffer_after_minutes_snapshot,s.buffer_after_minutes) buffer_after_minutes');
 definition=replace(definition,'coalesce(bs.lead_minutes,60)','coalesce((snapshot.policy_snapshot->>''leadMinutes'')::integer,bs.lead_minutes,60)');
 definition=replace(definition,'coalesce(bs.horizon_days,60)','coalesce((snapshot.policy_snapshot->>''horizonDays'')::integer,bs.horizon_days,60)');
 definition=replace(definition,'coalesce(bs.slot_step_minutes,15)','coalesce((snapshot.policy_snapshot->>''slotStepMinutes'')::integer,bs.slot_step_minutes,15)');
 definition=replace(definition,'where b.status=''published'' and b.active',
  'where b.active and b.status<>''suspended'' and (snapshot.id is not null or b.status=''published'') and (snapshot.id is null or (b.id=snapshot.business_id and l.id=snapshot.location_id and s.id=snapshot.service_id))');
 definition=replace(definition,'private.booking_inventory(business_id,location_id,service_id,staff_id,true)',
  'private.booking_inventory(business_id,location_id,service_id,staff_id,snapshot.id is null)');
 definition=replace(definition,'private.booking_interval(business_id,location_id,staff_id,occupied,openings,working)',
  'private.booking_interval(business_id,location_id,staff_id,occupied,openings,working,snapshot.id)');
 definition=replace(definition,'fingerprint=md5((q-''cursor''-''limit'')::text);',
  'fingerprint=md5((q-''cursor''-''limit'')::text||coalesce(snapshot.id::text||'':''||snapshot.version::text,''''));');
 execute definition;
end;$migration$;
create or replace function private.search_availability(filters jsonb,server_now timestamptz) returns jsonb
language sql stable set search_path='' as $$select private.search_booking_availability(filters,server_now,null::public.appointments);$$;

create function public.search_reschedule_availability(appointment uuid,expected_version integer,filters jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.appointments;
begin
 if not private.verified_actor() then raise exception 'UNAUTHENTICATED' using errcode='42501';end if;
 select * into a from public.appointments where id=appointment and customer_user_id=(select auth.uid());
 if not found then raise exception 'FORBIDDEN' using errcode='42501';end if;
 if a.version<>expected_version then raise exception 'VERSION_CONFLICT' using errcode='40001';end if;
 if a.status<>'confirmed' then raise exception 'INVALID_STATUS_TRANSITION' using errcode='22023';end if;
 if a.starts_at<=statement_timestamp() or a.starts_at-statement_timestamp()<make_interval(mins=>(a.policy_snapshot->>'cancellationCutoffMinutes')::integer) then
  raise exception 'CANCELLATION_NOT_ALLOWED' using errcode='22023';end if;
 return private.search_booking_availability(filters,statement_timestamp(),a);
end;$$;

-- Reviewed policy joins the canonical payload and idempotency hash. Check after
-- replay and under the existing business lock, immediately before snapshotting.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 if position('allowed=required||array[''staffId''];' in definition)=0 then raise exception 'Booking definition mismatch';end if;
 definition=replace(definition,'allowed=required||array[''staffId''];','allowed=required||array[''staffId''];if operation=''create_booking'' then allowed=allowed||array[''expectedPolicy''];end if;');
 definition=replace(definition,'a.business_id=tenant;a.service_id=offer;',
  'if operation=''create_booking'' and payload ? ''expectedPolicy'' and payload->''expectedPolicy'' is distinct from policy then raise exception ''PRICE_CHANGED'' using errcode=''22023'';end if; a.business_id=tenant;a.service_id=offer;');
 execute definition;
end;$migration$;
revoke all on function private.effective_booking_policy(uuid),private.search_booking_availability(jsonb,timestamptz,public.appointments) from public,anon,authenticated,service_role;
revoke all on function public.get_booking_inventory(uuid),public.get_customer_appointments(jsonb),public.search_reschedule_availability(uuid,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.get_booking_inventory(uuid) to anon,authenticated;
grant execute on function public.get_customer_appointments(jsonb),public.search_reschedule_availability(uuid,integer,jsonb) to authenticated;
commit;
