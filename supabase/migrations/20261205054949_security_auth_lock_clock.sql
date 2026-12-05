begin;
-- Forward-only authorization repair. Preserve function ownership and all existing grants.
do $fix$
declare definition text;
begin
 definition=pg_get_functiondef('private.begin_onboarding(text,uuid)'::regprocedure);
 if position('perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));' in definition)=0 then raise exception 'Onboarding lock definition mismatch';end if;
 execute replace(definition,
  'perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));',
  'perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
  -- Authorization can expire or be revoked while the lock is held elsewhere.
  if not private.verified_actor() then raise exception ''UNAUTHENTICATED'' using errcode = ''42501''; end if;');

 definition=pg_get_functiondef('private.accept_invitation(text)'::regprocedure);
 if position('select * into invitation from public.invitations where token_hash = extensions.digest(raw_token,''sha256'') for update;' in definition)=0
  or position('invitation.expires_at <= now()' in definition)=0 then raise exception 'Invitation lock/expiry definition mismatch';end if;
 definition=replace(definition,
  'select * into invitation from public.invitations where token_hash = extensions.digest(raw_token,''sha256'') for update;',
  'select * into invitation from public.invitations where token_hash = extensions.digest(raw_token,''sha256'') for update;
  if not private.verified_actor() then raise exception ''UNAUTHENTICATED'' using errcode = ''42501''; end if;');
 execute replace(definition,'invitation.expires_at <= now()','invitation.expires_at <= clock_timestamp()');

 -- Invitation issuance is already authorized after the business lock; start its
 -- lifetime at issuance, rather than at the beginning of a potentially old transaction.
 definition=pg_get_functiondef('private.invite_member(uuid,text,text)'::regprocedure);
 if position('expiry timestamptz := now()+interval ''48 hours''' in definition)=0 or position('raw_token := encode(' in definition)=0 then raise exception 'Invitation issuance definition mismatch';end if;
 definition=replace(definition,'expiry timestamptz := now()+interval ''48 hours''','expiry timestamptz');
 execute replace(definition,'raw_token := encode(','expiry := clock_timestamp()+interval ''48 hours'';
  raw_token := encode(');

 -- The media owner check runs after the business lock, so the clock must advance
 -- through that wait. Keep this helper private and service-role RPC grants intact.
 definition=pg_get_functiondef('private.require_media_owner(uuid,uuid,uuid)'::regprocedure);
 if position('s.not_after>now()' in definition)=0 or position('u.banned_until<=now()' in definition)=0
  or position('s.id=actor_session' in definition)=0 then raise exception 'Media authorization clock definition mismatch';end if;
 definition=replace(definition,'s.id=actor_session','s.id=actor_session
   and not exists(select 1 from private.privacy_deletions d where d.user_id=actor)');
 execute replace(definition,'now()','clock_timestamp()');
 definition=pg_get_functiondef('public.reserve_business_media_upload(uuid,uuid,uuid,uuid,text,text,text,integer)'::regprocedure);
 if position('now()+interval ''1 hour''' in definition)=0 then raise exception 'Media reservation clock definition mismatch';end if;
 execute replace(definition,'now()+interval ''1 hour''','clock_timestamp()+interval ''1 hour''');
 definition=pg_get_functiondef('public.commit_business_media(uuid,uuid,uuid,uuid,text,text,text,integer)'::regprocedure);
 if position('q.available_after>now()' in definition)=0 then raise exception 'Media deadline clock definition mismatch';end if;
 execute replace(definition,'q.available_after>now()','q.available_after>clock_timestamp()');
end;$fix$;
commit;
