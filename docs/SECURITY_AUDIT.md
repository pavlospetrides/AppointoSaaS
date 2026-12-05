# Stage 1.6 security assessment

Assessment date: 2026-12-05. Scope: the existing Rantelio Expo/Next.js application, Supabase database/Auth/Storage, booking/recovery, administration, notification scheduler, and disabled AI accounting boundary. This is an evidence-based development assessment, not certification or a production penetration test. Legal and device/provider gates remain separate.

## Baseline and authority

PR [16](https://github.com/pavlospetrides/AppointoSaaS/pull/16) was merged including reviewed head `9229eee4f5b61d65f3db7ece8cae087911b7b6b5`. PR CI47457724826 and push CI47457703417 passed. Main `243558e40109d643baa716fa0eb7f8854d979c4e` push [CI47484812778](https://github.com/pavlospetrides/AppointoSaaS/actions/runs/47484812778) passed before implementation. All hosted work targets only CPU Clinic / rantelio `pdraombytacqqseueuvf`. Management project metadata confirmed `eu-west-1`; this does not establish residency for all processors, logs or backups.

The synthetic-only guard and preserved-account allowlist were retained. No preserved real account was promoted, enrolled in MFA, deleted or used as a fixture. Existing untracked skill installation files are excluded from commits. No Docker/reset, production deployment, paid subscription, provider activation or AI call occurred.

## Threat model and review coverage

Adversaries include anonymous visitors, abusive registered users, malicious tenants, former members, suspended accounts, stolen/revoked sessions and administrators with removed assurance. Protected assets include private contacts/appointments, tenant operational state, sessions/device tokens, reviewed privacy decisions and irreversible spending obligations. Ordinary clients cannot choose authoritative actors, roles, booking prices, deletion subjects or export subjects.

Reviewed public/private schemas and grants, forced RLS, fixed definer search paths, RPC validation, direct API access, storage ownership/decoding, server routes/cookies/origins, native storage/deep links, MFA/live membership, transactional booking/recovery, signed single-use notification admission and AI privacy/budgets. All seven new private tables have forced RLS and no direct client/service table grants; only narrow RPCs are exposed. The existing Storage policies are **restrictive**, with no permissive grant; an initial future-bucket exposure allegation was rechecked and withdrawn.

Guidance: [OWASP authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [file upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html), current Supabase [sessions](https://supabase.com/docs/guides/auth/sessions) and [rate limits](https://supabase.com/docs/guides/auth/rate-limits). The repository security-best-practices skill was primary, with focused Supabase/PostgreSQL guidance and independent review.

## Findings and remediation

Severity counts for the findings below: **0 critical, 2 high, 4 medium, 1 low**. All high findings are corrected. Dependency advisories below are tracked separately rather than counted as separate application exploits.

| ID / severity | Evidence and affected code | Remediation and verification |
|---|---|---|
| S16-01 High | `20261130230930_authentication_roles_invitations.sql:126` and `:159`: onboarding/redemption checked the session before a lock, then could accept after expiry. Held advisory/business locks reproduced the condition with invocation-owned sessions. | `20261205054949_security_auth_lock_clock.sql` rechecks after waits and advances invitation expiry time. Seven actual hosted lock cases passed, including redemption, onboarding, issuance, revocation, publication and media. |
| S16-02 High | Independent final review: `20261205054933_privacy_lifecycle.sql:283`, finalizer cleanup could wait on a device/delivery row after checking executor assurance. The focused RED run accepted SQL completion after the executor session expired during a real device-row wait. SQL was rolled back and only owned fixtures were cleaned. | Sixth migration `20261205143203_security_final_authorization.sql` checks the executor after cleanup/audit writes, and rechecks review authorization at acceptance. Focused hosted GREEN **13/13** proves denial, recoverable executing state and authorized retry. Reviewer independently inspected hosted definitions/grants. |
| S16-03 Medium | Customer booking/account/notification routes buffered `request.text()` before checking length. Three oversized chunked-stream regressions failed before correction. | Shared bounded streaming reader cancels oversized bodies before buffering the remainder; Unicode/chunked/cancellation regressions pass. Affected route files remain under `apps/web/app/api/`. |
| S16-04 Medium | `20261201073550_business_profiles.sql:157` used transaction-start `now()` for media authorization/reservation deadlines. Expiry during a wait could be missed. | Forward clock correction uses `clock_timestamp()` and the deletion fence; rollback SQL regressions and actual held-lock acceptance passed. |
| S16-05 Medium | Direct RPC operations lacked durable accepted-work quotas; direct reschedule/management availability also initially bypassed new admission. These are resource-abuse gaps, not evidence of cross-tenant disclosure. | Atomic database counters and direct-RPC admission now cover the scopes below. Concurrent owner requests enforce five/day. Both availability bypass regressions were observed RED, then GREEN. |
| S16-06 Medium | Catalog/source inventory showed `private.ai_requests.actor` referenced Auth with `ON DELETE CASCADE`, risking loss of accounting during future privileged deletion. | Separate documented FK correction uses `ON DELETE RESTRICT` without changing ledger values. Actual synthetic hard deletion is refused; supported soft deletion and SQL retry preserve the complete synthetic accounting row. All **51 original reservations** remain exact. |
| S16-07 Low | Baseline Next configuration lacked application security headers/CSP. No exploitable raw-HTML rendering sink was identified by this finding. | Nonce-bound strict-dynamic scripts, framing/plugin/base/form restrictions, nosniff/referrer/permission headers. Dynamic rendering is required. CSS inline styles remain a documented compatibility exception; script inline/eval is denied in production. |

Construction review also caught and corrected a function-rename/OID dependency regression **before hosted application**; the final migration preserves the original actor-check identity used by RLS. A profile key-share/live-write check closes the first-association booking/deletion race: both actual lock orderings passed without cancelling a booking. Null administrative operations and acknowledgement retry collisions were corrected. The independent final review found no other concrete critical/high export, grant, CSP or confidentiality issue in scope; this is not a claim that vulnerabilities cannot exist.

## Abuse limits

Counters are private, atomic across instances and use fixed epoch-aligned windows. Authenticated subjects are actor UUIDs; anonymous search uses a shared anonymous subject. No raw IP or device fingerprint is stored. Counter eligibility expires after two days, separately from the admission window. Destructive retention remains disabled. Stable RATE_LIMITED errors and localized wait guidance are preserved; web booking/account/marketplace/admin adapters use HTTP429.

| Scope | Admission | Rationale |
|---|---|---|
| Booking, cancellation, rescheduling/status | 60 per actor / 60 seconds | Bound transactional mutation work while allowing operational use and safe same-key retry. |
| Marketplace search | 240 per actor / 60 seconds; anonymous shared 2400 / 60 seconds | Bound database work without recording IPs; bounded filters/pages remain required. |
| Availability, including management/reschedule | Same actor 240 / 60 seconds; public anonymous 2400 / 60 seconds | Direct RPC cannot bypass the limiter; canonical scheduler and bounded windows remain shared. |
| Account reads/preferences/favorites | 120 per actor / 60 seconds | Allow normal refresh/settings use; bound repeated work. |
| Review/report submissions | Combined 20 per actor / UTC day | Bound persisted abuse; appointment eligibility/uniqueness and report deduplication still apply. |
| Support requests | 5 per actor / UTC day | Bound persisted triage; alternative staffed rights/support channel remains a pilot requirement. |
| Privacy requests | 5 per actor / UTC day; reads120/min; export180/min; acknowledgements20/day | Bound reviewed work while supporting paged export and idempotent retry. These limits are not legal refusal grounds. |
| Invitation issue / redemption | 30 issued / hour; 10 redeemed / hour per actor | Expiring recipient-bound 256-bit hashed tokens and live authorization remain essential. |
| Image uploads | 20 per actor / hour | Applied at service admission after owner/session validation; 5MiB and 24M decoded-pixel bounds remain. |
| Existing administration / privacy administration | 120 / minute; privacy60 / minute per admin | Bound privileged work; verified AAL2 and reviewed state/reasons remain required. |
| Auth login/signup/recovery/refresh/MFA | Managed Supabase Auth protections | Reuse provider controls. Actual dashboard rate/expiry configuration could not be read with available credentials; do not present documented defaults as verified settings. |
| AI | Existing durable user/global/budget reservations unchanged | Provider disabled, database budget zero; retained reservations are never refunded by account deletion. |

SQL exceptions roll back their transaction's counter increment. These limits bound accepted work; they are not a claim to persist every rejected attempt or withstand volumetric DoS. Invalid token brute force also faces high-entropy tokens, input bounds and provider/edge protections. Verify actual provider/edge configuration and public anonymous capacity before pilot. No invasive identity collection or new external rate-limit service was introduced.

## Privacy and retention acceptance

The original actual hosted suite passed **80/80** before the usage-limit pause. It covered real TOTP/AAL transitions and factor removal, retained tokens after suspension/revocation/downgrade, two tenants/direct API and SQL denials, populated request ownership, export categories/expiry, explicit refusal, both first-booking/deletion races, supported synthetic Auth soft deletion, SQL-failure recovery/idempotency, history and AI accounting preservation, concurrent quotas and retention dry-run/rollback scope. It cleaned its owned fixtures and compared original AI/notification snapshots. That unchanged suite was preserved rather than rerun after resumption.

The later executor correction was verified with the focused **13/13** hosted regression and independent review. This explicitly tests a subsequent change rather than repeating the completed suite. Runtime migrations are forward-only; applied history has not been rewritten. Current database verification: **890 assertions in22 suites**, **51 matching migrations**, generated-type drift passed, advisors **No issues found**.

Architecture, bounded export coverage, selective erasure/pseudonymization and backup limitations: [PRIVACY](PRIVACY.md), [RETENTION](RETENTION.md). Seven draft legal documents and unconfirmed corporate/provider fields: [legal](legal/README.md). Drafts are not published or approved policies. Technical completion does not close founder/professional, physical-device, actual delivery, backup/restore or production gates.

## Dependency vulnerability applicability

`npm audit --json` reports **22 moderate affected packages, zero high/critical**; `--omit=dev` still reports20 moderate. These are propagated dependency findings, not22 independent vulnerabilities. The lockfile resolves affected glob/minimatch through Jest/coverage (`jest-config`, `jest-runtime`, reporters/test-exclude) and Expo fingerprint tooling. Peer/transitive placement explains why many remain in the omit-dev tree. No first-party import of either package was found in app/shared/Edge source, and no application request path was found that passes customer input as a glob, ignore pattern or filesystem traversal root. This is a reachability assessment, not a blanket claim that production-labelled dependencies are harmless.

| Upstream advisory | Installed applicability / disposition |
|---|---|
| [glob cancellation](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | Nested glob10.5.0 is affected; root13.0.7 is outside this advisory's range. Trusted test/build traversal, not a Rantelio user search. |
| [glob ignore expansion](https://github.com/advisories/GHSA-qxr8-q827-836c), [absolute ignore braces](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) | Affected resolved versions remain in build/test tooling. Avoid attacker-controlled patterns, ignore rules and workspace roots. |
| [minimatch amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249), [escape semantics](https://github.com/advisories/GHSA-c859-jr93-m5j4), [cache-key weighting](https://github.com/advisories/GHSA-3924-r96c-gp9w) | Affected nested9/10 and tooling11 versions are recorded in the lockfile audit. No application pattern-based authorization was found; do not use matcher escaping as a security boundary. |

Residual: tooling resource/ignore correctness risk remains. npm's proposed fixes include incompatible Expo/Jest downgrades; no force-fix, unreviewed major override or test removal was applied. Track compatible upstream fixes and reassess before pilot/release; do not run untrusted repositories/patterns with privileged environment access. Evidence is retained locally in `.tools/stage16-dependency-{audit,runtime,summary}.json`; it contains package metadata, not credentials.

## Final verification ledger

Final pinned `npm run verify` passed:308 shared/tool tests,42 native tests, production web and three Expo platform exports, compatibility and Doctor20/20. Complete browser suite passed89/89 with all87 originals retained. Additional hosted browser/setup acceptance passed25/25. Credential exposure scanning passed187 public artifacts; staged-source scanning passed30 final files before commit. Post-cleanup preservation confirms47 baseline tables and51 original AI reservations, with AI disabled/budget0, email/push disabled and retention disabled/approval null. Final localized support-notice copy passes focused i18n lint/typecheck. Full evidence and remaining pilot gates are recorded in [STATUS](STATUS.md).

Local ignored evidence includes `stage16-{verify-pinned-final,e2e-final,db-final,browser-hosted}.log`, `stage16-late-{red,green}.log` and independent `stage16-final-security-review.md`. The original80 hosted results remain in the session evidence; no standalone80 log is invented. No export content, credential value or real personal record is included in this report.
