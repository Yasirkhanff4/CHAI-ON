# CHAYON project audit

## Review branch update

The storefront stays on the existing Vite SPA, anonymous guest ownership and COD. The first-cup offer still opens WhatsApp. It has no automated checkout discount. Staff manage product prices, availability, minimum order value, flat delivery and hours. The 20-unit limit applies per customization, with 20 submitted lines. No new wallet, customer login or maximum-setting control was added.

The production-compatible path rechecks the server copy of each distinct product and store settings at submission. This costs one additional read per distinct product plus settings. A concurrent price change can still race a direct write. The opt-in callable recomputes the quote inside the write transaction. See [the cutover checklist](FINAL_RELEASE_REPORT.md). Active rules and indexes remain unchanged.

Saved carts retain catalog-only items while waiting for server snapshots. A confirmed catalog reconciles names, prices, availability and images. Delivery instructions belong to the order and persist in the same tab until the cart is emptied. Full delivery instructions are excluded from persistent local storage and WhatsApp prefill. Changing options in the existing UI means removing and re-adding a line. There is no inline cart customization editor.

The two original untracked paths remain outside the review. Evidence paths under output are local-only. The checked-in [measurements](measurements.json) omit URLs, session data, screenshots and traces.

## Previous optimization record

## Starting point

Local main at a2a015c1f78062ae93806eef06cfa010b343264e. Work is on chayon-performance-ui-polish. At entry the only untracked paths were admin.md and 13 files under tests/e2e/full. They remain untouched. No customer information, credentials or production mutations were needed. Environment files were left in place. The demo build uses process-scoped Firebase emulator settings and synthetic projects and people.

The npm project uses React 19.3.1, React Router 7.18.5, Vite 8.3.8, strict TypeScript 7.0.2, Tailwind 4.3.5, Lucide, Fontsource Inter and Barlow Condensed, Firebase 13.4.0 and Firebase Admin 14.5.1. Context providers own catalog, store settings, cart and sessions. Tokens live in src/index.css. Standard sm, md, lg and xl breakpoints control header, grids and navigation. Vercel rewrites SPA paths, exempts API and admin PWA assets, and sets no-cache on the worker and manifest. Admin PWA installation and push handling are scoped to /admin/. The legacy functions directory is separate from the active direct Firestore checkout. The Vercel notification endpoint is a post-order integration.

## Live comparison

Playwright read the public [homepage](https://chai-on.vercel.app/) and [menu](https://chai-on.vercel.app/menu) before application edits. Both returned 200. Live HTML and JavaScript used Brotli and revalidation. Local Vite preview used gzip. Entry identifiers were index-MTBS4TTQ.js live and index-DkfSC6ai.js locally. Both had the same principal headings, branding and tea image paths. The live Chai tab returned Doodh Patti and Karak Chai. The seeded launch menu also shows Elaichi Chai and Green Tea. Data and environment differences make the local timings unsuitable as claims about real visitors. See [live capture](../../output/livehome.png), [live menu](../../output/livemenu.png) and [network observations](../../output/probe.log). Earlier sandbox network denials were resolved for the read-only comparison.

## Inventory and data flow

- / includes the two-bar header and drawer, logo and cart count, hero, trust strip, conditional first-cup WhatsApp offer, popular products and full-menu link, office steps, customization preview, shop/contact cards, ordering call to action, footer, floating chat and skip link. /contact includes maps, WhatsApp, telephone, address and hours.
- /menu groups active products by known name or keyword into Chai, Coffee, Bites and Combos. Chai and coffee have four sugar and three strength choices. Other categories omit these controls. Availability, pricing, badges, upload or remote pictures and local fallback art come from the product data. Only two launch items ship with distinct tea photography. The existing fallback artwork is intentionally retained.
- /cart supports line merging by options, quantity, remove, clear, PKR totals, minimum, flat delivery fee, local persistence and live catalog reconciliation. Preferences are selected before adding an item. The WhatsApp dialog validates, saves and clears delivery fields and generates an encoded order. Cart and checkout omit the floating chat.
- /checkout validates office, floor, building, name, Pakistani mobile and instructions. Limits include 20 per line and 20 lines. The local-only adapter uses browser storage. Configured checkout restores or creates a Firebase guest, uses a request key, writes an order, then clears the cart and navigates to /order-confirmation/:orderNumber. COD is the only payment method. /track reads by number on demand and checks ownership. It is not a continuous customer subscription. There is no customer signup, login, history or profile panel. /forgot-password serves staff. Unknown routes use the existing 404.
- /admin/login uses email and password. Roles come from ID-token claims. ADMIN and SUPER_ADMIN can use /admin/, /admin/products and /admin/settings. DELIVERY_STAFF gets assigned work. /admin/orders has search and status filtering, /admin/orders/:orderNumber has address, items, payment, assignment and timeline, and /admin/delivery groups ready, outbound and failed jobs. Dashboard figures use today's orders, pending work, completed jobs and sales from the limited feed. Staff can enable sounds, manage push and use install prompts.
- The actual lifecycle is NEW → ACCEPTED → PREPARING → READY → OUT_FOR_DELIVERY → DELIVERED. REJECTED, CANCELLED and DELIVERY_FAILED with retry are also supported. DELIVERING is not a stored enum in this revision. No transitions were renamed.
- Staff product tools include creation, edit, price, description, image upload/compression or URL, badge, sorting, visibility and availability, plus menu import with a preview and name matching. Store settings include business name, contact, delivery charge, minimum, Karachi hours and a pause switch. Categories are derived. Public text in site.ts remains separate from checkout settings.
- Firestore listeners cover active products, settings/store and staff order feeds. Users supply display data. The service reads one order for detail and tracking. Rules, indexes, claims, worker, notification API, storage keys and schema were left intact. No new data cache.

## Findings and scope

The original 1,055.78 kB minified entry included every staff screen, checkout, tracking, authentication and database code. The mobile browser also attempted a Google popup dependency. The hero waited up to 940 ms for its final reveal. The same large JPEGs were used for thumbnails, hero and cards. Live static JS revalidated on repeat loads. Faint text, the split mobile location line, an overlapping chat shortcut, missing drawer focus return and tab keyboard support were visible in baseline checks. The old WhatsApp test opened its dialog twice. See the performance and visual reports for the measured changes.

Two existing boundaries deserve separate review before release. The direct checkout prices against the current client catalog. The checked-in rules validate ownership, status, COD and arithmetic but do not independently recalculate every line against authoritative prices. The legacy callable is not on that request path. Also, initial cart restoration filters against the built-in catalog before live products arrive, so items added exclusively by staff need a separate persistence review. No backend migration, schema change or speculative pricing change was made. Larger hero, navigation or card redesigns are outside this brief.
