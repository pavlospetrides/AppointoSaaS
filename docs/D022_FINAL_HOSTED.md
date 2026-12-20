# D0.2.2 final hosted verification — 2026-12-14

**Physical-device follow-up:** the founder subsequently reported Step5 and card blockers. The original hosted checks did not establish native correctness. See [the corrected implementation, new hosted evidence and remaining iPhone gate](D022_PHONE_BLOCKERS.md). D022 is not founder-accepted.

Continued PR[#23](https://github.com/pavlospetrides/AppointoSaaS/pull/23) from `0b6cab2572e402f92bd087d873cd1a4ac69f1e74`. The exact founder-approved migration is installed on the existing development project `pdraombytacqqseueuvf`. The PR stays **draft**, pending founder/device acceptance. No merge, app deployment, D0.3 or Stage1.8 work occurred. This report supersedes the earlier pending-installation/hybrid notes in [D022_PROFESSIONAL_ONBOARDING](D022_PROFESSIONAL_ONBOARDING.md).

## Approved installation

File: `supabase/migrations/20261214120000_business_setup_preferences.sql`

SHA256:

```text
63ae243bc4dbed0d86ecc0f61b76c79c427f592b27809c6f30389c082679e796
```

Verified the committed bytes, founder-pinned endpoint/project identity and `ACTIVE_HEALTHY` project. Captured54 protected table count/hash baselines,166 original function definitions/ACLs,24 canonical definition hashes,51 original table security records,19 policies and the54-entry history. The dry run identified **only this migration**. The approved SQL ran **once**, appending exactly `20261214120000 / business_setup_preferences`; history is55. All54 previous entries remain identical. No reset, replay, seed or prior migration execution occurred.

The general synthetic-only installer correctly refused the preserved non-fixture data before executing SQL. A narrow, reviewable [installer](../scripts/onboarding-d022-install.ts) then used the same pinned CLI transport, with the exact approval checksum, unchanged captured data/history, sole pending filename and absent-object guards. The general replay/seed/apply restriction remains intact. The ignored preservation-only Auth allowlist was refreshed with the11 existing account IDs; this changed no Auth account or permission. No credentials or raw protected records are committed.

Immediately after installation, original data, definitions, grants, RLS/table security and policies matched. The new private preferences table was empty. SQL adds only owner-only preferences and atomic receipt-bound schedule wrappers around existing canonical operations; no publication, moderation or availability rule was replaced. The earlier19 rollback-only assertions remain historical verification of these identical SQL bytes and were not replayed after installation.

Evidence: [preflight](evidence/d022-hosted/preflight.json), [preview](evidence/d022-hosted/migration-preview.txt), [apply](evidence/d022-hosted/migration-apply.txt), [installation comparison](evidence/d022-hosted/installation.json).

## Actual installed acceptance

| Execution | Passed | Boundary |
|---|---:|---|
| Web, Steps1–7 | 22 | Actual hosted Auth, profile/location, services/staff, installed preferences/batch RPCs, media/Storage and moderation requests. |
| Expo browser, Steps1–7 plus atomicity/security | 39 | Actual hosted persistence and HTTP RPC authorization; includes13 direct atomicity/receipt/tenant/session checks and6 rollback-only booking/availability checks. This is not a physical device. |
| Shared/tool tests | 416 | Unit/tool tests, including mocks where declared. |
| Native component tests | 156 in29 suites | Mocked transports/OS APIs; includes18 wizard tests and the added resume regression. Not OS/device acceptance. |

Hosted scripts contain **no preference or schedule-batch transport mocks**. They drop one service response and one batch response **after the real server commits**, then retry the original actor/business/request identity. This is explicit network-failure injection; it does not fabricate a response or mutate a fixture map. Actual batch retries survive page restart and leave one receipt. A deliberately invalid second target rolls back the valid first target and creates no success receipt. Simultaneous duplicate requests return the same result and retain unchanged rows on subsequent replay; altered payloads cannot reuse the key.

Both clients verify manual address entry, multiple services and editing, exactly one-step Continue, owner-linked solo creation, multiple team profiles without employee Auth accounts, persisted team mode, logout/login resume, independent schedules, day/week copying, multiple breaks, holiday persistence before weekly save, all hidden edited schedules, booking settings, readable review and pending/unverified submission. Actual logo upload, replacement and removal pass. Four card colors persist across logout/login and an **entirely fresh browser context**; owner metadata changes reload authoritatively. Web also verifies Greek/dark/reduced-motion card controls at320px.

The Expo-browser suite uses UI-produced schedules/services in the real canonical availability and booking engine. Published synthetic state and the confirmed test appointment exist **only inside a transaction ending in ROLLBACK**. It verifies both breaks, buffers, Sunday off, business closure, individual staff leave and refusal of a conflicting schedule edit while preserving the confirmed appointment. No synthetic business was permanently published.

Actual HTTP tests reject cross-tenant preference read/write, cross-tenant batches, forged expected actors, revoked owner receipt replay, anonymous execution and revoked Auth-session preference read/write/batch replay using an otherwise unexpired signed JWT. For the owner-revocation test, the invocation-owned outsider becomes a temporary backup owner only after its cross-tenant denials; the primary owner is restored and backup membership removed before cleanup. The existing active-owner constraint is preserved.

One product correction was necessary: after a committed schedule save lost its reply, native resume could choose Step6 from saved readiness while Step5 receipt recovery was still pending. Pending operation context now takes priority over readiness/step hints. A failing native regression was observed before the fix; all18 affected wizard tests and the real restarted batch journey pass afterward. No new SQL or changed migration checksum was required.

Evidence: [web results](evidence/d022-hosted/web-results.json), [Expo-browser results](evidence/d022-hosted/native-browser-results.json), [all screenshots](evidence/d022-hosted/README.md).

## Preservation and cleanup

After all hosted journeys,53 original whole-table hashes still match, including all original businesses, users, memberships, bookings, media and the51 AI reservations. All146 original rate-limit rows also match their original hash. Exactly3 new anonymous marketplace quota buckets were retained, making149 total; shared counters were not deleted to force equality. The new preferences table is empty after fixture cleanup.

All166 original function definitions/ACLs,24 canonical definitions,51 table-security records and19 policies match the baseline; the only history addition is the approved migration. AI remains disabled with budget0. Scheduler nonce rows in `private.notification_invocations` are outside the stable-data snapshot, as before.

Cleanup verifies captured identifiers, owner/prefix and an invocation marker before deleting only the created synthetic businesses, attached/orphaned objects under their exact Storage prefixes, their account-scoped quotas and their Auth accounts. Temporary backup roles, all associated receipts/preferences and test sessions are removed through their owned lifecycle/cascades. No pre-existing account, business or permission is used as a fixture.

See [final preservation](evidence/d022-hosted/final-preservation.json), [web cleanup comparison](evidence/d022-hosted/web-preservation.json) and [Expo cleanup comparison](evidence/d022-hosted/native-browser-preservation.json). The ignored original baseline is `.tools/d022-hosted-before.json`; never overwrite it with a later snapshot.

## Types, security advisors and application checks

Regenerated `packages/contracts/src/database.types.ts` from the installed public schema. Prepared signatures were replaced by generated definitions; `node scripts/db-cloud.ts types-check` passes. See [types/drift evidence](evidence/d022-hosted/types-and-drift.json).

Security advisors were run before and after installation. **No new WARN category/count** was introduced, but the project does have pre-existing findings; this is not a “No issues found” result:

| Advisor | Before→after | Assessment / reference |
|---|---:|---|
| RLS enabled, no policy — INFO | 33→34 | The new private table intentionally denies direct access and is available only through checked owner RPCs. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). |
| Anonymous SECURITY DEFINER execution — WARN | 12→12 | Existing public catalogue/availability/media entrypoints; original definitions and grants are unchanged. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable). |
| Authenticated SECURITY DEFINER execution — WARN | 38→38 | Existing guarded business/booking/privacy entrypoints; unchanged. The new public wrappers use invoker security. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). |
| Leaked-password protection disabled — WARN | 1→1 | Existing Auth configuration remains a founder security/pilot gate. No paid/configuration change was authorized here. [Remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). |

Full advisor output and baseline counts: [security-advisors.json](evidence/d022-hosted/security-advisors.json). Existing warnings were documented rather than hidden or “fixed” by relaxing controls/changing unrelated functions.

Local lint/typecheck,416 shared tests,156 native tests, production Next build, Android/iOS/web exports including native DOM sub-pages, SDK compatibility, Doctor20/20 and credential scan across204 public artifacts pass. Windows native tests use an explicit `**/*.test.tsx` match because this worktree lives under a hidden `.tools` path; CI uses the normal checkout and canonical `npm run verify`. The full104-case browser regression workflow runs in CI; live results are attached to PR23. No tests/assertions were removed or weakened. The installed hosted acceptance is separate from CI's intentionally mocked browser fixtures.

## Verification commands

From the worktree named in [phone acceptance](D022_PHONE_ACCEPTANCE.md), with the ignored pinned development credentials:

```powershell
# Already installed — do not reapply or replay the migration.
node scripts/db-cloud.ts types-check
node scripts/onboarding-d022-hosted-browser.ts web --installed
node scripts/onboarding-d022-hosted-browser.ts native-browser --installed
node scripts/onboarding-d022-preservation.ts --final
```

Hosted browser scripts expect Next on3101 and the exported Expo browser app on8083. They create and clean invocation-owned data and should run sequentially because each protects the whole original-data snapshot. The final preservation command compares the original ignored pre-install baseline; it does not replace that baseline. Historical `--hybrid-approved` evidence remains in `docs/evidence/d022` and is superseded for installed-RPC acceptance.

## Physical-device and provider limits

Google Geocoding remains disabled: the actual optional endpoint returns unavailable without a key, while manual address completion passes. No Google API key, provider request, Places, map, navigation or tracking was enabled. Native OS geocoding code remains independent of that web key.

Hosted Auth verification used supported generated links and SDK token verification, not SMTP delivery. OS GPS/permission dialogs, iOS/Android native time/date pickers, native image chooser and native WebView lanyard behavior have **not** been executed on a phone. Browser date/time inputs, browser file chooser and Expo-browser DOM behavior do not establish those device results. Native exports prove bundling only.

Exact PowerShell commands, USB/HTTPS routing requirements, missing ADB/development-build configuration and the concise unexecuted founder checklist: **[D022_PHONE_ACCEPTANCE](D022_PHONE_ACCEPTANCE.md)**. Full branded device acceptance requires a matching native binary; this task did not configure or purchase cloud builds, signing, identifiers or Stage1.8 distribution. Founder acceptance remains the next gate, with PR23 in draft. No merge/deploy/D0.3 is authorized.

## Step 5 phone report follow-up (2026-12-14)

The founder reported that Save & continue on the phone returned to Step5 without an error. A new component regression reproduces this symptom when AuthProvider enters same-session revalidation while a schedule RPC is in flight: the loading branch unmounted Wizard, discarded its Continue callback, and restored the original Step5 route. Keep the existing owner wizard mounted during validation, disable further actions until validation finishes, and still unmount immediately on sign-out or rejected owner membership. Existing per-mutation identity checks, hosted authorization and actor-bound recovery remain unchanged.

The regression failed before the fix (Step6 never appeared) and passes after it. Two additional tests verify that late saves cannot navigate after sign-out or membership revocation. Full local checks:159 native component tests/29 suites,416 shared tests, mobile typecheck and lint pass. These are component tests with mocked Auth/API boundaries, not new hosted integration or physical-device evidence. The founder retried and reports the phone still stays on Step5. The reproduced session-validation race is fixed, but it does not yet explain the physical session; development-only navigation tracing is in progress. No database changes or hosted acceptance rerun were needed. Skills: systematic-debugging for isolation, test-driven-development for the failing regression, verification-before-completion for the checks.