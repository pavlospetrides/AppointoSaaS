begin;
-- Preserve the applied migration; correct runtime PL/pgSQL name resolution in place.
do $migration$
declare definition text;
begin
 definition=pg_get_functiondef('private.notification_center(jsonb)'::regprocedure);
 if strpos(definition,'n uuid;')=0 then raise exception 'Notification center baseline mismatch';end if;
 definition=replace(definition,'n uuid;','notification_id uuid;');
 definition=replace(definition,'n=(payload','notification_id=(payload');
 definition=replace(definition,'if n is null','if notification_id is null');
 definition=replace(definition,'x.id=n','x.id=notification_id');
 definition=replace(definition,'where token=tok and user_id<>actor;','where token=tok and (user_id<>actor or installation_id<>install);');
 execute definition;
 definition=pg_get_functiondef('private.notification_worker(jsonb)'::regprocedure);
 if strpos(definition,'current_time timestamptz')=0 then raise exception 'Worker baseline mismatch';end if;
 definition=replace(definition,'current_time','worker_now');
 execute definition;
end $migration$;
commit;
