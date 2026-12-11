# Codex stage prompts

Send the reusable command below with the selected stage ID. Every stage includes permanent rules and an acceptance gate. Read the actual repo state, do not repeat already completed work. If the task is too large, implement smaller internal substeps within the same stage, record partial progress, do not advance. Use actual tests, not claims.

## Reusable command
```
Read AGENTS.md, docs/STATUS.md and docs/SKILLS.md. Consult the current stage and relevant sections of linked technical specifications; establish architecture baseline once per fresh session. Execute stage <ID> from prompts/PROMPTS.md only. Check prerequisites, inspect current code/git state, plan briefly, implement, run the acceptance checks, fix failures, update docs/STATUS.md with evidence, synchronize the completion checklist and count in docs/ROADMAP.md and report changes and blockers. Stop; do not start the next stage or deploy/publish.
```

## Shared execution rules (apply to every prompt)
- Follow docs/SKILLS.md: select only skills necessary for the focused subtask; use zero for routine changes, normally one, and justify additional skills. Load only relevant references. Report skills actually used, or None. Do not bulk-install or load catalogs.
- No implementation before explicit stage authorization; if predecessor not complete, report blocker and stop. Do not mark COMPLETE without actual evidence. Never fabricate data or success states.
- Keep changes scoped, preserve existing work, use established stack and naming. Verify current official docs for dependencies/APIs; update design decisions with rationale if needed. No silent scope changes.
- Test security, authorization and edge cases for changed behavior. Run relevant lint/typecheck/tests/build, record exact commands/results and skipped checks. Fix regressions or mark blocked. Use synthetic data only in local/test unless authorized.
- No secrets committed, no remote DB mutation, paid services, release, or destructive operation without explicit founder authorization. Do not auto-push; founder reviews and commits/pushes (or explicitly authorizes Codex).
- Update STATUS entry and evidence, and synchronize ROADMAP checklist, completed count and next incomplete stage. Tick [x] only when verified COMPLETE; leave blocked/in-progress unchecked. Include both docs in the implementation commit and push with founder authorization. List changed files, migration/config implications, exact run commands, known issues and next eligible ID. Stop after report.

## Stage 0.0 — Foundation & tooling

Prerequisite: None.

**Implementation prompt:**

Create the npm-workspace monorepo using compatible stable Expo SDK/Expo Router and Next.js App Router, shared TS contracts/domain/tokens/api-client shells. Pin Node LTS and dependencies, one lockfile. Add root scripts, .gitignore, .env.example, lint/typecheck/test/build basics and CI. Provide Windows PowerShell setup and LAN/device instructions. Boot both minimal apps; no Supabase remote project, production services or full screens.

**Acceptance gate:**

Clean npm ci; lint/typecheck/unit; Next build; Expo doctor and export/smoke; record versions and actual commands; root instructions reproduce both apps.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.1 — Design system & navigable GUI

Prerequisite: 0.0.

**Implementation prompt:**

Build accessible mobile navigation Home/Explore/AI/Appointments/Profile, auth, provider detail and booking review prototypes. Web public landing/book page and business/admin dashboard shells, responsive layout, design tokens, Greek/English dictionaries and theme. Use isolated synthetic preview fixture adapter clearly marked DEMO; loading/empty/error states; no fake successful production actions. Design polished original brand, do not copy competitors. No DB yet.

Founder addendum (2026-11-30): the official product name is Rantelio. Rebrand active packages/configuration/imports/metadata/docs while preserving historical evidence and Git/repository identity. Include favorites, settings, service/staff/date/time selection, upcoming/past appointments and account forms; web shells include calendar, services, staff, customers, profile/settings, analytics and admin. Provide original preliminary wordmark/icon, Greek/English dictionaries and light/dark themes. No database, real auth/booking, deployment, domain/trademark registration or publication.

**Acceptance gate:**

Route navigation and back/deep-link smoke, small/large phone & desktop, both locales, accessibility/touch targets, mock component tests; disabled or clearly demo-only actions.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.2 — Supabase Cloud development & database schema baseline

Prerequisite: 0.1.

**Implementation prompt:**

Use only the founder-designated CPU Clinic / rantelio Supabase Cloud development project (`pdraombytacqqseueuvf`); this supersedes the former Docker/local-hosting baseline. No Docker, WSL, local Postgres, self-hosted Supabase, supabase start or separate backend. Verify Stage 0.1 is merged into main, exact target identity/reference and an empty/synthetic-only state before mutation. Prefer available Supabase MCP inspection/migrations/advisors; otherwise use current official CLI hosted flags and a Docker-free SQL client. Keep version-controlled migrations, idempotent synthetic seed, SQL tests and actual generated shared types. Implement only profiles, businesses, business_members, categories, locations, services, staff, staff_services, staff_locations, service_locations, location_hours, staff_hours, closures, staff_time_off, booking_settings and business_media, with UUIDs/composite tenant FKs/indexes/timestamps/status and integer EUR cents/time constraints. Enable RLS, explicit deny-by-default grants, no unsafe client schedule mutation, restricted invoker helpers and private Storage foundations. Create synthetic Auth users via supported Admin APIs, never direct Auth inserts. Root commands create/inspect/preview/apply migrations, generate/check types, seed and run actual database tests without Docker. Never reset/delete the hosted database or create paid/production resources; inspect non-empty state instead. Preserve GUI/preview adapter and tests; record the intermittent Stage 0.1 CI issue as founder-deferred. No appointment engine, auth workflows, notifications, payments, AI logic or frontend integration.

**Acceptance gate:**

Confirmed empty development baseline and rollback-only migration replay; applied hosted migration/history match, idempotent seed integrity, real generated type consistency, FK/cross-tenant and price/duration/hour constraints, anonymous/authenticated permissions and forged-role/mutation rejection, private Storage checks, available security/performance advisors and existing application verification. Use actual SQL role permissions, not exclusively administrative queries. No destructive remote reset; Docker is not a criterion. Missing essential hosted access or unverified mandatory database checks means BLOCKED. Synchronize STATUS/ROADMAP and prepare the dedicated Stage 0.2 PR for founder review; no automatic merge, Stage 0.3 or deployment.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.3 — Auth, sessions & tenant roles

Prerequisite: 0.2.

**Implementation prompt:**

Implement verified email signup/signin/recovery/logout, mobile secure storage and app-state refresh, web SSR sessions, role membership and route protections. Separate customer vs business owner onboarding, owner/manager/staff membership and platform admin provisioning, invitation redemption with hash/expiry; no self-selected admin. Use the authorized Cloud development project, synthetic accounts and a founder-approved development email flow; no local mail-server requirement.

**Acceptance gate:**

End-to-end signup/login/logout/recovery, refresh/expired session, invite single-use and wrong recipient, forged role and two-tenant RLS/route tests. No secret in bundles.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.4 — Business onboarding & public profile

Prerequisite: 0.3.

**Implementation prompt:**

Implement owner dashboard onboarding, business/location category/contact, draft/public preview, moderation-ready publish request, controlled image upload and logo/gallery. One location operational UI. Private draft vs public projection, slug and owner-scoped writes, authorized unpublish. Seed pilot demo published listing via controlled path; do not falsely mark verification.

**Acceptance gate:**

Owner creates draft, upload checks, other tenant denied, anon draft hidden, published projection exposes safe fields only, inactive provider excluded; mobile and web read actual data.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.5 — Services, staff & schedule management

Prerequisite: 0.4.

**Implementation prompt:**

Implement services and price cents, duration/buffers, staff assignments and location/service relationships, weekly hours, breaks, closures/time off, booking settings. Staff can exist without login. Mutations through protected transactional RPCs locking business; implement schedule validation and active-state constraints; no bookings yet. Handle overnight normalization and DST design.

**Acceptance gate:**

Owner configures service and schedule; invalid ranges/foreign tenant links denied; manager/staff permission tests; edits atomic, local date conversion tests; no direct unsafe writes.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.6 — Authoritative availability engine

Prerequisite: 0.5.

**Implementation prompt:**

Build SQL availability and search_available_appointments RPC per DATABASE.md. Use server now, date/time range, staff qualification, service/location hours, buffers, closures, existing bookings once available, lead/horizon, strict selected-service price, capped stable results. Public DTO only. Establish shared typed contracts and normal search adapter. Do not rely on device calculations or generate fictional slots.

**Acceptance gate:**

Fixture tests for open/closed, breaks, buffer boundaries, DST gap/fold, max EUR 15, any staff, inactive listings, pagination, invalid filters and tenant/privacy; query plan measured on synthetic data.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.7 — Atomic booking engine

Prerequisite: 0.6.

**Implementation prompt:**

Implement appointments, occupied range exclusion, booking_requests, appointment_events and notification outbox transaction. Create, manual, cancel, reschedule and status RPCs with actor authorization, business lock order, revalidation, snapshot and expected price/version, idempotency, schedule-edit conflict handling. Revoke direct writes. Return typed errors, no UI expansion. Implement complete status transition policy.

**Acceptance gate:**

Real concurrent connections same-slot race/overlapping buffer/any staff/idempotency and schedule edit race; adjacent slots pass; unauthorized access denied; cancellation/reschedule failure preserves original; snapshot/outbox atomicity; test migration replay.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.8 — Customer booking vertical slice

Prerequisite: 0.7.

**Implementation prompt:**

Wire real provider profile, service/staff/date/slot picker, auth gate, booking review, confirm, success/ref and conflict refresh to same RPC. Add upcoming/past appointment list/details, cancel/reschedule, rebook fresh search, add calendar if safe. Implement both mobile and public web booking link, no install required. No offline confirmations; remove mock success paths.

**Acceptance gate:**

Customer books on mobile and public web; same committed records; second user loses overlap; retry idempotency; price-change reconfirm; cancellation/reschedule, network failures and expired auth; integration and mobile/web smoke.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 0.9 — Business calendar & operational MVP

Prerequisite: 0.8.

**Implementation prompt:**

Implement responsive day/week calendar/agenda, location/staff/service/status filters, today counts, manual phone booking, block time, cancel/reschedule, completed/no-show, minimal tenant-scoped contacts. Cache invalidation on mutation and optional realtime refresh; do not rely on realtime for correctness. Shareable booking link/QR. Verify lifecycle with real backend.

**Acceptance gate:**

Customer books -> owner sees/manages -> customer sees accurate state; phone booking blocks app availability; staff own scope; calendar conflict and offline error; two-tenant E2E; milestone core booking demo.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.0 — Marketplace discovery & profile polish

Prerequisite: 0.9.

**Implementation prompt:**

Replace remaining preview catalogue with actual published DB search: category/area/service/business aliases, available date/time, price, sorting, pagination, location optional/manual, details and share. Search by relevance or earliest slot, distance only when coordinates available. Distinguish no providers/no slots. Add home available-today and clear filters; no fabricated ratings or all-Cyprus claims.

**Acceptance gate:**

Search results match selected service price and real slots; bilingual aliases, permission-denied/manual location, filters and pagination, empty/error, direct booking from result; unpublished profiles hidden.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.1 — Favorites, reviews & customer settings

Prerequisite: 1.0.

**Implementation prompt:**

Implement favorites, account profile/language/preferences, eligible completed-booking reviews (one per appointment), public aggregate and owner response/report, customer appointment history and support/privacy request UI. Moderation status respected. No fake ratings, no review before completion. Account deletion execution addressed 1.6.

**Acceptance gate:**

Customer-only access, duplicate/ineligible review denied, moderation hides content and updates aggregates, owner cannot edit customer review, favorites persistence and preference localization.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.2 — AI search backend

Prerequisite: 1.1.

**Implementation prompt:**

Implement authenticated ai-search Edge Function using Responses API strict read-only tool contract from AI.md, server-derived time and identity, validation, per-user/global quotas, bounded calls/timeout, configurable model and feature flag. Reuse 0.6 search RPC. Return exact structured offer DTOs, not generated IDs. Keep keys server-side; synthetic stub only in explicit tests.

**Acceptance gate:**

Mock-model deterministic contract tests: Greek/Greeklish/English, date ambiguity, price, follow-up filters, malicious content, timeout/rate limit, no results and exact result fidelity; assert no mutation tool; optional real API test only with approved key/budget.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.3 — AI assistant mobile experience

Prerequisite: 1.2.

**Implementation prompt:**

Build chat screen, initial examples, keyboard/scroll accessibility, short conversation state, inspect/edit filters, clarification, result cards rendered from server DTO, selection routes to normal booking review. Preserve constraints and handle errors with standard search fallback. No autonomous bookings; feature flag controls release.

**Acceptance gate:**

End-to-end AI request -> matching cards -> explicit confirm, stale result conflict; multi-turn, Greeklish, no results, denied/missing key/rate limit, no fabricated cards; no secret in bundle.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.4 — Notifications & reliable delivery

Prerequisite: 1.3.

**Implementation prompt:**

Implement in-app notifications, prefs and outbox worker, reminder scheduler, bounded retry/lease/dedupe, event version check, Expo push registration/tickets/receipts and email adapter. Default in-app local; real email/push only configured with founder authorization, no SMS. Redact push content, remove invalid tokens. Document provider setup and device limitations.

**Acceptance gate:**

Booking event creates one logical notification, retry safe, cancel/reschedule suppress stale reminder, no other user's inbox/tokens, permission denied graceful, failure not rollback booking; live-device/provider tests recorded separately.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.5 — Platform administration & business insights

Prerequisite: 1.4.

**Implementation prompt:**

Build restricted admin MFA-ready portal, publish/suspend/review/report moderation with reason/audit, least-privilege queries; owner basic analytics on appointments/utilization/service mix and customer directory minimal fields. No claimed collected revenue. Admin cannot self-provision or browse arbitrary records. No billing feature.

**Acceptance gate:**

Admin actions audit and permissions, unpublished no new bookings but existing visible to parties, tenant analytics correct on seed, unauthorized access denied, private data excluded; test actual admin MFA before pilot.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.6 — Privacy, security & abuse hardening

Prerequisite: 1.5.

**Implementation prompt:**

Review RLS/grants/storage/function and web authorization, secret scan, auth/session/recovery, rate limiting, input bounds, deletion/export request workflow and retention policy implementation with safe pseudonymization as applicable. Implement safe admin confirmation/audit and opt-in consent; draft legal/policy placeholders requiring founder review; no health data. Review OWASP threat model.

**Acceptance gate:**

Two-tenant negative suite incl direct API/SQL functions, upload spoofing, privilege downgrade, XSS/redirect and session expiry, privacy export/deletion synthetic test, dependency/secret scan; document any residual risk and block pilot on critical issues.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.7 — Full system QA & performance

Prerequisite: 1.6.

**Implementation prompt:**

Expand unit/integration/pgTAP/concurrent tests, Playwright and Maestro core flows. Test on Android and iOS device/preview when available, Greek/English, screen reader/touch targets, slow/offline network, duplicate retries and DST. Measure representative search/booking p95 with synthetic load and query plans; fix real bottlenecks, no architecture expansion unless justified.

**Acceptance gate:**

Clean install/build and non-destructive development DB verification, automated CI all required green, concurrency evidence, no critical defects, report actual mobile platform checks and skipped gates; define baseline and measured p95; unresolved device gate blocks production.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.8 — Staging & distribution setup

Prerequisite: 1.7.

**Founder override - 2026-12-11:** continue the existing Stage1.8 branch/PR19 using `pdraombytacqqseueuvf` as the explicitly approved shared development/controlled-preview backend; no new Supabase projects. Retain strict exact-target checks and isolated production safeguards. Separate staging infrastructure and isolated migration/backup restore rehearsal are deferred outstanding pre-production gates, not passed tests or immediate founder actions. Actual web preview, native distribution/device smoke and operational verification remain unperformed acceptance gates. This overrides the original isolated-staging instruction below for current Stage1.8 execution.

**Subsequent founder decision - retain Hobby/no purchases:** defer Vercel deployment until commercially eligible hosting is approved; no upgrade, paid team, subscription or charges. Continue independent local/native configuration with Android direct internal APK testing (no Play registration) first, and iOS preparation without buying Apple membership. Preserve the shared Supabase backend. Deferred hosting/distribution/recovery gates remain outstanding, not passed. Continue existing branch/PR19; no Stage1.9 or production.

**Implementation prompt:**

Prepare isolated Supabase staging, Vercel web config, EAS profiles and app IDs (founder confirms final brand/IDs), CI deployment runbooks, feature flags, observability, backups/restore. Only create/deploy remote resources with explicit approval; otherwise produce local config and list blocker. No store release.

**Acceptance gate:**

Staging smoke with synthetic users (if authorized), environment separation, web preview and signed native preview build/test, migration/restore rehearsal, logs redacted; any missing accounts/credentials marked blocked.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 1.9 — Controlled business pilot

Prerequisite: 1.8.

**Implementation prompt:**

Prepare pilot onboarding script, support guide, consent/terms review checklist, instrumentation and feedback log. If founder approves real pilot, onboard limited consenting providers, test end-to-end availability and cancellations with permission, record actual feedback/metrics and fix defects. Otherwise use synthetic rehearsal only and mark real pilot blocked; no invented traction.

**Acceptance gate:**

Verified pilot outcomes and critical defects resolved; actual device tests, privacy/legal review and support/rollback ready; explicitly list unmet pilot requirements; do not publish.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.

## Stage 2.0 — Release readiness & handoff

Prerequisite: 1.9.

**Implementation prompt:**

Perform release candidate audit across PRODUCT.md and all gates. Prepare store listings, screenshots, permissions/privacy forms, deletion/support links, pricing/payment-at-venue disclosures, versioning, migration/rollback/incident checklist and owner operating guide. Verify brand, domain, account plans, store rules, real pilot and device evidence. Produce go/no-go and release commands only. Do not deploy production or submit without separate explicit approval.

**Acceptance gate:**

All required gates evidenced; no critical/high unresolved security or booking defects; actual Android/iOS device checks; founder legal/brand/pilot approvals; production backup and rollback plan; clear go/no-go with blockers. Stop before publishing.

**Stop:** Apply shared execution rules. Update STATUS with concrete evidence; do not start another stage.
