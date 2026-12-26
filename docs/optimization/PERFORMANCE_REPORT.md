# Production performance comparison

## Review branch measurements

Base is the original version, release is the previous optimization and rc is this review. The first two stages use the retained three-run samples. The review uses five fresh Chromium 159.0.8154.6 sessions per home and menu configuration, and one empty-state sample each for cart and checkout. All use Lighthouse 13.6.0, Vite production previews and demo data. Mobile uses 412 × 823, DPR 1.75, 4× CPU, 150 ms simulated RTT and 1,638.4 kbps. Desktop uses the Lighthouse desktop preset. The review uses 12 seconds for the load ceiling and 500 ms quiet thresholds, versus 6.5 seconds previously. Browser profiles now start fresh to isolate IndexedDB. These methodological changes and machine load limit comparisons.

Medians below use milliseconds, decimal transfer kB and unitless CLS. Main is main-thread work. The four LCP phase timings come from observed trace events and cannot be summed to the simulated Lighthouse LCP. Dashes indicate missing data. [Per-run evidence](measurements.json) includes every score, including outliers.

| Stage | Page | Mode | Runs | score | a11y | bp | seo | FCP | LCP | TBT | CLS | main | total | requests | script | font | image | stylesheet | timeToFirstByte | resourceLoadDelay | resourceLoadDuration | elementRenderDelay | Timeouts |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | home | mobile | 3 | 78 | 96 | 96 | 100 | 766.2 | 4103.6 | 342.0 | 0.01664 | 1902.5 | 797.43 | 15 | 306.86 | 96.11 | 372.5 | 12.81 | – | – | – | – | – |
| base | home | desktop | 3 | 98 | 95 | 100 | 100 | 211.3 | 1056.9 | 9.4 | 0.01054 | 468.8 | 1007.04 | 15 | 306.86 | 96.11 | 582.11 | 12.81 | – | – | – | – | – |
| base | menu | mobile | 3 | 76 | 97 | 96 | 100 | 762.5 | 4925.5 | 282.2 | 0.03167 | 1696.7 | 741.64 | 14 | 306.86 | 96.11 | 316.7 | 12.81 | – | – | – | – | – |
| base | menu | desktop | 3 | 99 | 97 | 100 | 100 | 213.4 | 957.1 | 0 | 0.00155 | 347.2 | 741.64 | 13 | 306.86 | 96.11 | 316.7 | 12.81 | – | – | – | – | – |
| release | home | mobile | 3 | 77 | 100 | 100 | 100 | 765.1 | 4087.5 | 408.9 | 8e-05 | 1741.7 | 600.07 | 19 | 282.95 | 96.11 | 198.47 | 13.02 | – | – | – | – | – |
| release | home | desktop | 3 | 99 | 100 | 100 | 100 | 216.0 | 952.5 | 0 | 0.00041 | 383.8 | 622.96 | 20 | 282.95 | 96.11 | 221.36 | 13.02 | – | – | – | – | – |
| release | menu | mobile | 3 | 82 | 100 | 100 | 100 | 763.2 | 4502.3 | 177 | 0.00065 | 1425.4 | 544.28 | 18 | 282.95 | 96.11 | 142.68 | 13.02 | – | – | – | – | – |
| release | menu | desktop | 3 | 99 | 100 | 100 | 100 | 214.8 | 987.5 | 0 | 0.00061 | 361.4 | 544.28 | 18 | 282.95 | 96.11 | 142.68 | 13.02 | – | – | – | – | – |
| rc | home | mobile | 5 | 87 | 100 | 100 | 100 | 768.3 | 3074.6 | 312.2 | 0 | 1509.8 | 420.81 | 14 | 111.98 | 96.11 | 198.47 | 13.02 | 187.3 | 43.2 | 41.6 | 304.7 | 0 |
| rc | home | desktop | 5 | 100 | 100 | 100 | 100 | 223.6 | 703.7 | 5 | 0.00041 | 392.5 | 443.69 | 15 | 111.98 | 96.11 | 221.36 | 13.02 | 193.9 | 76.1 | 26.4 | 358.1 | 0 |
| rc | menu | mobile | 5 | 75 | 100 | 100 | 100 | 771.4 | 4667.1 | 318.0 | 0.00015 | 1907.3 | 544.45 | 18 | 283.09 | 96.11 | 142.68 | 13.02 | 189.4 | 57.2 | 36.4 | 777.1 | 4 |
| rc | menu | desktop | 5 | 99 | 100 | 100 | 100 | 219.6 | 1021.6 | 17.9 | 0.00039 | 627.7 | 544.45 | 18 | 283.09 | 96.11 | 142.68 | 13.02 | 189.8 | 60.2 | 31.3 | 1056.1 | 5 |
| rc | cart | mobile | 1 | 90 | 100 | 100 | 100 | 763.7 | 763.7 | 407.7 | 0 | 1692.8 | 390.41 | 14 | 283.09 | 71.52 | 13.23 | 13.02 | – | – | – | – | 1 |
| rc | checkout | mobile | 1 | 77 | 100 | 100 | 100 | 774.2 | 3732.2 | 488.4 | 0.0003 | 1892.9 | 402.4 | 18 | 295.08 | 71.52 | 13.23 | 13.02 | – | – | – | – | 1 |

### Findings

The measured demo script graph was 360.39 kB minified, versus 359.41 previously and 1,055.78 originally. The normal build uses a 348.20 kB entry plus two small shared chunks. CSS is 73.96 kB before compression and 12.75 kB gzip. Both routes request one high-priority responsive Doodh Patti photo in the seeded catalog. Home uses the hero and menu uses the first card. The menu preload assumes the bundled lead image. A future change in the lead product may leave an unused preload.

Home skips the 567.5 kB Firebase config and SDK chunk until the preview approaches the viewport, unless a saved cart needs verification. Scrolling or navigating starts shared subscriptions. The first home render still needs the SPA entry, styles and fonts. The menu must initialize Firestore and wait for the active-product snapshot. In the first menu run Lighthouse found about 114 kB unused in the SDK chunk and 51 kB in the app entry. The menu image finished at 286 ms, with another 766 ms before its observed paint. The remaining delay is predominantly rendering and data readiness. The next experiment should compare server-rendered public catalog markup with live revalidation and a separate staff/auth bundle. Avoid trusting cached prices.

Verbose Lighthouse output identified a single outstanding Firestore Listen/channel request at the cutoff. It persisted even in the 15-second pilot. Fresh sessions removed IndexedDB warnings. Results marked with timeouts can be incomplete. No listeners were interrupted for scoring. Mobile home scores were 92, 87, 89, 69 and 86. Mobile menu scores were 78, 78, 75, 55 and 74. No outliers were removed.

The empty cart and empty checkout LCP elements were their introductory paragraphs. The benchmark preceded a pointer-focus correction and offline message refinement. The final demo entry increased by 0.05 kB to a 360.44 kB graph. The later CDP profile measured 337 of 1,056 entry functions reached on home, versus 403 of 1,095 on menu and 1,178 of 3,365 SDK functions. This counts executed functions, not bytes. The longest menu interaction event observed in a 4× CPU sample was 128 ms. It is not field INP.

### Separate cold and warm browser probe

One Chromium navigation and reload per route at 390 px, 4× CPU, 100 ms latency and 200 kB/s download. Results vary with local load. The React hook counted commits, including updates after adding an item.

| Page | Previous cold FCP / LCP | Review cold FCP / LCP | Previous warm FCP / LCP | Review warm FCP / LCP |
|---|---|---|---|---|
| Home | 3180 / 3180 | 2492 / 2492 | 908 / 908 | 656 / 656 |
| Menu | 2760 / 6144 | 2556 / 4900 | 652 / 1948 | 796 / 1728 |

Home dropped from two initial commits to one. Menu stayed at two, with cumulative commits after adding dropping from four to three. The independent menu probe improved while the Lighthouse median regressed. No field INP data was available. Raw reports, traces, CPU profiles and cache logs stay in the ignored output folder.

## Previous optimization record

## How to read the numbers

Lighthouse 13.6.0 in headless Chromium, local Vite production previews with demo Auth and Firestore, npm lockfile dependencies and the launch catalog. Three sequential runs per version, route and preset. Each cell is a median, so component medians may not sum to the total. Positive change means improvement. Targets apply to scores and lab vitals. For byte, CPU and request diagnostics PASS means no increase. Decimal kB. This comparison is for the lab, not the live Vercel domain.

The pre-edit baseline was captured first. For the paired rerun, the original application sources were built a second time from a2a015c in an isolated directory on port 4174, without the local environment files or untracked tests. The resulting entry is 1,053.01 kB compared with 1,055.78 kB in the first baseline. Port 4173 serves the final demo build. Both paired builds used the same emulator overrides. Page-load wait was capped at 6.5 seconds, with 500 ms quiet thresholds. Lighthouse flagged the time limit on 11 of 12 base runs and all 12 release runs. IndexedDB warnings also appeared. Each run returned scores and resource summaries. Treat small differences as inconclusive. The live Firestore listener stays connected. Results may be incomplete. These are estimates. See the [baseline and interim run log](../../output/paired.log), [release run log](../../output/release.log), [audit script](../../output/release.mjs) and per-run JSON summaries in [output](../../output/). The earlier exploratory before/after files used a 12-second wait and overlapped other tests. They do not supply the medians below.

## Home on mobile

Base scores [79](../../output/base-home-mobile1.json), [78](../../output/base-home-mobile2.json), [76](../../output/base-home-mobile3.json). Release scores [73](../../output/release-home-mobile1.json), [80](../../output/release-home-mobile2.json), [77](../../output/release-home-mobile3.json).

| Metric | Before | After | Improvement | Status |
|---|---:|---:|---:|---|
| Performance | 78 | 77 | -1 | FAIL |
| Accessibility | 96 | 100 | +4 | PASS |
| Best Practices | 96 | 100 | +4 | PASS |
| SEO | 100 | 100 | 0 | PASS |
| FCP (ms) | 766 | 765 | +1 | PASS |
| LCP (ms) | 4104 | 4088 | +16 | FAIL |
| CLS | 0.01664 | 0.00008 | +0.01656 | PASS |
| TBT (ms) | 342 | 409 | -67 | FAIL |
| Main thread (ms) | 1902 | 1742 | +161 | PASS |
| JS transfer (kB) | 306.86 | 282.95 | +23.91 | PASS |
| CSS transfer (kB) | 12.81 | 13.02 | -0.21 | FAIL |
| Image transfer (kB) | 372.50 | 198.47 | +174.02 | PASS |
| Font transfer (kB) | 96.11 | 96.11 | 0 | PASS |
| Total transfer (kB) | 797.43 | 600.07 | +197.36 | PASS |
| Requests | 15 | 19 | -4 | FAIL |
| Field INP | — | — | No real-user dataset | NOT TESTED |

## Home on desktop

Base scores [98](../../output/base-home-desktop1.json), [98](../../output/base-home-desktop2.json), [98](../../output/base-home-desktop3.json). Release scores [99](../../output/release-home-desktop1.json), [99](../../output/release-home-desktop2.json), [99](../../output/release-home-desktop3.json).

| Metric | Before | After | Improvement | Status |
|---|---:|---:|---:|---|
| Performance | 98 | 99 | +1 | PASS |
| Accessibility | 95 | 100 | +5 | PASS |
| Best Practices | 100 | 100 | 0 | PASS |
| SEO | 100 | 100 | 0 | PASS |
| FCP (ms) | 211 | 216 | -5 | PASS |
| LCP (ms) | 1057 | 952 | +104 | PASS |
| CLS | 0.01054 | 0.00041 | +0.01013 | PASS |
| TBT (ms) | 9 | 0 | +9 | PASS |
| Main thread (ms) | 469 | 384 | +85 | PASS |
| JS transfer (kB) | 306.86 | 282.95 | +23.91 | PASS |
| CSS transfer (kB) | 12.81 | 13.02 | -0.21 | FAIL |
| Image transfer (kB) | 582.11 | 221.36 | +360.75 | PASS |
| Font transfer (kB) | 96.11 | 96.11 | 0 | PASS |
| Total transfer (kB) | 1007.04 | 622.96 | +384.09 | PASS |
| Requests | 15 | 20 | -5 | FAIL |
| Field INP | — | — | No real-user dataset | NOT TESTED |

## Menu on mobile

Base scores [80](../../output/base-menu-mobile1.json), [75](../../output/base-menu-mobile2.json), [76](../../output/base-menu-mobile3.json). Release scores [82](../../output/release-menu-mobile1.json), [82](../../output/release-menu-mobile2.json), [82](../../output/release-menu-mobile3.json).

| Metric | Before | After | Improvement | Status |
|---|---:|---:|---:|---|
| Performance | 76 | 82 | +6 | FAIL |
| Accessibility | 97 | 100 | +3 | PASS |
| Best Practices | 96 | 100 | +4 | PASS |
| SEO | 100 | 100 | 0 | PASS |
| FCP (ms) | 762 | 763 | -1 | PASS |
| LCP (ms) | 4926 | 4502 | +423 | FAIL |
| CLS | 0.03167 | 0.00065 | +0.03101 | PASS |
| TBT (ms) | 282 | 177 | +105 | PASS |
| Main thread (ms) | 1697 | 1425 | +271 | PASS |
| JS transfer (kB) | 306.86 | 282.95 | +23.91 | PASS |
| CSS transfer (kB) | 12.81 | 13.02 | -0.21 | FAIL |
| Image transfer (kB) | 316.70 | 142.68 | +174.02 | PASS |
| Font transfer (kB) | 96.11 | 96.11 | 0 | PASS |
| Total transfer (kB) | 741.64 | 544.28 | +197.36 | PASS |
| Requests | 14 | 18 | -4 | FAIL |
| Field INP | — | — | No real-user dataset | NOT TESTED |

## Menu on desktop

Base scores [99](../../output/base-menu-desktop1.json), [99](../../output/base-menu-desktop2.json), [99](../../output/base-menu-desktop3.json). Release scores [99](../../output/release-menu-desktop1.json), [99](../../output/release-menu-desktop2.json), [99](../../output/release-menu-desktop3.json).

| Metric | Before | After | Improvement | Status |
|---|---:|---:|---:|---|
| Performance | 99 | 99 | 0 | PASS |
| Accessibility | 97 | 100 | +3 | PASS |
| Best Practices | 100 | 100 | 0 | PASS |
| SEO | 100 | 100 | 0 | PASS |
| FCP (ms) | 213 | 215 | -1 | PASS |
| LCP (ms) | 957 | 987 | -30 | PASS |
| CLS | 0.00155 | 0.00061 | +0.00094 | PASS |
| TBT (ms) | 0 | 0 | 0 | PASS |
| Main thread (ms) | 347 | 361 | -14 | FAIL |
| JS transfer (kB) | 306.86 | 282.95 | +23.91 | PASS |
| CSS transfer (kB) | 12.81 | 13.02 | -0.21 | FAIL |
| Image transfer (kB) | 316.70 | 142.68 | +174.02 | PASS |
| Font transfer (kB) | 96.11 | 96.11 | 0 | PASS |
| Total transfer (kB) | 741.64 | 544.28 | +197.36 | PASS |
| Requests | 13 | 18 | -5 | FAIL |
| Field INP | — | — | No real-user dataset | NOT TESTED |

## What changed

Mobile home transfer fell by 24.7% and menu transfer fell by 26.6%. Mobile menu LCP improved by about 423 ms. The homepage mobile performance median declined one point, with TBT up 67 ms. Its LCP barely changed. All three final home TBT values exceeded the 200 ms target. The menu is faster in these lab runs, but neither mobile route meets the requested LCP or performance threshold. On desktop the home improved and menu LCP rose about 30 ms. No real-user or production latency conclusion follows from these tests.

The largest remaining executable dependency is Firebase. The public menu needs fresh settings and stock, so the SDK starts after the shell renders instead of waiting for a scroll or click. Further work should profile real mobile interaction traces and the live listener timeline before changing how prices or stock reach the page. Server-rendering public data or adding a new endpoint would require a separate freshness and deployment review. No such architectural change is included.

## Build and interaction costs

The base rows come from alternating baseline and intermediate builds. A desktop ordering check exposed a delay between URL change and cart contents rendering. The cart now loads eagerly. All release rows use a fresh three-run series with the same settings and the final code. The extra cart code adds roughly 3 kB gzip to the entry.

The [original build](../../output/build-before.log) delivered a single 1,055.78 kB JS file (310.06 kB gzip). The [final build](../../output/build-release.log) requires 347.12 kB entry plus 8.91 and 3.38 kB static imports, or 359.41 kB (111.51 kB gzip) before dynamic imports. This reduces the initial JS graph by 66.0%. Firebase still downloads for live products and settings after the shell mounts. Its shared 567.39 kB chunk (170.12 kB gzip) exceeds the Vite advisory threshold. The complete network JS reduction is smaller than the entry reduction. Splitting increases requests. CSS grew from 73.66 to 73.96 kB (12.61 to 12.75 kB gzip). Inter and Barlow Condensed keep the four existing weights and their original language coverage.

The hero uses the same Doodh Patti crop with 21.5, 44.2 or 60.6 kB AVIF variants. The 160 px cart versions are 4.5 and 10.2 kB. Karak Chai tops out at 105 kB, retained for image quality. The logo is unchanged at 13 kB. The header artwork and product card image share a URL when they need the same resolution. No public caching was added to HTML, Firestore, PWA update files or authenticated content.

React commit counters used the browser's DevTools hook on the production build, without a profiling build. They count commits, not per-component durations. There is no claim of a field INP score or a full React Profiler trace. The [viewport log](../../output/check-after.log) reports click-to-article times on a warm SPA, including Playwright overhead. The [baseline](../../output/check-before.log) included waits for the animated CTA. These are not INP measurements.

## Cold and warm navigation

The observed cold FCP was 1,104 ms earlier on home and 1,180 ms earlier on the menu. Repeat home LCP improved 248 ms, while repeat menu LCP rose 216 ms. One observation per cell cannot establish a repeatable gain or loss.

One fresh browser context per route and version followed by a repeat visit with cache. CDP used a 390 × 844 viewport, 100 ms latency, 200 kB/s down, 100 kB/s up and 4× CPU slowdown. Timings are observed milliseconds, not the simulated Lighthouse model. Bytes count resource timing transfers excluding the main document and resources that hide their timing. Port 4174 is baseline. Port 4173 is final. See [script](../../output/warm.mjs).

```
4174 / cold { commits: 3, lcp: 3940, fcp: 3768, bytes: 595567 }
4174 / warm { commits: 3, lcp: 1088, fcp: 936, bytes: 2700 }
4173 / cold { commits: 2, lcp: 2664, fcp: 2664, bytes: 482301 }
4173 / warm { commits: 2, lcp: 840, fcp: 840, bytes: 4200 }
4174 /menu cold { commits: 3, lcp: 5608, fcp: 3316, bytes: 732168 }
after add 5
4174 /menu warm { commits: 3, lcp: 1344, fcp: 628, bytes: 3000 }
after add 5
4173 /menu cold { commits: 2, lcp: 4876, fcp: 2136, bytes: 477347 }
after add 4
4173 /menu warm { commits: 2, lcp: 1560, fcp: 608, bytes: 4500 }
after add 4

```
