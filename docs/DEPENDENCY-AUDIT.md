# Dependency audit — PR #1 pre-merge review

Reviewed 2026-11-30 on `feat/rantelio-stage-0.1`, using Node 24.22.3 / npm 11.19.1 and the committed lockfile. No dependency versions or overrides changed in this focused fix.

`npm audit --json`: **22 moderate, 0 low/high/critical**. `npm audit --omit=dev --json`: **20 moderate, 0 low/high/critical**. These are affected package nodes, not 22 independent vulnerabilities: there are two underlying advisories. Neither audit exits successfully.

| Classification | Affected packages | Assessment |
|---|---|---|
| Production-installed Expo/build tooling (3) | `expo`, `@expo/fingerprint`, `minimatch` | Expo is an application dependency; its fingerprint utility consumes minimatch for build-time filesystem patterns. Do not label the complete Expo chain development-only. |
| Testing/coverage tooling also retained in the production installation graph (17) | `@jest/core`, `@jest/expect`, `@jest/globals`, `@jest/reporters`, `@jest/transform`, `babel-jest`, `babel-plugin-istanbul`, `glob`, `jest`, `jest-circus`, `jest-cli`, `jest-config`, `jest-resolve-dependencies`, `jest-runner`, `jest-runtime`, `jest-snapshot`, `test-exclude` | Direct Jest/testing dependencies are declared for development. However, Expo Router's optional React Native Testing Library peer and its Jest peer retain these nodes in npm's production graph. A production-only audit therefore still flags them. |
| Development-only installation paths (2) | `jest-expo`, `jest-watch-typeahead` | Absent from the production-only advisory report; native test preset and interactive test tooling. |

The application does not directly import these glob/fingerprint/testing utilities or accept customer-supplied filesystem glob patterns. Their observed use is build/test tooling; this limits exposure but does not establish that production installations or shipped artifacts are vulnerability-free.

## Advisories and compatible fixes

- [Minimatch pattern amplification, GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249): affected majors 7–10, fixed in 11.0.1. Installed affected versions are 9.0.9 and 10.2.6. Registry review found no patched version in those major lines; fingerprint/glob/test-exclude constrain older major ranges. The unrelated existing TypeScript tooling copy at 11.0.9 is outside this advisory.
- [Glob cancellation bypass, GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4): test-exclude uses glob 10.5.0; the upstream advisory identifies 14.0.2 as fixed. Upgrading across these major ranges is not a routine compatible patch. Glob 7.2.3 is outside this advisory; other installed glob copies still propagate the minimatch finding.

`npm audit fix --dry-run --ignore-scripts --json` proposed dependency churn but still reported **22 moderate** findings. Registry metadata for the candidate babel-plugin-istanbul 8.0.2 still uses test-exclude ^7.0.1; it does not fix these advisories. No advisory-removing compatible fix was identified. Rejected npm's suggested Expo 52/Jest 29 downgrade and out-of-range minimatch/glob overrides. No `--force` used.

Follow-up: adopt upstream compatible patched dependency ranges when available, rerun both audits and the native/build/browser suites, and reassess production graph/artifact exposure before the later security/release gate. Raw audit reports, dry-run output and dependency paths are stored locally under ignored `.tools/pre-merge-*` files.
