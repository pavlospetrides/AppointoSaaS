# Booking confirmation printer - 2026-12-27

Local follow-up to draft PR [#24](https://github.com/pavlospetrides/AppointoSaaS/pull/24), head `b8e0ed7`, branch `fix/onboarding-saves-redesign`. Inspected PR metadata, changed-file list and the previous printer patch, current confirmation/booking gates, and existing uncommitted calendar work. The calendar changes and their evidence are preserved. No commit, push, migration, hosted mutation, merge, deployment or stage advancement.

## Design and data

The supplied `Pasted text.txt` contains the authoritative receipt-printer.tsx source. Neither referenced screenshot was attached in the accessible directory, so screenshot-to-reference acceptance remains pending. Comparison below is against that supplied component's dimensions, materials and palette, not a claimed pixel match with an unavailable image.

- Restored the original green housing stops (#2f6b52 / #1d4a38 / #143427), 30px corners, inset 74px dark display, cream 50px action, recessed slot, highlights and layered shadows. Original 340px maximum width and 39px paper insets follow the available container width.
- Thermal paper uses #f3eee2 / #fffdf8 / #f7f3e8, monospace 12px/19px text, dashed rules, serrated edges and the reference's deterministic decorative barcode bars. Barcode is hidden from assistive technology and is not a scanner integration.
- Both clients print the authoritative `CustomerAppointment`: business, location, assigned professional, service, Cyprus appointment date/time, EUR price and reference. No restaurant items, tips, tax, fabricated paid status or new payment flow. The existing contract supports payment at venue, not a payment completion record; existing truthful cash/no-payment-collected copy is retained.
- Web uses a scoped CSS module and finite Web Animations API feed; native uses React Native Views/Text/Animated/PanResponder and existing react-native-svg. No dependency added, WebView or screenshot-based native implementation.
- Pull down past 74px or use the cream button. Tearing is one-way presentation; details remain readable. Components accept no booking mutation callback or booking transport. Existing actor-scoped one-time print consumption remains intact.

## Lifecycle and resilience

Feed starts without an artificial delay and completes in 2300ms with line-feed pauses. A 3100ms watchdog exposes static confirmation if animation/settings fail or never complete. Native paper remains readable while accessibility settings resolve. Web visibility/blur/unmount and native AppState/navigation blur/unmount cancel the animation, watchdog and queued feedback; accessibility changes terminate active motion. No repeat/infinite animation. Reduced motion is immediate; native screen readers also skip motion/haptics. A late async tear-haptic response checks navigation generation, current accessibility settings and foreground state. Decorative native SVGs use aria-hidden rather than an invalid DOM accessible attribute.

Suspense and import fallbacks retain static confirmation; error boundaries cover printer render/effect failures. Animation failure cannot undo, repeat or cancel the already confirmed booking.

## Rendered evidence and review

All captures use deterministic API-response fixtures through the real application booking/confirmation path. They prove mapping of persisted-response-shaped data, not a hosted booking write or physical-device result.

- Desktop web (local artifact excluded from GitHub)
- Narrow web (local artifact excluded from GitHub)
- Greek/dark web at 320px (local artifact excluded from GitHub)
- React Native component rendered via React Native Web (local artifact excluded from GitHub), narrow width with a taller capture viewport to show the entire printer without the navigation header obscuring it.

Viewed the captures and compared housing, display, slot, shadows, paper, typography and barcode against the supplied source. The visual pass found and fixed an inherited appointment-article grid rule that stretched receipt spacing, plus an SVG background stacking issue that hid the native-web barcode. Unrelated calendar CSS remains untouched. Booking fields replace the restaurant totals and tip controls; long UUID references and localized dates wrap within the paper instead of being clipped. Narrow containers necessarily produce longer receipts.

No local Android SDK/emulator or connected Expo device target was available. The screenshot tool reported that a device target/tunnel was required. No billed cloud simulator was started. Actual iOS/Android screenshots, native gesture/VoiceOver/font-scaling/haptic appearance and physical iPhone acceptance remain pending. The native-web capture is explicitly not native-device evidence.

## Verification

- `npx playwright test customer-booking-web customer-booking-mobile --reporter=list`: 15/15 passed before adding the render-error case; includes recovery, reschedule, one-time print consumption and existing booking protections.
- Final focused browser run with `--grep 'receipt design|Expo explicitly'`: 7/7 passed, including normal pull-to-tear, reduced-motion button, unavailable/stalled animation, focus loss, render/effect failure and native-web confirmation/tear. Exactly one create operation remains after tearing a fresh booking.
- Native receipt + customer-booking tests: 21/21 passed (9 receipt cases, 12 booking cases). Cover background cleanup, success feedback, reduced motion, screen reader, timing failure, watchdog fallback, downward pull, background while accessibility resolution is pending, and render-error boundary fallback.
- Shared confirmation/print-gate tests: 6/6 passed. Persisted values, Cyprus time, EUR, finite feedback cancellation, actor-scoped one-time replay protection.
- Affected-file ESLint, web/mobile typechecks and tools TypeScript passed.
- Web production build passed through Playwright startup. `npm run build:mobile` exported Android/iOS Hermes bundles and web successfully; this is bundling evidence, not an installed app test.
- `npm run test:auth:exposure`: passed across 247 public artifacts. `git diff --check` passed.

Skills consulted: design-taste-frontend for screenshot critique. Its marketing-page direction rules do not apply to this app screen; the supplied physical printer design takes precedence. Current React Native docs were consulted via Context7. No release-readiness, whole-repository final-suite or physical-device acceptance claim.
