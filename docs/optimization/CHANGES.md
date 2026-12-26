# Free-tier checkout and mobile improvements

- Added isolated Cloudflare checkout, test entry, signed-token tests and atomic Firestore REST transactions. Shared pure business logic with the existing callable.
- Added explicit client mode, quote confirmation, retry handling and optional trusted rules config. Kept current deployment defaults.
- Moved public live subscriptions to a browser worker with existing SDK fallback. Avoid subscriptions on empty cart and checkout. Load order submission on demand.
- Preserved assets, styling and existing administrator, tracking, PWA and notification workflows. See [QA](FINAL_QA_REPORT.md) and [measurements](PERFORMANCE_REPORT.md).

---

## Historical record before Worker integration

# File inventory and rollback

Review branch work on chayon-performance-ui-polish. No tracked files removed. The two original untracked paths are excluded. Temporary local test tools, secondary builds, logs and captures are under [output](../../output/), ignored by Git. No environment file, lockfile or application dependency changes.

| File | Change | Purpose |
|---|---|---|
| [.gitignore](../../.gitignore) | Modified | Keep local browser evidence and isolated builds out of version control. |
| [index.html](../../index.html) | Modified | Preload the homepage hero and two critical fonts. |
| [src/App.tsx](../../src/App.tsx) | Modified | Split route modules and scope session observation to screens that consume it. |
| [src/components/admin/AdminLayout.tsx](../../src/components/admin/AdminLayout.tsx) | Modified | Name mobile controls and reduce crowding. |
| [src/components/admin/NewOrderAlerts.tsx](../../src/components/admin/NewOrderAlerts.tsx) | Modified | Name the sound action for assistive technology. |
| [src/components/cart/CartLineItem.tsx](../../src/components/cart/CartLineItem.tsx) | Modified | Small thumbnail, readable product names and room for Remove. |
| [src/components/cart/CartSummary.tsx](../../src/components/cart/CartSummary.tsx) | Modified | Increase secondary text contrast. |
| [src/components/cart/CartToast.tsx](../../src/components/cart/CartToast.tsx) | Modified | Keep feedback clear of chat and phone safe areas. |
| [src/components/checkout/CheckoutSummary.tsx](../../src/components/checkout/CheckoutSummary.tsx) | Modified | Improve totals and payment text contrast. |
| [src/components/contact/ContactCards.tsx](../../src/components/contact/ContactCards.tsx) | Modified | Improve heading and supporting text contrast. |
| [src/components/home/CustomizeTea.tsx](../../src/components/home/CustomizeTea.tsx) | Modified | Clarify per-cup choices and preview text. |
| [src/components/home/Hero.tsx](../../src/components/home/Hero.tsx) | Modified | Immediate CTA, clearer location, local copy and responsive photo. |
| [src/components/home/OfficeDelivery.tsx](../../src/components/home/OfficeDelivery.tsx) | Modified | Responsive photo and simpler brewing instruction. |
| [src/components/home/PopularTeas.tsx](../../src/components/home/PopularTeas.tsx) | Modified | Shorter copy and clearer catalog link. |
| [src/components/home/TeaCard.tsx](../../src/components/home/TeaCard.tsx) | Modified | Responsive photo, label contrast and shorter transitions. |
| [src/components/home/TrustStrip.tsx](../../src/components/home/TrustStrip.tsx) | Modified | Clarify per-cup choices and increase contrast. |
| [src/components/layout/Footer.tsx](../../src/components/layout/Footer.tsx) | Modified | Increase fine-print contrast. |
| [src/components/layout/Header.tsx](../../src/components/layout/Header.tsx) | Modified | Restore focus on drawer close and shorten transitions. |
| [src/components/layout/SiteLayout.tsx](../../src/components/layout/SiteLayout.tsx) | Modified | Keep header and footer visible during lazy route loads. |
| [src/components/menu/MenuProductCard.tsx](../../src/components/menu/MenuProductCard.tsx) | Modified | Fit choices and unavailable state, responsive images and clearer labels. |
| [src/components/ui/FormField.tsx](../../src/components/ui/FormField.tsx) | Modified | Improve placeholder and optional-label legibility. |
| [src/components/ui/PageIntro.tsx](../../src/components/ui/PageIntro.tsx) | Modified | Increase intro contrast. |
| [src/components/ui/ProductImage.tsx](../../src/components/ui/ProductImage.tsx) | Modified | Select AVIF only for the known bundled photos. |
| [src/components/ui/SectionHeading.tsx](../../src/components/ui/SectionHeading.tsx) | Modified | Increase description contrast. |
| [src/components/whatsapp/DeliveryDetailsDialog.tsx](../../src/components/whatsapp/DeliveryDetailsDialog.tsx) | Modified | Native modal, keyboard handling and first-invalid focus. |
| [src/context/CatalogProvider.tsx](../../src/context/CatalogProvider.tsx) | Modified | Lazy-load product listener with cancellation and error fallback. |
| [src/context/SettingsProvider.tsx](../../src/context/SettingsProvider.tsx) | Modified | Lazy-load settings listener with cancellation and error fallback. |
| [src/index.css](../../src/index.css) | Modified | Remove delayed entrances, limit utility scan, improve tap and scroll handling. |
| [src/lib/buttonStyles.ts](../../src/lib/buttonStyles.ts) | Modified | Shorten shared transitions to 150 ms. |
| [src/lib/firebase/config.ts](../../src/lib/firebase/config.ts) | Modified | Maintain Auth persistence without popup and redirect handlers. |
| [src/lib/firebase/errors.ts](../../src/lib/firebase/errors.ts) | Modified | Avoid importing the Firebase SDK for error formatting. |
| [src/pages/CartPage.tsx](../../src/pages/CartPage.tsx) | Modified | Increase empty-state and cart contrast. |
| [src/pages/CheckoutPage.tsx](../../src/pages/CheckoutPage.tsx) | Modified | Wait for menu and settings before placing orders and improve legibility. |
| [src/pages/ContactPage.tsx](../../src/pages/ContactPage.tsx) | Modified | Use the existing WhatsApp greeting on the team-order contact link. |
| [src/pages/MenuPage.tsx](../../src/pages/MenuPage.tsx) | Modified | Keyboard tabs, contextual chat clearance, contrast and instructions. |
| [src/services/orders.ts](../../src/services/orders.ts) | Modified | Await session restoration before anonymous sign-in. |
| [tests/e2e/02-cart.spec.ts](../../tests/e2e/02-cart.spec.ts) | Modified | Open the WhatsApp dialog once while retaining all payload assertions. |
| [vercel.json](../../vercel.json) | Modified | Long-lived caching only for hashed Vite JavaScript, CSS and WOFF2. |
| [docs/optimization/CHANGES.md](../../docs/optimization/CHANGES.md) | Added | Review documentation and QA evidence. |
| [docs/optimization/FEATURE_REGRESSION_CHECKLIST.md](../../docs/optimization/FEATURE_REGRESSION_CHECKLIST.md) | Added | Review documentation and QA evidence. |
| [docs/optimization/FINAL_QA_REPORT.md](../../docs/optimization/FINAL_QA_REPORT.md) | Added | Review documentation and QA evidence. |
| [docs/optimization/PERFORMANCE_REPORT.md](../../docs/optimization/PERFORMANCE_REPORT.md) | Added | Review documentation and QA evidence. |
| [docs/optimization/PROJECT_AUDIT.md](../../docs/optimization/PROJECT_AUDIT.md) | Added | Review documentation and QA evidence. |
| [docs/optimization/SKILLS_REPORT.md](../../docs/optimization/SKILLS_REPORT.md) | Added | Review documentation and QA evidence. |
| [docs/optimization/UI_UX_REFINEMENT_REPORT.md](../../docs/optimization/UI_UX_REFINEMENT_REPORT.md) | Added | Review documentation and QA evidence. |
| [public/images/doodh-patti-1000.avif](../../public/images/doodh-patti-1000.avif) | Added | Same-source responsive image derivative. |
| [public/images/doodh-patti-160.avif](../../public/images/doodh-patti-160.avif) | Added | Same-source responsive image derivative. |
| [public/images/doodh-patti-480.avif](../../public/images/doodh-patti-480.avif) | Added | Same-source responsive image derivative. |
| [public/images/doodh-patti-800.avif](../../public/images/doodh-patti-800.avif) | Added | Same-source responsive image derivative. |
| [public/images/karak-chai-1000.avif](../../public/images/karak-chai-1000.avif) | Added | Same-source responsive image derivative. |
| [public/images/karak-chai-160.avif](../../public/images/karak-chai-160.avif) | Added | Same-source responsive image derivative. |
| [public/images/karak-chai-480.avif](../../public/images/karak-chai-480.avif) | Added | Same-source responsive image derivative. |
| [public/images/karak-chai-800.avif](../../public/images/karak-chai-800.avif) | Added | Same-source responsive image derivative. |
| [public/images/office-delivery-1200.avif](../../public/images/office-delivery-1200.avif) | Added | Same-source responsive image derivative. |
| [public/images/office-delivery-480.avif](../../public/images/office-delivery-480.avif) | Added | Same-source responsive image derivative. |
| [public/images/office-delivery-800.avif](../../public/images/office-delivery-800.avif) | Added | Same-source responsive image derivative. |
| [scripts/storefront-images.mjs](../../scripts/storefront-images.mjs) | Added | Reproduce the AVIF derivatives with the existing Sharp package. |
| [src/lib/firebase/environment.ts](../../src/lib/firebase/environment.ts) | Added | Separate configuration checks from Firebase runtime code. |
| [tests/storefront.mjs](../../tests/storefront.mjs) | Added | Check keyboard, ordering, links and entry resources in three browser channels. |

## Follow-up changes

- App and context providers start shared subscriptions on demand. The lead menu photo has eager priority. Cart restoration uses the saved customization key and reconciles confirmed catalog data.
- Checkout checks server values, remembers tab-local instructions and keeps the cart on errors. The Functions handler validates authentication, settings, item options and reviewed prices in a transaction.
- Admin product requests ignore stale responses after unmount. Dashboard dates refresh across midnight.
- Tests cover the staged rule change, callable pricing, custom carts, push events and five browser targets. Unit scripts select test files explicitly for Node on Windows.
- Review reports and sanitized measurements are in this directory. The Git diff against a2a015c is the complete inventory.

## Rollback

Production was not changed. To undo the branch changes after integration, revert the corresponding review commits in reverse order through a reviewed change. Do not reset shared history. The optional checkout cutover has a separate rollback in [the release report](FINAL_RELEASE_REPORT.md).
