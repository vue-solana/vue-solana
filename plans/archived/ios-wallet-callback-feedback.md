# iOS Wallet Callback Feedback Plan

Status: complete and archived (PR #195). Phases 0-4 landed on `test/ios-wallet-callback-feedback-phase-0`: Phase 0 locked behavior with regression tests and reclassified item 4 as docs/contract work, Phase 1 exported the public callback inspection API, Phase 2 added `iosWallet.autoHandleCallback`, Phase 3 documented deep-link `signMessage` absence, and Phase 4 pinned the silent-restore return-tab contract with tests/docs. No runtime defect was reproduced; no production callback-handling code changed in Phase 4.

This plan addresses four reported iOS wallet integration issues: non-public callback parameter names, unclear Nuxt/plugin callback-consumption ordering, missing docs for deep-link `canSignMessage` absence, and a reported `connect({ silent: true })` / return-tab empty-state flow.

## Evidence (current code)

- Callback params are hardcoded in `packages/core/src/ios-wallet/browser.ts` (`CALLBACK_PARAMS`): `data`, `nonce`, `errorCode`, `errorMessage`, `phantom_encryption_public_key`, `solflare_encryption_public_key`, `wallet_encryption_public_key`, plus internal `vue_solana_ios_request_id`.
- `hasIosWalletCallbackParams(url: URL)` exists in `packages/core/src/ios-wallet/browser.ts` and is exported by `packages/core/src/ios-wallet-discovery.ts` and `packages/core/src/ios-wallet.ts`, but not by `@vue-solana/core` root, Vue, or Nuxt; it is not documented in the core API docs.
- `handleSolanaIosWalletCallback()` (`packages/core/src/ios-wallet/callback.ts`) validates/decrypts callback params, resolves/clears pending request state, stores session on connect success, records handoff failures, and clears callback params when `clearUrl: true`.
- Nuxt registers the Vue Solana client plugin with `order: -10` (`packages/nuxt/src/module.ts`), but `packages/nuxt/src/runtime/plugin.ts` only installs the Vue plugin/selected-wallet-account context; it does not read or clear callback params.
- Vue plugin bootstrap schedules `checkConnection()` + `refreshWallets()` in `window.setTimeout(..., 0)` (`packages/vue/src/plugin.ts`). `refreshWallets()` triggers `walletRegistry.handleIosWalletCallback()` (`packages/vue/src/plugin/wallet-registry.ts`), which gates on callback params/iOS support, lazy-imports `@vue-solana/core/ios-wallet`, and calls `handleSolanaIosWalletCallback({ clearUrl: true, storage: options.iosWallet?.storage })`.
- No public hook/option exists to observe or skip callback auto-handling before URL clearing. `iosWallet` options are currently `redirectUrl`, `chains`, `cluster`, `storage`.
- iOS deep-link adapters expose connect/disconnect/transaction capabilities but no `signMessage` (`packages/core/src/ios-wallet/adapter.ts`); `useWallet().canSignMessage` reads `wallet.value?.signMessage` (`packages/vue/src/composables/useWallet.ts`), so `false` is expected.
- iOS adapter `connect()` reads callback params first when present (`readIosWalletCallback()`), then returns for `silent: true` without launching a deep link (`packages/core/src/ios-wallet/adapter.ts`). Non-silent connect launches a deep link and waits for `waitForIosWalletSession()`. Vue plugin auto-restore uses `connect({ silent: true })`; `useWallet().connect()` has no options.

## Principles / guardrails

- No commit/push unless explicitly requested.
- Keep the iOS callback/deep-link code off the eager Vue plugin graph: do not add static imports from `@vue-solana/core/ios-wallet` to `packages/vue/src/plugin.ts` or `wallet-registry.ts`. Preserve the existing lazy-import boundary.
- Do not re-export iOS wallet internals from `@vue-solana/core` root; follow existing subpath policy (`ios-wallet` / `ios-wallet-discovery`).
- Treat the reported item 4 as a reproduction-first bug: code currently reads callbacks during adapter connect when URL params are present and also during plugin bootstrap. Do not change silent-connect semantics without a failing test.
- Any English docs change must be mirrored to `apps/docs/content/locales/{de,es,fr,ja,ko,zh}` with matching heading structure/order. Regenerate tracked llms surface only as part of the actual docs-content change set.
- Keep public API additions small and documented; prefer opt-out/config over ordering hacks.

## Phase map

| Phase | Theme                                     | Size | Depends on | Result                                                                          |
| ----- | ----------------------------------------- | ---- | ---------- | ------------------------------------------------------------------------------- |
| 0     | Reproduce + decisions                     | S    | none       | Confirmed repro for item 4, API shape chosen, tests capture current behavior    |
| 1     | Public callback inspection API            | S/M  | 0          | Exported param-name constants/types and documented `hasIosWalletCallbackParams` |
| 2     | Callback handling control + ordering docs | M    | 0, 1       | Documented order/flow and supported pre-clear escape hatch                      |
| 3     | Deep-link capability docs                 | S    | 0          | Docs explain `canSignMessage` absence for iOS deep-link wallets                 |
| 4     | Return-tab/silent-connect fix             | S/M  | 0          | Confirmed fix or documented contract, with regression tests                     |

## Phase 0 — Reproduce and lock decisions

Goal: separate docs/API gaps from an actual runtime defect and lock the smallest safe API.

- [x] Reproduce item 4 with tests before code changes:
  - iOS callback params present on return URL; plugin/bootstrap refresh consumes callback and stores session.
  - After callback is consumed, a silent restore/connect path does not launch a deep link and reflects stored session state.
  - Return-tab case where session is stored by another tab (`storage` event / stored session exists) and no callback params are present in current URL.
  - Explicit disconnect remains suppressed (`autoConnectSuppressed` / persisted disconnected state).
- [x] Confirm whether the reported symptom is:
  - app checked URL after plugin cleared it (item 1/2 docs/API gap),
  - app expected silent connect to launch/wait for iOS deep link (contract mismatch),
  - or a real selection/restore bug (missing state on return tab).
- [x] Lock decisions:
  - keep `hasIosWalletCallbackParams` on ios-wallet subpaths (no core root export);
  - export param-name constants/types from ios-wallet subpaths;
  - prefer `iosWallet.autoHandleCallback?: boolean` (default `true`) as the pre-clear escape hatch; add hook only if a concrete use case requires observation without ownership.

Exit criteria: item 4 is either reproduced by a failing test or reclassified as docs/contract work; API decisions recorded in this plan.

### Phase 0 decisions

- Keep `hasIosWalletCallbackParams()` on the `@vue-solana/core/ios-wallet` and `@vue-solana/core/ios-wallet-discovery` subpaths; do not add it to the core root barrel.
- Export the callback parameter-name constants and their type from those same iOS subpaths in Phase 1. Keep the internal request-id parameter labelled internal/advanced.
- Prefer `iosWallet.autoHandleCallback?: boolean` (default `true`) as the pre-clear escape hatch in Phase 2. Add an observation hook only if a concrete use case needs raw params without taking ownership of callback handling.
- Preserve the lazy iOS import boundary: no static `@vue-solana/core/ios-wallet` import from the eager Vue plugin graph.
- Treat silent connect as restore-only until Phase 0 tests prove a real selection bug.

### Phase 0 results

Recorded on `test/ios-wallet-callback-feedback-phase-0`. No production behavior changed; this phase adds regression tests and decisions only.

- `packages/core/src/ios-wallet/browser.test.ts` pins current detection and cleanup for all eight callback parameter names, including the internal request id. This is the behavior Phase 1 must expose without changing.
- `packages/core/src/ios-wallet/callback-feedback.test.ts` proves that a real encrypted callback stores a session and clears the URL, that the cached adapter then reflects it through `connect({ silent: true })` without another `window.location.assign()`, and that a launch answered in another tab settles through the storage event with no callback params in this tab.
- `packages/vue/src/plugin/plugin.wallet-ios-callback-feedback.test.ts` proves the plugin consumes callback params during bootstrap, rebuilds discovery after the session is stored, refreshes on a session written by another tab without importing the callback handler, and keeps an explicit disconnect suppressed across later storage refreshes.
- Classification: no real selection/restore bug was reproduced. Item 4 is reclassified as docs/contract work. Silent connect is already restore-only, callback intake is already lazy and followed by a discovery rebuild, and cross-tab completion is session/storage-driven. The remaining gaps are public callback inspection (Phase 1), a documented pre-clear path (Phase 2), and explaining the silent-connect contract; an app reading URL params after plugin auto-clear or expecting silent connect to launch a link fits the reported symptom without a code defect.
- The Phase 2 decision is unchanged: `iosWallet.autoHandleCallback?: boolean`, default `true`, is the preferred escape hatch. No observation hook is justified by the reproduced cases.
- Verification: `pnpm format`, `pnpm lint`, `pnpm test` (122 files / 1,426 tests), `pnpm typecheck`, `pnpm build:packages`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm size:packages`, and `pnpm pack:size` are green. The tarballs stay under budget (core 65,818 / 66,000 bytes; Vue 88,481 / 89,000 bytes).

## Phase 1 — Public callback inspection API

Goal: let apps inspect callback URLs without hardcoding parameter names.

- [x] Add exported constants in `packages/core/src/ios-wallet/browser.ts`:
  - `IOS_WALLET_CALLBACK_PARAM_NAMES` (readonly) for public wallet callback params: `data`, `nonce`, `errorCode`, `errorMessage`, `phantom_encryption_public_key`, `solflare_encryption_public_key`, `wallet_encryption_public_key`.
  - `IOS_WALLET_REQUEST_ID_PARAM` (or equivalent) for `vue_solana_ios_request_id`, documented as internal/advanced.
  - `IOS_WALLET_ALL_CALLBACK_PARAM_NAMES` / internal full set used by detection/cleanup, preserving current behavior.
- [x] Export a param-name type if useful (`SolanaIosWalletCallbackParamName`).
- [x] Re-export constants/types from `packages/core/src/ios-wallet-discovery.ts` and `packages/core/src/ios-wallet.ts`.
- [x] Keep `hasIosWalletCallbackParams()` behavior unchanged; do not move it to core root barrel.
- [x] Add/extend tests in `packages/core/src/ios-wallet/browser.test.ts` for exported names and detection/cleanup coverage.
- [x] Update docs:
  - `apps/docs/content/packages/core.md`: document `hasIosWalletCallbackParams()` and new constants; note request-id param is internal.
  - `apps/docs/content/guides/wallets.md`: show supported pre-read pattern for apps with custom callback routes.
  - Mirror touched English docs to all locale `packages/core.md` / `guides/wallets.md` files.
  - Update `packages/core/README.md` API table if appropriate.

Exit criteria: no hardcoded param names needed for supported inspection; ios-wallet subpath exports are typed/documented; locale doc structure tests remain green.

### Phase 1 results

- Exported `IOS_WALLET_CALLBACK_PARAM_NAMES`, `IOS_WALLET_REQUEST_ID_PARAM`, `IOS_WALLET_ALL_CALLBACK_PARAM_NAMES`, and `SolanaIosWalletCallbackParamName` from `@vue-solana/core/ios-wallet` and `@vue-solana/core/ios-wallet-discovery`. `hasIosWalletCallbackParams()` stays on those subpaths only (no core root export) and still detects/clears the same full parameter set.
- `packages/core/src/ios-wallet/browser.test.ts` now pins the exported name lists and continues to cover detection/cleanup for every recognized parameter, including the internal request-id parameter.
- Documented the supported custom-callback inspection pattern in the English wallets guide and core package docs, mirrored the same structure to `de/es/fr/ja/ko/zh`, and added the new API to `packages/core/README.md`.

## Phase 2 — Callback handling control and ordering docs

Goal: make callback consumption order explicit and give apps a supported way to handle params before clearing.

- [x] Document actual behavior (English + locales):
  - Nuxt client plugin is registered with `order: -10`.
  - Vue plugin clears/consumes callback during bootstrap refresh (`setTimeout` scheduled), not inside the Nuxt plugin body.
  - Bootstrap checks `hasIosWalletCallbackParams()` then lazy-loads and calls `handleSolanaIosWalletCallback({ clearUrl: true, storage })`.
  - Core-only apps should call `handleSolanaIosWalletCallback()` early.
- [x] Add `autoHandleCallback?: boolean` to iOS wallet options (default `true`) on the shared ios-wallet options type used by Vue plugin config.
- [x] Thread option through:
  - `packages/core/src/ios-wallet/types.ts` (shared options type, if appropriate)
  - `packages/vue/src/plugin.ts` (`VueSolanaPluginOptions.iosWallet`)
  - `packages/vue/src/plugin/wallet-registry.ts` (`handleIosWalletCallback()` no-op when disabled)
  - `packages/nuxt/src/module.ts` type surface (inherited; verify)
- [x] When `autoHandleCallback` is `false`:
  - do not import/call `handleSolanaIosWalletCallback()`;
  - do not clear URL params;
  - keep normal wallet discovery/refresh behavior.
- [x] Add Vue plugin tests (`packages/vue/src/plugin/plugin.wallet-discovery.test.ts` / `plugin.test-utils.ts`) for disabled auto-handling.
- [x] Docs for the escape hatch:
  - use `iosWallet: { autoHandleCallback: false }` (or `clientPlugin: false` for full manual control) when app must read raw params first;
  - after reading, call `handleSolanaIosWalletCallback({ clearUrl: true, storage })`.

Exit criteria: apps have a documented, supported pre-clear path; no order guessing required; default behavior unchanged.

### Phase 2 results

- Added `autoHandleCallback?: boolean` (default `true`) to the shared iOS wallet options type (`packages/core/src/ios-wallet/types.ts`), so Vue plugin and Nuxt module option surfaces inherit it.
- `packages/vue/src/plugin/wallet-registry.ts` now skips callback inspection/import/clearing when `autoHandleCallback` is `false`, while normal wallet discovery continues.
- Added a Vue plugin test proving `autoHandleCallback: false` prevents the callback handler import even when callback params are present.
- Documented the real ordering/flow and the escape hatch in the wallets guide (English + `de/es/fr/ja/ko/zh`) and noted the option in the Vue/Nuxt package docs (English + locales). The docs direct manual handlers to call `handleSolanaIosWalletCallback({ clearUrl: true, storage })` with the same storage mode.

## Phase 3 — Deep-link capability docs

Goal: prevent apps from rendering broken sign-message actions for iOS deep-link wallets.

- [x] Update `apps/docs/content/guides/wallets.md` capability-gating guidance:
  - explicitly state iOS deep-link wallets (Phantom/Solflare/Backpack universal links) do not expose `signMessage`; `canSignMessage` is `false`.
  - recommend rendering an unavailable/disabled state with explanation, not a generic sign button.
- [x] Update platform support / iOS notes in the same guide if needed for consistency.
- [x] Mirror English changes to all locale `guides/wallets.md` files.
- [x] Optional: add a short code comment near iOS adapter capabilities in `packages/core/src/ios-wallet/adapter.ts` (no behavior change).

Exit criteria: docs clearly explain the expected `canSignMessage === false` case for deep-link wallets.

### Phase 3 results

- Added a short no-behavior-change comment in `packages/core/src/ios-wallet/adapter.ts` noting iOS universal-link adapters do not expose message signing.
- Updated the wallets guide capability section (English + `de/es/fr/ja/ko/zh`) to state that iOS deep-link wallets (Phantom/Solflare/Backpack universal links) do not expose `signMessage`, so `canSignMessage` is `false`, and apps should render an unavailable/disabled state with explanation instead of a generic sign button.
- Added a matching “Message signing” row to the iOS notes table in the same guides and regenerated the tracked docs llms surface.

## Phase 4 — Return-tab / silent-connect fix

Goal: make return-tab connection state reliable without regressing silent restore safety.

- [x] If Phase 0 reproduces a real bug, implement the minimal fix:
  - keep callback consumption lazy and startup-safe;
  - ensure a stored valid iOS session discovered after callback handoff can restore/select the correct wallet without launching a deep link;
  - do not override explicit disconnect or a `USER_REJECTED` silent restore;
  - do not make `silent: true` launch a wallet.
- [x] If no runtime bug is reproduced, limit code changes to tests/docs and document the contract:
  - `connect({ silent: true })` is restore-only;
  - plugin bootstrap handles callback params when present;
  - core-only apps must call `handleSolanaIosWalletCallback()` early or gate with `hasIosWalletCallbackParams()`;
  - cross-tab completion is session/storage-driven (`waitForIosWalletSession()` / storage refresh).
- [x] Add regression tests for the confirmed case in core/vue plugin tests.
- [x] Update docs (`wallets.md`, `troubleshooting.md`, locale mirrors) with the clarified contract.

Exit criteria: reported return-tab flow is covered by tests; silent restore remains non-interactive; docs match actual behavior.

### Phase 4 results

Phase 0 reproduced no runtime defect, so this phase changes no production code. The contract is now pinned by tests and documentation.

- `packages/core/src/ios-wallet/callback-feedback.test.ts` adds two cases: a silent connect with no callback and no session resolves while staying disconnected without launching, and a silent connect consumes callback params already in the URL and reports the stored session without a second deep link.
- `packages/vue/src/plugin/plugin.wallet-ios-callback-feedback.test.ts` adds the `autoHandleCallback: false` return-tab case: bootstrap leaves the URL and handler import alone, the app's own callback handling stores the session, and a wallet refresh shows the restored account without a non-silent `connect()`.
- `apps/docs/content/guides/wallets.md` gained "iOS Return Tabs And Silent Restore" and `troubleshooting.md` gained "iOS Wallet Is Disconnected After Returning From The Wallet"; both are mirrored in `de/es/fr/ja/ko/zh`, and the tracked llms surface was regenerated. The docs spell out that silent connect never launches a wallet, bootstrap clears callback params by default, manual handling needs `refreshWallets()`, cross-tab completion is `storage`-driven, and explicit disconnect/`USER_REJECTED` suppress silent restores.

## Verification

- `pnpm --filter @vue-solana/core test -- ios-wallet`
- `pnpm --filter @vue-solana/vue test -- plugin.wallet`
- `pnpm --filter @vue-solana/nuxt test`
- `pnpm typecheck`
- `pnpm build:packages`
- `pnpm check:entries`
- `pnpm check:esm-map`
- `pnpm size:packages`
- `pnpm --filter docs build` (if docs changed)
- Regenerate docs llms surface when English docs content changes (`pnpm llms` or docs package script), then commit generated files with that docs change.

## Risks / notes

- Exporting `vue_solana_ios_request_id` as a first-class public constant may encourage fragile app code; label it internal/advanced.
- A pre-clear hook adds lifecycle complexity; `autoHandleCallback: false` is the preferred minimal escape hatch.
- Moving callback handling earlier can accidentally reintroduce static iOS imports or change bootstrap timing; keep lazy import and cover with lean-import/size checks.
- Item 4 may be caused by app-side URL reading after auto-clear; avoid speculative behavior changes.
