# Build record: toast-queue

Lane E, dependencies resume 2026-12-10, catalog section C
(rust-crypto-js-catalog-2026-12-06.md). Authority: Rene 2026-12-06, resumed 2026-12-10.

- Shape: ESM JavaScript + hand-written .d.ts, zero runtime dependencies,
  React >=18 as optional peer only. No tsc and no React were available on
  the VM, and no heavy install was done to fake either.
- Tests: node --test (Node v24.22.1), 18/18 passing. Covered: core with injected fake clock: ordering, priority, no-eviction, dedupe by key/id, expiry and promotion, pause/resume math, sticky, snapshot identity, subscribers.
- NOT tested: React binding render (no React on VM); binding syntax-checked with node --check, it is a useSyncExternalStore wrapper over the tested core.
- Dedupe before build: fleet NAMES.json absent, npm @reneturcios/toast-queue E404,
  GitHub CloudCorpRecords/toast-queue HTTP 404, not on the hold list.
- Publish record: see lane-e/LEDGER.md in the program hidden_files.
