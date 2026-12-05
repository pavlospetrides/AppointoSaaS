# Stage 1.5 implementation plan

**Goal:** Deliver restricted platform administration and tenant business insights.
**Architecture:** Narrow caller-JWT PostgreSQL RPCs own authorization, bounded projections, aggregates and atomic audited transitions. Next.js uses existing HTTP-only session cookies, no-store responses and Rantelio components. No new runtime dependency.
**Spec:** prompts/PROMPTS.md Stage 1.5, canonical product/database/architecture/roadmap and founder's attached authorization.

## Constraints and rulings

- Main baseline 582c9454ab7a37ce6bf2f5fa0c00850c6148ec18; PR15 merged, push CI47407780144 successful.
- Explicit founder authorization covers implementation, scoped hosted tests, forward migrations, commit/push/PR. Execute inline without renewed plan approval. Existing untracked skill files remain excluded.
- Only pdraombytacqqseueuvf. Preserve existing account allowlist, all data, notification flags and AI code/evidence/51 reservations; AI off/budget zero, real email/push off. No Docker/reset/production/merge/Stage1.6.
- Admin membership alone permits only MFA setup; every privileged read/write requires live session, active membership and AAL2. No metadata roles or self provisioning. Remove inherited broad admin table browsing.
- Historical schedule evidence is absent: historical occupancy is unavailable. Current/future occupancy uses authoritative working-window multiranges minus closures/time off, with unioned occupied intervals and staff assignment checks.
- Directory includes established appointment relationships only; owner/manager access follows existing policy; staff see their own linked appointments only. No account contacts or unrelated records.

## Tasks

- [x] Database: add append-only private audit, report resolution, strict admin_console/json and business_insights/json RPCs with bounds, fixed paths/grants, post-lock authorization, publication eligibility, explicit restore, conflict checks, atomic audit. Test guest/customer/owner/inactive/revoked/AAL1/escalation denial, transitions, reasons, audit and data exclusion.
- [x] Aggregates/directory: PostgreSQL-only appointment lifecycle/value/trends/service/staff/repeat metrics, local-date DST boundaries, valid tenant filters and paginated relationship history. Test exact fixtures, overlap union, empty denominators, historical unavailability and cross-tenant denial.
- [x] Web: protected /admin with MFA enrollment/challenge, dashboard, businesses, reports/reviews, support triage and audit; insights/customer views on existing tenant dashboard. Greek/English, themes, responsive accessible controls, explicit confirmation/reason and loading/empty/error states. Test transport validation and actual browser interaction.
- [x] Hosted acceptance: actual owned synthetic admin MFA enrollment and AAL transition, security/lifecycle/concurrency/metric tests, clean only owned fixtures, compare preserved baseline hashes. Apply reviewed forward migration, regenerate types, history/advisors and SQL.
- [x] Final: full verify and full browser suite retaining all84 tests, frozen Deno/exposure scans, independent focused security review; ADMIN/BUSINESS_INSIGHTS documentation, STATUS/ROADMAP evidence; commit/push/open PR, no merge.

## Review focus

Stale AAL2 after factor removal; role/session revocation while waiting on business locks; bypass through old moderation RPCs or broad RLS; unrelated customer identifiers in projections; overlapping staff/location availability and DST folds/gaps. Each receives hosted or rollback SQL checks.

## Acceptance evidence

Four forward migrations, 822 SQL assertions, 45 matching migrations/types/advisors; hosted78 including actual TOTP enrollment and nine authenticated UI checks; full verify257 shared/tool,35 native, builds/exports/Doctor20/20; final rebuilt complete browser87/87 after localized status/date-preset corrections; focused web lint/types also pass. Independent security findings corrected;34 baseline table hashes, notification flags and AI51 reservations retained exactly.
