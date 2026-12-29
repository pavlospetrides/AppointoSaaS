# Architecture — approved planning baseline (Step 2)

Stage1.7 adds a reusable deterministic public-search grammar before the existing GPT-5.4 mini intent adapter. Explicit matched constraints and validated prior state govern reconciliation; unknown model updates cannot silently replace them. The existing authenticated, feature-gated, private quota/reservation and canonical read-only scheduler boundaries remain authoritative, including for no-provider deterministic requests. See [AI](AI.md), [QA](QA.md) and [PERFORMANCE](PERFORMANCE.md) for measured offline quality and remaining activation/native/pilot gates. This source change does not activate or deploy AI, add a backend, change booking SQL or introduce private caching.

Stage 1.5 adds the AAL2-protected `/admin` portal and PostgreSQL-only tenant business insights/customer history. Private live-session/factor checks, business-first moderation locks and atomic append-only audit use narrow caller-JWT RPCs; inherited broad admin table browsing is removed. No real admin is auto-provisioned. Historical occupancy is unavailable without schedule evidence. See [ADMIN](ADMIN.md) and [BUSINESS_INSIGHTS](BUSINESS_INSIGHTS.md).

Stage 1.4 adds persistent actor/tenant-authorized inboxes, a server-only notification worker, fenced SQL leases, private external delivery attempts and signed single-use development cron invocations. Booking event/reminder scheduling remains canonical in the existing booking transaction; provider failures cannot roll it back. External email/push gates default off. See [NOTIFICATIONS](NOTIFICATIONS.md) for guarantees, security, setup and actual acceptance evidence.

Stage1.2 adds a development-only authenticated `ai-search` Deno Edge Function with one Responses API intent tool, shared strict contracts and authoritative existing scheduler/matcher results. Private durable SQL reservations enforce user/global abuse and budget limits across workers; both live flags default off and budget defaults zero. No frontend or booking mutation is added. Contracts, privacy vocabulary, configuration, evaluation and live-model limitations: [AI](AI.md).

Stage 1.1 adds persisted customer favorites, verified appointment reviews, public rating metadata, tenant responses, private admin moderation, preferences and support/privacy requests. Both clients use shared strict account commands and actor-bound reads; Next adds only a same-origin no-store adapter. Review integrity/uniqueness and moderation aggregates remain authoritative in Postgres. Explicit synthetic favorites remain memory-only and separate. See [CUSTOMER_ACCOUNT](CUSTOMER_ACCOUNT.md).

Stage 1.0 public discovery uses one validated marketplace RPC and the existing scoped availability core, with eligible service/branch matching and grouping before keyset pagination. Platform screens share abortable request orchestration and exact booking links; private upcoming appointments remain actor-bound and separate. See [MARKETPLACE](MARKETPLACE.md).

Read PRODUCT.md first. These are implementation decisions, not deployed resources. Scope: a solo-maintained modular monolith, two frontends, one managed backend. No independent Express/FastAPI server, Firebase, Redis, separate search cluster or microservices initially.

## Stack and responsibilities
- npm workspaces, TypeScript strict, one root lockfile, supported Node LTS selected and pinned at 0.0. Select compatible stable Expo SDK / React Native / React / Next.js versions using official docs; do not force a single React version if platform versions differ. Use expo install for native dependencies and expo-doctor. Avoid unnecessary native dependencies.
- Mobile: Expo managed workflow/CNG, Expo Router, TanStack Query, React Hook Form + Zod, i18next, React Native StyleSheet and semantic design tokens. No Redux unless justified. Expo SecureStore-backed session storage with tested adapter and size handling; follow current Supabase RN guidance. Use development builds when native modules require them.
- Web: Next.js App Router, TypeScript, Tailwind CSS, accessible components, TanStack Query for interactive calendar; Supabase SSR cookies and server-side validation per current docs. Do not rely on middleware alone. Public catalogue may use carefully scoped caching; booking/availability and private pages never shared-cache.
- Database: Supabase Postgres, Auth, Storage, migration SQL, generated TS types, RLS/grants, atomic SQL RPCs. SQL is the authoritative scheduler. Supabase Edge Functions (Deno TypeScript) for secret-bearing AI and notification workers, not another booking implementation.
- AI: OpenAI Responses API with strict function schemas, configurable model and budget; server-only key. No vector DB or agent framework initially.
- Notifications: in-app + email via transactional provider selected at stage 1.4; Expo push via server-side worker and receipts. SMS deferred.
- Hosting: Vercel for web (commercial plan eligibility check); Supabase EU region for backend; EAS cloud builds and EAS Submit for iOS/Android; GitHub Actions for CI. Native binaries installed on devices, not hosted as websites. Windows can develop Android and use EAS for iOS cloud builds; real iPhone/TestFlight needed for actual iOS verification.
- Tests: Vitest shared/web unit tests, React Native Testing Library with Expo-compatible runner, pgTAP/SQL integration and concurrent transaction tests, Playwright browser E2E, Maestro mobile device smoke flows. CI runs feasible automated checks; distinguish simulator/device manual gates.

## Repository shape

Stage 0.7 implements the authoritative booking boundary as SQL RPCs with business-first locking, final GiST occupied-range exclusion, live authorization, immutable snapshots, atomic idempotency/history/outbox, and shared TypeScript schemas/adapters. Search and booking reuse canonical SQL inventory/interval helpers. There is no separate backend, notification sender or client scheduler. Details: [BOOKING](BOOKING.md).

Stage 0.8 connects both clients through shared customer contracts, adapters and request recovery orchestration. Public inventory projects canonical eligible triples and effective policy; customer-only reads independently verify ownership. Expected-actor assertions prevent session-switch races. Snapshot rescheduling reuses the same private availability core. The existing Next.js cookie boundary exposes only a same-origin, no-store adapter; Expo calls the same protected RPCs directly. See [CUSTOMER_BOOKING](CUSTOMER_BOOKING.md).

Stage 0.9 adds responsive business calendar/agenda, scoped metrics/details/contacts and protected management operations through the same SQL scheduler and atomic booking engine. Management intents persist privately on the server; contacts never enter browser pending storage. All booking operations share the existing account-wide recovery fence and cross-tab account lock. Calendar reads use bounded local-date windows, batched label joins and existing time indexes. The interactive calendar follows the existing abortable request-hook pattern with explicit verified account/role/tenant/query identities; no shared private-response cache or separate scheduling algorithm is introduced. See [BUSINESS_CALENDAR](BUSINESS_CALENDAR.md).

```
apps/
  mobile/             Expo Router routes and feature modules
    app/(tabs)/       home, explore, assistant, appointments, profile
    app/(auth)/       sign in, sign up, recovery
    app/business/[slug]/
    app/booking/
    src/{features,components,lib,i18n}/
  web/                Next App Router
    app/(public)/     landing, directory, book/[slug]
    app/(auth)/
    app/dashboard/[businessId]/
    app/admin/
    src/{features,components,lib,server,i18n}/
packages/
  contracts/          Zod DTOs, errors, generated database types
  domain/             pure money/date/filter helpers, not a second booking engine
  design-tokens/      semantic colors, spacing, typography, radii
  api-client/         typed Supabase adapters, injected session client
supabase/
  migrations/
  functions/{ai-search,notification-worker}/
  tests/
  seed.sql
docs/                 product, decisions, architecture, status, evidence
prompts/PROMPTS.md
.github/workflows/
```
Keep UI platform-specific, share contracts and tokens rather than forcing identical components. No importing server-only modules into mobile/shared client bundles. Edge runtime imports must be explicitly tested; do not assume Node-only workspace dependencies run on Deno.

## Flow and boundaries
Mobile and web use same Supabase project per environment. Public catalogue: safe published projections/RPCs. Authenticated reads: caller JWT + RLS. Owner mutations: validated RPCs or narrow RLS-controlled writes; schedule changes and bookings go exclusively through transactional RPCs. Web server actions are thin wrappers with authorization; mobile calls same RPC contract. No duplicate REST booking service. AI function receives caller identity, validates quotas, calls public search under constrained role, returns server-sourced results; never writes bookings. Worker uses restricted credentials, claims outbox jobs atomically, sends notifications and retries. Realtime optional for dashboard invalidation only; polling/refetch is correctness fallback.

## Contract conventions
UUID identifiers, ISO 8601 UTC timestamps, Europe/Nicosia IANA zone, integer EUR cents, explicit nullable values, stable typed errors (UNAUTHENTICATED, FORBIDDEN, VALIDATION, NOT_FOUND, SLOT_TAKEN, PRICE_CHANGED, POLICY_VIOLATION, RATE_LIMITED, TEMPORARY_FAILURE). Paginate capped requests; never expose database errors or internal identifiers beyond required public IDs. Clients map stable errors to localized strings. Contract changes require coordinated update and tests. UI never supplies authoritative price/duration/role. Public search input supports location/category/service/date/time/maxPrice/staff/sort and cursor; output includes exact offer and current slot. Booking mutation returns committed appointment reference only.

## Environments
Founder decision: Supabase Cloud development only, using CPU Clinic / rantelio (`pdraombytacqqseueuvf`), with synthetic records. No Docker, WSL, local Postgres, self-hosted Supabase or separate backend server. Local web/Expo development servers remain frontend tooling; the hosted backend is shared only within the development environment. The founder-confirmed API/database reference is pinned in supabase/development.json; verify target and existing data before mutations. Never reset a hosted database. Fresh baseline replay uses an empty development database and rollback-only DDL before the reviewed migration is applied; tests use transaction rollback and isolated synthetic fixtures. Development/staging/production stay isolated; production infrastructure is a later authorization. CI retains application checks; hosted database verification is an explicit guarded command, with no privileged credentials in untrusted PR jobs. Root scripts include db:inspect/history/preview/replay/apply/seed/types, test:db and db:verify; see docs/CLOUD_DATABASE.md. Environment files are ignored, server-only tooling accepts the pinned development credentials, and generated types contain schema only. Public Expo/Next variables may contain only public endpoints/publishable keys when frontend integration is authorized. Privileged database/Auth credentials, OpenAI and mail secrets never enter browser/mobile bundles. No real frontend auth or booking is enabled in Stage 0.2.

## Release and operations
Forward-only reviewed migrations, test clean replay and upgrade path, explicit founder authorization for remote apply, backups/restore rehearsal. Deploy web preview, staged EAS development/preview/production profiles; separate bundle IDs or runtime channels where practical, avoid mixing data. App store accounts/signing, policy disclosures, deletion workflow and actual device tests required. Feature flags default off for unfinished features; no misleading buttons. Observability: structured redacted logs, request IDs, booking conflict and notification failure counts, AI latency/cost, crash monitoring with consent/privacy review. Rollback web/mobile versions and disable risky flags, database forward fix or verified restore plan. No automatic production releases.

Stage 1.6 adds reviewed privacy workflows through caller-JWT RPCs, transient bounded owner-only JSON exports, and a same-origin server adapter for supported Auth soft deletion followed by retryable SQL pseudonymization. No export storage or new backend/provider is introduced. See [PRIVACY](PRIVACY.md) and [SECURITY_AUDIT](SECURITY_AUDIT.md).

## Production reconciliation ? 2026-12-29

Current PR24 preserves one Next web/media API and Supabase transactional booking engine. Release environments are independent reviewed identities; the historical PR19 shared-preview preparation is superseded. Permanent HTTPS ingress must carry5MiB files plus multipart overhead; standalone/TLS templates remain unexecuted and default limited-body hosting is blocked. Native release configuration cannot depend on development discovery/tunnels. Git-triggered deployment is explicitly disabled, including while synchronizing PR24. See [current audit](PRODUCTION_READINESS_AUDIT.md) and [STAGING](STAGING.md); no infrastructure was activated.
