# D0.1.1 native booking calendar implementation plan

**Goal:** Finish the preserved profile work, then add the founder-specified monthly availability calendar to the existing booking selection/review flow.
**Architecture:** Keep Expo58.1.2/Router58.0.35 and existing native components/tokens. A presentational calendar receives authoritative day states and canonical offers; shared booking orchestration still owns selection, review, recovery and explicit confirmation. No web component dependencies.
**Spec:** Founder resume/calendar brief attached 2026-12-13 (afcc06b7-5516-4a8c-a2e0-72fcdda22f82).

## Constraints
Preserve all local work and applied taxonomy migration/evidence. No hosted writes without separate explicit approval for new summary migration. No SDK/dependency upgrades, AI activation, paid calls, Stage1.8 changes, D0.2, merge or deployment. Mobile components remain apps/mobile/src/components; shared styles remain packages/design-tokens. No shadcn folder or Tailwind replacement.

## Tasks
- [x] Finish D0.1.1 profile review fixes: retained-content refresh error, second-branch return context; native and browser regressions/captures.
- [x] Prepare minimal public day-summary SQL/contract/API with existing canonical candidate engine; prove closed vs booked vs staff unavailable without private data exposure. Review locally, request hosted approval only for concrete SQL.
- [x] Add pure Monday-first month/date/offer helpers and tests for leap years, horizon, state semantics and actual-instant deduplication.
- [x] Add cancellable bounded month loading. Prefer summary RPC; if absent, complete supported7day offer windows sequentially. Never infer closed/full from missing offers. Partial/error results stay unknown; freshness bounded and identity-scoped.
- [x] Add native themed/localized calendar, date panel, real offer grid, service summary and sticky review action. Preserve current service/location/staff selection and review/confirmation/recovery.
- [x] Add explicitly synthetic calendar adapter demonstrating all states; no live writes.
- [x] Verify focused native/browser/tests/type/lint, capture running UI, document limits/preview commands; commit/push existing draftPR20, no merge. Founder visual approval gate beforeD0.2.

## Review focus
DST uses canonical instants/timezone. Any-staff dedup retains canonical offer unchanged. Pagination errors never become noavailability. Changing date/identity clears selected instant. Footer remains reachable with large text and bottom insets. Summary absent is explicitly reported and cannot produce fake closed/full labels.

The new day-summary migration is prepared and independently source-reviewed only. Its hosted approval, SQL assertions, live day-classification verification and generated types remain OPEN; this checklist records local implementation work, not backend completion. Founder visual approval and D0.2 gate remain OPEN.
