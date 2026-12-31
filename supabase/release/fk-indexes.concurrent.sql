-- PREPARED ONLY. Explicit isolated-target/production approval required.
-- Nontransactional alternative: never run alongside the ordinary variant.
-- Each statement commits separately; inspect invalid/partial progress on failure.
set lock_timeout='3s';
set statement_timeout='60s';
create index concurrently readiness_business_profile_changes_actor_id on private.business_profile_changes(actor_id);
create index concurrently readiness_management_intents_actor_id on private.management_intents(actor_id);
create index concurrently readiness_onboarding_operation_receipts_business_id on private.onboarding_operation_receipts(business_id);
create index concurrently readiness_privacy_audit_actor_id on private.privacy_audit(actor_id);
create index concurrently readiness_privacy_deletions_executor_id on private.privacy_deletions(executor_id);
create index concurrently readiness_retention_runs_subject on private.retention_runs(subject);
create index concurrently readiness_staff_schedule_authorizations_authorized_by on private.staff_schedule_authorizations(authorized_by);
create index concurrently readiness_staff_schedule_authorizations_business_id_staff_id on private.staff_schedule_authorizations(business_id,staff_id);
