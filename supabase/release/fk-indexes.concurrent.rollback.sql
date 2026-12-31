-- PREPARED ONLY. Explicit isolated-target/production approval required.
-- Nontransactional alternative: never run alongside the ordinary variant.
-- Each statement commits separately; inspect invalid/partial progress on failure.
set lock_timeout='3s';
set statement_timeout='60s';
drop index concurrently private.readiness_business_profile_changes_actor_id;
drop index concurrently private.readiness_management_intents_actor_id;
drop index concurrently private.readiness_onboarding_operation_receipts_business_id;
drop index concurrently private.readiness_privacy_audit_actor_id;
drop index concurrently private.readiness_privacy_deletions_executor_id;
drop index concurrently private.readiness_retention_runs_subject;
drop index concurrently private.readiness_staff_schedule_authorizations_authorized_by;
drop index concurrently private.readiness_staff_schedule_authorizations_business_id_staff_id;
