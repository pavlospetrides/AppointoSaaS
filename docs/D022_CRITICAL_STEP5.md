# D0.2.2 critical Step 5 blocker — 15 December 2026

**Superseding installed follow-up, 20 December:** the founder installed the approved migration; recorded36 actual hosted acceptance checks passed, and fresh read-only installation checks42 pass. The history record remains absent and is not repaired without separate approval. See [installed report and history-only proposal](D022_INSTALLED_EXTENDED.md). The earlier unapplied/rollback-only discussion below is retained as history; physical iPhone acceptance remains pending.

PR #23 must remain draft. D0.2.2 remains release-blocked until separately approved database installation, installed-transport verification and physical iPhone acceptance. No merge, deployment, old migration replay, D0.3 or Stage 1.8 advancement is authorized by this change. Earlier reports describe the earlier inside-opening-hours scenario; they do not prove the new extended-hours scenario.

## Causes and corrections

The founder's confirmed `OUTSIDE_OPENING_HOURS`/22023 diagnosis matches the installed `private.replace_weekly_hours` restriction. The atomic transaction rejects extended professional hours and rolls back every professional. The API adapter discarded that reason, details and hint by translating every 22xxx/23xxx response into `ONBOARDING_VALIDATION`. The recovery button replayed a saved request but never finished the original Continue action.

The API now preserves the exact RPC reason, SQLSTATE, details and hint. Definitive transactional rejection clears only that request's pending marker, retaining the editable draft. Uncertain failures retain the original idempotency key and payload. RPCs have a 30-second abort/deadline so an unresolved request cannot retain the operation lock indefinitely. Actor verification has a deadline too. Optional preference reload no longer sits on the authoritative save/reconciliation path. Same-account session refresh/network error preserves the mounted editor, while server Auth/owner validation still controls writes. Sign-out and revoked membership still discard late navigation.

Continue records its destination with the pending schedule operation. Successful recovery verifies actual intervals and every required professional/location, then finishes that original Continue once. A remounted editor restores the request's entered weeks and authorization decisions before recovery; a rejected recovery retains them for editing. Schedule callback registration has an explicit lifecycle and rejects an unavailable editor instead of returning a successful no-op. Draft refs continue to capture immediate native time callbacks synchronously; rendering uses state.

Step 5 checks the actual required saved schedules rather than conflating them with publication eligibility. A valid owner-approved schedule-only closed day can advance to Step 6 even when it deliberately creates no bookable service window. The authoritative publication-readiness warning is retained for Step 7, and the server publication/booking protections remain unchanged. The regression for this distinction failed before the correction.

## Owner decision and booking policy

The owner sees the professional, weekday, entered interval and normal opening intervals (or Closed). Explicit buttons distinguish approving extended customer bookings from saving extended work without allowing those bookings. Approval is tied to the exact canonical weekly intervals, not a blanket staff permission. A changed interval needs a new decision. Owners can change or revoke a saved decision; revocation preserves the entered hours but closes extended availability. A revocation conflicting with a confirmed appointment is rejected atomically.

The proposed private append-only authorization table stores business, location, professional, exact intervals, decision, approving owner and timestamp. Clients have no direct table/sequence grants; forced RLS remains enabled. Only the existing owner-locked, verified-session batch can append decisions. Employees/managers cannot approve or gain owner powers. Only owners receive the current decision projection in their operational workspace.

Canonical effective booking windows include approved professional extensions while retaining that professional's actual intervals and breaks. Unapproved providers remain clipped to normal opening hours. Public normal opening-hour rows and projections are unchanged. Calendar summaries, discovery/search, booking creation and confirmed-reservation validation share these effective windows. Explicit business closures/holidays and staff leave always block booking: this migration adds **no closure/leave override policy**. Existing service duration/buffers, assignments, tenant/location restrictions, occupied confirmed/completed ranges and locking remain in force.

The batch validates authorization and confirmed reservations against the final complete set of schedules, avoiding order-dependent failures while replacing business and staff hours together. The original parser/assignment/overlap protections are retained in a private helper with no client execute grant. Standalone schedule edits retain final authorization and reservation checks.

## Migration review and approval boundary

Prepared migration: `supabase/migrations/20261215072705_owner_extended_professional_hours.sql`.

SHA256: `b7181499fa24b1094d3ca6d9b01a81f77ca6a9baee2451756a14f197e205def2`.

It has **not** been permanently installed. The original approved history remains 55 migrations. No founder schedules, businesses or appointments were edited. Rollback-only checks load this exact proposal in one transaction on the explicitly pinned CPU Clinic / rantelio development project `pdraombytacqqseueuvf`. All fixtures and proposed functions/table are rolled back; original protected table hashes, canonical definitions and migration history are compared afterwards. Separate founder approval of this exact file/checksum is required before permanent installation. Do not run generic migration replay/apply to install it.

## Verification and limits

The installed baseline rejects the same three-professional SQL scenario with `OUTSIDE_OPENING_HOURS`. The pre-change API regression loses the specific RPC error, and the pre-change recovery regression remains on Step 5. Shared/tool verification passes **420 tests in 59 suites**. All workspace lint and TypeScript checks pass under pinned Node24.22.3, with bounded heaps and sequential execution. Final native counts are recorded after the final run below.

Final full native verification: **186 tests / 32 suites passed**. The final saving-indicator regression then exposed that an uncertain pending record was still labelled Saving after the request ended. Actual saving is now separate from the editing/recovery lock; the **29 affected onboarding tests pass** after that correction, and affected lint passes. OS/picker boundaries are mocked. Native TypeScript checks passed after the readiness correction; full PR CI must check/export the final revision. No physical iPhone acceptance is claimed.

Actual hosted rollback SQL: [results](evidence/d022-extended/rollback.json). Covers different schedules for three professionals, early/late/closed-day approvals, exact private owner evidence, idempotent retry, whole-batch rejection, changed-schedule denial, canonical availability/calendar/booking, break/buffer boundaries, confirmed-booking protection, schedule-only decisions, closure/leave blocking, revocation and manager/direct-table denial.

The browser regression uses the real Expo UI and real SQL function bodies in the same rollback transaction. Auth HTTP is explicitly a fixture: uncommitted synthetic Auth users cannot obtain installed HTTP sessions. Its RPC bridge executes real owner/session authorization, real atomic SQL persistence and authoritative reloads, then checks exact database rows. This is **not** installed PostgREST acceptance or physical iPhone evidence. Run it only against the pinned development project:

```powershell
node scripts/onboarding-extended-rollback.ts --rollback-only --browser
```

The local Expo web server must already serve the current worktree on port 8184. `--rollback-only` without `--browser` runs only database checks; `--baseline` proves rejection without installing the proposal even transactionally. Browser startup/memory failures do not count as scenario passes. This Windows session exhausted memory and later disk space; failed runs are not acceptance evidence. The failed status-file write was restored byte-for-byte from HEAD before adding the new status note. No cache deletion was approved/executed; NTFS compression of one existing generated JavaScript artifact reclaimed space without changing its bytes. Subsequent native runs use `--no-cache`. The first native run from the repository root also resolved the filesystem route fixture from the wrong directory; running Jest from `apps/mobile` preserves the actual-route tests.

The successful browser run and the subsequent canonical database assertions passed **23 combined checks**, with **55 protected table hashes**, canonical function definitions and all **55 installed migration records** unchanged afterwards. Browser evidence: [assertions](evidence/d022-extended/browser.json), [Step 6 screenshot](evidence/d022-extended/step6-rollback-browser.png). The screenshot shows the result of the synthetic rollback scenario, not the founder's iPhone. Local development export/production artifacts from the earlier PR revision are not claimed as fresh builds of this correction; the PR CI must build the new revision.

My Rantelio Card code, customization persistence and original lanyard behavior from PR #23 are preserved. No new physical card acceptance is claimed.

Skills used: systematic-debugging for tracing, test-driven-development for reproductions, Supabase for authorization/SQL boundaries, verification-before-completion for evidence. No subagents used.
