begin;
set local search_path='';
-- Batch labels/contacts with the capped page rather than executing a lookup
-- function per appointment. Detail projection remains a single-record lookup.
do $migration$
declare definition text;old_projection text;new_projection text;
begin
 definition=pg_get_functiondef('public.get_business_calendar(jsonb)'::regprocedure);
 old_projection='coalesce((select jsonb_agg(private.calendar_appointment(v,scope<>''staff'') order by starts_at,id) from visible v),''[]''::jsonb)';
 new_projection='coalesce((select jsonb_agg(private.booking_dto(a)||jsonb_build_object(''staffName'',s.public_name,''address'',l.address,''city'',l.city,''customerName'',case when a.source=''manual'' then case when scope<>''staff'' then c.contact_name else null end else p.display_name end,''contactPhone'',case when scope<>''staff'' then c.contact_phone else null end,''occupiedFrom'',a.occupied_from,''occupiedUntil'',a.occupied_until,''cancelledAt'',a.cancelled_at,''cancellationReason'',a.cancellation_reason) order by a.starts_at,a.id) from visible v join public.appointments a on a.id=v.id join public.staff s on s.business_id=a.business_id and s.id=a.staff_id join public.locations l on l.business_id=a.business_id and l.id=a.location_id left join public.profiles p on p.id=a.customer_user_id left join private.manual_booking_contacts c on c.business_id=a.business_id and c.appointment_id=a.id),''[]''::jsonb)';
 if position(old_projection in definition)=0 then raise exception 'Calendar projection baseline mismatch';end if;
 definition=replace(definition,old_projection,new_projection);
 -- CHECK-constrained duration <=720 and buffers <=240 give a safe candidate
 -- bound using the existing business/time index, including overnight buffers.
 definition=replace(definition,'and a.occupied_from<until_utc and a.occupied_until>from_utc','and a.starts_at>=from_utc-interval ''960 minutes'' and a.starts_at<until_utc+interval ''240 minutes'' and a.occupied_from<until_utc and a.occupied_until>from_utc');
 execute definition;
end;$migration$;
commit;
