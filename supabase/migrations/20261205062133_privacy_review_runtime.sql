begin;
do $$declare definition text;begin
 definition=pg_get_functiondef('private.privacy_admin(jsonb)'::regprocedure);
 if position('reason=privacy_admin.reason' in definition)=0 then raise exception 'Privacy review reason anchor mismatch';end if;
 execute replace(definition,'reason=privacy_admin.reason','reason=btrim(payload->>''reason'')');
end$$;
commit;
