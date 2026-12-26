# Free-tier capacity model

[Firestore quotas](https://firebase.google.com/docs/firestore/quotas) include one free database, 1 GiB stored, 10 GiB/month outbound, 50,000 reads and 20,000 each writes and deletes per day. [Workers Free limits](https://developers.cloudflare.com/workers/platform/limits/) include 100,000 requests/day, 10 ms CPU per invocation and 50 subrequests per invocation. Verify actual account limits before activation. No billing upgrade or paid add-on is assumed. Additional monthly spend is estimated at $0 within existing allowances. Exhaustion can interrupt checkout. This calculation excludes any existing hosting or domain charges.

For U distinct products and an edge IP, a normal transaction reads U + 4 documents (products, settings, request, two counters) and writes four (order, request, two counters). A replay reads four and writes zero. A business rejection can read U + 4 and write two. Contention can repeat work up to three attempts. Two batch reads plus begin and commit normally cost four REST calls, plus occasional certificates and OAuth. Network calls and billed document operations differ.

Assume three products, 5% extra replays, two visits with 12 snapshot documents each, eight operational reads and five operational writes per order for admin, tracking and notifications, plus a 5% buffer on the seven checkout reads instead of counting four per replay. That gives 39.35 reads and nine writes per order plus 2,000 reads and 500 writes per day. Count a preflight and POST per order before retries.

| Orders/day | Reads rounded up | Writes | Worker requests before retries |
|---:|---:|---:|---:|
|50|3968|950|100|
|100|5935|1400|200|
|300|13805|3200|600|
|500|21675|5000|1000|
|1000|41350|9500|2000|

Up to 1,000/day fits this operation model. It is not a throughput guarantee. More visitors, live dashboard fanout, reconnects, abuse, index reads, shared office IP throttles, anonymous signup quotas, storage growth and large inline product images can dominate. At 1,000 orders/day for 30 days, even 350 KiB outbound per order across all clients approaches the monthly limit. Track actual usage daily. Establish retention for orders, request records and counters before scale. Preserve deduplication during the retry window and budget manual cleanup deletes. No paid TTL, queue or scheduled cleanup assumed.

| Lines | Warm local CPU proxy ms | Local end-to-end ms |
|---:|---:|---:|
|1|3.42|225|
|3|3.12|212|
|5|2.80|175|
|10|3.44|212|
|20|3.74|182|

Node process CPU medians use warm JWT verification and mocked upstream I/O. Wall samples use local Wrangler and Auth/Firestore emulators. Neither measures Cloudflare billed CPU. Confirm cold certificates, OAuth refresh, retries and worst-case 20-line p95/p99 in Workers metrics before enabling real intake. If CPU exceeds Free limits, keep intake paused and optimize before release.
