# Native workspace and booking confirmation acceptance

2026-12-23. PR24 remains draft. No merge, deployment, SQL installation or roadmap advancement. Physical iPhone acceptance remains required; browser screenshots are not device evidence.

## Native workspace

Entry: Business hub → **Open business workspace**. Primary navigation: Dashboard, Calendar, Team, More. Routes are under `/workspace/[businessId]`; authorization comes from current memberships and protected RPCs, independently of saved mode/business preferences.

| Surface | Implementation / persistence |
|---|---|
| Dashboard/calendar | Native day/week/month, date/location/professional filters and appointment details. Month composes paginated seven-day canonical queries; no wider scheduler or truncated first-page calendar. |
| Booking management | Native creation, slot review, rescheduling, cancellation, completion/no-show, contacts and history. Existing management intents, account recovery fence, actor checks, versions, idempotency and authoritative reads. Only an opaque intent marker is stored on the device. |
| Team | Native professional records, active/inactive state, services/location assignments, owner-only account association and professional photos. Failed saves retain entries. |
| Services/hours | Existing native service, profile, schedule, break, holiday/leave and booking-preference editors reused. Managers use the same validated contracts and receipt path; owner-only settings/extended-hours decisions remain protected. |
| Profile/photos/preview | Native profile/location editors, logo/cover/professional images, private saved preview and publication status/request/explicit withdrawal. Published editing remains disabled on the old installation until the reviewed SQL capability exists. |
| More | Native analytics, customer directory/history, review responses, invitations/access revocation, inbox, business switching and customer Home. Analytics describe appointment value, not collected payments; unavailable historical occupancy remains unavailable. |
| Recovery | Dashboard/More expose pending business edits; uncertain booking operations require explicit inspect/retry/settle/acknowledge. Stored operation identity survives restart and cannot cross actors/tenants. |

External-handoff inventory: `business-hub.tsx`, `business-onboarding.tsx` and `lib/native-push.tsx` previously sent ordinary management/preview/notification actions to the web dashboard. These now use native routes. The remaining `Linking.openURL` calls are explicit public-profile contact/business-website actions and OS map directions (`profile-about.tsx`, `business-profile.tsx`). Media/location HTTPS requests are backend transport, not browser navigation. The existing card DOM is a scoped interactive card, not an embedded dashboard. Platform administration remains the independent web admin console; owners see its decisions/status in the app.

## Booking confirmation

The supplied printer is adapted to the repository's components and tokens. No shadcn or animation framework was added. Web uses finite Web Animations transforms; native uses the existing native-driver transform animation and pinned `expo-haptics@58.0.8`.

Only a successful **new**, confirmed, version-1 web/mobile booking arms printing. The authorized appointment-detail read supplies business, address, reference, date/time, service, actual assigned professional and integer EUR cents. Implemented SQL locations enforce Europe/Nicosia; the receipt uses that timezone rather than the device timezone. Missing names do not produce invented professionals. Confirmation details remain in the existing appointment record and render statically on later visits.

Consumption is persisted before lazy loading; a URL flag, refresh, duplicate response, rerender, back navigation, cancellation, reschedule or manual booking cannot independently start printing. Failure to load/animate leaves the static confirmation and navigation available. The card explicitly says **Pay cash at the business**, **No payment collected**, and that it is not a financial/tax receipt. No items/quantities, taxes, tips, table numbers or payment assertions are generated.

Printing lasts 2.3 seconds. Six light pulses occur at 180/520/860/1200/1540/1880 ms, followed by one success signal on normal completion. Tear-off is optional and finite, with one stronger impact. Reduced motion/screen readers suppress native motion/haptics; unsupported devices fail quietly. Completion, blur/unmount, hidden/background state and accessibility changes cancel controls, listeners and pending feedback. Foregrounding never restarts printing. Booking submission has no dependency on the animation.

## Manual SQL gate

**Do not run `db:apply`, `db:replay`, `db push` or replay historical migrations.** Professional-photo and extended-hours objects already exist despite their missing ledger entries; history reconciliation is a separate issue.

Review and manually install these complete transaction files, in order, only when approved:

1. [onboarding-optional-description.sql](../supabase/proposals/onboarding-optional-description.sql): optional marketing description; canonical bookable-configuration requirement before initial submission.
2. [published-business-updates.sql](../supabase/proposals/published-business-updates.sql): private pending profile revisions, approved/pending photo slots, independent live-AAL2 review/audit, safe withdrawal/republication, owner/session/tenant/Storage guards, manager receipt parity while preserving per-operation owner restrictions.

Approved public profile/media remain visible and bookable until independent review accepts a replacement. Pending edits never grant publication or verification. Old photos are queued for existing cleanup only after approval/replacement or explicit removal. Admins can inspect actual photos and profile changes; stale revision decisions and membership conflicts are rejected.

The proposals have only been exercised inside rollback. After manual installation confirmation, regenerate installed types, inspect capabilities/ACLs/advisors and run authenticated published-update acceptance. Do not claim that simulated SQL identities establish actual MFA/HTTP installation acceptance. SQL checksums and final command outcomes are recorded in [the audit](PR24_PRODUCT_AUDIT.md).

## Physical iPhone checklist — all unchecked until performed

Use the approved development Supabase project and a configured HTTPS application API origin. The temporary media tunnel is development tooling; a permanent endpoint/native distribution remains a separate release gate. Record iPhone model/iOS/app build, language/theme, timestamp, results and failure evidence. Never record passwords, sessions, invitation/recovery tokens or MFA secrets.

- [ ] Register through the real delivery channel, confirm the link, log in, terminate/reopen the app, restore the session, recover a password, log out and verify private data disappears. Test expired/revoked access and offline retry.
- [ ] Switch customer → business → customer, use Home/Back, terminate/reopen, change accounts and choose between at least two businesses. Confirm no prior actor's selected business, contacts or pending inputs appear.
- [ ] Complete all seven onboarding stages; omit description/email/website/photos after SQL installation. Save, return, reload and verify authoritative values. Invalid input/network loss preserves entries and provides a useful retry.
- [ ] Dashboard and day/week/month calendars show the same committed appointments. Test month/year boundaries, DST-sensitive dates, pagination and location/professional filters.
- [ ] Create a manual appointment from real offered slots; verify customer contact visibility, exact price/duration/provider, owner detail/history and recovery after an interrupted response. Double tap/retry must not create another booking.
- [ ] Reschedule and cancel; customer and business views agree after reload. A conflict preserves the original appointment. Completion/no-show are available only when the canonical lifecycle allows them.
- [ ] Create/edit/deactivate/reactivate a professional, change services and location assignments, retain account association, save/reload and verify public availability reflects eligible assignments. Test owner/manager/staff restrictions and a foreign-business deep link.
- [ ] Create/edit services, EUR prices, duration/buffers and active state. Save/reload. Existing reservations prevent incompatible changes; failures retain entered values.
- [ ] Save opening hours, separate professional weeks, multiple breaks, leave/closures and overnight intervals. Explicit owner approval is required for extended bookable hours; managers cannot approve it. Save/back/restart must retain every professional's schedule.
- [ ] Edit an approved profile/address without withdrawing it. Public customers continue seeing approved values/slots until an independent AAL2 admin reviews the exact pending revision. Verify approval, rejection and stale-decision behavior.
- [ ] Choose JPEG/PNG/WebP/HEIC from Photos with allow/limited/deny permissions. Crop a cover; upload/replace/remove logo, cover and professional photo. Verify previews, compression, pending-review copy, reload and failure-preserved selection.
- [ ] Pending published photo replacement leaves the approved public image available. Approval swaps it; rejection retains it. Cross-business upload/delete/private-read attempts fail. Optional photo failure does not block unrelated required work.
- [ ] Open private preview, publication status, booking preferences, analytics, customer history, review responses and inbox inside the app. No ordinary management action opens Chrome/Safari or requires a desktop dashboard.
- [ ] Invite staff/manager using supported native sharing, redeem with the intended account, reject the wrong recipient, revoke access and verify immediate denial. Account association and owner privileges remain protected.
- [ ] Tap a business notification/push and open the correct native appointment; a customer notification opens customer detail. Test revoked membership before tapping.
- [ ] Make a real customer booking. Confirmation appears only after backend success, prints once for approximately 2.3 s and shows the exact reference/business/location/service/provider/time/EUR amount with cash/no-payment wording.
- [ ] Attempt failed/conflicting bookings, duplicate taps and uncertain-response retry. No false confirmation, replayed print or duplicate appointment. Refresh/back/reopen shows static saved confirmation details.
- [ ] Navigate Home/My Appointments while printing. Background/foreground during print and during tear. No remaining pulses, restarted animation, running loops or blocked navigation. Supported iPhone hardware produces six subtle pulses, one completion signal and one optional stronger tear impact.
- [ ] Enable Reduce Motion and VoiceOver before booking; enable them during printing/tear. Confirmation remains readable, navigation stays immediate and feedback stops. Also test haptics disabled/unsupported hardware.
- [ ] Exercise narrow layout, both themes, Greek/English, large text, safe areas, keyboard focus/scrolling, accessible labels/touch targets, loading/empty/error/success states and card WebView performance on the physical phone.

Device failures remain release blockers even when automated tests pass.
