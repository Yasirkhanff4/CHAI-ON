# Worker change verification

| Area | Current evidence |
|---|---|
| Storefront and menu | Browser navigation, reload, catalog fallback, visibility and live stock changes passed |
| Cart | Options, quantity, persistence, clearing, populated renders and offline state passed |
| Checkout | Browser guest creation, double click, changed prices, minimum, hours, charge, duplicate and owner checks passed across browser and backend tests |
| Staff | Search, filters, image upload, hidden product, unchanged import preview, price, availability, settings, pause and resume passed |
| Fulfillment | Tracking, assignment, delivery failure and retry, payment, rejection, cancellation and role checks exercised with synthetic data |
| Admin PWA | Manifest, service worker registration and automated notification tests passed |
| Pending | Physical iOS, real push, production identity, IAM and capacity require separate verification |

Prior checklist counts below refer to the earlier release only. [New test details](FINAL_QA_REPORT.md).

---

## Historical record before Worker integration

# Functional regression checklist

112 grouped functional checks. 107 PASS, 0 FAIL, 4 BLOCKED, 1 NOT TESTED. Previous totals were 104, 0, 3 and 5. These are capability checks, not a count of test cases. A PASS applies only to the scope named. Baseline FAIL on WhatsApp was a test fixture issue. Initial mobile page checks also logged a blocked popup-loader request, tracked separately in the QA report. Unchanged rules were tested against an isolated emulator.

The third status column is the current review. Historical evidence links are local-only. See [final QA](FINAL_QA_REPORT.md) for reruns and additional checks including the separate WebKit emulator error. A successful browser sound check covers oscillator activation and badge clearing. Speaker audibility is outside this test.

[Logs](../../output/) · [Captures](../../output/playwright/compare.html) · [Tracked Playwright results](../../output/e2e-final.log) · [Rules](../../output/rules-before.log) · [Unit tests](../../output/unit-after.log)

| Feature | Baseline | Previous | Status | Evidence |
|---|---|---|---|---|
| Header and footer links rendered | PASS | PASS | PASS | Pages and paired captures |
| Homepage hero and ordering links | PASS | PASS | PASS | Pages and paired captures |
| Trust strip and delivery steps | PASS | PASS | PASS | Pages and paired captures |
| First-cup offer display | PASS | PASS | PASS | Pages and paired captures |
| Popular products and menu link | PASS | PASS | PASS | Pages and paired captures |
| Per-cup preview | PASS | PASS | PASS | Pages and paired captures |
| Location cards and order CTA | PASS | PASS | PASS | Pages and paired captures |
| Menu route and product data | PASS | PASS | PASS | Pages and paired captures |
| Contact route | PASS | PASS | PASS | Pages and paired captures |
| Track route | PASS | PASS | PASS | Pages and paired captures |
| Unknown route 404 | PASS | PASS | PASS | Pages and paired captures |
| Staff login form | PASS | PASS | PASS | Pages and paired captures |
| Password recovery page | PASS | PASS | PASS | Pages and paired captures |
| Drawer Escape focus restoration | FAIL | PASS | PASS | Viewport sweep and storefront.mjs |
| Telephone URL | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Google Maps URL | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| First-cup WhatsApp URL and message | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Menu tabs by keyboard | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Quantity floor | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Quantity ceiling | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Sugar selection | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Strength selection | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Custom cart reload | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Browser history | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| WhatsApp dialog focus return | NOT TESTED | PASS | PASS | storefront.mjs in Chromium, Chrome and Edge |
| Mobile navigation drawer | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Product image loading | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Coffee category switching | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Quantity changes | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Add items and badge | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Remove line | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Subtotal and total arithmetic | PASS | PASS | PASS | Viewport sweep and 02-cart |
| Saved contact prefill and clear | PASS | PASS | PASS | Viewport sweep and 02-cart |
| WhatsApp required details and encoded order payload | FAIL | PASS | PASS | 02-cart, duplicate test activation corrected |
| Required office fields | PASS | PASS | PASS | 03-checkout-validation and 04-guest-order |
| Invalid Pakistani phone rejection | PASS | PASS | PASS | 03-checkout-validation and 04-guest-order |
| Guest checkout and anonymous ownership | PASS | PASS | PASS | 03-checkout-validation and 04-guest-order |
| Cash on delivery order | PASS | PASS | PASS | 03-checkout-validation and 04-guest-order |
| Confirmation and order number | PASS | PASS | PASS | 03-checkout-validation and 04-guest-order |
| Same-browser tracking after navigation | PASS | PASS | PASS | 03-checkout-validation and 04-guest-order |
| Guest dashboard redirect | PASS | PASS | PASS | 05-guest-guard |
| Guest orders redirect | PASS | PASS | PASS | 05-guest-guard |
| Staff login with demo credentials | PASS | PASS | PASS | Authorized captures at four widths |
| Dashboard figures rendered | PASS | PASS | PASS | Authorized captures at four widths |
| Orders list | PASS | PASS | PASS | Authorized captures at four widths |
| Delivery board | PASS | PASS | PASS | Authorized captures at four widths |
| Product editor list | PASS | PASS | PASS | Authorized captures at four widths |
| Store settings form | PASS | PASS | PASS | Authorized captures at four widths |
| Delivery staff sign-in | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Delivery staff product guard | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Double-click submission produces one order | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Staff order details | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Staff assignment | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Accept and prepare | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Mark ready | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Assigned outbound delivery | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Delivered status | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Confirm COD payment | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Guest tracking after delivery | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Order cancellation | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Order rejection | NOT TESTED | PASS | PASS | Emulator staff run, first five PASS lines of staff2.log before the checkbox timing error |
| Product availability toggle | NOT TESTED | PASS | PASS | Emulated staff and customer sessions, products-final.log |
| Sold-out Add disabled | NOT TESTED | PASS | PASS | Emulated staff and customer sessions, products-final.log |
| Product price edit | NOT TESTED | PASS | PASS | Emulated staff and customer sessions, products-final.log |
| Real-time menu update | NOT TESTED | PASS | PASS | Emulated staff and customer sessions, products-final.log |
| Public active-product reads | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Hidden product restrictions | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Profile isolation | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Order owner constraints | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Payment and status restrictions | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Order amount consistency | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Assignment restrictions | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Push subscription isolation | PASS | PASS | PASS | 74 rule assertions, unchanged rules and indexes |
| Service-worker registration helpers | PASS | PASS | PASS | 19 Node tests, PWA and notification modules unchanged |
| Install device detection | PASS | PASS | PASS | 19 Node tests, PWA and notification modules unchanged |
| Notification token handling | PASS | PASS | PASS | 19 Node tests, PWA and notification modules unchanged |
| Stale and duplicate notification suppression | PASS | PASS | PASS | 19 Node tests, PWA and notification modules unchanged |
| Expired push subscription handling | PASS | PASS | PASS | 19 Node tests, PWA and notification modules unchanged |
| Production push delivery | BLOCKED | BLOCKED | BLOCKED | No real external side effects or production credentials used |
| Production notification endpoint with live token | BLOCKED | BLOCKED | BLOCKED | No real external side effects or production credentials used |
| Installed standalone app and OS notification click | BLOCKED | BLOCKED | BLOCKED | No real external side effects or production credentials used |
| Real sound and unread counter reset | NOT TESTED | NOT TESTED | PASS | Web Audio oscillators started on arrival, title and badge reset |
| Manual install prompt acceptance | NOT TESTED | NOT TESTED | NOT TESTED | Simulated acceptance passed. Native prompt requires a user session on a supported device |
| Local-only storage adapter | NOT TESTED | NOT TESTED | PASS | One saved order, confirmation survived reload with Firebase unset |
| Catalog-specific cart restore for staff-only additions | NOT TESTED | NOT TESTED | PASS | tests/custom-cart.mjs in demo-chaion |
| Production deployment headers and direct refresh after deployment | NOT TESTED | NOT TESTED | BLOCKED | Production rollout excluded. Existing menu and worker returned 200. Local candidate refresh tested |
| Minimum order threshold | NOT TESTED | PASS | PASS | products-final.log |
| Delivery charge and final total | NOT TESTED | PASS | PASS | products-final.log |
| Online ordering pause | NOT TESTED | PASS | PASS | products-final.log |
| Resume online ordering | NOT TESTED | PASS | PASS | products-final.log |
| Staff sign-out | NOT TESTED | PASS | PASS | products-final.log |
| Staff password reset request | NOT TESTED | PASS | PASS | products-final.log |
| Order search and empty state | NOT TESTED | PASS | PASS | extra.log |
| Order status filter | NOT TESTED | PASS | PASS | extra.log |
| Product creation | NOT TESTED | PASS | PASS | extra.log |
| Image file upload and compression | NOT TESTED | PASS | PASS | extra.log |
| Menu import unchanged preview | NOT TESTED | PASS | PASS | extra.log |
| Product visibility | NOT TESTED | PASS | PASS | extra.log |
| Offline checkout feedback | NOT TESTED | PASS | PASS | extra.log |
| Cart clear and empty state | NOT TESTED | PASS | PASS | extra.log |
| Failed catalog module fallback | NOT TESTED | PASS | PASS | extra.log |
| Admin manifest and active scoped worker | NOT TESTED | PASS | PASS | extra.log |
| Team contact WhatsApp greeting | FAIL | PASS | PASS | extra-recheck.log and isolated checks JSON |
| WhatsApp greeting privacy | NOT TESTED | PASS | PASS | extra-recheck.log and isolated checks JSON |
| Empty cart order blocking | NOT TESTED | PASS | PASS | extra-recheck.log and isolated checks JSON |
| Skip link and keyboard focus | NOT TESTED | PASS | PASS | extra-recheck.log and isolated checks JSON |
| WhatsApp validation associations and Tab containment | NOT TESTED | PASS | PASS | extra-recheck.log and isolated checks JSON |
| Non-default WhatsApp message options | NOT TESTED | PASS | PASS | extra-recheck.log and isolated checks JSON |
| Delivery failure and retry | NOT TESTED | PASS | PASS | lifecycle.log |
| Delivery instructions round trip | NOT TESTED | PASS | PASS | lifecycle.log |
| Super-admin UI session | NOT TESTED | PASS | PASS | lifecycle.log |
| Changing business name and opening hours | NOT TESTED | PASS | PASS | lifecycle.log |

Customer registration, account login, order history, a separate rider app, standalone category CRUD, wallet payments, discounts and a separate report export do not exist as active workflows here. They are NOT APPLICABLE and excluded from the totals. WhatsApp verification stops at the generated URL. Physical handoff, payment and live delivery were not performed.
