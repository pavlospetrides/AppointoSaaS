# D0.1.1 calendar day summary — prepared, not installed

**Final gate update (2026-12-13):** the exact corrected migration is now approved, installed once and verified; history53, actual public RPC smoke and generated-type drift/advisors pass. Both identified browser regressions are corrected and pass focused checks. See [D011_FINAL_GATES](D011_FINAL_GATES.md). Prior pending/stopped notes below are historical and superseded.

**Recovery update (2026-12-13):** corrected SQL has passed rollback-only calendar and booking verification; it remains unapplied pending approval of the new checksum. Expo58.1.3/Router58.1.0 compatibility updates pass the SDK check. See [D011_MIGRATION_RECOVERY](D011_MIGRATION_RECOVERY.md) for root cause,254SQL assertions, preservation, versions and CI handoff. Historical stopped-attempt notes below are retained.

## Founder-approved preflight stopped - 2026-12-13

The founder approved only `20261213080000_public_availability_days.sql` on
`pdraombytacqqseueuvf`. Read-only preflight verified the healthy exact target,
reviewed SHA256 `A381B9594C65339D0D726282759B37EF26CBEDF20027B1F16BEFCAB9C8EDC53A`,
52 installed migrations and unchanged installed canonical function definitions.
The current baseline contains12 existing users; all12 were protected.

The exact reviewed SQL was attempted inside a rollback-only transaction before
any committed application. It failed during the SQL body with PostgreSQL
`42601: syntax error at end of input`. The38 assertions were therefore not
reached. Per the founder's explicit stop-on-important-failure instruction, no
migration was committed, no correction was silently applied and CI package
updates were not started. The migration is **NOT VERIFIED**.

Independent read-only verification after rollback confirms all56 protected-table
hashes unchanged, all12 current users and51 AI reservations preserved, all
existing function definitions/grants and table RLS/ACL/policies unchanged,
history still52, new RPC absent, AI disabled/budgetzero. The previous taxonomy
migration was not rerun. No type regeneration, schema drift/advisor completion,
hosted calendar integration success, new commit/push or greenCI is claimed.

The acceptance SQL now creates an isolated invocation-owned tenant before its
38 unchanged assertions; its mutations target only those transaction-owned
rows. This test refinement remains local/uncommitted. Ignored server-only
runners and evidence: `.tools/d011-calendar-reviewed.ts`,
`.tools/d011-calendar-before.json`, `.tools/d011-calendar-confirm-rollback.ts`
and `.tools/d011-calendar-stopped.json`. No secret values or user rows are
printed or committed. Next work requires correcting/reviewing the SQL and
rerunning the rollback check before application.

Historical proposal follows; its approval-pending wording describes the prior
state and is superseded by this stopped preflight evidence.

The existing offer-only public contract cannot distinguish a fully occupied day
from staff absence, a closed location, a service that cannot fit, or a lead-time
restriction. An exhausted first offer page is also not a complete month summary.

`20261213080000_public_availability_days.sql` is a **local proposal only**. No
hosted execution, migration history change, SQL test execution, generated type
refresh or advisor run has been performed for this proposal. Founder approval is
required before applying it to the designated development project
`pdraombytacqqseueuvf`. The existing approved taxonomy migration must not rerun.

## Proposed public contract

RPC: `get_availability_days(filters jsonb)`.

Required filters are `businessId`, `locationId`, `serviceId`, `dateFrom`,
`dateTo`; `staffId` is optional/nullable for any qualified professional. The
inclusive date range is at most 31 dates, allowing one calendar month. All
identifiers, dates, range bounds and allowed keys are strictly validated.
Only published, active, canonically qualified inventory is accepted. Foreign,
unpublished or ineligible selection scope returns `null` without revealing
another location's schedule.

Response:

```json
{
  "serverNow": "2030-01-01T00:00:00+00:00",
  "timezone": "Europe/Nicosia",
  "days": [{"date": "2030-01-07", "state": "available"}]
}
```

Every requested date appears once, chronologically. States are:

- `available`: the canonical engine has at least one currently valid offer.
- `fully_booked`: at least one candidate passes inventory, schedule, closure,
  staff absence, duration, buffers, lead and horizon rules, but **all** such
  candidates are occupied by canonical confirmed/completed booking intervals.
- `closed`: the selected location's canonical opening windows for the day are
  empty, or closures remove all operating coverage. Full-day holiday closures
  also qualify. This classification does not depend on selected staff.
- `unavailable`: no matching candidate for another reason, including staff
  schedules/time off, insufficient duration/buffer room, or policy restrictions.
  Past and outside-horizon dates use this state; clients present their separate
  disabled-date treatment using the existing inventory policy.
- `unknown`: the location has no weekly opening-hours evidence and there is no
  explicit full-day closure. Network failures and incomplete responses remain
  client unknown/error states; they never become closure/full-booking evidence.

No booking records, occupied intervals, staff schedules, closure reasons, private
contacts, customer identities or candidate counts leave this RPC.

## Canonical implementation and boundaries

The migration factors the **exact installed** non-booking interval rules from
`private.booking_interval` into a private shared helper; the existing occupied
appointment predicate stays intact. Definition guards abort the transaction if
the installed baseline differs.

It adds a private projection argument to the **same installed scheduler and
candidate CTE**. Existing five-argument calls use a compatibility wrapper with
projection mode disabled; their seven-day window, 50-offer cap, cursor identity,
discovery and booking/rescheduling behavior remain intact. Day projection has
no pagination and aggregates the entire bounded candidate set before emitting
date states. A month tail beyond a configured policy horizon is unavailable.

The new public entry point is security-definer with an empty search path and
explicitly qualified relations. Only `anon`/`authenticated` receive execute;
private helpers and the projection core are explicitly revoked from public,
anon, authenticated and service_role. Existing table grants and RLS are unchanged.
The RPC charges 31 units against the existing availability abuse bucket, matching
its maximum day workload instead of adding a new unmetered search path. This
conservative fixed cost also applies to shorter summary ranges.

The migration changes functions only. It does not update business, service,
customer, appointment, taxonomy, historical AI, policy or configuration rows.
No AI or external-provider calls are introduced.

Reviewed draft SHA-256:
`A381B9594C65339D0D726282759B37EF26CBEDF20027B1F16BEFCAB9C8EDC53A`.
The horizon preclassification uses the same elapsed `horizonDays * 1440` minute
bound as canonical candidates, including across Cyprus DST. A definition guard
and local source regression protect this invariant; a runtime DST SQL assertion
is prepared but unexecuted.

## Application behavior before installation

`getAvailabilityDays` raises `AvailabilityDaysError` with `NOT_INSTALLED` only
for PostgREST `PGRST202`. Only that case permits a conservative offers-only
fallback. Network, schema, malformed/partial response and rate-limit failures
must remain errors/unknown and must not silently trigger extra requests.

Fallback may mark a date available from an actual returned offer and otherwise
use generic unavailable after supported windows and pagination are complete.
It cannot establish `fully_booked` or `closed`. Those live states remain
unsupported until founder approval, installation and hosted verification.

Generated hosted database types are intentionally unchanged. The adapter carries
a documented prospective RPC type until approved installation/type regeneration.

## Verification

Latest executed local checks: 12 Vitest assertions passed across four files
(day-summary API, contract, migration-source invariants and existing availability
adapter regressions). Contracts and API-client TypeScript checks passed, and
scoped ESLint passed. Source invariants are not SQL execution or query-plan
evidence.

Local contract/API tests cover strict scope and date bounds, leap dates, enum and
projection privacy, abort forwarding, errors versus missing RPC, and complete
ordered coverage (missing/duplicate/foreign/reordered dates fail closed).

`supabase/tests/availability_days.test.sql` is prepared rollback-only acceptance
covering availability, true occupied capacity, weekly and holiday closure, staff
absence, duration/buffers, lead time, missing schedule evidence, cross-tenant
scope, month completeness after 50 offers, preserved seven-day offer constraints,
guest/customer execution and private-table restrictions. It has **not** run.
Its fixture/configuration/appointment changes exist only inside its transaction
and end with rollback when it is eventually authorized and executed.

Before hosted approval this remains a proposal, not runtime-verified database
support. After approval, verify preflight definition guards, rollback-only SQL
assertions and relevant existing availability/booking regressions, preservation
evidence, generated-type drift and advisors. Do not mark the migration or live
closed/fully-booked states complete before that evidence exists.
