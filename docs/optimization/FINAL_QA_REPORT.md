# Spark checkout QA

All order mutations used synthetic data in the local Auth and Firestore emulators. The storefront was built with VITE_FIREBASE_USE_EMULATORS=true for demo-chaion and tested on localhost:4173. No production orders were submitted.

| Check | Result |
|---|---|
| Vite and TypeScript | Firebase-only build passed |
| Pricing, PWA and notifications | 27 pricing, 14 PWA and 9 notification tests passed. Functions build passed. Lint had five warnings in unrelated untracked tests |
| Firestore rules | 88 passed including Spark creation, owner and role access, fee, minimum, invalid prices, multi-line totals and 20-line cart tested |
| Playwright | 25 passed, one desktop duplicate of the mobile order test skipped |
| Staff and guest lifecycle | Double-click created one order. Instructions, tracking, assignment, failed delivery and retry, paid delivery, rejection, cancellation and staff guards passed |
| Catalog and settings | Real-time stock, price change, minimum, pause, resume, delivery charge and password recovery passed |

A local browser probe changed a product price between the transaction read and commit. The stale submission wrote no order. Explicit confirmation saved exactly one order at the new price. The responsive check covered 15 widths from 320 to 1920 including landscape. All 63 pairs matched in height. Two initial cart comparisons differed by 166 pixels each (0.01%). Both cart captures were byte-identical on a repeat after settling. No style or asset changes.

Run npm run test:rules with its own disposable demo emulator. For browser tests set CHAION_URL=http://localhost:4173 explicitly before npm run test:e2e -- "e2e/[0-9]" against a seeded demo storefront. The existing browser suite otherwise defaults to the live site. Earlier browser coverage included Chromium, Chrome, Edge, Firefox and WebKit. Physical Safari, field INP and real push remain unverified.

---

## Earlier optimization record

# CHAYON release review

## Review candidate

This section supersedes the earlier release decision below. The branch is for review. Mobile targets and external acceptance remain open. See [the release report](FINAL_RELEASE_REPORT.md).

| Check | Outcome |
|---|---|
| Production Vite build, TypeScript build and functions build | PASS. SDK chunk above 500 kB triggers a size advisory. |
| Oxlint | 0 errors, 5 warnings in the original untracked full audit. All six tracked warnings resolved. |
| npm run test:pwa and test:functions | 14 and 9 passed. Includes real worker code executed with simulated clients, clicks and notifications. |
| npm run test:rules | 75 passed with each policy. Isolated port 8082 kept the primary fixture intact. Proposed deny-create policy was used only in memory. |
| Compiled createOrder handler | 27 passed against separate demo Firestore data. Also completed authenticated anonymous checkout via the HTTP Functions emulator, one recorded write, correct price and tracking. |
| npm run test:e2e | 25 passed. Desktop skips the duplicate guest write. The mobile project submits it. Desktop submission also covered by isolated lifecycle automation. |
| Additional local audit | 18 passed and four project skips. Desktop owns keyboard, tabs and WhatsApp focus. Mobile owns the drawer. 84 recorded passes and eight informational entries. |
| Extra scenarios | Passed product create, compressed upload, hidden menu item, unchanged import, price, sale availability, hours, delivery fee, minimum, pause, checkout retry protection, staff roles, assignment, delivery failure, retry, payment, cancellation, rejection, tracking, sign-out, recovery and cart restoration. |
| Failure handling | Offline checkout blocks submission and displays a reconnect alert. Missing catalog code shows the standard menu with a warning. The live checkout requires confirmed settings and products. |
| Chromium 159, Chrome 156, Edge 159 and Firefox 159 | PASS on emulator preview, including options, cap, navigation, persistence, assets and keyboard flow. |
| Playwright WebKit 27.2 | PASS local adapter. FAIL strict emulator error check. The original and candidate both report WebKit cancelling a cross-origin Firestore Listen request on reload. The candidate passed the UI assertions including restored dialog focus. WebKit selected the original JPEG once. Actual Safari remains untested. |
| Admin PWA | PASS scoped worker and manifest, simulated permissions, subscription write and removal, sound source and unread reset. Install acceptance simulated. Live delivery, actual speaker output and installed OS behavior unverified. |

The browser suite defaults to a live site. These runs set CHAION_URL to the demo preview, filtered the numbered primary specs and ran the safe supplemental cases in a separate result directory. Never aim write tests at production. Untracked live security and credential scenarios were excluded. The separate custom cart test uses a random demo product and cleans it up. The local preview, diagnostics and synthetic credentials are excluded from Git.

## Previous optimization record

**Decision** — Local review is available. Performance acceptance remains incomplete. No push, merge, remote deploy or production data change was made.

## Reproducible checks

| Check | Status | Evidence and boundary |
|---|---|---|
| Existing dependencies | PASS | npm ls --depth=0, Node 26.13.0, no manifest or lockfile changes |
| Production compilation and strict type checking | PASS | [npm run build](../../output/build-release.log) runs tsc -b then Vite. [Normal configuration build](../../output/production-check.log) uses an isolated output folder. The preview is the emulator build. |
| Functions compilation | PASS | [Legacy TypeScript package](../../output/functions-build.log). Its callable is not the current checkout path. |
| Lint | PASS | [Before](../../output/lint-before.log) and [final](../../output/lint-release.log). No new warnings, 11 existing warnings, no errors. Includes untracked tests. |
| Node suites | PASS | [19 of 19](../../output/unit-after.log) across notification API and PWA helpers, run with node --test on the individual mjs files. |
| Firestore security | PASS | [74 assertions](../../output/rules-before.log) against demo-chaion. The same rules, indexes and rule tests remain unchanged. No validation against deployed private data. |
| Customer and guest guard suite | PASS | [Baseline](../../output/e2e-before.log) 19 passed, 6 failed and one intentional desktop duplicate skipped. [Optimized](../../output/e2e-final.log) 25 passed with the same one skip. [Six additional cart reruns](../../output/last-cart.log). |
| Additional audit cases | PASS | [18 passed](../../output/extra-recheck.log), four viewport-specific skips, [84 recorded assertions](../../output/recheck/test-results/full/results.json). Browser projects were mobile-360 and desktop-1280. The untracked suite ran from an isolated output directory. |
| Staff, rider and settings workflows | PASS | [Final delivery retry, instructions, name and hours, and super-admin](../../output/lifecycle.log), [earlier lifecycle through cancellation and rejection](../../output/staff2.log), [product and settings rerun](../../output/products-final.log), [extra checks](../../output/extra.log). All use synthetic emulator data. See details below. |
| Cross-browser focused checks | PASS | [Chromium](../../output/chromium-final.log), [Chrome](../../output/chrome-final.log) and [Microsoft Edge](../../output/msedge-final.log) headless at 390 px with reduced motion. The scripts test assets, links, focus, navigation, customization, limits and persisted cart. All three browsers use Chromium. |
| Responsive sweep | PASS | [Before](../../output/check-before.log) and [after](../../output/check-after.log). Home, menu, options, cart and checkout at 320, 360, 375, 390, 412, 430, 768, 820, 1024, 1280, 1366, 1440, 1536 and 1920 px plus 844 × 390 landscape. The final sweep logged no document overflow, missing image pixels, lost drawer focus, page errors or console warnings. It checks selected controls, not every possible content length. |
| Visual preservation | PASS | [Viewer](../../output/playwright/compare.html), [review](UI_UX_REFINEMENT_REPORT.md) and [stable staff capture log](../../output/stable.log). 63 initial pairs plus 20 staff pairs with aligned demo data. Changes to small text, control spacing, wrapping and image encoding are intentional. |
| Automated accessibility | PASS | Audited home and menu, keyboard drawer, tabs, skip link, focus, field errors and native modal. No claim of full WCAG certification. |
| Mobile speed targets | FAIL | [Performance comparison](PERFORMANCE_REPORT.md). Lighthouse reports incomplete-load and IndexedDB warnings. Cold and repeat observations supplement the scores. Field INP requires real-user data. |
| Safari, WebKit, Firefox, physical devices and screen readers | NOT TESTED | Only Chromium was installed in the Playwright browser cache. Touch and viewport emulation do not cover physical device behavior. |
| Production push and installed app handoff | BLOCKED | Requires authorized delivery devices and real external actions. Tested worker scope, manifest, helpers, isolation and mocked server behavior. |
| Legacy callable integration | NOT APPLICABLE | tests/order.functions.test.mjs targets an unconfigured Functions emulator and clears orders. It was excluded. |
| Production deployment | NOT TESTED | User requested no deployment. Actual post-deploy caching, service worker rollout and regional performance remain unverified. |

## Verification notes

The tracked suite normally targets production. For this review CHAION_URL pointed at http://localhost:4173 and the application build used process-only demo values with Auth on 9099 and Firestore on 8080. The browser-only workflow used the repository's standard guest and staff screens. Order notification calls never reached a live endpoint. WhatsApp payloads were intercepted. The untracked full suite includes hardcoded remote services, live-order cases and setup that cleans its results directory. Only local-compatible tests were selected. The supported active app has guest orders and staff login, with no customer password account.

The first mobile failures matched a blocked Google popup loader. The project uses email/password and anonymous sign-in, so Auth now retains browser persistence without the popup handler. The tracked WhatsApp test attempted a second click behind the open dialog. Removed the duplicate activation without changing expected payloads. The first viewport sweep found an invalid observer margin on resize. Signed numeric margins resolved it. A separate desktop audit read cart items immediately at route change and found a race with a lazy cart module. The cart is eager again. The same audit identified the missing greeting on the contact page. Both were corrected before the 18-case rerun. The initial staff harness checked a controlled checkbox before the backend write settled. The successful rerun clicked it and asserted the actual sold-out state and reactivation in a second session.

The [preview checks](../../output/review.log) resolved all seven public and staff entry paths tested and opened mobile, desktop and staff pairs in the comparison viewer. The final desktop medians were 99 for home and menu. The final mobile medians were 77 for home and 82 for menu. All four reported 100 for accessibility, best practices and SEO. Mobile home TBT rose from 342 to 409 ms. Audits warned about the wait limit on all final runs. Check the [release log](../../output/release.log) before relying on these as production predictions. Only the release and base JSON summaries and warm-release.log feed the performance report. Earlier experiments in output are retained for diagnostics. The first warm.log incorrectly visited the same port twice and is excluded.

[Feature checklist](FEATURE_REGRESSION_CHECKLIST.md) distinguishes verified paths and omissions. [Project audit](PROJECT_AUDIT.md) records two pre-existing boundaries around price authority and live-only items on cart restoration. The live menu differs from the seeded demo, so production data parity was not assumed.

## Preview and rollback

Open [the isolated storefront](http://localhost:4173/) while the preview and emulators are running. The preview is built with demo credentials and synthetic data. Never deploy this local dist folder. The regular build reads existing project environment files. Use the [file inventory and rollback procedure](CHANGES.md) to preserve a reversible copy before switching to main. No remote rollback is needed.
