# AI Agent Handoff

This file tracks the current repository state, major changes made, and follow-up work so future AI agents can continue quickly.

## Agent Workflow Rules

- **Never commit, amend, or push unless the user explicitly asks for it in the current request.** "Fix", "implement", or "proceed with the plan" does not imply a commit; leave the changes in the working tree and report what changed.
- Do not invent commit messages ahead of time. When asked to commit, use a conventional-commit message that describes the actual diff.
- Treat uncommitted changes you did not make as the user's work: investigate before editing or reverting them.

## Repository Goal

Build a monorepo for Vue and Nuxt libraries that help developers use Solana from Vue applications, similar in spirit to Solana's React libraries but idiomatic for Vue/Nuxt.

## Current Architecture

The repository is a pnpm workspace with three initial packages:

- `@vue-solana/core`: framework-agnostic Solana primitives, config, RPC connection helpers, wallet types, and transaction helpers.
- `@vue-solana/vue`: Vue plugin, provide/inject context, and composables.
- `@vue-solana/nuxt`: Nuxt module that installs the Vue plugin and auto-imports composables.

Workspace files:

- `package.json`: root scripts and shared dev dependencies.
- `pnpm-workspace.yaml`: includes `packages/*`, `apps/*`, and `examples/*`.
- `tsconfig.base.json`: shared strict TypeScript config and workspace path aliases.
- `.gitignore`: ignores dependencies, build outputs, logs, env files, editor files, and temp files.
- `e2e/`: Playwright suite that drives both example apps.

## Implemented Packages

### `packages/core`

Implemented files:

- `src/types.ts`: shared `SolanaConfig`, `SolanaContext`, `SolanaWallet`, and transaction types.
- `src/clusters.ts`: cluster names and endpoint resolution (`mainnet` with a `mainnet-beta` alias).
- `src/kit.ts`: `createSolanaClient()` — the official Kit stack (`solanaRpc`, `rpcAirdrop`) plus `payer` / `payerSecretKey` resolution. Also exports `createReadOnlySolanaClient()`, a subscription-free HTTP RPC client for server-side reads: it installs only `rpc`, so bundlers can drop Kit's Node `ws` channel. The `SolanaRpcClient` type (`Pick<SolanaClient, "rpc">`) is accepted by the core read helpers, and `resolveSolanaEndpoints()` in `src/clusters.ts` keeps endpoint resolution shared. The `kit` subpath is a full `export * from "@solana/kit"` mirror (values + types); the root barrel resolves the only clashing names (`SolanaError`, `SolanaErrorCode`, `isSolanaError`, `TransactionStatus`, `isAbortError`) to this package's own.
- `src/rpc-transport.ts`: opt-in HTTP RPC retry/failover transport (`createSolanaRpcTransport()`). It returns Kit's default transport unchanged when only one endpoint is configured and retries are off, classifies 429/408/5xx/network failures as retryable (honouring `Retry-After`), applies bounded jittered backoff, walks `ordered` or `round-robin` endpoints, never replays sends under the default policy, never retries aborts, and throws `RpcTransportError` with non-secret attempt details when the budget is exhausted. WebSocket subscriptions are never touched.
- `src/rpc.ts`: `createSolanaContext()`.
- `src/wallet.ts`: wallet connection assertions and `resolveWalletTransactionSigner()` (bridges a connected `SolanaWallet` to a Kit `TransactionModifyingSigner` over `wallet.signTransaction()`, one transaction per prompt, returning the wallet's decoded `messageBytes` paired with their verified signature and preserving or re-deriving the lifetime constraint).
- `src/transaction.ts`: `signAndSendTransaction()` and `confirmTransactionSignature()` helpers.
- `src/action.ts`: reactive async action store shared by the Vue composables.
- `src/address.ts`: address input parsing helpers (ref/getter unwrapping is depth-capped at 32 levels, so a cyclic input throws `INVALID_ADDRESS` instead of overflowing the stack).
- `src/errors.ts`: barrel re-exporting `base.ts` (`SolanaErrorCode`, `SolanaError`, `SolanaErrorOptions`, `createSolanaError`, `isSolanaError`), `specialized.ts` (`RpcTransportError` / `RpcTransportFailureDetails`, `PartialSignAndSendError`), and `normalize.ts` (`normalizeSolanaError` and legacy rejection detection). `src/errors/wallet-standard.ts` (upstream Wallet Standard code map, `context.featureName` extraction, and readable fallback for production decode-instruction messages) is internal to `normalize.ts` and deliberately not re-exported by the barrel. `apps/docs/scripts/generate-api-surface.mjs` and `apps/docs/agent-surface-consistency.test.ts` parse the code union from `src/errors/base.ts`.
- `src/fee-policy.ts`: `resolveFeePolicy()` — fixed compute-budget presets, local caps, buffer math, and an explainable fee budget over a Kit message.
- `src/diagnostics.ts`: `buildDiagnosticReport()` / `createTransactionDiagnostics()` — pure, RPC-free join of history, simulation, error, fee-budget, and app-supplied program-label data into an explainable report; no instruction decoding, memo interpretation, token-transfer categorization, or retry.
- `src/program-client.ts`: generic `ProgramCodec`-based helpers for generated clients — decoded account fetch/subscribe snapshots with slot/address metadata, `logsNotifications` event parsing, and explicit `abortSignal` / `commitment` support. No IDL parsing, codegen, program registry, or program-specific dependency.
- `src/timeout.ts`: `withTimeout()` helper.
- `src/token-accounts.ts`: token account info types, program-address constants, and shared parsed-account reads.
- `src/token-portfolio.ts`: `getTokenPortfolio()` — read-only classic SPL token aggregation by mint, with decimals resolution, UI amounts, totals, and unresolved-mint reporting.
- `src/token-portfolio-2022.ts`: `getTokenPortfolio2022()` — opt-in Token-2022 portfolio read kept out of the root barrel and eager import graph.
- `src/solana-pay.ts` + `src/solana-pay/*`: Solana Pay URL encode/parse, reference helpers, and QR rendering, implemented directly on Kit with a lazily imported `qrcode`.
- `src/solana-pay-confirmation.ts`: `createSolanaPayReference()` and `verifySolanaPayPayment()` polling over `getSignaturesForAddress(reference)`.
- `src/solana-pay-status.ts`: `getSolanaPayPaymentStatus()` non-verifying status read.
- `src/buffer-polyfill.ts`: `installSolanaBufferPolyfill()`.
- `src/wallet-standard.ts` + `src/wallet-standard/*`: Wallet Standard discovery, chain support, and adapter.
- `src/mobile-wallet.ts`: Android MWA registration via `@solana-mobile/wallet-standard-mobile`.
- `src/ios-wallet.ts` + `src/ios-wallet/*`: iOS browser wallet adapter, deep links, and callback handling. Storage is split by concern: `storage.ts` holds the mode/key/JSON primitives, `session-storage.ts` the session records plus the cross-tab `waitForIosWalletSession()` / `subscribeIosWalletStorageChanges()`, and `pending-request-storage.ts` the pending requests. Pending requests and sessions are keyed per wallet under `vue-solana:ios-wallet:pending:<walletId>` / `...:session:<walletId>` in `localStorage` by default, because iOS can deliver the callback to a different tab than the one that launched the link; `iosWallet.storage: "session"` opts into the previous per-tab `sessionStorage` behavior. Pending requests expire after ten minutes and are swept on discovery, `connect()` waits on `waitForIosWalletSession()` (storage event) so a session written by another tab settles it, and the Vue plugin refreshes discovery from `subscribeIosWalletStorageChanges()`.
- `src/index.ts`: package exports.

### `packages/vue`

Implemented files:

- `src/plugin.ts`: `createSolanaPlugin()` and `VueSolana` alias.
- `src/injection.ts`: Vue injection key and context type.
- `src/kit.ts`: re-exports all of `@solana/kit` via `export *` (with root-barrel clashing names resolved in favour of core).
- `src/composables/useSolana.ts`: access injected Solana context.
- `src/composables/useSolanaClient.ts`: the active Kit client and its `rpc` surface.
- `src/composables/useRpc.ts`: expose cluster, endpoint, endpoints, and client.
- `src/composables/useConnection.ts`: deprecated alias returning the Kit client.
- `src/composables/useWallet.ts`: expose wallet state, connect, disconnect, `setWallet()`, and `retryAutoConnect()` (the silent recovery action for a wallet extension that injects after the plugin's one boot attempt; suppressed by an explicit disconnect, a `USER_REJECTED` silent restore, or a silent restore with no prior authorization, and re-enabled by selecting a wallet again).
- `src/composables/useWallets.ts`: wallet discovery list, selection, and refresh.
- `src/composables/useBalance.ts`: read lamport balance for a public key/address.
- `src/composables/useAccountInfo.ts`: read account data through the context RPC.
- `src/composables/useProgramAccounts.ts`: read program-owned accounts.
- `src/composables/useProgramAccount.ts`: reactive decoded account read over `useTrackedData`, with a `subscribe: false` one-shot path over `useRequest`.
- `src/composables/useProgramEvents.ts`: live decoded program events from `logsNotifications`, bounded by `maxEvents` with stale-stream supersede and scope disposal.
- `src/composables/useProgramInstruction.ts`: explicit `send()` state for one generated-client instruction via `useSendTransaction`; never submits automatically.
- `src/composables/useTokenAccounts.ts` / `useTokenBalance.ts`: SPL token account reads.
- `src/composables/useTokenPortfolio.ts`: reactive, read-only token portfolio with classic default, opt-in Token-2022 dynamic import, and slot-driven invalidation.
- `src/composables/useSignatureStatus.ts`: poll a signature's confirmation status.
- `src/composables/useTransactionConfirmation.ts`: map a Kit confirmation to a display status.
- `src/composables/useAirdrop.ts`: devnet airdrop action.
- `src/composables/useTransaction.ts`: generic async transaction state helper (built on `createSolanaActionStore`).
- `src/composables/useSignAndSendTransaction.ts`: sign/send via current wallet.
- `src/composables/useSignMessage.ts`: sign an arbitrary message via the current wallet.
- `src/composables/useAction.ts`: generic async action state machine over `@vue-solana/core/action`.
- `src/composables/useRequest.ts`: one-shot request with stale-while-revalidate and source watching.
- `src/composables/useSubscription.ts`: live data over Kit reactive stream stores.
- `src/composables/useTrackedData.ts`: slot-deduplicated fetch + subscription over Kit's slot-tracking store.
- `src/composables/useSignIn.ts`: wallet Sign In With Solana (SIWS) trigger.
- `src/composables/useSolanaPay.ts`: builds/parses Solana Pay transfer requests with a generated reference and verifies settlement.
- `src/composables/useSolanaPayConfirmation.ts`: interval polling of `getSolanaPayPaymentStatus()`.
- `src/composables/useSolanaQrCode.ts`: SVG QR rendering through `createQR()` / `createStyledQRCode()`, with typed `SolanaQrCodeOptions` and the legacy positional call shape.
- `src/composables/useSolanaQrScanner.ts`: camera + `BarcodeDetector` scanning with `parseURL()` validation, browser-only. Frames go to `BarcodeDetector` first, then to an optional custom `decoder` (`SolanaQrDecoder`, sync or async) and finally to the lazy `jsqr` decoder; `useBuiltInDecoder: false` skips the `jsqr` fetch. Decoder failures (throw, rejection, or more than a two-second budget) are treated as "no result for this frame", and a session counter discards frames from a stopped or restarted scanner. No decoder dependency is bundled.
- `src/composables/useSelectedWalletAccount.ts`: app-wide selected wallet account context (persistence via `src/plugin/selected-wallet-account-storage.ts`, component in `src/components/SelectedWalletAccountProvider.ts`).
- `src/composables/useSignTransactions.ts` / `useSignAndSendTransactions.ts`: batch wallet requests with singular fallbacks.
- `src/composables/useSignTransactionMessageWithSigners.ts`: multi-signer Kit `TransactionMessage` signing (`extraSigners`, wallet bridged via `resolveWalletTransactionSigner()`, `client.payer`/`identity`, `createNoopSigner()` co-signer placeholders) in two phases (modifying signers then concurrent partial signers over final bytes, with the signature dictionary rebuilt to exact required signer keys). Signs only, never sends; cancellation (supersede, `reset()`, scope disposal, `options.abortSignal`) rejects with the `AbortError` reason without writing `error` or `"error"` status.
- `src/composables/wallet-account-signer.ts`: shared wallet-account signer helpers (account/address resolution, `getAccountSigningWallet()` guard, `solana:` chain validation).
- `src/composables/useWalletAccountMessageSigner.ts`: Kit `MessageModifyingSigner` backed by a wallet account.
- `src/composables/useWalletAccountTransactionSigner.ts`: Kit `TransactionModifyingSigner` backed by a wallet account, preserving or re-deriving the lifetime constraint.
- `src/composables/useWalletAccountTransactionSendingSigner.ts`: Kit `TransactionSendingSigner` that signs and submits through the wallet, with a singular sequential fallback.
- `src/composables/useClientCapability.ts`: fail-fast client capability assertions.
- `src/composables/useComputeBudget.ts`: `useComputeBudget()` / `useFeePolicy()` — reactive, capped compute-budget resolution with abort-on-supersede and scope disposal.
- `src/composables/useTransactionDiagnostics.ts`: `useTransactionDiagnostics()` — reactive, RPC-free diagnostic report builder over history/simulation/error/fee-budget/label sources with supersede and scope disposal.
- `src/composables/usePayer.ts`: `usePayer()` / `useIdentity()` reactive Kit client signers.
- `src/composables/usePlanTransaction.ts`: `usePlanTransaction()` / `usePlanTransactions()` over the client planning capability.
- `src/composables/useSendTransaction.ts`: `useSendTransaction()` / `useSendTransactions()` over the official Kit RPC plan-sending executor.
- `src/composables/decode-base64.ts`: shared base64 decoding helper.
- `src/swr.ts`: SWR cache-keyed adapters over `useRequest` / `useSubscription` / `useTrackedData`.
- `src/index.ts`: package exports. Its root barrel also re-exports the `SolanaClient` type and declares `UseSolanaClientReturn`, `UseSolanaWalletReturn`, and `UseSignAndSendTransactionReturn` so Vue and Nuxt apps can name client handles and composable returns without importing `@vue-solana/core` or writing `ReturnType<typeof useSolanaClient>`.

Every composable in `src/composables/` also has a top-level subpath re-export in `src/` (for example `src/useSendTransactions.ts`) so Nuxt can auto-import it by name.

`@vue-solana/nuxt` surfaces the same types through `export type * from "@vue-solana/vue"`.

`packages/vue/build.release.config.ts` drives the published `build` script. It batches the declaration rollup because unbuild's single-pass DTS build needs more than 8 GB of heap with the current entry list and OOMs in CI. `build.config.ts` remains the single source of truth for entries (`pnpm check:entries` reads it) and for `dev`/stub builds. Do not fold the batching back into one declaration pass without a new memory measurement.

Error-code policy for the action composables: `useExecution()` (the shared supersede-and-report state machine) normalizes any failure that is not already a `SolanaError` to `RPC_FAILURE` by default, because most callers do network work. It takes a `failureCode` option for the exceptions: `useSignMessage()`, `useSignIn()`, and `useSignTransactions()` pass `WALLET_FAILURE`, since they only talk to the wallet and a transport failure there is not a network error. The sign-and-send pair keeps the RPC default because it does reach the network. Specific codes thrown before the wallet or RPC call (`NO_WALLET_SELECTED`, `WALLET_NOT_CONNECTED`, `WALLET_FEATURE_UNSUPPORTED`, `USER_REJECTED`, `INVALID_SIGNATURE`) pass through unchanged. Malformed _options_ are `INVALID_INPUT`, not a transport code — `useSignatureStatus()` reports `pollIntervalMs <= 0` that way.

Kit 8 reactive-store note: the stores from `@solana/subscribable` call Node's `setMaxListeners` on `AbortSignal`, so tests exercising them (or composables built on them) must run under the `node` vitest environment — tag those files with `// @vitest-environment node`.

### `packages/nuxt`

Implemented files:

- `src/module.ts`: Nuxt module with `solana` config key. It deliberately omits `wallet`, `payer`, and `payerSecretKey` from `ModuleOptions` and strips them from public runtime config. `runtimeConfig.public.solana` is merged per key with precedence explicit module option > `runtimeConfig.public.solana` > module default, so a default never clobbers an explicit public value. `solana.clientPlugin: false` skips the module's runtime plugin so the app can install `createSolanaPlugin` itself (for example to attach a client-only `payer`); installing both would create two contexts and two wallet subscriptions.
- `src/imports.ts`: maps every composable to its `useSolana*` auto-import alias.
- `src/runtime/plugin.ts`: installs the Vue Solana plugin using public runtime config.
- `src/runtime/server-plugin.ts`: request-scoped SSR context. It builds a `createReadOnlySolanaClient()` from the public connection config, including `endpoints` / `transport`, and casts it to `SolanaClient` because the shared context type still advertises subscriptions; the client intentionally has no `rpcSubscriptions`, which keeps Kit's Node `ws` channel out of Nitro output.
- `src/runtime/server.ts`: `@vue-solana/nuxt/server` utilities. `createServerSolanaClient()` / `useServerSolanaClient()` accept only `cluster`, `endpoint`, `endpoints`, `transport`, and `commitment`, strip wallet/payer/`wsEndpoint` fields at runtime, and return `ReadOnlySolanaClient`. `src/runtime/server-bundle.test.ts` bundles the entry with esbuild and fails if `ws` or the websocket channel reappears.
- `src/runtime/core.ts`: `@vue-solana/nuxt/core`, a deliberately narrow DOM-free helper subpath. It re-exports `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint` (from `@vue-solana/core/clusters`), `confirmTransactionSignature` (`/transaction`), and `createSolanaError`, `isSolanaError`, `normalizeSolanaError` (`/errors`) so Nuxt apps can use them without adding `@vue-solana/core` as a direct dependency. It is not a core mirror; do not add wallet, browser, or reactivity APIs. `src/runtime/core.test.ts` covers the helper values.
- `src/runtime/kit.ts`: re-export of the core Kit helpers (full `@solana/kit` mirror via core).
- `src/module.integration.test.ts` + `test/fixture/`: loads the real module through `@nuxt/kit`'s `loadNuxt` (no build, no dev server) to cover defaults, public-config merge/strip, non-object `public.solana`, and the `clientPlugin: false` branch. The fast `src/module.test.ts` mocks `defineNuxtModule` as identity — keep both; the integration file is the only one that would catch a real-wrapper regression.
- `nuxt/schema` augmentation: lives in `src/module.ts` (shipped with the module entry), not a separate runtime file.

Auto-imported Nuxt composables (source of truth: `packages/nuxt/src/imports.ts`):

- `useSolana()`, `useSolanaClient()`, `useSolanaRpc()`, `useSolanaConnection()`
- `useSolanaBalance()`, `useSolanaAccountInfo()`, `useSolanaProgramAccounts()`
- `useSolanaTokenAccounts()`, `useSolanaTokenBalance()`, `useSolanaTokenPortfolio()`, `useSolanaSignatureStatus()`, `useSolanaTransactionConfirmation()`
- `useSolanaProgramAccount()`, `useSolanaProgramEvents()`, `useSolanaProgramInstruction()`
- `useSolanaWallet()`, `useSolanaWallets()`, `useSolanaSignMessage()`, `useSolanaSignIn()`
- `useSolanaAirdrop()`, `useSolanaAction()`, `useSolanaClientCapability()`, `useSolanaComputeBudget()`, `useSolanaTransactionDiagnostics()`, `useSolanaRequest()`, `useSolanaSubscription()`, `useSolanaTrackedData()`
- `tryUseSolana()`, `clearSwrCache()`, `deleteSwrKey()`
- `useSolanaTransaction()`, `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`
- `useSolanaSelectedWalletAccount()`
- `useSolanaSignTransactions()`, `useSolanaSignTransactionMessageWithSigners()`, `useSolanaSignAndSendTransaction()`, `useSolanaSignAndSendTransactions()`
- `useSolanaWalletAccountMessageSigner()`, `useSolanaWalletAccountTransactionSigner()`, `useSolanaWalletAccountTransactionSendingSigner()`
- `useSolanaPayer()`, `useSolanaIdentity()`
- `useSolanaPlanTransaction()`, `useSolanaPlanTransactions()`
- `useSolanaSendTransaction()`, `useSolanaSendTransactions()`
- `useSolanaPay()`, `useSolanaPayConfirmation()`, `useSolanaQrCode()`, `useSolanaQrScanner()`

The module also auto-imports the four values an app needs when it sets `solana.clientPlugin: false` to install a client-only `payer`: `createSolanaPlugin()`, `solanaInjectionKey()`, `selectedWalletAccountInjectionKey()`, and `createSelectedWalletAccountContext()`.

The runtime plugin also installs the selected wallet account context app-wide (`createSelectedWalletAccountContext` + `selectedWalletAccountInjectionKey`).

## Solana Dependency Decision

The code switched from `@solana/web3.js` to `@solana/web3-compat` in v1, then to `@solana/kit` in v2.0.0. `@solana/web3-compat` is fully removed from every package; the context has no `connection`, the legacy `web3` subpaths are deleted, and the wallet exposes `publicKey: Address`.

Current package dependency:

- `@solana/kit@^8.7.0` (with `@solana/kit-plugin-rpc@^0.23.0` in `packages/core`). The `pnpm-workspace.yaml` `overrides` entry must always equal this range; two Kit copies mean two `SolanaError` classes, so `isSolanaError()` from one rejects errors thrown by the other.

Kit surface rule: the `kit` subpaths of all three packages are a full `export * from "@solana/kit"` mirror, not a curated list. Consumers must never have to add `@solana/kit` to their own `package.json` (pnpm's strict `node_modules` does not even resolve it from `packages/vue`). The only names resolved by hand are the four listed above, and they are resolved in the root barrels only — never inside the `kit` subpaths, which must stay a faithful mirror.

v3 module format: the packages publish ESM only (`emitCJS` and every `require` export condition are gone, and there is no top-level `main`). A CommonJS `require()` of the package or any subpath fails. This is documented as a troubleshooting entry in `apps/docs/content/troubleshooting.md` (changesets are consumed and deleted at release time, so cite that file rather than a `.changeset/*.md` name); keep them in sync if the format ever changes again. The `SMOKE_TEST` matrix in `scripts/smoke-standalone-installs.mjs` is the gate that catches a broken `exports` map.

Client transaction stack:

- `createSolanaClient()` chains `createClient()`, `solanaRpc()`, and `rpcAirdrop()` from `@solana/kit-plugin-rpc`. It does **not** call `rpcTransactionPlanner()` or `rpcTransactionPlanSendingExecutor()` — `solanaRpc()` already installs `planTransaction(s)` and `sendTransaction(s)` itself (verified against `@solana/kit-plugin-rpc@0.23.0`). The default client therefore exposes those capabilities with no extra plugin; the send-and-confirm path settles at `confirmed` commitment.
- Clients built by hand (for example inside `apps/docs/app/plugins/`) do not get those capabilities for free. `useClientCapability()` fails fast when a composable is called against a client missing `planTransaction`, `sendTransaction`, and friends.
- The plan and send hooks also assert `payer` (`["sendTransaction", "payer"]`, `["planTransactions", "payer"]`, …), because Kit reads `client.payer` to set the fee payer. Without a payer they used to die inside Kit with `Cannot read properties of undefined (reading 'address')`; now the hook throws `MissingClientCapabilityError` at setup time. The hooks no longer accept a transaction message that carries its own embedded signer in place of a `payer`.

Signer configuration and security:

- `payer` (a Kit `TransactionSigner`) and `payerSecretKey` (base64-encoded 64-byte Ed25519 keypair, secret key first) stay available on direct core/Vue `createSolanaClient()` calls. `resolvePayerFromSecretKey()` validates the length, derives the public half, and throws when the pair is inconsistent.
- Nuxt never accepts or forwards `payer` or `payerSecretKey`: they are omitted from `ModuleOptions` and stripped from public runtime config. Never put a raw secret or a funded key in browser-visible Nuxt config; use a trusted server/relayer boundary, or a client-only ephemeral signer for demos (`examples/nuxt/app/plugins/demo-payer.client.ts`).
- The Wallet Standard adapter verifies `signMessage` / `signIn` results against the account's **public key bytes** with Kit's `verifySignature()` (`packages/core/src/wallet-standard/verify-wallet-signature.ts`) before resolving, throwing `INVALID_SIGNATURE` on mismatch. `signIn` additionally binds the result to the account the caller expected (explicit `input.address`, else the active account) and rejects any account absent from `wallet.accounts`, so a wallet cannot substitute an account it controls. It is best-effort: when Ed25519/WebCrypto is unavailable the key import fails and a well-formed signature resolves unverified, but the signature-length check runs first and still rejects malformed signatures. Transaction signatures are not verified. Server-side verification stays mandatory — the client check is defense-in-depth only.
- Android MWA `signMessage` does not go through MWA's `solana:signMessage`. `registerSolanaMobileWallet()` exposes `signMessages` on the authorization store, and the adapter routes MWA message signing through `signMobileWalletMessages()` (`packages/core/src/mobile-wallet/session.ts`), which runs its own `transact` session. MWA re-authorizes with the cached `auth_token` before every request and, when the wallet rejects it, clears the session and leaves the request pending forever (`#transact` awaits a never-settling promise once `#connectionGeneration` moves). Phantom on Android Chrome rejected even a token issued seconds earlier. The own session falls back to a fresh `authorize` in the same session and caches the new token. Transaction signing (`signTransactions`) runs through the same session, each batch in one wallet visit. Sign-and-send in that session is signed there and submitted through the app RPC (the registry's `sendTransaction`), never through MWA's `sign_and_send_transactions`: Phantom on Android answered `authorize` and then never answered that request (no prompt, a 120 s timeout in `useSignAndSendTransaction`); only an app that registers MWA itself falls back to MWA's features, where the adapter's `whileMobileWalletAuthorized()` turns the hang into a `WALLET_NOT_CONNECTED` rejection. With Phantom every signing request therefore shows an app-approval screen first; that is documented in the wallets guide (all locales).
- Only one wallet stays authorized for the app. Every adapter built by `createSolanaWalletRegistry()` has its `connect` replaced in place (`makeConnectExclusive`, `packages/vue/src/plugin/wallet-registry.ts`) so a successful connect then disconnects **every other discovered wallet**. The sweep runs over discovery, not over the adapter cache: a wallet authorized in an earlier page session has no adapter and would otherwise keep answering signing requests (the reported symptom was a Phantom connection whose `signMessage` opened Backpack). Uncached wallets are disconnected through `disconnectSolanaStandardWallet()` (`packages/core/src/wallet-standard/adapter.ts`), which reads `standard:disconnect` straight off the wallet, and cached ones through their adapter (both the object and primitive caches) so the cached account clears too. A discovered entry counts as "the wallet being connected" when the wallet object matches **or** when `name` + `source` match, because an extension that unregisters and re-registers arrives as a new wallet object and must not be deauthorized by its own connect. Each disconnect is bounded by a 2 s timeout and `connect()` awaits the sweep, so the guarantee holds once the promise resolves. Per-wallet failures are swallowed so they never fail the connect that succeeded. `connect` is replaced in place, not wrapped in a `Proxy`, to keep adapter identity (the registry caches it) and the `publicKey`/`connected` getters interception-free.

Development-time type shim:

- `types/buffer.d.ts`

This repo-local shim allows TypeScript to resolve the browser `buffer/` subpath used by `@vue-solana/core/buffer-polyfill`. Runtime imports still use the real `buffer` package.

Published package workaround:

- `packages/core/types/buffer.d.ts`
- `packages/core/scripts/prepare-declarations.mjs`

The core build runs `prepare-declarations.mjs` after `unbuild` to add triple-slash references from generated declarations that mention `buffer/`, so fresh consumers do not need a local `buffer/` shim for `@vue-solana/core/buffer-polyfill`.

## Bundle and Tarball Size Invariants

These rules exist because they were measured regressions that were silently reintroduced once. Re-check them after touching any barrel, `exports` map, or `package.json` `files`.

**1. The `@vue-solana/core` root barrel must NOT re-export `./buffer-polyfill`.** It was removed on 2026-10-05. `buffer-polyfill.ts` does `export { Buffer } from "buffer/"`, and `buffer/index.js` has module-level side effects, so a root-barrel re-export pinned the Node Buffer polyfill into the initial chunk of every consumer — 27 KB of the 145 KB a bare `import { createSolanaClient } from "@vue-solana/core"` cost. `@vue-solana/core/kit` was already 117.5 KB under that older esbuild method, exactly what the root barrel cost then; the current report measures 247.2 KB for `kit` and 290.1 KB for the root. Only apps that serialize transactions in a browser need it, and they reach it through the `@vue-solana/core/buffer-polyfill` subpath (mirrored by `@vue-solana/vue/buffer-polyfill` and `@vue-solana/nuxt/buffer-polyfill`). Never add that `export *` back. `@vue-solana/vue/src/index.ts` never re-exported it, so vue was never affected.

**2. The `@vue-solana/core` root barrel must NOT re-export `./ios-wallet` or `./mobile-wallet`.** Same class as rule 1: `ios-wallet/deep-links.ts` pulls `crypto.ts` (static `tweetnacl`, ~32 KB) and `mobile-wallet.ts` statically imports `@solana-mobile/wallet-standard-mobile` (~98 KB with its protocol graph). Only apps that use those wallets pay for them, through `@vue-solana/core/ios-wallet` and `@vue-solana/core/mobile-wallet`; the dependency-free `isSolanaMobileWalletSupported()` gate stays available through `@vue-solana/core/mobile-wallet-support`. Never add those `export *` back.

**3. All three packages exclude `.d.mts` from their tarballs** via `"files": ["dist", "!dist/**/*.d.mts", ...]`. unbuild with `declaration: true` writes a byte-identical `.d.mts` next to every `.d.ts` (in `dist/shared/unbuild.*.mjs`, `.d.mts` is unconditional and `.d.ts` is the extra). That was 97 KB of dead weight across core and vue, plus 4 files in nuxt. `@vue-solana/nuxt` **used to** be exempt: its `exports` pointed `"types"` at `./dist/module.d.mts`. It was not — the byte-identical `module.d.ts` sits right next to it and resolves identically (the package is `"type": "module"`, so a `.d.ts` is already ESM). Both `types` fields now point at `.d.ts` and nuxt excludes them like the others. Before adding or removing an `exports` subpath, re-verify which `.d.mts` are actually referenced rather than assuming; a `files` negation is only safe because of that check.

**4. The core and Vue tarball budgets are deliberately 78,000 / 129,000 bytes.** Phase 3 raised it from 50,000 after the two token-portfolio entries and their declarations moved the measured tarball from 49,989 to 52,214 bytes. Phase 4 added the program-client entry and its declarations, moving the measured core tarball to 55,074 bytes and the Vue tarball to about 84.1 KB; the matching Vue budget is 85,000. Phase 5 added the crypto-free `./ios-wallet-discovery` entry and its declarations, moving the measured core tarball to about 56.5 KB. The Payvand Phase 1 read-only client, endpoint resolver, and their declarations moved it to 57,380 bytes; the review follow-up that aligned its default RPC config with the full client moved it to 57,648 bytes. The opt-in RPC retry/failover transport (`src/rpc-transport.ts`) and its declarations moved it to 62,545 bytes, so the core budget became 64,000. The iOS wallet shared-storage fix (per-wallet pending keys, `waitForIosWalletSession()`, `subscribeIosWalletStorageChanges()`, the `storage` option, and their declarations) moved it to 65,256 bytes, so the core budget became 66,000. Phase 1 of the iOS callback-feedback plan added exported callback param-name constants/types and their declarations, moving the measured core tarball to 66,452 bytes, so the core budget became 67,000. The Payvand Phase 2 typed QR options and their declarations moved the Vue tarball to 85,605 bytes, so the Vue budget is 87,000; the Payvand Phase 3 `retryAutoConnect()` action and its declarations moved it to 87,236 bytes, so the Vue budget became 89,000. The advisory send-policy helper/composable and their declarations moved the measured core tarball to 67,815 bytes and Vue to 90,501 bytes, so the budgets became 69,000 / 92,000. The Kit 8.7.0 / kit-plugin-rpc 0.23.0 upgrade expanded the inlined RPC/type declarations (core 71,673 bytes, Vue 116,135 bytes) with no public API removals, so the budgets became 73,000 / 118,000. The opt-in websocket signature-confirmation subpath (`src/transaction-confirmation-live.ts` plus shared confirmation helpers) and the `subscribe` option on `useTransactionConfirmation()` moved them to 73,998 / 118,369 bytes. Kit signer composition (`resolveWalletTransactionSigner` in core `src/wallet.ts` plus the `useSignTransactionMessageWithSigners` composable, top-level subpath, and declarations) moved them to 74,938 / 122,809 bytes. Hardening the bridge into a `TransactionModifyingSigner` and the two-phase multi-signer composable moved them to 75,941 / 126,444 bytes, so the budgets are now 78,000 / 129,000. The classic token helper stays a root export; Token-2022 stays a separate subpath. Keep the headroom rather than trimming public API; re-measure before changing it again.

Phase 5 removed the former iOS wallet weight from the Vue eager chunk. With the named-import row added to `scripts/report-bundle-sizes.mjs` (esbuild, built `exports`, `vue` external, static chunks included), `import { createSolanaPlugin } from "@vue-solana/vue"` fell from 190.1 KB on the parent branch to 152.7 KB minified (37.4 KB, ~20%) and 47.1 KB gzip; the removed weight is `tweetnacl/nacl-fast.js` (~32.9 KB) plus iOS glue. Plugin bootstrap now imports the crypto-free `@vue-solana/core/ios-wallet-discovery` entry; request ids come from WebCrypto (`src/ios-wallet/request-id.ts`); the deep-link chunk is warmed up after iOS support is detected so the adapter's `await import()` is a cache hit inside the user gesture, while the callback module loads only when the URL carries wallet response params. `handleSolanaIosWalletCallback()` stays synchronous in the full `@vue-solana/core/ios-wallet` entry, and the plugin gates its import behind `hasIosWalletCallbackParams()` plus iOS checks; a successful callback always refreshes discovery, even if another refresh raced the lazy import. The original deferred plan is `plans/deferred/bundle-performance-followups.md`; `scripts/check-lean-imports.mjs` now fails on any static `tweetnacl` or full iOS entry edge from a Vue export (the old `IOS_DEBT_*` exemptions are gone). mobile-wallet + qrcode (~98 KB) is correctly lazy behind `import("@vue-solana/core/mobile-wallet")` in `packages/vue/src/plugin.ts`, and `pnpm size:packages` walks every `packages/vue/dist/*.mjs` static import graph so a new static heavy edge fails CI. It then runs `scripts/report-bundle-sizes.mjs`, which prints minified + gzip sizes per public entry (esbuild, `vue` and `#app` external, `export *` so no tree-shaking, dynamic imports excluded), including the Nuxt runtime plugin, measured by file because it is not an `exports` subpath; that half is report-only, with no budgets. It passes `tsconfigRaw: "{}"` on purpose: without it esbuild applies the workspace `paths` aliases and measures `src/` instead of `dist/`.

## Documentation

- `README.md`: package overview, development commands, v2 Kit migration note, and project TODOs.
- `knowledge-bundle/`: OKF-formatted knowledge files for AI agents (concepts, guides, package references).
- `knowledge-bundle/guides/getting-started.md`: install snippets, Vue setup, Nuxt setup, and detailed manual devnet testing guide.
- `plans/`: implementation tracker for the multistep tasks and implementations.
- `examples/vue-vite/README.md` and `examples/nuxt/README.md`: runnable example app walkthroughs.
- `apps/docs/content/guides/`: the docs site guides, each mirrored in `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/guides/`. Solana Pay lives in `solana-pay.md` (transfer request + QR, scan/validate, settlement by reference); the example apps' `SolanaPayPanel` / `SolanaPayScannerPanel` panels and the matching e2e specs are the runnable counterpart. Transaction diagnostics are documented in `errors.md` and linked from `transactions.md`; the example apps' `TransactionDiagnosticsPanel` and its e2e spec are the runnable counterpart. Opt-in HTTP retry/failover is documented in the "Retry and Failover" section of `rpc-and-clusters.md` (with a 429 entry in `troubleshooting.md`) and is covered by `packages/core/src/rpc-transport.test.ts`; `wsEndpoint` subscriptions are explicitly out of scope.
- `apps/docs/content/showcase.md`: the "apps built with Vue Solana" page (`/showcase`, one file per locale like every other doc). App cards are MDC blocks: `::ShowcaseApp{name="..." url="..." logo="/..." tag="..."} … ::` resolves to `apps/docs/app/components/content/ShowcaseApp.vue` — `@nuxt/content` v3 registers everything in `app/components/content/` with `pathPrefix: false`, so the file name is the MDC tag name. The block's slot text is the per-locale description; the component's own labels come from the `showcase.*` i18n branch. Adding an app = one more MDC block in each of the seven `showcase.md` files, with the logo dropped into `apps/docs/public/`. Submissions arrive through the `.github/ISSUE_TEMPLATE/showcase-app.yml` issue form (labels `showcase`, a repo label created via `gh label create` — form submission fails on labels that do not exist); the page's "Get Your App Listed" CTA links to `https://github.com/vue-solana/vue-solana/issues/new?template=showcase-app.yml`, an absolute external URL so `ULink`'s locale rewriting skips it (unlike the `/openapi.json` case).
- `apps/docs/scripts/generate-llms.mjs`: writes the llmstxt.org v2 agent surface into `apps/docs/public/` — a small English `llms.txt` grouped by section, `{guides,packages,concepts,examples}/llms.txt` for narrower reads, `{de,es,fr,ja,ko,zh}/llms.txt` per locale, and an English-only `llms-full.txt` (optional one-shot corpus; the pre-v2 all-locale file was 1.86 MB / ~465k tokens). `server/middleware/markdown-negotiation.ts` adds `Link: rel="describedby"` / `rel="alternate"; type="text/markdown"` to markdown responses via `agentLinkHeader()`. `apps/docs/llms-output.test.ts` guards completeness and size budgets, so never make `llms-full.txt` multilingual again.

The manual testing guide explains:

- Installing dependencies.
- Building packages.
- Running type checks.
- Installing a Solana browser wallet.
- Switching to devnet.
- Getting devnet SOL.
- Testing RPC reads.
- Testing balance reads.
- Testing the Nuxt module.
- Current wallet testing limitations.

## Verification Status

All CI gates pass on the current release line:

```sh
pnpm format
pnpm lint
pnpm test
pnpm typecheck
pnpm build:packages
pnpm build:examples
pnpm --filter docs build
pnpm smoke:standalone-installs
pnpm test:e2e
```

## Known Limitations

### Example Apps

The `examples/vue-vite` and `examples/nuxt` directories contain runnable example apps wired to the workspace packages. They demonstrate plugin/module setup, RPC state, direct connection calls, balance reads, wallet state, mock transaction flows, and the client-sent flow (`usePayer()` plus `usePlanTransaction()` / `useSendTransaction()`). The Nuxt example installs a client-only ephemeral payer in `app/plugins/demo-payer.client.ts` because Nuxt never accepts `payer` / `payerSecretKey`, and sets `solana.clientPlugin: false` in `nuxt.config.ts` so the module does not install a second plugin.

Both apps also mount Live Data Panels exercising the Kit-reactive composables (`useRequest`, `useSubscription`, `useTrackedData`, `useSignIn`, and the `swr` cache adapters) against devnet.

Both apps also mount `ComputeBudgetPanel`, which simulates a demo memo transaction, applies a capped budget through `useComputeBudget()` / `useSolanaComputeBudget()`, and displays the updated Kit message. It never signs or sends.

Both apps also mount `TransactionDiagnosticsPanel`, which starts from a failed history item, runs the existing memo simulation mock, and renders the joined report beside the normalized error card. It is read-only and never signs or sends.

Both apps also mount `TokenPortfolioPanel`, which aggregates mocked classic SPL token accounts through `useTokenPortfolio({ invalidateOnSlot: false })` and shows a second card with a normalized `RPC_FAILURE` from a malformed parsed account. It never signs or sends; Token-2022 is covered by the core unit tests, not the example panel.

Both apps also mount `ProgramClientPanel`, which uses local fake codecs to exercise `useProgramAccount({ subscribe: false })`, `useProgramEvents()` over a mocked `logsNotifications` stream, and `useProgramInstruction()` with an explicit send button. Reads and event subscriptions never send; the e2e spec pushes a program log notification and asserts no `sendTransaction` before the send button is used.

They also mount `SolanaPayPanel` (merchant-side `useSolanaPay` + `useSolanaQrCode`: request URL, reference, QR, `useSolanaPayConfirmation` polling, and `confirmTransfer` verification) and `SolanaPayScannerPanel` (`useSolanaQrScanner`: camera scan, pasted-URL validation, parsed preview, and a `solana:` wallet link with no send path). The Nuxt scanner is wrapped in `<ClientOnly>`.

Both apps mount `WalletAccountSignersPanel`, which signs a message through `useWalletAccountMessageSigner()` and displays the derived `TransactionModifyingSigner` / `TransactionSendingSigner` addresses. It passes `wallet.publicKey` (a ref) as the account source, so the signers follow the connected account; the Vue plugin does not install the selected-wallet-account context, and the Nuxt example sets `clientPlugin: false`. The docs `/demo` page has the equivalent `DemoWalletAccountSignersPanel` driven by `apps/docs/app/composables/demo/useDemoWalletAccountSigners.ts`.

The Playwright e2e suite in `e2e/` covers the example apps. `e2e/helpers.ts` mocks the HTTP RPC (getLatestBlockhash, getBalance, getVersion, getAccountInfo, getTokenAccountsByOwner, getMultipleAccounts, getSignaturesForAddress, getTransaction, simulateTransaction), fakes the Kit RPC-subscriptions websocket protocol (subscribe, id-correlated result, then `<method>Notification` frames keyed on `params.subscription`), and registers two mock Wallet Standard wallets including one with `solana:signIn`. The signer spec asserts the disabled state before a wallet is connected, the three signer addresses and chain after connecting, and a real message signature through the Kit message signer (the mock wallet signs with a real Ed25519 key so the adapter's client-side verification passes). The compute-budget spec asserts the applied compute-unit limit and price on the displayed message and that no `sendTransaction` call was made. The token-portfolio spec asserts per-mint amounts, totals, and the normalized malformed-account error, then clicks refresh and checks that the portfolio RPC calls increase without any `sendTransaction`. The program-client spec asserts decoded account/slot data, pushes a program log notification into the mocked stream, and checks that account reads and refreshes never call `sendTransaction`. The Solana Pay scanner spec stubs `navigator.mediaDevices.getUserMedia` with a canvas `captureStream()` and a fake `BarcodeDetector`, so the camera loop is deterministic without a real device. Run with `pnpm test:e2e` (mocks) or `pnpm test:e2e:integration` (real devnet, `E2E_REAL_RPC=true`). Specs that assert against mock data skip in the integration run.

`@playwright/test` must stay at a release that ships an `ubuntu26.04-x64` entry in its `nativeDeps` (1.64.1+ is the current floor). GitHub's `ubuntu-latest` now resolves to Ubuntu 26.04, and `playwright install --with-deps` aborts with `Playwright does not support chromium on ubuntu26.04-x64` when the lockfile pins an older release — 1.60.0 failed CI this way even though the `^1.60.0` range allowed the fix, because `--frozen-lockfile` never moves. Bump the lock whenever the runner image moves, or pin `runs-on: ubuntu-24.04` if an older Playwright must be kept.

### Locale Docs Structure

The locale docs in `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/` mirror the English docs tree. `packages/core/src/locale-docs.test.ts` (runs with `pnpm test`, so it gates CI) fails when a locale file is missing, has no English counterpart anymore, or its heading structure (levels and order, ignoring text) drifts from the English source.

When you add, remove, or restructure sections in an English doc, translate the same change into every locale file in the same change set. French files use **proper accented French** (`page`, `configuration`, `est`, `déjà`) and prefix internal doc links with `/fr`. Spanish files use **proper accented Spanish** (`página`, `configuración`, `está`) — earlier notes in this file claimed a "no-accent style", which was wrong: only 7 of 24 Spanish files were accent-free, and the whole set was normalized to accented Spanish. Korean freely mixes English technical terms; do not translate code, identifiers, or API names. Japanese uses natural です・ます調 prose, keeps code, identifiers, and API names in Latin script, and prefixes internal doc links with `/ja`. Accents belong in user-visible Spanish strings inside code blocks too (e.g. `"Iniciar sesión en…"`). `/openapi.json` is a single, unlocalized server route, and `@nuxt/ui`'s `ULink` (behind `ProseA`) localizes **every** internal markdown link on locale pages through i18n's `$localePath` — an unprefixed `/openapi.json` link in a locale page renders as `/de/openapi.json`, and a source link that is already locale-prefixed stays that way, so both spellings need the per-locale redirect route rules in `apps/docs/nuxt.config.ts` pointing at the canonical unprefixed route. Without those redirects the locale `about.md` links 404 in production and `nuxt generate` fails on the crawler's 404 (nitro accepts 3xx, so redirects keep the prerender green). Keep locale page sources linking the canonical unprefixed `/openapi.json`. If a structural difference is genuinely intentional, add the file to `STRUCTURE_EXEMPT_FILES` in the test with a comment explaining why.

### Workspace App Dependency Policy

- `apps/docs` is the live documentation/demo app for the published package. It intentionally depends on the published `@vue-solana/nuxt` version, not `workspace:*`, so it reflects what external users get from npm.
- It is the minimal-install case: its only `@vue-solana/*` dependency is `@vue-solana/nuxt`, pinned to an exact published version. Read the current pin from `apps/docs/package.json` rather than trusting a number written here; the prose goes stale on every release. Kit symbols come from `@vue-solana/nuxt/kit`, public types from the `@vue-solana/nuxt` root or the `useSolana*` auto-imports, and composables from the auto-imports.
- Nuxt's import protection blocks app code from importing the `@vue-solana/nuxt` **root at runtime** (only `/kit` and `/buffer-polyfill` are importable). `app/plugins/solana-client-capabilities.client.ts` therefore rebuilds the injection key with `Symbol.for("vue-solana:context")`, which is the same global registry symbol the package uses. Type-only root imports are fine — they are erased before the build sees them. The alternative (`solana.clientPlugin: false` plus a hand-installed plugin) would create a second context and a second wallet subscription; do not reach for it to get the symbol.
- `@vue-solana/core` is deliberately _not_ a dependency of `apps/docs`. A direct `@vue-solana/core/types` import does not resolve from app source, because pnpm only places core as a sibling of the published `@vue-solana/vue` inside the store — so the package's own `.d.ts` files can resolve it and app code cannot.
- `apps/docs/docs-import-policy.test.ts` fails on any `@vue-solana/core` import. Its `KNOWN_CORE_IMPORTERS` allowlist is empty, so adding an entry needs a comment saying what release unblocks it.
- `apps/docs` prerenders every HTML page and its OG image at build time (`nitro.prerender.routes` = the sitemap list, plus `crawlLinks`), so browsers and crawlers are served from Vercel's static layer and never run the server function; on-demand SSR was the main source of Fluid Active CPU usage. Because static files win over server middleware, `markdownToServerFunction` in `apps/docs/nuxt.config.ts` is a Vercel route, placed ahead of `{ handle: "filesystem" }`, that sends `Accept: text/markdown` requests for extension-less paths to `/__fallback` so markdown negotiation still works. `/openapi.json` is excluded from prerendering to keep its live headers. `/demo` stays `ssr: false` and is not prerendered.
- `apps/docs` has a `typecheck` script (`nuxt prepare && vue-tsc --build --noEmit`) and is covered by `pnpm typecheck`. It needs `vue-tsc` as a devDependency. This is the only gate that catches a missing _type-only_ re-export in a published package — `nuxt build` erases those, and Rollup only catches missing value exports.
- `apps/docs/app/composables/demo/useDemoClientSend.test.ts` runs from the **root** vitest, which aliases `@vue-solana/*` to workspace sources. `vitest.config.ts` needs an alias for every workspace subpath the app imports; it has `@vue-solana/nuxt/kit` and `@vue-solana/vue/kit`. Vite alias keys are prefix matches, so a subpath alias must be declared _before_ its bare parent.
- `examples/vue-vite` and `examples/nuxt` are the local development example apps. They should use workspace packages so they exercise unreleased package changes during development.
- Do not treat `apps/docs/package.json` using pinned published `@vue-solana/*` versions as a bug unless the release/demo policy changes.
- When testing unreleased package changes, use the example apps and package tests, not `apps/docs`.
- `@nuxt/ui` must stay on `^4.11.0` or newer while the app runs `nuxt@4.6.x`. `@nuxt/ui@4.9.0` (and `4.10.x`) resolves `@unhead/vue@^2`, but Nuxt 4.6 ships unhead 3, and that combination throws `injectHead(...).hooks.hookOnce is not a function` from `@nuxt/ui`'s colors plugin. The branch only runs when `nuxtApp.isHydrating && !nuxtApp.payload.serverRendered`, i.e. on the `ssr: false` `/demo` route — so the symptom looked route-specific. The throw aborts Nuxt's plugin queue, `app/plugins/solana-client-capabilities.client.ts` never installs the demo payer, and `/demo` then dies with `useSendTransaction requires the 'payer' capability…` on a hard reload (client-side navigation from a prerendered page worked, which is the tell). `@nuxt/ui@4.11.0+` uses `head.hooks?.hook(...)` and is compatible; the bump also collapsed the duplicate `vue@3.5.35` copy that 4.9.0's peer graph carried.

### Post-Publish Release Checklist

Run this after every npm publish of `@vue-solana/*`, once the version is confirmed live on npm. The 3.0.0 pass is the worked example: the pin moved, the lockfile moved, the type-only surface was checked, and the build proved the first `sideEffects: false` build.

1. Bump the exact pin in `apps/docs/package.json` to the new version. Never a range, never `workspace:*`; `apps/docs/docs-package-policy.test.ts` fails both.
2. Run `pnpm install` at the repo root and commit `pnpm-lock.yaml`. CI installs with `--frozen-lockfile`, so a missing lockfile change fails the build rather than the docs app.
3. Run `pnpm --filter docs typecheck`. This is the only gate that sees type-only re-exports in published `.d.ts` files. If a release widened or narrowed `packages/core/src/kit.ts`, this is where a missed re-export surfaces.
4. Run `pnpm --filter docs build` and `pnpm smoke:standalone-installs`, then load `/demo` and confirm there is no `Buffer is not defined`.

Repeat per release rather than filing a one-time task. Two things to check by reading the diff, not by assuming they carry over:

- **A single Vue copy.** `apps/docs` typecheck fails with ~106 `TS2339` `$t` errors when the lock carries two Vue versions (for example `vue@3.5.35` for the app while `nuxt` peers resolve `vue@3.5.44`): `vue-i18n`'s `ComponentCustomProperties` augmentation then lands on a copy the SFC templates do not use. Any package.json edit that forces a re-resolution can create it, so run `pnpm dedupe` and re-run step 3 when the graph gains a second Vue; the deduped lock must be committed with the pin bump.

- **`sideEffects` changes** deserve the step-4 browser load. Both Buffer injection points in `apps/docs` (`nuxt.config.ts` virtual entry and `app/plugins/buffer-polyfill.client.ts`) bind a named import and call it, so they survive tree-shaking — but a bare side-effect import would not, and only a real page load catches that. Confirm `globalThis.Buffer` is defined in the browser rather than just grepping the bundle for a `Buffer??=` assignment.
- **New or removed `exports` subpaths** need a `vitest.config.ts` alias in the root config if `apps/docs` imports them. Vite alias keys are prefix matches, so a subpath alias must be declared _before_ its bare parent. If app code starts needing a type from `@vue-solana/core`, that is a release-policy problem, not an alias problem — see `docs-import-policy.test.ts`.

### Release Candidate Publishing

A branch can ship a prerelease to npm without touching `main`, using Changesets pre-release mode. `pnpm changeset pre enter rc` writes `.changeset/pre.json` (`{ mode: "pre", tag: "rc" }`), `pnpm version-packages` then bumps core/vue/nuxt to the pending prerelease (`4.0.0-rc.0`) and writes CHANGELOG entries, and `pnpm changeset publish` publishes under the `rc` dist-tag. `latest` keeps pointing at the last stable release.

`Taskfile.yml` (go-task, `brew install go-task`) wraps this flow: `task rc:status`, `rc:enter`, `rc:bump`, `rc:verify`, `rc:publish`, `rc:dispatch`, `rc:exit`, `rc:finalize`, `rc:reset`. The tasks only wrap the commands below — the Taskfile is not a second source of truth. The dist-tag is per-run configurable (`task rc:enter RC_TAG=next`). `rc:bump` writes a throwaway changeset (`.changeset/rc-bump.md`, gitignored) because Changesets refuses to bump a candidate number without a pending changeset. `rc:reset` restores the pre-candidate state by checking out the package.json/CHANGELOG files and `api-surface.json` from the commit that created `pre.json`. `rc:finalize` is destructive (it exits pre mode and consumes the pending changeset), so it has two preconditions: `CONFIRM=1` must be passed, and at least one pending changeset must exist. Both fail before any file is touched, which is why it refuses silently-looking invocations with "precondition not met" instead of bumping.

Rules that are easy to get wrong:

- **Every changeset bumps all three packages to the same level.** `@vue-solana/core`, `@vue-solana/vue`, and `@vue-solana/nuxt` stay version-locked (they are always published at the same version), so a changeset lists all three with an identical `major`/`minor`/`patch`. Do not mix levels or omit a package — the pending changeset is what sets the shared version, and a mixed set would drift the packages apart.
- **Never pass `--tag` to `changeset publish` in pre mode.** Changesets exits with "Releasing under custom tag is not allowed in pre mode"; the tag comes from `pre.json`.
- **Pre mode does not consume changesets.** `.changeset/bundle-size-trim.md` survives `pre enter` + `version`, so the stable release on `main` still has its changeset. Snapshot mode (`changeset version --snapshot`) _does_ delete it — restore it with `git checkout -- .changeset/<name>.md` if you use that path.
- **Every RC needs a new version number** (npm refuses to republish). Add a changeset and run `pnpm version-packages` again to get `4.0.0-rc.1`.
- **Prerelease versions and `pre.json` never merge into `main`.** The stable release is versioned from the pending changesets on `main`; `pnpm changeset pre exit` + `pnpm version-packages` produces the final `4.0.0`.
- **`pnpm publish` refuses to publish from a branch that is not `publish-branch`** (default `master|main`) and aborts non-interactively. `publish-branch` is an exact match, not a regex. The CI release-candidate job therefore uses `pnpm --filter './packages/*' -r publish --no-git-checks --tag "$RC_TAG"`, which also publishes in dependency order (core -> vue -> nuxt, because pnpm rewrites `workspace:*` to the concrete version at pack time).
- **CI is the publish path.** `.github/workflows/release.yml` gained a `workflow_dispatch` trigger with a `tag` input and a `release-rc` job. It must stay in `release.yml` (not a new file) because npm Trusted Publishing is bound to the workflow filename, and the `changesets/action` step is now guarded with `if: github.event_name == 'push'` so a manual dispatch cannot open a version PR or publish from the main flow. The job fails fast when a package version does not match the requested tag.

### Dependency Policy (Kit-first)

**Forbidden packages:** Do NOT add the following granular packages. They duplicate concerns already provided by `@solana/kit` and create type/instance duplication (notably `SolanaError`, subscription signals, transaction types):

- `@solana/promises`
- `@solana/signers`
- `@solana/subscribable`
- `@solana/transaction-messages`
- `@solana/transactions`
- `@solana/web3.js` (legacy; removed)
- `@solana/web3-compat` (removed)
- `gill` and `@solana-commerce/solana-pay` (removed 2026-10-29). `gill` is a Kit wrapper with its own `@solana/kit` range, and `@solana-commerce/solana-pay` statically imports it. Together they installed a second Kit copy and failed the example builds with `MISSING_EXPORT` (`isDurableNonceTransaction`, `getComputeUnitEstimateForTransactionMessageFactory`) against Kit 8.x. Solana Pay URL encode/parse lives in `packages/core/src/solana-pay/` and uses Kit directly; `qrcode` is the only extra dependency, imported lazily from `create-qr.ts`.

**Wallet Standard:** Use `@wallet-standard/app`, `@wallet-standard/base`, `@wallet-standard/features`. Do NOT add React-specific `@wallet-standard/react`, `@wallet-standard/ui`, or `@wallet-standard/ui-registry`.

**Version discipline:**

- `@solana/kit` and `@solana/kit-plugin-rpc` must stay within compatible ranges; `pnpm-workspace.yaml` `overrides` for Kit must always equal the range used.
- Keep `@solana/wallet-standard-features` aligned with what Kit and `@wallet-standard/*` expect.
- Never introduce a second copy of `@solana/kit` (peer/hoisting) — this is the highest-value guard.
- Periodically audit whether `bs58`, `buffer`, and `tweetnacl` remain necessary as direct deps after refactors (tweetnacl is currently required for iOS ECDH in `packages/core/src/ios-wallet/crypto.ts`).

Not needed on a version bump alone: the generated llms prose surface (`llms.txt`, `llms-full.txt`, `<section>/llms.txt`, and `<locale>/llms.txt` — all written by `pnpm llms`, which `build`/`generate` run first, and all tracked, so commit the regenerated prose files only when the English docs content actually changed), `skills-lock.json` (an orphaned agent-tooling lockfile; nothing in the repo reads it), and `pnpm test:e2e` (Playwright only serves `examples/vue-vite` and `examples/nuxt`). **Exception:** `apps/docs/public/api-surface.json` embeds the workspace version in `workspaceVersion` (read from `packages/core/package.json`), so `pnpm version-packages` runs `scripts/version-packages.mjs` instead of bare `changeset version`: it forwards args to `changeset version` and then runs `apps/docs/scripts/generate-llms.mjs` (which calls `writeApiSurface()`). `release.yml` passes `version: pnpm version-packages` to `changesets/action`, which commits every changed non-ignored file into `changeset-release/main` — never point `version-packages` back to bare `changeset version` or the release PR fails `apps/docs/llms-output.test.ts` on `workspaceVersion` drift.

The `tweetnacl` entries in `apps/docs/nuxt.config.ts` `optimizeDeps` / `needsInterop` are **not** dead and must not be deleted. `tweetnacl` left the kit surface in 2.6.0 but is still a real runtime dependency: `packages/core/src/ios-wallet/crypto.ts` uses `nacl.box.before/after/open` for ECDH, and `packages/vue/src/plugin/wallet-registry.ts` statically imports that module, so tweetnacl's implementation is inlined in the docs client bundle. The Nuxt module already merges the same entries into `vite.optimizeDeps` from `VITE_OPTIMIZE_DEPS` / `VITE_NEEDS_INTEROP` (deduped through a `Set`), so the app-level copies are redundant but harmless.

## Knowledge Bundle

The `knowledge-bundle/` directory contains OKF-formatted knowledge files for AI agents. Each file has YAML frontmatter with `type`, `title`, `description`, `tags`, and `timestamp` fields.

Agent entry point: [`knowledge-bundle/index.md`](./knowledge-bundle/index.md)

The knowledge bundle covers:

- Solana concepts, clusters, and the Kit migration from the legacy web3-compat surface.
- Getting started guide, wallet support (browser, Android, iOS), message signing, and troubleshooting.
- Package API references for core, vue, and nuxt.

Plans live in the top-level `plans/` directory, separate from the knowledge bundle.

## Suggested Next Tasks

- `apps/docs` is pinned to the latest published release. Read the current value from `apps/docs/package.json`; never trust a version number written in this file. Keep it current per the Post-Publish Release Checklist.
- The 4.0.0 bundle-size trim has shipped: the core root barrel no longer re-exports `Buffer`/`installSolanaBufferPolyfill` (use the `@vue-solana/core/buffer-polyfill` subpath) and the tarballs exclude `.d.mts`. The invariants in "Bundle and Tarball Size Invariants" still govern any barrel, `exports` map, or `files` change.
- The error-code and docs-agent-surface review follow-ups are closed; the record lives in `plans/archived/error-codes-agent-surface-followups.md`. The follow-up review of that branch's docs agent surface is closed too: `plans/archived/agent-surface-review-followups.md`. Do not re-open either for a new review — start a new plan file.
- Follow `apps/docs/content/roadmap.md` for upcoming features (core composables, wallet features, Ecosystem integrations, etc.). The feature queue plan is complete and archived at `plans/archived/feature-queue-phases.md`: Phases 1–5 shipped in 4.6.0–4.10.0, Phase 6 closed the UI-package question with no component library, and the optional TanStack Query adapter was evaluated and declined because no apps duplicate the same cache/refresh wiring. The English roadmap and all six locale mirrors mark those phases as shipped. UI recipe requests go through `.github/ISSUE_TEMPLATE/ui-recipe-request.yml`; the decision and evidence are in `plans/archived/ui-evidence-gate.md`. Do not reopen the UI question without a new plan and the trigger evidence it requires.
- The opt-in RPC retry/failover plan is complete and archived at `plans/archived/rpc-failover-rate-limit-plan.md`. The `.changeset/rpc-failover-rate-limit.md` minor is staged for the next release; when it ships, update the roadmap's "RPC Provider Failover" entry (English + six locales) to "Shipped in <version>".
- The Kit signer composition plan is complete and archived at `plans/archived/kit-signer-composition.md`. The `.changeset/kit-signer-composition.md` minor (all three version-locked packages) is staged for the next release.
- `plans/deferred/native-wallet-plan.md` is complete except for one open item, "Future iOS Wallet Support" (line 19). Mobile native wallets, Android MWA, iOS browser wallets, and desktop native wallets all shipped through the unified `useWallets()` flow.
- Re-check the `@solana/kit` and `@solana/kit-plugin-rpc` peer versions on every new release.

## Useful Commands

```sh
pnpm install
pnpm typecheck
pnpm build
pnpm clean
pnpm check:entries
pnpm check:esm-map
pnpm check:externals
pnpm check:buffer-polyfill-declarations
pnpm pack:size
```

## Commit Message Used/Suggested

Suggested commit message for the initial scaffold:

```txt
chore: scaffold vue solana monorepo
```

## Solana Agent Setup

For general Solana development context (wallets, transactions, Kit APIs, program patterns) beyond the `@vue-solana/*` package surface, consult the official Solana agent setup guide: https://solana.com/developers/docs/intro/agent-setup.md. Follow only the steps that are actually needed for the current task and environment (for example, add the Solana MCP server or install the `solana-dev` skill only when missing or relevant); do not run setup/install commands blindly. Use `solana-dev` for Solana/Kit protocol questions; use `vue-solana` for this repo's package APIs and conventions.

## Skill Use Rules

Load the `using-agent-skills` skill when starting a session or when it is
unclear which installed skill applies. It covers skill discovery, choosing the
right skill for a task, project-specific skill mappings, and lifecycle guidance.
