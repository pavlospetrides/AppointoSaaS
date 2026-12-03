begin;
do $migration$ declare definition text; begin
 definition:=pg_get_functiondef('private.public_reviews(uuid,integer,integer)'::regprocedure);
 definition:=replace(definition,'if page_limit not between','if page_limit is null or page_offset is null or page_limit not between');
 execute definition;
end $migration$;
-- Preserve legacy profile keys while validating every recognized account preference,
-- including writes through the existing Stage 0.3 column-scoped self-update grant.
alter table public.profiles add constraint account_preferences_valid check (
 (not (preferences ? 'appearance') or (jsonb_typeof(preferences->'appearance')='string' and preferences->>'appearance' in ('system','light','dark')))
 and (not (preferences ? 'city') or (jsonb_typeof(preferences->'city')='string' and length(preferences->>'city')<=100))
 and (not (preferences ? 'emailNotifications') or jsonb_typeof(preferences->'emailNotifications')='boolean')
 and (not (preferences ? 'pushNotifications') or jsonb_typeof(preferences->'pushNotifications')='boolean')
);
commit;
