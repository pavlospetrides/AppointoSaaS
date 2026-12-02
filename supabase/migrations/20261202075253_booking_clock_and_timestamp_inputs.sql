begin;
-- Auth expiry, like booking acceptance time, must advance through lock waits.
do $fix$
declare definition text;
begin
 definition=pg_get_functiondef('private.verified_actor()'::regprocedure);
 if position('now()' in definition)=0 then raise exception 'Live actor clock definition mismatch';end if;
 execute replace(definition,'now()','clock_timestamp()');
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 if position(':00(Z|' in definition)=0 then raise exception 'Booking timestamp definition mismatch';end if;
 execute replace(definition,':00(Z|',':00([.]0{1,6})?(Z|');
end;$fix$;
commit;
