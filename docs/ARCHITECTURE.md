# Architecture — approved planning baseline (Step 2)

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
Local: Supabase CLI + Docker (Windows/WSL2 supported setup to verify), synthetic seed and local auth email capture; web and Expo dev server with device-accessible LAN endpoint (not phone localhost). Development/staging/production isolated, never share real users/secrets. Staging hosted only after explicit authorization. CI resets local DB, validates migrations, generated types, lint/typecheck/test/build. Root scripts npm run dev:mobile, dev:web, lint, typecheck, test, test:db, verify (define at appropriate stages); npm run dev optional combined script with clear instructions. No secrets committed; .env.example placeholders only. Public Expo vars are public. Use NEXT_PUBLIC_SUPABASE_URL and publishable key, EXPO_PUBLIC equivalents, server-only OPENAI_API_KEY and mail credentials in provider secret stores. Use official supported key types. Never embed privileged keys in clients. Validate config on boot; fail closed.

## Release and operations
Forward-only reviewed migrations, test clean replay and upgrade path, explicit founder authorization for remote apply, backups/restore rehearsal. Deploy web preview, staged EAS development/preview/production profiles; separate bundle IDs or runtime channels where practical, avoid mixing data. App store accounts/signing, policy disclosures, deletion workflow and actual device tests required. Feature flags default off for unfinished features; no misleading buttons. Observability: structured redacted logs, request IDs, booking conflict and notification failure counts, AI latency/cost, crash monitoring with consent/privacy review. Rollback web/mobile versions and disable risky flags, database forward fix or verified restore plan. No automatic production releases.
