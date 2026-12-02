begin;
-- Fail closed for manual reservations, whose customer identity is intentionally NULL.
do $fix$
declare definition text;needle text='not (manager or a.customer_user_id=actor)';
begin
 definition=pg_get_functiondef('private.mutate_booking(text,jsonb)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Booking authorization definition mismatch';end if;
 execute replace(definition,needle,'(manager or a.customer_user_id=actor) is not true');
end;$fix$;
commit;
