# Bundle Performance Follow-Ups

Tracks Phase 4 items intentionally left out of the 2026-10-06 audit plan (now archived at [`plans/archived/package-improvements-phases-1-8.md`](../archived/package-improvements-phases-1-8.md)), grouped so they are revisited when bundle evidence or a prerequisite change justifies the risk.

## Recommendation

- **Completed in Phase 5:** [iOS wallet adapter lazy-loading](#ios-wallet-adapter-lazy-loading). The measured user-facing payoff was ~37.4 KB minified (~20%) on the named `createSolanaPlugin` import, with no core major.
- **Do not implement now:** [Bare package names in Nuxt optimize-deps](#bare-package-names-in-nuxt-optimize-deps) and [Further OOM investigation on Vue build](#further-oom-investigation-on-vue-build) have no current correctness/user-value justification.
- **Treat as subsumed/low priority:** [Async tweetnacl ECDH](#async-tweetnacl-ecdh-329-kb-in-initial-chunk) is mostly covered by the iOS lazy-loading work; [Standalone dynamic size threshold](#standalone-dynamic-size-threshold) is already largely guarded and only has a small hygiene follow-up.

## Deferred items

### iOS wallet adapter lazy-loading

Status: **implemented in Phase 5** (2026-11-30). The non-breaking path below shipped with a crypto-free discovery entry, WebCrypto request ids, iOS-gated deep-link warm-up, gated callback intake, a named-import bundle row, and removal of the `IOS_DEBT_*` exemptions.

Original measured cost (esbuild, built `exports` map, splitting on, `vue` external, Kit mirror excluded):

- Eager chunk for `import { createSolanaPlugin } from "@vue-solana/vue"`: 67.4 KB minified.
- `tweetnacl/nacl-fast.js`: 32.9 KB (49%), `ios-wallet/*` glue: 12.2 KB — ~38.9 KB removable (58%).
- The 99.8 KB mobile-wallet/qrcode chunk was already split, so the Phase 4 lazy fix holds.

Post-implementation measurement (same named import, `vue` external, static chunks included; parent branch vs this branch):

- 190.1 KB → 152.7 KB minified (37.4 KB, ~20%).
- 47.1 KB gzip on this branch.
- The named row lives in `scripts/report-bundle-sizes.mjs`; no new budget was introduced.

Why it was worth implementing:

- Directly reduces initial bundle/startup cost for the common `createSolanaPlugin` path, including apps that never use the iOS deep-link callback flow.
- A non-breaking implementation path existed (no core major required), with the remaining constraint isolated to one public synchronous function.

Blockers, corrected (the earlier "four sync entry points" list was wrong):

- `getSolanaIosWallets` / `createPendingRequest` — only reach crypto through `createRequestId()`'s `nacl.randomBytes(16)`; `crypto.getRandomValues` removes the edge and discovery stays synchronous.
- `launchConnect` — internal only, single caller inside `async connect()`; safe to `await`.
- `handleSolanaIosWalletCallback` — public, documented as synchronous, genuinely needs `box.before`/`box.open.after`. This is the only real constraint, and it does not block a non-breaking design.

Shipped scope (non-breaking, no core major):

- WebCrypto request ids, so the discovery path stops importing `crypto.ts`.
- `await import("./deep-links")` / `import("./callback")` inside the adapter's async `connect`/sign methods, with an iOS-gated warm-up of the deep-link chunk so the launch stays in the user gesture.
- New crypto-free core entry (`@vue-solana/core/ios-wallet-discovery`) = adapter + browser + definitions + storage + types, imported by `wallet-registry.ts`.
- Gated dynamic import of the full entry for callback intake (`hasIosWalletCallbackParams`) plus an unconditional second `refreshWallets()` pass after success; the adapter reads the stored session live and notifies consumers so a callback that lands after adapter creation is visible. `options.iosWallet === false` and non-iOS agents stay on the zero-cost path.
- Removal of the `IOS_DEBT_*` exemptions in `scripts/check-lean-imports.mjs`; the check now forbids the edge.

Decision / verification:

- Shipped as a dedicated, well-tested change set (not a drive-by). The bootstrap-ordering and deep-link-return risk is covered by plugin bootstrap and iOS callback/deep-link tests. `pnpm size:packages` walks every `packages/vue/dist/*.mjs` static graph and prints the named-import row, so the removed weight cannot return unnoticed.

### Async tweetnacl ECDH (32.9 KB in initial chunk)

Status: **deferred / mostly subsumed** by [iOS wallet adapter lazy-loading](#ios-wallet-adapter-lazy-loading). Not worth implementing as a standalone item now.

Rationale:

- Only `handleSolanaIosWalletCallback` genuinely requires synchronous `tweetnacl`; the rest of `crypto.ts` can move behind async loading as part of the lazy-loading design above.
- Pursuing async ECDH independently would add complexity/cascade risk without delivering more value than the focused lazy-loading refactor.

Trigger for revisit:

- A new Kit/Wallet Standard API provides asynchronous equivalents of `box.before/after/open`, or
- The iOS wallet flow can be moved entirely to Wallet Standard and crypto helpers removed.

### Bare package names in Nuxt optimize-deps

Status: **deferred / not worth implementing now** (preference, not a correctness gap).

Rationale:

- Current `a > b > c` chains intentionally target the exact transitive copy to avoid duplicate Kit/dependency versions (important given the repo’s strict single-`@solana/kit` copy discipline).
- Switching to bare specifiers is churn without a demonstrated correctness or user-facing benefit.

Trigger for revisit:

- Vite/Nuxt changes in how pnpm peer dependencies are optimized, or
- A test proving bare specifiers resolve the same copy as the current chains.

### Further OOM investigation on Vue build

Status: **deferred / not worth implementing now** (pin retained after reproduction).

Rationale:

- There is no current actionable pressure (no need to remove the Node memory pin and no evidence the declaration graph is exceeding headroom).
- Investigation work is speculative until CI constraints or build-graph growth create a concrete problem.

Trigger for revisit:

- CI has pressure to remove the Node memory pin, or
- The declaration graph grows enough to exceed 8 GB.

Candidate experiments (if triggered):

- lower declaration concurrency,
- reduce unbuild entry count,
- verify whether the Kit mirror declarations are the dominant heap consumer.

### Standalone dynamic size threshold

Status: **partially implemented / low-priority follow-up**.

Implemented:

- `pnpm size:packages` guards lean core entries (`address`, `errors`, `timeout`, `clusters`, `types`) against heavy edges.
- It also walks every `packages/vue/dist/*.mjs` static import graph: `@vue-solana/core/mobile-wallet`, `qrcode`, `@solana-mobile/*`, `buffer`, and `@vue-solana/core/buffer-polyfill` must stay behind dynamic imports or the dedicated subpath, no composable subpath may reach `@vue-solana/core/ios-wallet`/`tweetnacl`, and the root entry's known iOS debt is measured and printed. Dynamic `import()` edges are ignored on purpose.

Open next step (optional hygiene):

- Decide whether Nuxt runtime entries need the same graph walk. This is low urgency because Nuxt runtime entries import the Vue plugin and the current Vue check already covers the client surface today; do it opportunistically when touching Nuxt/runtime bundle checks, not as a standalone perf task.

## Verification ownership

- `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`
- `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs build`
- `pnpm smoke:standalone-installs`
- `pnpm size:packages`
- `pnpm test:e2e` (mocks)

Owner: next maintainer touching bundle/perf work.
