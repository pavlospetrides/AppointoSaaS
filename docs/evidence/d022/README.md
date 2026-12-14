# D0.2.2 evidence

All screenshots use fictional, invocation-owned development businesses. `web-*` is local Next.js; `native-browser-*` is exported Expo web. Neither is a physical device or deployment. Default browser screenshots are390px wide; dedicated Greek/dark card captures use320px. Expo's inner ScrollView means the `card-only-*` captures show the complete preview at its top scroll position, while journey card captures also show customization controls.

| Requirement | Web | Expo browser |
|---|---|---|
| Business information | [web-01-business-information.png](web-01-business-information.png) | [native-browser-01-business-information.png](native-browser-01-business-information.png) |
| Location and correction | [web-02-location-detection.png](web-02-location-detection.png) | [native-browser-02-location-detection.png](native-browser-02-location-detection.png) |
| Saved services | [web-03-services.png](web-03-services.png) | [native-browser-03-services.png](native-browser-03-services.png) |
| Solo professional | [web-04-solo.png](web-04-solo.png) | [native-browser-04-solo.png](native-browser-04-solo.png) |
| Team list | [web-05-team.png](web-05-team.png) | [native-browser-05-team.png](native-browser-05-team.png) |
| Working hours/breaks | [web-06-working-hours.png](web-06-working-hours.png) | [native-browser-06-working-hours.png](native-browser-06-working-hours.png) |
| Holiday before weekly save | [web-06b-holiday-before-weekly-save.png](web-06b-holiday-before-weekly-save.png) | [native-browser-06b-holiday-before-weekly-save.png](native-browser-06b-holiday-before-weekly-save.png) |
| Booking preferences | [web-07-booking-preferences.png](web-07-booking-preferences.png) | [native-browser-07-booking-preferences.png](native-browser-07-booking-preferences.png) |
| Readable review | [web-08-review.png](web-08-review.png) | [native-browser-08-review.png](native-browser-08-review.png) |
| Optional uploaded logo | [web-09-logo.png](web-09-logo.png) | [native-browser-09-logo.png](native-browser-09-logo.png) |
| Card/customization | [web-10-card-front.png](web-10-card-front.png), [web-11-card-back.png](web-11-card-back.png) | [native-browser-10-card-front.png](native-browser-10-card-front.png), [native-browser-11-card-back.png](native-browser-11-card-back.png) |
| Complete lanyard, drag, reduced motion | Web card journey/physics unit checks | [native-browser-card-only-complete-lanyard.png](native-browser-card-only-complete-lanyard.png), [native-browser-card-only-back-reduced-motion.png](native-browser-card-only-back-reduced-motion.png) |
| Greek/dark at320px | [web-12-card-greek-dark-reduced-motion-320.png](web-12-card-greek-dark-reduced-motion-320.png) | [native-browser-card-only-greek-dark-320.png](native-browser-card-only-greek-dark-320.png) |

`rollback-sql.json` records19 actual hosted SQL assertions, the exact reviewed checksum and post-rollback preservation. It is not a permanent migration installation. The SQL bytes were not changed after that successful verification.

`web-results.json` and `native-browser-results.json` label the actual and mocked boundaries. Auth, profile/location, D021 record/policy receipts, canonical schedule storage, media/Storage and moderation requests are actual hosted operations. Proposed preferences and batch transport are fixtures until separate migration approval. Batch fixtures forward real canonical writes; they cannot establish atomicity. GPS is simulated and Google's response is mocked. Native-browser additionally probes availability/booking against UI-produced records inside ROLLBACK, never a permanently published synthetic business.

`native-browser-card-results.json` is focused visual acceptance with real hosted Auth/profile and mocked uninstalled preferences. `*-preservation.json` confirms53 strictly unchanged tables and records only permitted anonymous marketplace quota increments. Original quota rows are preserved; shared counters are never deleted to make a snapshot match. Captured synthetic account/business/media cleanup is explicit.

The implementation report contains commands, exact SQL changes, security review, limitations and the unexecuted founder device checklist: [D022_PROFESSIONAL_ONBOARDING](../../D022_PROFESSIONAL_ONBOARDING.md).
