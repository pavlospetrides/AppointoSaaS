begin;
-- Function-name qualification applies to arguments, not DECLARE locals. Use
-- verified JWT expressions for the reservation-owner comparison in this query.
do $migration$ declare definition text; begin
 definition=pg_get_functiondef('public.search_ai_appointments(uuid,jsonb)'::regprocedure);
 if strpos(definition,'r.actor=search_ai_appointments.actor and r.actor_session=search_ai_appointments.actor_session')=0 then raise exception 'AI actor scope baseline mismatch';end if;
 definition=replace(definition,'r.actor=search_ai_appointments.actor and r.actor_session=search_ai_appointments.actor_session','r.actor=auth.uid() and r.actor_session=(auth.jwt()->>''session_id'')::uuid');
 execute definition;
end $migration$;
commit;
