# D0.1.1 calendar day summary — prepared, not installed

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
