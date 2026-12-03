begin;
-- A write may wait on uniqueness/row/FK locks after initial authentication.
-- Recheck at acceptance; a failed check rolls back the complete RPC transaction.
do $migration$ declare definition text; begin
 definition:=pg_get_functiondef('private.customer_account(jsonb)'::regprocedure);
 if strpos(definition,'return jsonb_build_object(''accepted'',true);')=0 then raise exception 'Account acceptance baseline mismatch';end if;
 definition:=replace(definition,'return jsonb_build_object(''accepted'',true);',
 'if not private.verified_actor() then raise exception ''UNAUTHENTICATED'' using errcode=''42501'';end if; return jsonb_build_object(''accepted'',true);');
 execute definition;
end $migration$;
commit;
