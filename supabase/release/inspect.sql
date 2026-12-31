-- Read-only release inventory. Does not call application RPCs or export row data.
begin read only;
set local statement_timeout='15s';
with fk_gaps as (
 select c.conrelid::regclass::text relation,c.conname,pg_get_constraintdef(c.oid) definition
 from pg_constraint c
 where c.contype='f' and c.connamespace='private'::regnamespace
 and not exists (
  select 1 from pg_index i where i.indrelid=c.conrelid and i.indisvalid and i.indisready
   and i.indpred is null and i.indexprs is null
   and not exists(select 1 from generate_subscripts(c.conkey,1) k where i.indkey[k-1] is distinct from c.conkey[k])
 )
), media_functions as (
 select p.proname,pg_get_function_identity_arguments(p.oid) args,md5(pg_get_functiondef(p.oid)) checksum,
  p.prosecdef definer,p.proconfig settings,
  has_function_privilege('anon',p.oid,'execute') anon,
  has_function_privilege('authenticated',p.oid,'execute') authenticated,
  has_function_privilege('service_role',p.oid,'execute') service
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in (
  'reserve_business_media_upload','reserve_professional_photo_upload',
  'commit_business_media','commit_professional_photo',
  'recover_business_media_upload','claim_media_cleanup','media_recovery_capability')
), table_sizes as (
 select c.relname,c.reltuples::bigint estimated_rows,pg_total_relation_size(c.oid) total_bytes
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='private' and c.relname in ('business_profile_changes','management_intents',
  'onboarding_operation_receipts','privacy_audit','privacy_deletions','retention_runs','staff_schedule_authorizations')
)
select jsonb_build_object(
 'postgresVersion',current_setting('server_version'),
 'recordedMigrations',(select count(*) from supabase_migrations.schema_migrations),
 'fkGaps',coalesce((select jsonb_agg(x order by relation,conname) from fk_gaps x),'[]'::jsonb),
 'mediaFunctions',coalesce((select jsonb_agg(x order by proname) from media_functions x),'[]'::jsonb),
 'tableSizes',(select jsonb_agg(x order by relname) from table_sizes x),
 'readinessIndexes',coalesce((select jsonb_agg(jsonb_build_object('name',c.relname,'valid',i.indisvalid,
  'ready',i.indisready,'definition',pg_get_indexdef(c.oid)) order by c.relname)
  from pg_index i join pg_class c on c.oid=i.indexrelid join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='private' and c.relname like 'readiness_%'),'[]'::jsonb),
 'tombstonesInstalled',to_regclass('private.media_tombstones') is not null,
 'businessMediaBucket',(select jsonb_build_object('private',not public,'byteLimit',file_size_limit,'mimeTypes',allowed_mime_types)
  from storage.buckets where id='business-media'),
 'overlapConstraint',(select pg_get_constraintdef(oid) from pg_constraint where conname='appointments_no_overlap')
) release_inventory;
rollback;
