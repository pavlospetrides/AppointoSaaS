begin;
-- pg_net defaults permit database roles to inspect queued headers. Worker credentials
-- must never be readable by a client role, including while a cron request is queued.
revoke all on schema net from public,anon,authenticated,service_role;
revoke all on all tables in schema net from public,anon,authenticated,service_role;
revoke all on all sequences in schema net from public,anon,authenticated,service_role;
revoke all on all functions in schema net from public,anon,authenticated,service_role;
commit;
