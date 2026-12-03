# Services, staff and operational schedules

Stage0.9's [business calendar](BUSINESS_CALENDAR.md) reuses these operational editors and protected RPCs. Its Block Time action wraps exception creation in authenticated server-side durable intent recovery; reservation protection, explicit DST offsets and business-first locking remain unchanged. Other existing operational editors retain their established interfaces and permissions.

Stage 0.5 uses the existing CPU Clinic / rantelio synthetic development project. Stage 0.6 provides the [authoritative availability RPC](AVAILABILITY.md). Stage 0.7 adds the [atomic booking engine and reservation protection policy](BOOKING.md); public catalogue prices/durations alone do not represent availability. Operational RPCs retain their original implementations behind authenticated wrappers that reject changes invalidating confirmed/completed occupied reservations under the same business lock. Price/duration/settings edits and unpublishing preserve existing snapshots and reservations. [Stage 0.8](CUSTOMER_BOOKING.md) connects customer booking to this inventory without adding a business calendar or manual-booking UI.

## Permission matrix

| Operation | Owner | Manager | Staff | Customer / guest / unrelated tenant |
|---|---|---|---|---|
| Read tenant operational workspace | Yes | Yes | Own linked staff record, assigned locations/services and own hours/time off | No |
| Create/edit/deactivate services | Yes | Yes | No | No |
| Create/edit/deactivate staff and qualifications/locations | Yes | Yes | No | No |
| Link/unlink staff to existing verified active business member | Yes | No | No | No |
| Edit opening hours, staff working hours, closures/time off | Yes | Yes | No | No |
| Read booking settings | Yes | Yes | No | No |
| Edit booking settings | Yes | No | No | No |
| Grant membership or roles | Existing Stage 0.3 invitation rules only | Existing Stage 0.3 invitation rules only | No | No |

A provider is a staff record, independently of account membership. Unlinked providers and owners who also provide services are supported. Account linking neither creates membership nor changes its role. Managers preserve an existing link by omitting `userId`; supplying that key, including null, requires owner authorization. Membership/session revocation is checked live. Suspended/inactive businesses cannot mutate operational configuration.

## RPC contracts

All public operational RPCs are authenticated-only, with fixed empty search paths and qualified references. Private helpers have no public execution grant. No direct operational INSERT/UPDATE/DELETE grants are added. Existing RLS staff/assignment/service/location reads are narrowed to authorized records.

The workspace's `serviceLocations` projection applies the same service-read **and** location-read predicates as the direct RLS policy. A staff qualification alone does not expose that service at another location in the same business; the staff member must also be assigned to that location. Owners and managers retain their tenant-wide operational read scope.

| RPC | Arguments | Result |
|---|---|---|
| `get_operational_workspace` | `business uuid` | Role-filtered JSON, parsed by `operationalWorkspaceSchema` |
| `save_operational_service` | `business uuid, service uuid nullable, definition jsonb` | Created/updated UUID |
| `save_operational_staff` | `business uuid, staff_member uuid nullable, definition jsonb` | Created/updated UUID |
| `replace_weekly_hours` | `business uuid, location uuid, staff_member uuid nullable, intervals jsonb` | Void; null staff selects opening hours |
| `save_operational_exception` | `business uuid, exception uuid nullable, definition jsonb` | Created/updated UUID |
| `remove_operational_exception` | `business uuid, exception uuid, kind text` | Void; kind `location` or `staff` |
| `save_booking_settings` | `business uuid, settings jsonb` | New policy version |

`packages/contracts/src/operations.ts` defines the strict JSON payloads and shared response contracts. Each mutation accepts only its documented fields; entity identities and business IDs cannot be moved. References must be active and in the same tenant. Every assigned service/provider pair needs a common active location. Assignment input arrays contain at most 100 unique UUIDs. Public inverse relationship arrays may grow through independently valid mutations and do not inherit that input limit.

Service prices are integer cents, 0–100,000,000; duration 1–720 minutes; preparation/cleanup buffers 0–240 minutes each, retaining the existing total-duration constraint. The dashboard converts a decimal EUR string using integer arithmetic, rejects extra fractional digits and exponent notation, and never rounds an invalid price. Records are softly deactivated; there is no service/staff deletion UI or RPC. Removing a staff location with stored working hours requires explicitly clearing those hours first.

## Locking and atomicity

Each authoritative mutation validates live caller membership, locks the active business row, then rechecks live membership and business state before touching children. Membership and publication operations retain their existing business-first locks. The coarse per-business lock serializes service, staff, assignment, schedule, exception and settings changes; no network calls occur inside SQL transactions. Child changes run under that lock. Failed validation or exclusion constraints roll back the entire statement, including prior deletions in a weekly replacement. The existing immutable tenant triggers, foreign keys and GiST exclusions remain intact.

Staff activation additionally checks retained hours against current opening-hour coverage and active locations. This closes the sequence where opening hours change while a provider is inactive. Reactivation fails atomically until the old hours are corrected. Real hosted concurrent HTTP clients and a controlled blocked mutation test exercise cross-location exclusion and membership revocation while waiting for the business lock.

An owner/manager can select an inactive provider and explicitly clear that provider's week before reactivation. Only an empty replacement is allowed for inactive staff; adding hours remains rejected. Stored assignments must still belong to the same tenant and active location. This provides a recovery path without silently deleting hours during deactivation.

## Weekly schedules

Recurring hours use Sunday=0 through Saturday=6 and minute-precision local values in `Europe/Nicosia`. Each weekly replacement addresses one location and optionally one staff member. Empty intervals mean a closed week. The editor supports closed days, multiple intervals, breaks as gaps and copying a selected day to selected weekdays.

Equal start/end is invalid. End `24:00` explicitly means midnight. End before start splits safely into `[start,24:00)` on the current weekday and `[00:00,end)` on the following weekday, wrapping Saturday to Sunday. End `00:00` does not create an empty second interval. Existing half-open GiST exclusions reject overlaps and accept adjacency; staff exclusion is keyed by staff, not by location. Opening coverage uses multiranges, which merge adjacent openings but preserve breaks. Changes to opening hours must still cover every active provider's stored hours at that location. Inactive locations/providers and missing assignments cannot receive schedules.

## Dated exceptions and DST

Closures and staff absences share strict local-input semantics but remain separate scoped tables. Their finite ordered endpoints are stored as UTC `timestamptz`; reasons stay in private operational responses and never enter the public projection. Exceptions can describe holidays, temporary closures or partial-day unavailable periods; recurrence remains weekly hours.

Both the presentation helper and authoritative SQL independently resolve Cyprus local `YYYY-MM-DDTHH:mm` values. They enumerate UTC+02:00 and UTC+03:00 candidates and round-trip each candidate through `Europe/Nicosia`. Zero matches rejects a nonexistent spring time; two matches rejects an ambiguous autumn time. An optional explicit offset (120 or 180 minutes east of UTC) must yield exactly one matching instant; a wrong offset is rejected. Editing an exception preserves its explicit offset. This is Cyprus-specific input handling, not a general timezone conversion or availability engine.

Booking defaults are 60 minutes lead, 60 days horizon, 24 hours cancellation cutoff and a 15-minute grid. The existing SQL bounds and lead-before-horizon constraint remain authoritative. The dashboard shows cutoff in hours and stores integer minutes. First save creates policy version 1; each subsequent successful settings save increments it. Availability uses these canonical lead/horizon/grid defaults when a business has no settings row and preserves every explicitly configured value. Horizons up to 365 elapsed days are searchable in windows of at most seven local dates; see [AVAILABILITY](AVAILABILITY.md). Stage0.7 snapshots these terms and implements confirmation/cancellation through the protected [booking RPCs](BOOKING.md); later settings edits preserve existing reservations.

## Interfaces and public projection

The authenticated Next dashboard exposes `services`, `staff`, `schedules`, `exceptions` and `settings`, reusing the existing profile/navigation/theme system. Greek and English labels cover loading, empty, validation, error, saving and saved states. Deactivation and exception removal require confirmation. Staff interfaces are read-only; server/database checks independently enforce that restriction. The operational UI can manage the existing locations; creating additional locations remains outside this stage's one-location onboarding UI.

The existing moderated business projection is extended with safe `services` and `staff` arrays. Eligibility requires a published active business, active service, active provider, matching service/provider qualification and a shared active assigned location. Only public IDs, names, descriptions, categories, integer prices, durations and eligible relationship IDs appear. Auth IDs, memberships, private contact information, schedules and absence reasons are excluded. Both Next and Expo use the same validated contracts and keep booking disabled. Explicit synthetic previews remain separate.

## Verification

Use `npm run db:verify` for hosted SQL, history, advisors and generated-type drift. `npm run test:operations:cloud` creates only invocation-owned `stage05-…@rantelio.invalid` users and fictional businesses, reuses invitation redemption, exercises real SDK/dashboard/public-profile/concurrency flows, and verifies ownership before cleanup. It requires the actual configured Next production server and Expo web server on ports 3000/8081. Never supply privileged hosted credentials to public pull-request jobs.

`npm run test:e2e` rebuilds web with empty public Supabase configuration and starts independent test servers. Expo receives an intentionally fictional public key with dotenv loading disabled. Mobile network tests explicitly fulfill expected requests and abort all unmatched calls to the pinned host. Existing servers are not reused. This prevents local credentials or previously embedded `NEXT_PUBLIC` values from changing test meaning. The founder-deferred Favorites assertion stays enabled. See STATUS for actual outcomes and limitations.

Official reference consulted: [Supabase database functions](https://supabase.com/docs/guides/database/functions), including execution privileges and fixed search paths.
