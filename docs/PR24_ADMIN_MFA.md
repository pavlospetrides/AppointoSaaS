# PR24 admin MFA rendering fix

Supabase auth-js 2.120.0 prefixes the raw SVG with `data:image/svg+xml;utf-8,`. The SVG includes an XML declaration, SVGo comment and trailing newline. Passing it unchanged to Next Image throws the trailing-control-character error. The enrollment response parser now normalizes the SVG payload to a percent-encoded data URI once, before rendering; raw, escaped and base64 SVG forms have regression coverage. SVG remains an image, never inline HTML; no remote QR service or image configuration changes are involved.

Interrupted enrollment still removes only the current user's unverified TOTP factors before creating a replacement. A cleanup error now stops enrollment. Verified factors, authorization, origin/actor checks, rate limits and AAL2 gates remain intact.

Validation (2026-12-22):

- `npx vitest run scripts/mfa-qr.test.ts scripts/admin-insights.test.ts`: 11 passed; original normalization reproduced the Next Image exception before the fix.
- Web lint/typecheck, tools TypeScript check and ESLint for both new scripts passed.
- `npm run build:web` and `git diff --check` passed.
- `node scripts/admin-mfa-browser.ts`: real browser login and enrollment against pinned development project `pdraombytacqqseueuvf`; actual SVG image decoded, interrupted enrollment replaced the unverified factor, malformed/incorrect codes were denied, a valid six-digit TOTP granted AAL2, dashboard access survived reload, and replacement of a verified factor was denied. AAL1 privileged reads remained forbidden. No browser runtime errors. Invocation-owned synthetic Auth account and admin membership removed in cleanup.

No migrations, real-user MFA changes, merge, deployment or stage/progress change. Changes prepared on the existing PR24 branch; publishing is subject to the repository's explicit push authorization rule.
