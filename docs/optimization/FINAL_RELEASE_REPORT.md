# Firebase Spark review release

Baseline cfddbb685251743410eefccf31575e80b1e023f0 on chayon-performance-ui-polish. The final tree uses the original Firebase Spark and Vercel setup. No new backend, credentials, paid services, package dependencies or environment settings. No production deploy or rules publication.

The app now rechecks every unique product and store settings inside the transaction that writes the order. Firestore retries concurrent changes. The rules in this branch enforce store pause, minimum, delivery fee, totals and bounded catalog checks. The [Firestore access-call budget](https://firebase.google.com/docs/firestore/quotas) allows ten document lookups per write. To stay within both lookup and expression budgets, one covers settings and up to three cover the first three lines. A custom client can still supply incorrect later product prices. Full server enforcement of arbitrary 20-product quotes is not claimed. Production continues to use its existing rules until a separate release.

See [QA](FINAL_QA_REPORT.md), [feature coverage](FEATURE_REGRESSION_CHECKLIST.md) and [performance](PERFORMANCE_REPORT.md).

---

## Earlier optimization record

# CHAYON review branch

The branch is ready for review. Mobile performance remains below acceptance. No merge, manual deployment or production Firebase change is part of this review.

| Metric | Original | Prior | Candidate | Goal |
|---|---:|---:|---:|---:|
| Initial demo JS, kB | 1055.78 | 359.41 | 360.44 | Keep startup small |
| Home transfer, kB | 797.43 | 600.07 | 420.81 | Reduce |
| Mobile home score | 78 | 77 | 87 | ≥95 |
| Mobile menu score | 76 | 82 | 75 | ≥95 |
| Mobile empty cart / checkout | — | — | 90 / 77 | ≥95 |
| Desktop home / menu | 98 / 99 | 99 / 99 | 100 / 99 | ≥98 |
| Mobile home LCP, ms | 4104 | 4088 | 3075 | <2500 |
| Mobile menu LCP, ms | 4926 | 4502 | 4667 | <2500 |
| Mobile home blocking, ms | 342 | 409 | 312 | <200 |
| Mobile menu blocking, ms | 282 | 177 | 318 | <200 |

[Performance data](PERFORMANCE_REPORT.md) includes cold and warm probes, trace findings, transfer sizes and measurement limitations. Eleven of 22 runs had load warnings. The verbose menu trace identified the emulator listener. Automated accessibility, best practices and SEO scored 100. No physical Safari or field INP measurements.

[QA](FINAL_QA_REPORT.md) and [feature inventory](FEATURE_REGRESSION_CHECKLIST.md) record 107 passes, zero failures, four blocked and one untested among the original 112 checks. Separate WebKit emulator error assertion failed on navigation despite the focus fix. [Visual results](UI_UX_REFINEMENT_REPORT.md) cover 63 new pairs in addition to the retained originals.

## Pricing cutover requires separate approval

The current default uses the Spark-compatible direct order path. The browser now verifies fresh server values, rejects stale quotes and checks configured hours. Active rules still do not recalculate every line. A modified client can bypass browser checks. Do not represent authoritative pricing as live.

1. Review backend billing, supported Node runtime, region and existing callable consumers. Test with a populated active catalog and complete settings/store document. Verify the required keys for ordering status, valid opening and closing times, minimum order and delivery charge. Run npm run functions:build and node tests/order.functions.test.mjs with a local Firestore emulator on 8080. The handler test uses a distinct demo project.
2. With separate authorization, configure the functions source and deploy only createOrder in asia-south1. Keep the existing unrelated callables out of the change. The handler requires a Firebase identity including anonymous guests, request key, customer details, items, expectedPrices and expectedTotal. It re-reads product documents and settings in a transaction, validates the quote, enforces limits and writes the original order shape. Do not grant browser write access to rateLimits or orderRequests.
3. Set VITE_USE_TRUSTED_CHECKOUT=true only for a coordinated frontend release with this backend available. Verify anonymous ownership, retries, tracking, COD, admin updates and notification handling. There is no automatic fallback on callable failure. Old clients require a reload.
4. Under the same coordinated approval, replace only the orders create condition in firestore.rules with `allow create: if false;`. Keep all reads and staff transitions intact. This restriction is essential to prevent bypass. Test the proposed policy with TEST_TRUSTED_CHECKOUT=true and npm run test:rules before publishing it. After actual source cutover, update the default test expectations for direct writes. The checked-in firebase.json intentionally remains unchanged.
5. Keep the callable and locked policy together on rollback. Prefer returning to a known working callable-compatible build. Reopening direct writes would restore the known pricing exposure and requires explicit review.

## Release controls

The target is [chayon-performance-ui-polish](https://github.com/Yasirkhanff4/CHAI-ON/tree/chayon-performance-ui-polish) based on main at a2a015c. No Actions workflows were found. The main commit carried a successful Vercel check. The tracked configuration has no branch promotion command. Private Vercel branch settings were unavailable. Keep emulator flags and synthetic fixtures out of Vercel. Original local admin notes, additional audit sources, credentials and output remain outside the commit. Use the verified remote SHA and checks in the handoff for publication status.
