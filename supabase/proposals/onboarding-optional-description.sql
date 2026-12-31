-- PROPOSAL ONLY. Not in migrations; separate founder approval is required.
-- Makes marketing description optional, retaining the public contact requirement.
-- Also enforces the existing canonical bookable-configuration gate at submission.
-- CREATE OR REPLACE preserves the installed function ownership and ACLs.
begin;
create or replace function private.profile_ready(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.businesses b
  where b.id=target and b.active and length(btrim(b.name))>=1
   and b.slug !~ '^pending-' and length(coalesce(b.public_contact->>'phone',''))>=6
   and exists(select 1 from public.locations l where l.business_id=b.id and l.active));
$$;

create or replace function public.request_business_publication(business uuid) returns void
language plpgsql security definer set search_path='' as $$
declare readiness jsonb;
begin
 perform private.require_draft_owner(business);
 readiness:=private.onboarding_readiness(business);
 if not coalesce((readiness->>'profileReady')::boolean,false)
    or not coalesce((readiness->>'configurationReady')::boolean,false) then
  raise exception 'ONBOARDING_INCOMPLETE' using errcode='22023',
   detail=(readiness->'missing')::text,
   hint='Complete the missing onboarding requirements before requesting approval.';
 end if;
 update public.businesses b set status='pending' where b.id=business;
 insert into private.publication_decisions(business_id,decision,actor,reason)
 values(business,'request',(select auth.uid())::text,'Owner publication request');
end;
$$;
commit;
