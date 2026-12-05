# Stage 1.6 implementation plan

**Goal:** Harden existing security boundaries and complete reviewed personal-data workflows on the authorized development project.

**Architecture:** Keep caller-JWT database authorization authoritative. Extend existing customer requests with private workflow/audit state; generate bounded actor-only JSON without persisted export files. Fence deletion before supported Auth soft deletion, then pseudonymize SQL records with retryable reviewed execution. Retain tombstone identifiers and accounting; do not cascade-delete accounts.

**Tech stack:** Existing TypeScript/Expo/Next.js/Supabase PostgreSQL; no provider activation or new backend.

**Spec:** Founder Stage 1.6 request; prompts/PROMPTS.md Stage 1.6 and docs/{SECURITY,PRODUCT,DATABASE,ARCHITECTURE,ROADMAP}.md.

## Constraints and prerequisites

- PR16 merged including 9229eee; main243558e, push CI47484812778 passed before implementation. PR47457724826 and push47457703417 passed.
- Only pdraombytacqqseueuvf. Preserve existing rows/accounts/sessions/storage and all51 AI reservations exactly. Synthetic guard/allowlist unchanged. Only invocation-owned fixtures may be cleaned.
- AI off/budget0; real email/push off; in-app scheduler preserved. No Docker, reset, paid service, production deployment, merge or Stage1.7.
- Founder already authorizes implementation, necessary forward migrations, scoped hosted synthetic tests, commits/push/PR. Routine implementation decisions do not require renewed approval.

## Review focus

1. Session or membership changes while a mutation waits on locks must deny acceptance.
2. Privacy retries after Auth success/SQL failure must finish safely without deleting unrelated data.
3. Ordinary requests cannot target another account or bypass review/confirmation/recent authentication.
4. Export pages must exclude other customers, internal security evidence and credentials, and expire.
5. Cleanup and account deletion must preserve existing accounting and operational booking responsibilities.

## Task 1 — preservation and security corrections

- [x] Record baseline table hashes with existing synthetic guard, pinned endpoint and no row contents persisted.
- [x] Add failing oversized streaming-body regressions; use bounded reader in affected existing web routes. Run focused tests red/green.
- [x] Add failing SQL/session-race coverage for invitation/onboarding/media lock waits; apply forward-only corrections and retest.
- [x] Add durable atomic caller-bound quotas for sensitive RPC operations and bounded public-query admission. Provider Auth controls remain authoritative for direct Auth abuse. Document scope/window/retry rationale; no raw IP/fingerprints.
- [x] Implement compatible restrictive CSP and security headers; test rendering/auth/CSRF/redirect/private cache behavior.

## Task 2 — privacy database lifecycle

- [x] Inventory every relevant table/FK; document delete/pseudonymize/retain dispositions and unresolved retention approvals.
- [x] Add tests first for actor-bound confirmed recent-auth requests; AAL2 reviewed transitions; JSON export isolation/bounds/expiry; deletion blockers/fencing/retry/audit/AI preservation.
- [x] Implement private forced-RLS workflow, append-only evidence and consent acknowledgements. Extend existing request foundation; prevent legacy bypass.
- [x] Use narrow public invoker RPCs and private fixed-search-path implementations. Recheck authorization after locks.
- [x] Prevent Auth cascade from erasing AI accounting with a separately documented/tested constraint correction; preserve existing ledger row values.
- [x] Deletion refuses unresolved tenant responsibilities and active bookings. Fence authentication/delivery before Auth soft deletion, then remove optional data and pseudonymize identifying text while preserving booking/audit/accounting integrity.
- [x] Add disabled destructive retention mechanism with dry-run counts, bounded invocation-owned execution, audit and idempotency. No global cleanup.

## Task 3 — clients and reviewed processing

- [x] Add strict shared commands/results and adapter tests before implementation.
- [x] Extend web and Expo account settings with explicit confirmation, recent reauthentication, status/reason, export retrieval and consent withdrawal/history. Keep optional processing off by default.
- [x] Add AAL2 administration review/approve/refuse and explicit deletion execution with required reasons/reviewed states. No unrestricted customer browsing.
- [x] Add a same-origin/no-store bounded server adapter for supported Auth soft deletion; derive target from reviewed database request, never client user IDs. Make partial failures retryable.

## Task 4 — policy preparation and acceptance

- [x] Draft PRIVACY, RETENTION, SECURITY_AUDIT and legal documents with official GDPR/Cyprus/platform references, verified region, unconfirmed corporate placeholders and founder/professional review gates.
- [x] Run actual invocation-owned two-tenant hosted acceptance, direct API/RPC/Storage negative cases, concurrent quotas, retained-token/lock races, complete export/deletion and partial-failure retry. Verify cleanup and baseline hashes.
- [x] Run full npm run verify, complete browser suite retaining87 tests, native/shared checks, complete SQL/history/types/advisors, frozen Deno, dependency/secret/public artifact scans.
- [x] Independent focused security review; correct critical/high findings and verify. Record actual outcomes and residual pilot gates.
- [x] Synchronize STATUS/ROADMAP only on verified technical completion (17/21). Commit/push dedicated PR, never merge.

## Execution record

Read-only independent review identified invitation/onboarding lock-wait liveness, media transaction-clock expiry and three unbounded request-body reads. A Storage-policy concern was independently rechecked and withdrawn: policies are restrictive, with no permissive grant. Existing42 tables have forced RLS; private media5MiB/JPEG/PNG/WebP; hosted region eu-west-1. Dependency baseline22 moderate,0 high/critical; no automatic major downgrade.

Technical acceptance complete: see docs/STATUS.md and docs/SECURITY_AUDIT.md. Commit/push/PR publication is the final execution step; no merge or next-stage authorization.
