# D0.1.1 implementation plan

**Goal:** Keep the founder-approved D0.1 Home/navigation and add permanent platform categories plus a premium business profile and service-details flow, directly in code.

**Baseline:** existing design branch and draft PR #20, verified remote/local commit `db6b019`. Local D0.1 edits were checked against that commit and fast-forwarded without reset, deletion or a new worktree. Initial C: free space: about 5 GB. Stage 1.8 remains untouched; D0.2 is deferred.

**Architecture:** Database-owned taxonomy, separate from inventory categories, consumed through one narrow public contract/API by Home and business category selection. Retain all legacy IDs/slugs/labels; exact registered-slug matching prevents empty categories broadening through legacy aliases. Hosted changes require separate explicit founder approval. The existing public business projection, reviews, favorites, media proxy, availability and booking routes remain authoritative. Native Stack form-sheet routes provide service details without installing another UI library.

**Visual direction:** existing ivory/cobalt/ink/muted light/dark tokens. White rounded category tiles with recognizable icons; category-aware empty state. Business profile: compact back/share/favorite header, real photo gallery/fallback, identity, services/team/reviews/about section navigation, compact service cards and a safe-area booking footer. Service details show real current fields and continue into existing explicit booking flow; no per-card availability requests or direct booking writes. Synthetic mode remains visibly labeled.

## Tasks

- [x] Inspect live taxonomy, aliases, FK/onboarding consumers; prepare additive migration and authorization/filter regressions. Present exact proposed changes and wait for approval before hosted application.
- [x] Implement shared taxonomy API, permanent Home rail and focused Explore empty/category-entry behavior, preserving existing city and query validation.
- [x] Add profile read/model tests; implement public-data profile, gallery/fallback, staff, paginated public reviews/reporting, branch/hours/policies and real contact actions.
- [x] Implement validated service-details sheet, dismissal/focus behavior and existing booking route continuation; preserve service/location/discovery context and unavailable states.
- [x] Run focused tests, types/lint, bounded browser checks/screenshots across EN/EL/light/dark and narrow/wide sizes. Check disk before export; never delete existing work/generated files without approval. Record native/device limits honestly.
- [x] Review, document exact mapping/authorization/results/commands, commit and push to existing design branch, update draft PR #20; stop for founder visual approval.

## Boundaries

No Figma, SDK upgrade, unnecessary dependency, new backend/project, existing-data reclassification, RLS/security weakening, OpenAI calls/AI activation/budget change, delivery/retention activation, paid build/subscription, deployment, merge or Stage 1.8 status change. Preserve the 51 historical AI reservations by not touching their data or activation settings.

Final implementation/verification detail: docs/D011_IMPLEMENTATION.md. Founder visual approval remains open; calendar backend is separately gated in its follow-up plan.
