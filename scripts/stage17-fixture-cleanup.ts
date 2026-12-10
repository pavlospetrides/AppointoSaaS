/** Shared acceptance cleanup; call inside the harness's owned-fixture transaction. */
import assert from 'node:assert/strict';
import type pg from 'pg';
import {isManagedAuthFixture} from './db-cloud.ts';
export async function cleanupOwnedAuxiliary(db:pg.Client,userIds:string[],businessIds:string[]){
 const users=(await db.query('select id,email,raw_app_meta_data metadata from auth.users where id=any($1::uuid[])',[userIds])).rows;
 assert.equal(users.length,userIds.length);assert.ok(users.every(isManagedAuthFixture));
 const businesses=(await db.query('select created_by from public.businesses where id=any($1::uuid[]) for update',[businessIds])).rows;
 assert.equal(businesses.length,businessIds.length);assert.ok(businesses.every(b=>userIds.includes(b.created_by)));
 await db.query('alter table private.notification_delivery_evidence disable trigger notification_evidence_append_only');
 await db.query('delete from private.notification_delivery_evidence where outbox_id in(select id from private.notification_outbox where business_id=any($1::uuid[])) or delivery_id in(select d.id from private.notification_deliveries d join public.notifications n on n.id=d.notification_id where n.business_id=any($1::uuid[]))',[businessIds]);
 await db.query('alter table private.notification_delivery_evidence enable trigger notification_evidence_append_only');
 await db.query('delete from private.notification_deliveries where notification_id in(select id from public.notifications where business_id=any($1::uuid[]))',[businessIds]);
 await db.query('delete from public.notifications where business_id=any($1::uuid[])',[businessIds]);
 await db.query('delete from private.abuse_windows where subject=any($1::text[])',[userIds]);
 await db.query('alter table private.consent_history disable trigger consent_history_append_only');
 await db.query('delete from private.consent_history where user_id=any($1::uuid[])',[userIds]);
 await db.query('alter table private.consent_history enable trigger consent_history_append_only');
 await db.query('alter table private.admin_audit disable trigger admin_audit_append_only');
 await db.query('delete from private.admin_audit where actor_id=any($1::uuid[])',[userIds]);
 await db.query('alter table private.admin_audit enable trigger admin_audit_append_only');
 await db.query('alter table private.privacy_audit disable trigger privacy_audit_append_only');
 await db.query('delete from private.privacy_audit where actor_id=any($1::uuid[])',[userIds]);
 await db.query('alter table private.privacy_audit enable trigger privacy_audit_append_only');
 await db.query('delete from private.privacy_workflows where request_id in(select id from public.customer_requests where user_id=any($1::uuid[]))',[userIds]);
 await db.query('delete from public.customer_requests where user_id=any($1::uuid[])',[userIds]);
}
