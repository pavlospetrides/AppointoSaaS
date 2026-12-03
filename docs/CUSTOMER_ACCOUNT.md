# Customer account — Stage 1.1

Stage 1.1 uses the existing Auth/session architecture and only the founder-pinned CPU Clinic / rantelio development project `pdraombytacqqseueuvf`. No production infrastructure or delivery service is introduced.

## Favorites and preview

Live Expo and Next discovery cards and public profiles save/remove actual published businesses. The dedicated Favorites page reads persisted account-owned relationships, with a composite primary key and idempotent save/remove operations. Authentication is required; login continues to the canonical profile or favorites route. Web profiles use `/book/[slug]`; Expo uses `/business/[slug]`.

Favorite reads are paginated (20 by default, maximum 50). Saved unpublished, inactive or suspended businesses return only the relationship's business ID and a null profile; the UI explains unavailability and permits removal. Saving an unavailable business is denied. Account identity is checked in SQL on every request. Changed actors immediately conceal previous response data; mutation identities cannot be replayed as a new actor.

The explicitly selected synthetic preview remains independent. Its favorites are memory-only and reset after a full reload. Preview Favorites links retain `preview=synthetic` so reloading cannot silently enter the live favorites surface. Preview providers and ratings never enter live storage. The existing mobile Favorites regression remains enabled with its original save/reload assertions, strengthened to wait for the committed Favorites URL and heading before reload. Trace evidence showed the view could render while the URL still pointed at Home. Synthetic provider links now also retain mode before hydration, and save/auth inputs wait for handlers. The web preview URL assertion is updated solely for the explicit preview query; its save and reload assertions remain.

## Verified reviews and public metadata

Only the live verified customer owning a completed, linked, non-manual appointment may submit a review. The SQL implementation locks the appointment, derives customer/business IDs and inserts against a unique appointment constraint. An integrity trigger independently derives relationships and rejects ineligible appointments. Ratings are integers 1–5; optional plain text is limited to 2,000 characters and rendered as text, never HTML.

Policy: one immutable customer review per completed appointment. The customer can read its status, report it or submit a support/removal request. Customer text, rating, appointment, tenant and ownership are immutable. There is no customer/business delete endpoint. Booking snapshots and lifecycle rules are unchanged. Eligibility and existing reviews appear in customer history and appointment details.

Public profiles show visible eligible reviews, verified appointment indicators, business responses, count and average. Pages contain at most 20 reviews (clients request 10); SQL rejects null/out-of-range limits and offsets. Ordering is creation time descending with UUID tie-breaking; offset pagination may shift during concurrent new submissions, and is not used for rating ranking. Aggregates include only visible reviews backed by eligible completed appointments and public businesses. Hidden/rejected/removed content contributes neither count nor average. No reviews means count zero and average null. Marketplace projections carry `reviewCount`/`averageRating` without changing discovery filters, grouping, ordering or availability. No rating sort/filter is exposed, so no minimum-review ranking rule is needed.

Public review DTOs contain a review ID, integer rating, text, creation timestamp, verified indicator and optional response/timestamp. They contain no account identifier, name, contact details, appointment reference, service/schedule details or private booking information.

## Responses, reports and moderation

Existing web dashboard owners/managers have a tenant-scoped Reviews section. Staff and unrelated accounts cannot use management reads or response writes. An owner/manager can publish/edit bounded plain-text responses and report a review, but cannot change customer text/rating or moderation state. Review reports accept only `abuse`, `spam`, `personal_information` or `other` and deduplicate by review/reporter.

The existing private platform-admin authorization gates a minimal `/admin` review moderation surface, including validated report reasons. An admin with any historical membership in the reviewed business is excluded from that tenant's moderation. Review states are `visible`, `hidden`, `rejected` and `removed`. Every moderation action atomically changes visibility and appends actor, prior/new state, reason and timestamp to private audit evidence. The audit has an append-only trigger and no client table grants. Public content and aggregates reflect moderation on the next uncached read. This is the Stage 1.1 foundation, not the Stage 1.5 admin dashboard.

## Profile, preferences and requests

Account settings use actual authenticated display name, Greek/English locale, appearance (`system`, `light`, `dark`), preferred city/manual discovery location, and independent email/push notification preferences. Defaults do not opt users into notifications. Delivery remains Stage 1.4. A preferred-city shortcut opens discovery with an explicit editable city filter; existing discovery queries retain priority. No device location permission or background tracking is requested.

Appropriate preferences persist in the existing private profile row. Recognized preference keys are also constrained in the database, including writes through the earlier column-scoped self-update grant. Unknown legacy profile preferences remain intact. Role, email identity, memberships, verification and tenant data are never updated by profile commands. Account preferences apply on session restoration; unrelated favorite/report refreshes do not override local language/theme choices. Synthetic preview controls remain local.

Account, support and privacy surfaces offer support, personal data access, export and account deletion requests. Inputs are bounded plain text; the UI asks users not to include sensitive information. The database derives customer ownership, records `received` status and deduplicates actor/retry UUID. Same-key/same-payload retries succeed; a changed payload with the same key fails. Form edits create a new retry key; network failures never claim acceptance. Request kind/status can be read only by its owner. Statuses are `received`, `processing`, `resolved`, `declined`; no processing worker is claimed.

Actual export/access processing and account deletion execution remain Stage 1.6. No support address, completion promise or finalized legal privacy policy is invented. Secure logout reuses the established platform session architecture.

## Security and schema

Shared strict Zod/TypeScript commands validate every operation and response. Expo uses the same protected Supabase RPCs directly; Next uses a same-origin JSON boundary with `private, no-store` responses. Every private command includes an expected actor; SQL verifies that it matches a live verified session. Mutations also recheck session liveness immediately before acceptance, so expiry during row/uniqueness lock waits rolls back the transaction. RLS is forced on all new exposed tables, and no anonymous/authenticated direct table read/write privileges are introduced. Public invoker wrappers delegate to narrow private implementations with fixed empty search paths and explicit execution permissions. The private implementations are necessary to access otherwise ungranted tenant/appointment/auth data and return only scoped DTOs. Trigger/internal projection functions are not client APIs.

Forward migrations only: `20261203150000_customer_account`, `20261203151000_customer_account_projections`, `20261203162851_customer_account_audit`, `20261203163446_customer_account_pagination`, `20261203165322_customer_account_live_acceptance`. Existing applied migrations, scheduling, booking snapshots, conflict constraints and recovery boundaries are preserved. No new dependencies, privileged frontend credentials, Docker, hosted reset, production deployment, AI search, notification delivery, payments or actual deletion.

## Verification

Acceptance COMPLETE on 2026-12-03 (development/synthetic only); progress12/21. Detailed outcomes and correction evidence are in [STATUS](STATUS.md). Actual checks:

- `node scripts/customer-account-cloud.ts` — invocation-owned hosted session, concurrency, authorization, privacy, preference and request acceptance; 48 checks passed before browser integration; `--session-race` independently verifies three held-lock/session-expiry assertions.
- `node scripts/customer-account-cloud.ts --browser` — real Next and Expo browser sessions against owned hosted fixtures, with exact owned cleanup. Final hosted UI acceptance14/14, including WCAG semantics/contrast and320/768px layout checks on actual account surfaces. This starts frontend tooling only; the database remains hosted. `--browser-only` creates the minimal owned UI fixtures without repeating API acceptance. `--reuse-build` may reuse a matching already-accepted hosted-environment Next build.
- `node scripts/db-cloud.ts verify` — exit0;702 SQL assertions,33 matching migrations, generated-type drift passed and advisors with no issues.
- `npm run verify` — exit0;148 shared/tool and28 native tests, lint/types, production build/Android/iOS/web exports, dependency compatibility and Doctor20/20. `npm run test:e2e` — final complete suite60/60, including the resolved original Favorites regression and all six new browser cases. Affected mobile repetitions15/15. Public credential scan182 artifacts; staged sources are separately scanned before commit.

Physical Android/iPhone acceptance remains at the pilot gate. Hosted/browser tests use explicitly fictional invocation-owned customers, businesses and completed appointments; they do not prove physical-device or production readiness.
