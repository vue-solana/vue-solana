# Payvand Integration Improvements

> **Archived:** all five phases and every Definition of Done item are complete. Phases 1–4 shipped in `4.12.0`–`4.14.0`; Phase 5 closed the post-publish docs pin/checklist on `feat/payvand-phase5-release` on 2026-12-07. No items remain open.

This plan tracks fixes and ergonomic improvements in `@vue-solana/*` motivated by a read-only audit of `../payvand/apps/web` (Payvand, pinned to `@vue-solana/nuxt@4.8.0`, local workspace 4.10.0 on 2026-12-02). The audit inspected app source, tests, scripts, and Nuxt config; no changes were made to either repo.

## Goals

- Remove the two Nuxt/Vite integration footguns Payvand works around: SSR `ws` bundling and `qrcode` pre-bundling.
- Reduce app-side wallet reconnect boilerplate without changing wallet semantics.
- Make QR generation and public types ergonomic enough that consumers do not rewrite SVG or reach for `ReturnType<typeof ...>`.
- Give Nuxt-only apps a supported path to small DOM-free core helpers without adding `@vue-solana/core`.

## Non-goals

- No change to Payvand's product policy, fee model, sponsored-settle flow, or session-key design.
- No server-side signing, relayer, `payerSecretKey`, or custodial behavior.
- No new dependencies, no second Kit copy, no CJS build, and no fourth package.
- No automatic priority-fee injection or retry/resubmission behavior.
- No UI component package; UI requests remain recipe/evidence-gated.

## Evidence snapshot

| Payvand workaround                                                                                 | Evidence                                                                            | Library surface                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ssr: false` for wallet/chain routes because `useSolanaClient` threw during SSR on 4.1.0-era setup | `../payvand/apps/web/nuxt.config.ts:100-123`, git blame shows `74e7a50` / `ba14193` | 4.4+ server plugin provides request-scoped SSR context; auto-imported composables are SSR-inert (`packages/nuxt/src/runtime/server-plugin.ts`, `apps/docs/content/packages/nuxt.md`)            |
| `vite.ssr.external: ["ws"]` to avoid CJS-in-ESM 500s                                               | `../payvand/apps/web/nuxt.config.ts:261-268`                                        | Server client currently builds RPC subscriptions via `@solana/kit-plugin-rpc` (`packages/core/src/kit.ts:69-88`, `packages/nuxt/src/runtime/server.ts`)                                         |
| `optimizeDeps.include: ["qrcode"]` + direct `qrcode` dep for `useSolanaQrCode`                     | `../payvand/apps/web/nuxt.config.ts:253-260`, `package.json:32`                     | `createQR` lazy-imports `qrcode`; Nuxt module optimize-deps list omits it (`packages/core/src/solana-pay/create-qr.ts`, `packages/nuxt/src/module.ts:48-52`)                                    |
| Manual autoConnect retry and private storage-key read                                              | `../payvand/apps/web/app/components/WalletConnect.vue:5-90`                         | Plugin does one silent restore attempt; selected wallet key is `vue-solana:selected-wallet` (`packages/vue/src/plugin.ts:238-273`, `plugin/selected-wallet-storage.ts`)                         |
| QR logo injected by parsing generated SVG                                                          | `../payvand/apps/web/app/components/PaymentQr.vue`, `app/utils/qrPlate.ts`          | Core has `createStyledQRCode`/logo options; Vue composable only exposes `createQR(size, background, color)` (`packages/vue/src/composables/useSolanaQrCode.ts`)                                 |
| `ReturnType<typeof useSolanaClient>['client']` plumbing                                            | ~15 Payvand files including `useCheckoutPayment.ts`, `budgetTransactions.ts`        | `SolanaClient` is exported from core kit but not re-exported from Vue/Nuxt roots (`packages/core/src/kit.ts:197`, `packages/vue/src/index.ts`)                                                  |
| Repeated endpoint/confirmation helpers in scripts and composables                                  | 9 scripts `endpointFor()`; `budgetTransactions.ts` poll loop                        | Core already has `getClusterEndpoint`, `confirmTransactionSignature`; Nuxt exports no DOM-free helper subpath (`packages/core/src/clusters.ts`, `transaction.ts`, `packages/nuxt/package.json`) |

## Phases

### Phase 1 — SSR server client without `ws`

- [x] Add a subscription-free server RPC client path. Options:
  - add `createServerRpcClient()` / `createReadOnlySolanaClient()` in core that calls the read-only RPC plugin path without `rpcSubscriptions`; or
  - make `packages/nuxt/src/runtime/server.ts` build a client without subscriptions.
    Prefer the smallest API that keeps `useServerSolanaClient()` read-only and does not expose wallet/signer fields.
- [x] Keep the browser client behavior unchanged; only the server/Nitro helper loses subscriptions.
- [x] Update Nuxt docs (`packages/nuxt.md`, SSR guides, troubleshooting) to remove the `vite.ssr.external: ["ws"]` workaround once fixed.
- [x] Add a regression test: build a tiny Nuxt SSR fixture/standalone smoke that imports `@vue-solana/nuxt/server` and renders without externalizing `ws`.

Verification:

```sh
pnpm --filter @vue-solana/core test
pnpm --filter @vue-solana/nuxt test
pnpm build:packages
pnpm smoke:standalone-installs
```

Phase 1 verification: `pnpm test`, `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, the docs build/typecheck, `pnpm smoke:standalone-installs`, `pnpm format`, `pnpm lint`, `pnpm pack:size`, `pnpm size:packages`, and the export/bundle checks passed. `packages/nuxt/src/runtime/server-bundle.test.ts` bundles the server entry with esbuild and fails if `ws` or the websocket channel reappears.

### Phase 2 — QR dependency pre-bundling and typed QR options

- [x] Add `@vue-solana/nuxt > @vue-solana/vue > @vue-solana/core > qrcode` to `VITE_OPTIMIZE_DEPS` in `packages/nuxt/src/module.ts` (and confirm the resolved path in a real Nuxt build).
- [x] Change `useSolanaQrCode().generate()` to accept typed options instead of `Record<string, unknown>` spread positionally. Keep backward compatibility for the existing positional `(size, background, color)` call shape if feasible; otherwise document a minor-version API change in a changeset.
- [x] Expose core styled QR capabilities (`createStyledQRCode` / `QROptions`, logo fields) through the composable so consumers can add a logo without parsing SVG.
- [x] Add tests for logo/background/margin options and for the Nuxt optimize-deps entry.
- [x] Update `apps/docs/content/guides/solana-pay.md` and locale mirrors only if the English guide changes; regenerate llms if it does.

Verification:

```sh
pnpm --filter @vue-solana/vue test
pnpm --filter @vue-solana/nuxt test
pnpm build:packages
pnpm --filter docs build
```

Phase 2 verification: `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm test:e2e`, the docs build/typecheck, `pnpm smoke:standalone-installs`, `pnpm pack:size`, `pnpm size:packages`, and the export/bundle checks passed. A real `nuxt dev` run against `examples/nuxt` wrote `@vue-solana/nuxt > @vue-solana/vue > @vue-solana/core > qrcode` to the Vite optimizer metadata, resolving to `qrcode@1.5.4/lib/browser.js`, so the module entry is confirmed end to end. The typed-options change ships a matching `minor` bump for all three packages (`.changeset/payvand-qr-options.md`).

### Phase 3 — Wallet auto-connect recovery API

- [x] Add a public recovery action, e.g. `retryAutoConnect()` / `restoreSelectedWallet()` returned by `useSolanaWallet()` or `useSolana()`. It must:
  - be silent by default (`connect({ silent: true })` semantics),
  - not prompt when the user explicitly disconnected,
  - stop on `USER_REJECTED`,
  - be safe to call multiple times and during discovery growth.
    Shipped as `useWallet().retryAutoConnect()` and on the `useSolana()` context (`useSolanaWallet()` in Nuxt). It reuses the boot gates (left connected, or `autoConnect` plus a previous selection), shares one in-flight attempt, resolves `false` instead of rejecting, and never writes the shared `error` ref.
- [x] Export the selected-wallet storage key or a read helper from a public, documented surface if consumers need it for diagnostics; prefer a library action over exposing the key.
      The action is the supported surface; the storage key stays internal and the docs point consumers at `retryAutoConnect()` instead of `localStorage`.
- [x] Document the race being solved: extension injection/discovery can arrive after the plugin's one boot-time attempt.
      Covered in the English wallets guide and all six locale mirrors, the Vue knowledge bundle, `SKILL.md`, and `AGENTS.md`.
- [x] Add plugin tests covering discovery-after-boot, user disconnect, `USER_REJECTED`, and repeated calls.
      `packages/vue/src/plugin/plugin.wallet-auto-connect-retry.test.ts`.

Verification:

```sh
pnpm --filter @vue-solana/vue test
pnpm --filter @vue-solana/nuxt test
pnpm test:e2e
```

### Phase 4 — Public types and Nuxt core-helper surface

- [x] Re-export `SolanaClient` (type) from `@vue-solana/vue` and `@vue-solana/nuxt` module entry type surface. Consider also exporting small type aliases for common handles: `UseSolanaClientReturn`, `UseSolanaWalletReturn`, `UseSignAndSendTransactionReturn`.
      The Vue root re-exports `SolanaClient` and declares the three aliases; the Nuxt module entry picks them up through its `export type * from "@vue-solana/vue"`.
- [x] Add a DOM-free Nuxt subpath for selected core helpers, e.g. `@vue-solana/nuxt/core` or `@vue-solana/nuxt/utils`. Do **not** put these in `./kit`.
  - Candidate exports: `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, `normalizeSolanaError`.
  - Keep the list small and evidence-based; do not mirror all of core.
    Shipped as `@vue-solana/nuxt/core` with exactly the candidate list. It re-exports from the core subpaths, so consumers do not add `@vue-solana/core` themselves.
- [x] Update `scripts/check-export-map.ts`, package exports, build entries, docs, and smoke consumer if a new subpath is added.
      `check-export-map.ts` reads the package export map, so it needed no code change; the exports map, build entry, docs, and standalone-install smoke consumer were updated, and `scripts/report-bundle-sizes.mjs` now measures the `core` entry too.
- [x] Add type tests / smoke-install assertions for the exported types and subpath.
      `packages/nuxt/src/runtime/core.test.ts` covers the helper values; the Nuxt standalone consumer typechecks the `SolanaClient` re-export and loads `@vue-solana/nuxt/core` at runtime.

Verification:

```sh
pnpm check:entries
pnpm check:esm-map
pnpm check:externals
pnpm build:packages
pnpm smoke:standalone-installs
```

Phase 4 verification: `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm build:packages`, `pnpm smoke:standalone-installs`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm pack:size`, and `pnpm size:packages` passed. The Vue root additions are declaration-only; the Nuxt tarball gained `core.mjs` + `core.d.ts` (18 files, still under its 20,000-byte budget).

### Phase 5 — Docs, changesets, release

- [x] Add changesets for each user-visible fix (patch/minor as appropriate).
      No new changesets needed: the Phase 1–4 changesets were consumed by the version PRs that shipped `4.12.0` through `4.14.0` (`readonly-server-client.md`, `payvand-qr-options.md`, `payvand-auto-connect-retry.md`, `payvand-phase4-public-types-core-surface.md`).
- [x] Update English docs and locale mirrors for any changed behavior. Regenerate `llms` output only when English content changed.
      Phase 1–4 docs and locale mirrors shipped with their feature PRs. Regenerated the `llms` output because the Phase 4 Nuxt docs added the `@vue-solana/nuxt/core` subpath but the generated corpus had not been refreshed. Backfilled the missing `nuxt/core` entries in the Nuxt package README, the knowledge bundle, the Vue Solana skill guide, and this handoff file (AGENTS.md), and translated the English paragraph that explains which helpers stay on the Nuxt subpath.
- [x] After publish, follow `AGENTS.md` "Post-Publish Release Checklist" for `apps/docs`: bump exact pin, `pnpm install`, commit lockfile, `pnpm --filter docs typecheck`, `pnpm --filter docs build`, smoke test `/demo`.
      Bumped `apps/docs` to the published `@vue-solana/nuxt@4.14.0`, refreshed the lockfile, ran the docs typecheck/build gates, and smoke-tested `/demo` in a browser (`Buffer` defined, no app errors).

## Risks

| Risk                                                                                                 | Impact | Mitigation                                                                                      |
| ---------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------- |
| Removing server subscriptions changes behavior for code expecting `client.rpcSubscriptions` in Nitro | Medium | Keep browser client unchanged; document server client as read-only RPC; add explicit type/test. |
| QR options API change breaks existing callers                                                        | Medium | Preserve old positional signature or ship as minor with clear changeset/migration note.         |
| Auto-connect retry could prompt unexpectedly or fight user disconnect                                | High   | Silent-only, idempotent, respect disconnect, stop on `USER_REJECTED`, cover with plugin tests.  |
| New Nuxt subpath becomes a dumping ground for core                                                   | Medium | Keep allowlist tiny, DOM-free, and justified by consumer evidence.                              |

## Definition of done

- [x] Payvand can remove `vite.ssr.external: ["ws"]` and `optimizeDeps.include: ["qrcode"]` after upgrading.
- [x] Payvand can replace `WalletConnect.vue` reconnect logic with a library action.
- [x] Payvand can style QR logos through typed library options.
- [x] Payvand can import `SolanaClient` type and selected core helpers from supported Nuxt/Vue surfaces.
- [x] All CI gates pass: format, lint, test, typecheck, build:packages, build:examples, docs build/typecheck, smoke:standalone-installs, check:entries/esm-map/externals/buffer-polyfill-declarations, size:packages, pack:size.

## Final status

Complete on 2026-12-07. Phases 1–4 shipped in `4.12.0`, `4.13.0`, and `4.14.0`; Phase 5 closed the `apps/docs` pin/lockfile/llms/documentation follow-ups on `feat/payvand-phase5-release`. The Phase 5 branch passed `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, the docs typecheck/build, `pnpm smoke:standalone-installs`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, `pnpm size:packages`, and `pnpm pack:size`. This file is kept as the record.
