# Native distribution gate

PR24 reconciles PR19's valid distribution safeguards without merging its older shared-preview configuration. See `apps/mobile/eas.json`, `apps/mobile/app.config.ts`, archive exclusions and [STAGING](../STAGING.md).

Development/internal Android APK and iOS Simulator profiles support local preparation. Preview/TestFlight select staging; production selects an independent production target and store artifacts. Store builds are standalone, not development clients. Remote incrementing production build numbers are prepared; app version/identifiers, EAS project, signing credentials and memberships still need review. OTA updates remain disabled.

Offline configuration/Expo export/Doctor checks are not native compilation, signing or install acceptance. Production Expo configuration intentionally fails while targets are unprovisioned. No EAS cloud build, submission, membership or paid runner was activated.

Before authorized signed builds: approve bundle/package IDs and app version; EAS account/project/build entitlement; Apple team/provisioning/capabilities and Android upload key; platform runner/toolchain; exact permanent API origin and scoped public backend; provider-specific credentials only if providers are approved. Keep credentials out of git, public variables and archives. Verify the archive contains no local env, database dump, signing key, diagnostics or test data.

Install actual signed iOS/Android binaries independently of Expo Go. Verify cold start, permissions/HEIC, every photo editor, cancellation/timeout/lost-response recovery, replacement/deletion/restart, booking customer/manual destinations, receipt fallback, calendar/DST, offline/session refresh/account switching, deep links, Greek/English, light/dark and accessibility. Confirm persistence from authoritative backend reads. Document device/OS/build/commit and safe stage/status codes; never upload tokens, private photos or raw personal traces.
