-- Manual installation only. Preserve the RLS event trigger and its owner.
begin;
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='rls_auto_enable' and p.pronargs=0
      and p.prorettype='event_trigger'::regtype) then
    raise exception 'Expected public.rls_auto_enable() event-trigger function is missing; stop and inspect';
  end if;
end $$;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
commit;
