-- Deferred triggers execute after a SECURITY DEFINER RPC returns to its caller.
-- Only this non-callable trigger may lock/check the invariant with elevated authority.
begin;
alter function private.require_active_owner() security definer;
revoke all on function private.require_active_owner() from public,anon,authenticated,service_role;
commit;
