begin;
-- Expected actor is an equality assertion, never a supplied customer identity.
-- auth.uid() still exclusively determines the actor/customer and RLS ownership.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 definition=replace(definition,'perform private.check_operation_json(payload,required,allowed);',
 'allowed=allowed||array[''expectedActorId'']; if operation=''create_booking'' then allowed=allowed||array[''expectedDurationMinutes'',''expectedServiceName''];end if; perform private.check_operation_json(payload,required,allowed); if payload ? ''expectedActorId'' and payload->>''expectedActorId'' is distinct from actor::text then raise exception ''UNAUTHENTICATED'' using errcode=''42501'';end if;');
 definition=replace(definition,'if expected<>s.price_cents then',
 'if (payload ? ''expectedDurationMinutes'' and payload->''expectedDurationMinutes'' is distinct from to_jsonb(s.duration_minutes)) or (payload ? ''expectedServiceName'' and payload->>''expectedServiceName'' is distinct from s.name) then raise exception ''PRICE_CHANGED'' using errcode=''22023'';end if; if expected<>s.price_cents then');
 execute definition;
 definition=pg_get_functiondef('public.get_customer_appointments(jsonb)'::regprocedure);
 definition=replace(definition,'array[''id'',''offset'',''limit'',''view'']','array[''id'',''offset'',''limit'',''view'',''expectedActorId'']');
 definition=replace(definition,'q=jsonb_build_object(',
 'if filters ? ''expectedActorId'' and filters->>''expectedActorId'' is distinct from auth.uid()::text then raise exception ''UNAUTHENTICATED'' using errcode=''42501'';end if; q=jsonb_build_object(');
 execute definition;
 definition=pg_get_functiondef('public.search_reschedule_availability(uuid,integer,jsonb)'::regprocedure);
 definition=replace(definition,'select * into a from public.appointments',
 'if filters ? ''expectedActorId'' and filters->>''expectedActorId'' is distinct from auth.uid()::text then raise exception ''UNAUTHENTICATED'' using errcode=''42501'';end if; select * into a from public.appointments');
 definition=replace(definition,'private.search_booking_availability(filters,statement_timestamp(),a)','private.search_booking_availability(filters-''expectedActorId'',statement_timestamp(),a)');
 execute definition;
end;$migration$;
commit;
