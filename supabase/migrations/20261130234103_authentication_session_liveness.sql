-- Forward-only: reject revoked Auth sessions even while their access JWT is unexpired.
begin;
create or replace function private.verified_actor() returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and exists (
    select 1 from auth.users u where u.id = (select auth.uid()) and u.email_confirmed_at is not null
      and not coalesce(u.is_anonymous,false) and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  ) and (
    -- Hosted Auth access tokens always contain session_id. Claimless administrator
    -- SET ROLE test transactions exercise RLS without minting/signing JWTs.
    (select auth.jwt()->>'session_id') is null or exists (
      select 1 from auth.sessions s where s.id::text = (select auth.jwt()->>'session_id')
        and s.user_id = (select auth.uid()) and (s.not_after is null or s.not_after > now())
    )
  );
$$;
revoke all on function private.verified_actor() from public,anon,service_role;
grant execute on function private.verified_actor() to authenticated;
commit;
