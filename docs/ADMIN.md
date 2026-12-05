# Platform administration

Stage 1.5 uses `/admin` in the existing Next.js application and the caller's existing HTTP-only Supabase SSR cookies. There is no separate backend, service-role dashboard, customer search, impersonation, billing or destructive business deletion. All private responses use `private, no-store`; mutations require the configured same origin and JSON. Streaming request readers cancel above 8,000 bytes. Greek/English, existing light/dark tokens, responsive cards, keyboard controls and native confirmation dialogs share the Rantelio design system.

## Authorization and MFA

`public.admin_console(jsonb)` calls a private validated implementation. `private.platform_admins` remains separately provisioned, forced-RLS and inaccessible to clients. Editable metadata never supplies roles. Existing broad platform-admin SELECT policy exceptions were removed: membership alone cannot browse tenant memberships, schedules or appointments. Tenant membership authorization continues independently.

Every privileged read and mutation verifies the expected actor, verified non-banned account, active private admin membership, live matching `auth.sessions` row, unexpired session, JWT `aal2`, live session `aal2`, and that session's still-verified MFA factor. Missing session claims fail. Revocation and factor removal invalidate retained access tokens at this boundary. AAL1 members can access only their own MFA enrollment/challenge screen, never dashboard records. The server page also checks live membership/session before rendering. Auth cookies remain HTTP-only, same-site and secure on HTTPS; the existing proxy/session refresh architecture is reused.

TOTP enrollment and challenge use the supported Supabase Auth API. Setup secrets/QRs are returned only to an active admin's same-origin session, never logged, persisted by the application, included in audit, or shared-cached. Interrupted unverified TOTP enrollment is replaced for that caller; verified factors are never automatically removed. Recovery and factor reset require a separately reviewed account-security process. No preserved account was enrolled or promoted during this stage.

## Founder-admin provisioning

This procedure is documentation, **not authorization to promote an existing account**. Before any real-account operation, the founder must separately identify the exact account UUID and approve the grant. Confirm account identity out of band and retain the founder's authorization reference in restricted operator records. Do not select candidates from editable display names or metadata.

1. The selected account signs up normally, verifies email and uses a unique strong password. A trusted operator independently checks the exact UUID, confirmed email, active account and absence of an unintended tenant affiliation. First-admin bootstrap must occur through the trusted development database connection or Supabase SQL editor for the explicitly authorized environment; never through a public RPC or browser service key.
2. In a transaction, lock the exact `auth.users`/profile rows, verify the approved identity again, and insert a single `private.platform_admins` row with `user_id` equal to the separately approved UUID, `active=true`, and `provisioned_by` containing the named operator and founder authorization reference. Use bound parameters; refuse an existing row rather than silently updating/reactivating it. No client has INSERT/UPDATE grants. Record the trusted operator action and correlation in the restricted change record. Do not copy passwords, tokens or Auth row contents.
3. The account logs into `/admin` at AAL1, enrolls its own authenticator, and verifies a TOTP code. Confirm that AAL1 dashboard requests fail and AAL2 succeeds. A grant alone never activates privileged data access. Test with synthetic accounts first.
4. To revoke, the trusted operator sets this exact membership `active=false` and revokes that account's sessions through supported Auth administration. Recheck denial using a retained token. Re-grant and MFA reset require separate reviewed authorization. Do not delete the membership or audit history to conceal a prior grant.

No founder-admin grant is installed by the migration. Hosted acceptance creates and removes only invocation-owned synthetic memberships/factors/accounts. Existing real accounts remain unchanged.

## Moderation transitions

| Target | Allowed transition | Checks |
|---|---|---|
| Business | pending → published (approve) | Existing profile checks plus active location/service/staff assignments and intersecting authoritative weekly working windows |
| Business | pending → draft (reject) | Required reviewed pending state and reason |
| Business | published → draft (unpublish) | Required reviewed published state and reason |
| Business | draft/pending/published → suspended | Explicit reviewed state and reason |
| Business | suspended → pending (restore) | Active, complete profile and bookable setup; separate subsequent approval required |
| Review | visible → hidden; hidden → visible | Required reviewed state, reason, no historical tenant affiliation |
| Report | open → resolved | Required reviewed open state and reason; preserves review unless separately moderated |
| Support | received → processing/resolved/declined; processing → resolved/declined | Only `kind=support`; required reviewed state and reason |

Platform admins cannot moderate their own current or historically affiliated business. Business mutations acquire the canonical business lock before authorization is rechecked. Review/report mutations acquire business then review locks. Sensitive actions and audit evidence share one transaction; stale states, duplicate correlations and audit failure roll everything back. Original private publication decisions and review-moderation evidence are retained. The former customer-account admin commands are denied so they cannot bypass this contract.

The existing canonical booking inventory checks published/active/suspended state under business-first locks. Unpublished/suspended providers cannot accept new public bookings; established parties retain appointment reads and history. Existing cancellation/rescheduling authorization and restrictions are unchanged. No appointments are deleted or cancelled by moderation.

Review queues expose review text/rating, business label, status and aggregate reports without customer/appointment/reporter identities. Legitimate negative reviews are preserved; owners can report/respond but cannot hide feedback. Ratings/counts are computed from the authoritative visible-review predicate, so hide/restore is immediately consistent. Support triage deliberately exposes only routing metadata (kind/status/time), not unrestricted free-text bodies or account identities. Data-access/export/deletion requests remain visible as pending routing facts and cannot be processed by these operations; execution belongs to Stage 1.6.

## Dashboard definitions

- Eligible businesses: current businesses with `active=true`; this administrative inventory total is not a claim that every draft meets publication validation. Active published: active and `status=published`. Draft/pending/suspended counts: current stored lifecycle status.
- Active customers: distinct registered customer IDs on confirmed/completed appointments whose start falls in the selected Europe/Nicosia date range. No Auth sign-in activity is inferred.
- Appointment totals, lifecycle counts, rates and values: same definitions as [BUSINESS_INSIGHTS](BUSINESS_INSIGHTS.md), across businesses.
- Pending publication: current pending businesses. Open reports: reports without a recorded resolution. Open support/privacy requests: received/processing customer requests. These queues are current snapshots, independent of the appointment date filter.
- Notification failures: currently failed/uncertain external delivery rows whose inbox notification was created in the selected range. This is a count, not a delivery-failure rate or provider availability claim. Real external delivery remains off.
- Search conversion and AI success: unavailable due to insufficient instrumentation; AI remains disabled. No analytics were fabricated and no live AI calls were made.

## Audit and bounded queries

`private.admin_audit` records authorized actor UUID, action, target UUID, minimal old/new status, reason, timestamp and unique request UUID. Forced RLS, explicit revokes and an enabled append-only trigger prohibit client modification/deletion. No credentials, account contacts, raw request bodies or tokens are stored. The viewer paginates at 20 (maximum 50), offsets bounded to 10,000, with target/action filters. Business/review/report/support queues have the same limits; business search is at most 100 characters. Date windows are at most 93 inclusive local days.

## Migrations and rollback

Four forward migrations: `20261204193230_admin_insights` (foundations/RPCs), `20261204194709_admin_insights_validation` (strict direct-RPC JSON/null/type guards), `20261205003138_admin_insights_query_names` (queue SQL/PLpgSQL alias disambiguation), `20261205003921_admin_insights_query_indexes` (platform aggregate indexes and bounded public setup context). Applied only to CPU Clinic / rantelio `pdraombytacqqseueuvf`. Fixed empty search paths and narrow wrapper grants apply; private cores/helpers cannot be called by clients. No migration edits after application.

Rollback means disable/revoke affected RPC execution or revert frontend code and apply a reviewed forward correction. Do not drop evidence, reset the database or revert applied migrations. The older admin page cannot bypass the new guarantees; its legacy moderation RPC commands are intentionally denied. Production activation and real-account provisioning require separate authorization.

## Verification

Actual evidence and final counts are in [STATUS](STATUS.md). Deterministic contract/body tests, rollback SQL grants/RLS/DST/null guards, actual synthetic-admin Auth TOTP enrollment/AAL1/AAL2/factor-removal/revocation, publication/review/report/support/audit/locking tests and authenticated browser workflows are separate from transport mocks. An independent focused read-only security review found null-state and body-buffering gaps; both were corrected before final acceptance. The initial queue read alias collision was corrected forward. Preserved baseline hashes include existing Auth users/sessions/factors/identities, all public tables, publication/review decisions, notification flags and all AI settings/51 reservations.
