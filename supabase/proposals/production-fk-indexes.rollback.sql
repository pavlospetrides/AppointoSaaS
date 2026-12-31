-- PROPOSAL ONLY. Only newly named audit indexes; never remove existing integrity indexes.
begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
drop index private.readiness_business_profile_changes_actor_id;
drop index private.readiness_management_intents_actor_id;
drop index private.readiness_onboarding_operation_receipts_business_id;
drop index private.readiness_privacy_audit_actor_id;
drop index private.readiness_privacy_deletions_executor_id;
drop index private.readiness_retention_runs_subject;
drop index private.readiness_staff_schedule_authorizations_authorized_by;
drop index private.readiness_staff_schedule_authorizations_business_id_staff_id;
commit;
