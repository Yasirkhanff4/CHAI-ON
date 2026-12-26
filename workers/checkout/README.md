# CHAYON checkout

Use [setup and tests](../../docs/optimization/CLOUDFLARE_WORKER_SETUP.md), [security review](../../docs/optimization/BACKEND_SECURITY_REVIEW.md), [capacity estimates](../../docs/optimization/FREE_TIER_CAPACITY.md) and [activation and rollback](../../docs/optimization/TRUSTED_CHECKOUT_ROLLOUT.md).

Run from this directory inside the complete repository. The Worker imports pure pricing and menu utilities from the parent project. Only src/index.ts is for deployment. npm run build is a dry run and npm run local uses a disposable emulator-only adapter.
