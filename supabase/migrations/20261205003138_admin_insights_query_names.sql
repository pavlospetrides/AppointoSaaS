begin;
-- PL/pgSQL record names must not collide with SQL relation aliases in queue reads.
do $$ declare d text; begin
 d=pg_get_functiondef('private.admin_console_core(jsonb)'::regprocedure);
 d=replace(d,'b public.businesses;','business_row public.businesses;');
 d=replace(d,'into b from public.businesses','into business_row from public.businesses');
 d=replace(d,'if b.id is null','if business_row.id is null');
 d=replace(d,'old_state=b.status','old_state=business_row.status');
 d=replace(d,'m.business_id=b.id and m.user_id=actor','m.business_id=business_row.id and m.user_id=actor');
 d=replace(d,'not b.active','not business_row.active');
 execute d;
end $$;
commit;
