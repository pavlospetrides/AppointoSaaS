# Business insights and customer directory

Stage 1.5 adds `/dashboard/[businessId]/analytics` and extends `/customers` using PostgreSQL aggregation through `public.business_insights(jsonb)`. Next.js forwards the caller's normal session, validates actor/schema, requires the configured same origin and streams at most 8,000 bytes. Responses are private/no-store. No private appointment list is downloaded to calculate metrics. The database independently validates actor, live membership, tenant identifiers, bounds and operation, including direct API calls.

## Authorization and privacy

Owners and active managers can read insights and the relationship directory. Staff remain excluded from these management-wide views under the established policy; their existing linked calendar/detail permissions are unchanged. A platform-admin role grants no tenant analytics/directory access. Location/staff filters must reference the same tenant. Revoked sessions/memberships, forged actors and unrelated businesses fail in the database.

The directory includes only registered customers with at least one appointment at this exact business. It exposes customer ID (for scoped history), display name, appointment count, last past start, upcoming confirmed count and repeat indicator. It never exposes account email, phone, Auth metadata, unrelated appointments or platform-wide search. Search matches display name, at most 100 characters; pages default 20, maximum 50, bounded offset 10,000. Manual bookings remain in the existing authorized calendar/contact workflow because they do not establish a registered customer relationship; manual phone details are not introduced into this directory. History requires that same business/customer relationship, has bounded pages and includes only appointment ID, start, status and service/staff labels. Links open existing protected appointment details.

There are no exports, campaigns, bulk messaging or automated privacy processing. Customer data access/export/deletion execution remains Stage 1.6.

## Calendar and filters

Today, last 7 and last 30 days are inclusive Europe/Nicosia calendar presets. Custom date windows allow 1–93 inclusive days. SQL converts the first local midnight and midnight after the last day to UTC and uses half-open `[from,until)` ranges. Spring/autumn DST days therefore have 23/25 elapsed hours. Appointment metrics select by `starts_at` within that range; they do not select by booking creation time. Location and staff filters apply before aggregation. Results are one SQL statement snapshot; no browser-side private-record aggregation or shared response cache.

## Metric definitions

| Metric | Definition |
|---|---|
| Total appointments | All appointment rows starting in the selected period and filter scope, including manual/cancelled/no-show |
| Confirmed/completed/cancelled/no-show | Exact counts of each stored lifecycle status within that cohort |
| Booked appointment value (EUR cents) | Sum of immutable appointment price snapshots for confirmed + completed rows in the cohort |
| Completed appointment value | Sum of price snapshots only for completed rows |
| Collected revenue | Unavailable: no payment collection records exist; never derived from appointment value |
| Cancellation rate | Cancelled / total cohort appointments; null when total=0 |
| No-show rate | No-show / (completed + no-show); null when no terminal attended/no-show appointments exist |
| Daily trend | Count of all cohort appointments grouped by local start date; missing days are returned explicitly as zero |
| Service popularity/mix | Cohort count per service ID using stored appointment service label; share = service count / total; maximum 200 groups |
| Customers / repeat customers | Distinct registered customers with at least one / at least two confirmed or completed cohort appointments; manual records excluded |
| Repeat-customer share | Repeat customers / customers in that same cohort; null when customer count=0; not lifetime retention |
| Directory appointment count | All historical and future appointments at that tenant for the registered customer, all statuses |
| Directory last appointment | Latest start at or before statement time, all statuses; null if all appointments are future |
| Upcoming | Confirmed appointments starting strictly after statement time |
| Directory repeat indicator | At least two confirmed/completed appointments across that tenant relationship |

Values are appointment prices, not receipts or profit. Cancellation/no-show rates describe the selected appointment-start cohort and current lifecycle state; future confirmed appointments can remain in the denominator of cancellation rate. There is no unsupported conversion/AI metric, forecast, payment/revenue claim or inferred sign-in activity.

## Staff occupancy and evidence limits

Occupancy is a **current-schedule planning metric**, available only for windows beginning today or later. Historical weekly schedule versions were not retained, so any range including a past local date returns null with `historical_schedule_unavailable`; current schedules are never presented as historical evidence. Today uses today's currently configured full-day working schedule, not a reconstructed earlier schedule.

For each active staff member and assigned active location, reuse `private.availability_working_windows` to intersect location and staff hours. It preserves minute precision, midnight boundaries, spring gaps and both autumn folds. Subtract that location's closures, union location intervals per staff, then subtract staff time off and clip to the selected UTC interval. Sum each staff's available elapsed minutes. Staff assignments are required; the foundational exclusion constraint rejects overlapping staff weekly assignments across branches. Multirange union still prevents duplicates.

The numerator unions occupied appointment intervals, including before/after buffers, for confirmed/completed/no-show rows, clips them to that staff's available intervals and selected location/date scope, then sums elapsed minutes. No-shows count as scheduled occupied time in this operational metric; cancelled appointments do not. Overlapping occupied/no-show intervals count once. Occupancy = occupied minutes / available minutes. No active working denominator returns null, not 0% or 100%. A confirmed reservation outside current working hours does not create availability evidence; existing booking protections still prevent invalid ordinary schedule edits.

The current UI provides accessible trend bars with a corresponding data table and service mix table. It supports the existing Greek/English and light/dark controls, narrow layouts, loading/empty/error/unavailable states and explicit metric definitions. No chart library or unrelated redesign was introduced.

## Architecture, migrations and rollback

Shared strict Zod command/result contracts are in `packages/contracts/src/admin-insights.ts`. `apps/web/src/insights` contains tenant UI, actor/query-keyed abortable fetches, bounded body parsing and the restricted admin UI. The SQL implementation returns bounded aggregates and directory/history pages; new business/customer and queue/audit indexes support the reads. No new public tables or unrestricted grants were introduced. Private tables force RLS and privileged functions use empty search paths; table reads remain behind exact authorization checks.

The four Stage 1.5 migrations are listed in [ADMIN](ADMIN.md). Applied development migrations are forward-only. Disable/revoke affected APIs and use a reviewed forward fix for database rollback; never reset/destroy existing data. Feature activation does not provision real admins, enable AI or external notifications, introduce payments, or authorize production deployment.

## Verification evidence

See [STATUS](STATUS.md) for final commands/counts. Known synthetic appointments pin exact lifecycle counts, integer values, rates, service mix, daily trends and repeats. Hosted tests cover tenant/role/filter denial, revoked memberships, relationship-only history, private-field exclusion, zero denominators, historical unavailability, closures/time off, overlapping intervals and Europe/Nicosia DST. Browser acceptance uses real synthetic Auth sessions and the hosted database; deterministic API/body checks and the complete original browser suite remain separately retained. Existing data/notification/AI preservation is verified by baseline table hashes after owned-fixture cleanup.
