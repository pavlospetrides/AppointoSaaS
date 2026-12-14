# D0.2.1 evidence provenance

All pictured businesses, people, contacts and prices are invocation-owned fictional test data. Synthetic accounts/businesses were removed after checks; pre-existing table baselines were preserved. No founder business was published.

`01` shows professional registration UI before submission. Actual confirmation used a server-generated synthetic signup link: no SMTP request or delivery claim. `02`–`11` show all seven web steps, uncertain-save retry and the business hub. `12` shows management editing after a real pending publication request. `13` shows Greek/dark/narrow layout.

These are **hybrid** screenshots: Auth, cookie sessions, existing profile/hour APIs and canonical hosted operations are real. New `/api/onboarding` readiness/receipt behavior is an explicit browser fixture because permanent migration installation is unapproved. Exact backend behavior has separate **49-assertion rollback-only SQL** evidence. [Browser results](browser-results.json) list the actual28 checks.

`14`/`15` Expo-web screenshots and [native-browser-results.json](native-browser-results.json) record **7 passing checks** using the real exported Expo browser client, hosted Auth and existing profile/workspace RPCs, with only `get_onboarding_readiness` intercepted. They are browser evidence, not physical-device evidence. Metro development-server attempts were unstable; the successful run used the actual exported bundle and an ignored local static server at the same origin. No assertion or timeout was weakened.

No access/refresh tokens, generated-link hashes, passwords, traces or browser session files are retained. The small Next development indicator is tooling, not product UI.
