# Checkout security review

## Trust boundaries

Production verifies [Firebase ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens) with jose, pinned Google certificate source, RS256, key ID, issuer, project audience, subject and time claims. Key caching respects age and rotation. Anonymous users have a real UID. This is signature validation, without a per-request revocation lookup. [Service account OAuth](https://developers.google.com/identity/protocols/oauth2/service-account) uses the datastore scope, a short-lived signed assertion and an in-memory token cache. OAuth requests bypass Firestore client rules. IAM access can extend beyond individual document paths. Protect the Worker deployment and key accordingly.

The POST endpoint requires an exact origin, bearer token, JSON and a bounded body (16 KiB). OPTIONS handles preflight. CORS limits browser access only. Responses are no-store and typed failures omit internal exceptions. The frontend omits cookies and redirects, retries authentication once and preserves the cart on uncertain confirmation. No private credential is required in the frontend.

## Data integrity

Validate customer fields, IDs, quantities, permitted tea options and up to 20 lines. Read current settings and unique products inside the transaction with a field mask. Reject closed, missing, inactive, unavailable, malformed or below-minimum orders. Compute integer PKR prices, quantity totals and delivery on the server. Compare individual prices, delivery and total to the displayed quote. A changed quote requires review and resubmission. WhatsApp promotions do not become COD discounts. The server assigns UID, order number, timestamps, NEW, UNPAID, COD, history and assignment fields.

A hash of UID and request key selects the idempotency record. A normalized payload digest prevents changed-data reuse. Replay verifies ownership and returns the existing order. Atomic create preconditions prevent overwrites. Bounded retries cover conflicts. Different keys can still represent different orders. The existing notification route claims delivery using pushSentAt. Notification failure does not undo a committed order, and delivery is not guaranteed.

## Remaining exposure

Rolling counters cap successful and business-rejected attempts at 12 per UID and 60 per edge IP per hour. Shared IPs can affect legitimate users. Hashed addresses remain sensitive. Schema failures, invalid authentication and replays still consume resources. Distributed abuse or new anonymous accounts can exhaust quotas. Monitor traffic and restrict origins. Inspect only aggregate logs. Limit access to orders, apply retention and rotate keys.

The trusted rules variant denies client order creation. Existing default rules permit the original client path until cutover. Do not advertise authoritative enforcement until both frontend and rules are switched. Both rules variants passed emulator tests. Live Google IAM, key rotation, revocation response, edge CPU and push delivery still require staging verification. See [rollout](TRUSTED_CHECKOUT_ROLLOUT.md).
