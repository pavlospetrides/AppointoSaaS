-- PROPOSAL ONLY. Eight confirmed uncovered foreign keys. No authorization/policy change.
-- Small inspected development tables: transaction-wrapped ordinary indexes. For large production tables use separately reviewed CONCURRENTLY DDL.
begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
create index readiness_business_profile_changes_actor_id on private.business_profile_changes(actor_id);
-- The existing management_intents_pending_actor index excludes acknowledged rows.
create index readiness_management_intents_actor_id on private.management_intents(actor_id);
create index readiness_onboarding_operation_receipts_business_id on private.onboarding_operation_receipts(business_id);
create index readiness_privacy_audit_actor_id on private.privacy_audit(actor_id);
create index readiness_privacy_deletions_executor_id on private.privacy_deletions(executor_id);
create index readiness_retention_runs_subject on private.retention_runs(subject);
create index readiness_staff_schedule_authorizations_authorized_by on private.staff_schedule_authorizations(authorized_by);
create index readiness_staff_schedule_authorizations_business_id_staff_id on private.staff_schedule_authorizations(business_id,staff_id);
commit;
