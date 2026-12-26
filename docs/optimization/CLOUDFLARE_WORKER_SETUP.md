# Cloudflare checkout setup

The storefront runs on Vercel. Public catalog and settings snapshots come from the Firebase browser SDK. The browser signs in with Firebase Auth, including anonymous guests. In Cloudflare mode the client sends a Firebase ID token, customer fields, product IDs, options, quantities, an idempotency key and expected quote to POST /api/orders. Only the Worker authenticates this request and commits it through Firestore REST. Existing tracking, dashboards, delivery and the post-confirmation Vercel notification route consume the same order documents. The Firebase callable remains a separate legacy option. This path requires no Functions deployment.

## Local verification

Use Node 26.13 or compatible modern Node with TS stripping, npm and JDK 21. Run from the repo root.

```sh
npm ci
npm --prefix functions ci
npm --prefix workers/checkout ci
npm run build
npm run lint
npm run functions:build
node tests/order.functions.test.mjs
npm run test:pwa
npm run test:functions
npm run test:rules
# Repeat in a shell with TEST_TRUSTED_CHECKOUT=true
npm --prefix workers/checkout run check
npm --prefix workers/checkout test
npm --prefix workers/checkout run build
node workers/checkout/tests/cpu.mjs
```

The Worker build only bundles with Wrangler dry-run. Stop other demo emulators before running rules tests. For integration, use three terminals at repo root.

1. Run `npx firebase emulators:start --only auth,firestore --project demo-chaion` with disposable data on ports 9099 and 8080.
2. Run `npm --prefix workers/checkout run local`. The test entry binds to loopback 8787 and uses emulator identity lookup and privileged emulator access. Never publish or tunnel this entry.
3. Run `npm --prefix workers/checkout run integration`. It creates synthetic accounts, products and orders and temporarily changes demo settings. Restart the disposable emulators between repeated suites to clear throttles.

For browser testing, seed the demo project with store settings and active products using the admin import and an emulator admin. Use the following local-only Vite environment, rebuild and run npm run preview on localhost port 4173. Explicitly set CHAION_URL=http://localhost:4173 before running Playwright with `npm run test:e2e -- "e2e/[0-9]"`. Keep push credentials out of local tests.

```ini
VITE_FIREBASE_PROJECT_ID=demo-chaion
VITE_FIREBASE_API_KEY=demo-test
VITE_FIREBASE_AUTH_DOMAIN=demo-chaion.firebaseapp.com
VITE_FIREBASE_APP_ID=1:123:web:abc
VITE_FIREBASE_USE_EMULATORS=true
VITE_CHECKOUT_MODE=cloudflare
VITE_CHECKOUT_API_URL=http://127.0.0.1:8787/api/orders
```

## Account preparation for a separately authorized release

1. Keep the existing [Spark plan](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), default Firestore database, Firebase web configuration, authorized frontend domains and anonymous and email/password sign-in. Check that the Firestore API is enabled. Verify existing settings/store hours, integer PKR minimum and delivery charge and all product flags and prices.
2. In Google Cloud IAM for that project create a dedicated checkout service account. Grant a custom role limited to datastore.databases.get and datastore.entities.get, datastore.entities.create, datastore.entities.update on the intended database where supported. Validate with staging before release. No Owner, Editor, delete, list or Auth administration is needed. See [Firestore IAM](https://firebase.google.com/docs/firestore/security/iam) and [REST authorization](https://firebase.google.com/docs/firestore/use-rest-api).
3. If permitted by organization policy, generate a dedicated JSON key on a secure workstation outside the repo. Use only its client_email and complete PKCS#8 private_key. Protect the key, restrict who can deploy code, remove temporary copies securely and revoke replaced keys after verifying rotation. If key issuance is prohibited, stop activation and arrange an approved identity solution.
4. Create or select a Workers Free account and workers.dev subdomain. From workers/checkout run `npx wrangler login` and `npx wrangler whoami`. Configure FIREBASE_PROJECT_ID and ALLOWED_ORIGINS in a local copy of wrangler.jsonc in that directory. Use exact HTTPS frontend origins separated by commas, without paths, trailing slashes or wildcards. Use separate names and projects for staging. Keep the entry src/index.ts. The blank project default returns 503.
5. Follow [coordinated rollout](TRUSTED_CHECKOUT_ROLLOUT.md). Never put server keys in Vite variables, build logs, Git, chat or client code.
