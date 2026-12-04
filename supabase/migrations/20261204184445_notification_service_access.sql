begin;
-- The invoker wrapper needs schema traversal as well as its narrow EXECUTE grants.
grant usage on schema private to service_role;
commit;
