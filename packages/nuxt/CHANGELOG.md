# @vue-solana/nuxt

## 4.23.0

### Minor Changes

- 980b78e: Add Kit signer composition helpers: core `resolveWalletTransactionSigner(wallet)` (bridging a connected `SolanaWallet` to a Kit `TransactionModifyingSigner` over `wallet.signTransaction()` that keeps wallet `messageBytes` rewrites paired with their signature and verifies the signature) and `useSignTransactionMessageWithSigners()` in `@vue-solana/vue` (with top-level subpath export and Nuxt auto-import `useSolanaSignTransactionMessageWithSigners()`), which signs a transaction message in two phases (modifying signers first, then concurrent partial signers over the final bytes) with attached signers, `extraSigners`, the connected wallet, and `client.payer` / `client.identity` without ever submitting it. Supports `createNoopSigner()` external co-signer placeholders, rebuilds `signatures` with exactly the required signer keys, and rejects cancelled calls with `AbortError` without setting `error`.

### Patch Changes

- Updated dependencies [980b78e]
  - @vue-solana/core@4.23.0
  - @vue-solana/vue@4.23.0

## 4.22.0

### Minor Changes

- 5b3e5be: Add opt-in websocket-backed signature confirmation for signatures already submitted by a wallet. `confirmTransactionSignatureLive()` on the new `@vue-solana/core/transaction-confirmation-live` subpath listens to `rpcSubscriptions.signatureNotifications()` (raced with an initial `getSignatureStatuses()` seed check) and supports an optional `lastValidBlockHeight` gate, while `confirmTransactionSignature()` stays the HTTP-polling default. `useTransactionConfirmation()` gains `subscribe?: boolean` (default `false`), asserts `rpcSubscriptions.signatureNotifications` and `rpc.getSignatureStatuses` at setup when enabled, and aborts in-flight waits on supersede or component scope disposal. Read-only SSR clients fail fast with `MISSING_CLIENT_CAPABILITY` and a hint to use `subscribe: false`; no `ws` channel enters the Nuxt server bundle.

### Patch Changes

- Updated dependencies [5b3e5be]
  - @vue-solana/core@4.22.0
  - @vue-solana/vue@4.22.0

## 4.21.1

### Patch Changes

- 281a5ee: Classify Wallet Standard `WalletStandardError` codes in `normalizeSolanaError()` without adding `@wallet-standard/errors` as a dependency: user rejections map to `USER_REJECTED`, unsupported chain/feature codes to `WALLET_FEATURE_UNSUPPORTED` (preserving `context.featureName` on `feature`), and registry wallet/account-not-found codes to `WALLET_FAILURE`. The original error stays in `cause`, production `Wallet Standard error #...` decode instructions are replaced with readable messages, and existing `4001` / message-based rejection detection remains as a fallback.
- Updated dependencies [281a5ee]
  - @vue-solana/core@4.21.1
  - @vue-solana/vue@4.21.1

## 4.21.0

### Minor Changes

- 67ca0aa: Add an opt-in `subscribe?: boolean` option (default `false`) to `useAccountInfo()` / `useSolanaAccountInfo()` so account data can stay live through `accountNotifications` using the existing `useTrackedData()` pattern. One-shot reads, `refresh()`, and the return shape are unchanged; live mode requires RPC subscriptions and stops automatically when the component scope is disposed. No `stopWatching()` API is introduced.

### Patch Changes

- Updated dependencies [67ca0aa]
  - @vue-solana/core@4.21.0
  - @vue-solana/vue@4.21.0

## 4.20.1

### Patch Changes

- e680038: Fix stale Solana Kit version references in package README compatibility docs.
- Updated dependencies [e680038]
  - @vue-solana/core@4.20.1
  - @vue-solana/vue@4.20.1

## 4.20.0

### Minor Changes

- f12268e: Upgrade Solana Kit to 8.7.0 and align RPC option surfaces.
  - Bump `@solana/kit` to `^8.7.0` and `@solana/kit-plugin-rpc` to `^0.23.0`, keeping the workspace Kit override in sync so a single Kit copy is installed.
  - Add `innerInstructionsEncoding` to core `simulateTransaction()` options.
  - Add `minContextSlot` to `confirmTransactionSignature()` options and forward it to `getSignatureStatuses` reads.
  - Add optional `commitment` and `minContextSlot` forwarding to `useSignatureStatus()`.
  - Add `sortResults` and `tokenAccountState` filter support to `useProgramAccounts()`.
  - Inherit Kit 8.7.0 fixes and type updates through the dependency bump (signature-status/airdrop/simulation/program-account RPC option parity, codec/RPC/error bug fixes).

### Patch Changes

- Updated dependencies [f12268e]
  - @vue-solana/core@4.20.0
  - @vue-solana/vue@4.20.0

## 4.19.0

### Minor Changes

- 9fda661: Add an advisory send policy helper and composable for fee policy application, blockhash freshness, and confirmation intent.

### Patch Changes

- Updated dependencies [9fda661]
  - @vue-solana/core@4.19.0
  - @vue-solana/vue@4.19.0

## 4.18.1

### Patch Changes

- 77f5d0f: Move the install section before related packages in the package READMEs.
- Updated dependencies [77f5d0f]
  - @vue-solana/core@4.18.1
  - @vue-solana/vue@4.18.1

## 4.18.0

### Minor Changes

- d72952c: Add iOS wallet callback inspection helpers and an opt-out for automatic callback handling. `@vue-solana/core/ios-wallet` exports callback parameter name constants/types and keeps `hasIosWalletCallbackParams()` on the iOS subpaths; Vue/Nuxt apps can set `iosWallet.autoHandleCallback: false` to read callback params before the plugin clears them, then handle the callback and refresh discovery manually. Docs also clarify that iOS deep-link wallets do not expose `signMessage` and that silent connect is restore-only.

### Patch Changes

- Updated dependencies [d72952c]
  - @vue-solana/core@4.18.0
  - @vue-solana/vue@4.18.0

## 4.17.0

### Minor Changes

- 1a55669: Fix iOS browser wallet deep links losing the pending request and session. Pending requests and sessions now default to `localStorage` instead of `sessionStorage`, because an iOS wallet can deliver its callback to a different tab or browsing context than the one that launched the link; the reported symptom was a callback that could never complete. The new `storage: "local" | "session"` option on `iosWallet`, `getSolanaIosWallets()`, `adaptSolanaIosWallet()`, and `handleSolanaIosWalletCallback()` opts back into the per-tab behavior.

  Pending requests are keyed per wallet, so two wallets no longer overwrite each other. A second launch for the same wallet supersedes the earlier request and records a `WALLET_FAILURE` for that earlier handoff. When the earlier wait sees the storage change (cross-tab), it rejects promptly instead of waiting out the redirect timeout; same-document launches do not receive a browser `storage` event. When a callback arrives without a wallet identifier, a lone non-expired pending request is still matched, but multiple ambiguous or stale-id callbacks are left untouched. Pending requests and handoff-failure records expire after ten minutes and are swept on the next discovery pass instead of only when a callback arrives.

  `connect()` now waits for a session with `waitForIosWalletSession()` (also exported, along with `subscribeIosWalletStorageChanges()`), so a connection completed in a returning tab settles the tab that launched the link. Handoff failures and cancellations reported in another tab also settle the launching tab with their `SolanaError` code. The Vue plugin refreshes discovery on the corresponding session `storage` event. A callback with no matching pending request now reports `WALLET_FAILURE` instead of `INVALID_INPUT`, and wallet-reported errors clear the pending request. The iOS wallet docs and knowledge bundle describe the new storage keys and their credential handling.

### Patch Changes

- Updated dependencies [1a55669]
  - @vue-solana/core@4.17.0
  - @vue-solana/vue@4.17.0

## 4.16.0

### Minor Changes

- 60e99d3: Add opt-in HTTP RPC retry and endpoint failover. `SolanaConfig` gains `endpoints` (ordered HTTP fallbacks after the primary `endpoint`) and `transport` (`retry` with attempts/backoff/jitter/`retryOn`/`onRetry`, and `failover` with `ordered` or `round-robin` plus `onFailover`). Both full and read-only clients use the new `createSolanaRpcTransport()` wrapper, which retries HTTP `408`/`429`/`5xx`, provider rate-limit JSON-RPC errors and common transient network failures, honours `Retry-After`, never retries aborted requests, and never replays `sendTransaction`, `sendRawTransaction`, or `requestAirdrop` under the default policy. Exhausted attempts throw `RpcTransportError` (code `RPC_FAILURE`, non-secret `details`); non-retryable errors pass through unchanged. Failover is HTTP-only, so `wsEndpoint` and `rpcSubscriptions` keep their single-endpoint behavior. With no `endpoints` or `transport` configured, behavior is identical to previous releases. Nuxt forwards `endpoints` and declarative transport settings through public runtime config, strips the function hooks, and `@vue-solana/nuxt/server` accepts the same options for private server-side reads (the SSR context client uses them too). Vue's `useRpc()` also exposes the resolved `endpoints` list.

### Patch Changes

- Updated dependencies [60e99d3]
  - @vue-solana/core@4.16.0
  - @vue-solana/vue@4.16.0

## 4.15.0

### Minor Changes

- f4a9730: Add a pluggable decoder to `useSolanaQrScanner()`. Pass `decoder` to `start()` (or to the composable) to run a custom sync or async frame decoder after `BarcodeDetector` and before the built-in `jsqr` path, so apps can supply a stronger decoder such as a WASM/ZXing build without a new dependency or forking the composable. Set `useBuiltInDecoder: false` to skip loading `jsqr` entirely, and pass `decoder: null` to a `start()` call to ignore a composable-level decoder. The decoder signature is exported as `SolanaQrDecoder`. A decoder that throws, rejects, or takes longer than two seconds is treated as "no code in this frame", so a broken third-party decoder cannot stall the scan loop, and frames still decoding when the scanner is stopped or restarted are discarded. The default path, lazy `jsqr` loading, frame sizes, and crop behavior are unchanged.

### Patch Changes

- Updated dependencies [f4a9730]
  - @vue-solana/core@4.15.0
  - @vue-solana/vue@4.15.0

## 4.14.0

### Minor Changes

- c03be28: Add public `SolanaClient` and composable return type exports for Vue/Nuxt consumers, and add a DOM-free `@vue-solana/nuxt/core` subpath for selected endpoint, confirmation, and error helpers.

### Patch Changes

- Updated dependencies [c03be28]
  - @vue-solana/core@4.14.0
  - @vue-solana/vue@4.14.0

## 4.13.0

### Minor Changes

- 709aeed: Add `useWallet().retryAutoConnect()` (also available as `useSolanaWallet().retryAutoConnect()` in Nuxt) for the race where a browser extension injects its Wallet Standard provider after the plugin's one boot-time auto-connect attempt. The action retries only a session the boot would have restored (the wallet was left connected, or `autoConnect` is enabled with a previous selection), always uses `connect({ silent: true })`, waits for an in-flight boot attempt, shares concurrent calls, and resolves `false` instead of rejecting. It stops after an explicit disconnect, a `USER_REJECTED` silent restore, or a silent restore with no prior authorization, until the user selects a wallet again, so apps can replace hand-rolled storage reads and reconnect timers with one supported call.

### Patch Changes

- Updated dependencies [709aeed]
  - @vue-solana/core@4.13.0
  - @vue-solana/vue@4.13.0

## 4.12.0

### Minor Changes

- 2df40dc: Add typed `SolanaQrCodeOptions` to `useSolanaQrCode()`, exposing core's styled QR fields such as `logo`, `margin`, and `color` without parsing the generated SVG. Omitted fields keep `createQR()`'s defaults, and the legacy positional `generate(url, size, background, color)` call shape keeps working. The Nuxt module also pre-bundles the lazy `qrcode` dependency so apps no longer need an `optimizeDeps.include: ["qrcode"]` workaround.

### Patch Changes

- Updated dependencies [2df40dc]
  - @vue-solana/core@4.12.0
  - @vue-solana/vue@4.12.0

## 4.11.0

### Minor Changes

- 292cd8c: Add a subscription-free read-only client for server-side reads. `createReadOnlySolanaClient()` in core exposes only the HTTP `rpc` surface, and `@vue-solana/nuxt/server` plus the Nuxt SSR context now use it, so Kit's Node `ws` channel and the `vite.ssr.external: ["ws"]` workaround are no longer needed. The browser client keeps its subscriptions, wallet, and sending capabilities unchanged.

### Patch Changes

- Updated dependencies [292cd8c]
  - @vue-solana/core@4.11.0
  - @vue-solana/vue@4.11.0

## 4.10.0

### Minor Changes

- d7ffbf9: Move iOS wallet discovery to a crypto-free `@vue-solana/core/ios-wallet-discovery` entry and defer the encrypted deep-link/callback code behind dynamic imports, reducing the `createSolanaPlugin` eager import by about 20% (37.4 KB minified). Keep Phase 1–4 data composables inert during SSR, defer the `useProgramInstruction()` payer check to `send()`, and document server-side read patterns for Nuxt without exposing `wallet`, `payer`, or `payerSecretKey` in public runtime config.

### Patch Changes

- Updated dependencies [d7ffbf9]
  - @vue-solana/core@4.10.0
  - @vue-solana/vue@4.10.0

## 4.9.0

### Minor Changes

- d6ce451: Add generic program-client helpers and reactive Vue/Nuxt composables for decoded accounts, program events, and explicit instruction sends. Generated Kit/Codama codecs can be used directly; no IDL parsing, codegen, program registry, or automatic submission is involved.

### Patch Changes

- Updated dependencies [d6ce451]
  - @vue-solana/core@4.9.0
  - @vue-solana/vue@4.9.0

## 4.8.0

### Minor Changes

- 428df6b: Add read-only token portfolio helpers. `@vue-solana/core/token-portfolio` aggregates classic SPL token accounts by mint with resolved decimals, UI amounts, totals, and unresolved-mint reporting; `@vue-solana/core/token-portfolio-2022` provides an opt-in Token-2022 entry point. `useTokenPortfolio()` and the Nuxt alias `useSolanaTokenPortfolio()` expose the reactive view with owner watching, refresh, abort-on-supersede, and optional slot invalidation.

### Patch Changes

- Updated dependencies [428df6b]
  - @vue-solana/core@4.8.0
  - @vue-solana/vue@4.8.0

## 4.7.0

### Minor Changes

- b4b6950: Add transaction diagnostics: `buildDiagnosticReport()` / `createTransactionDiagnostics()` in core, `useTransactionDiagnostics()` in Vue, and the `useSolanaTransactionDiagnostics()` Nuxt auto-import. They join history, simulation, error, fee-budget, and app-supplied program-label data into one pure, RPC-free report with stable codes and suggestions, without decoding instructions, interpreting memos, categorizing token transfers, or retrying.

### Patch Changes

- Updated dependencies [b4b6950]
  - @vue-solana/core@4.7.0
  - @vue-solana/vue@4.7.0

## 4.6.0

### Minor Changes

- 7fea9ed: Add local fee and compute-budget policy: `resolveFeePolicy()` in core, `useComputeBudget()` / `useFeePolicy()` in Vue, and the `useSolanaComputeBudget()` Nuxt auto-import. The API applies fixed presets, local caps, and optional simulation-derived limits to a Kit message without signing or sending it, and reports the estimates behind the chosen budget.

### Patch Changes

- Updated dependencies [7fea9ed]
  - @vue-solana/core@4.6.0
  - @vue-solana/vue@4.6.0

## 4.5.1

### Patch Changes

- f86fd4b: Add `@vue-solana/core` as an explicit dependency so the SSR server plugin resolves in published consumer installs.
- Updated dependencies [f86fd4b]
  - @vue-solana/core@4.5.1
  - @vue-solana/vue@4.5.1

## 4.5.0

### Minor Changes

- adc4169: Add read-only transaction history: `getTransactionHistory()` in core, `useTransactionHistory()` in Vue, and the `useSolanaTransactionHistory()` Nuxt auto-import. The API lists paginated signature metadata for an address without fetching parsed transaction bodies, and the composable handles reactive address changes, superseded requests, and scope disposal.

### Patch Changes

- Updated dependencies [adc4169]
  - @vue-solana/vue@4.5.0

## 4.4.0

### Minor Changes

- a2ba851: Add Nuxt SSR server RPC support: a request-scoped server context with the configured cluster, a read-only `@vue-solana/nuxt/server` client backed by private `runtimeConfig.solanaServer`, and docs for the `useAsyncData()` + Nitro route adoption pattern.

### Patch Changes

- Updated dependencies [a2ba851]
  - @vue-solana/vue@4.4.0

## 4.3.0

### Minor Changes

- ae134f3: Add transaction simulation helpers: `simulateTransaction()` in core, `useSimulateTransaction()` in Vue, and the `useSolanaSimulateTransaction()` Nuxt auto-import.

### Patch Changes

- Updated dependencies [ae134f3]
  - @vue-solana/vue@4.3.0

## 4.2.2

### Patch Changes

- 5636a10: Harden Solana Pay verification against transient RPC lookup failures and improve real-network e2e resilience.
- Updated dependencies [5636a10]
  - @vue-solana/vue@4.2.2

## 4.2.1

### Patch Changes

- ba36765: Harden wallet account signer adapters: validate that an account object supports the requested chain, enforce signature count/length and normalize decode failures for wallet transaction-sending signers, and correct signer docs/auto-import references.
- Updated dependencies [ba36765]
  - @vue-solana/vue@4.2.1

## 4.2.0

### Minor Changes

- 8377904: Add wallet account signer adapters, so a connected wallet account can be passed anywhere Kit expects a signer.
  - `useWalletAccountMessageSigner(account)` returns a `MessageModifyingSigner`, `useWalletAccountTransactionSigner(account, chain)` returns a `TransactionModifyingSigner`, and `useWalletAccountTransactionSendingSigner(account, chain)` returns a `TransactionSendingSigner` that signs and submits through the wallet. All three are exported from `@vue-solana/vue`, have their own subpaths (`@vue-solana/vue/useWalletAccountMessageSigner`, …), and are auto-imported by the Nuxt module as `useSolanaWalletAccount*Signer()`.
  - The account is either the account object from `useWallets()` / `useSelectedWalletAccount()` or its address, optionally in a ref or getter. The signer's `address` is reactive, so a single signer created in `setup()` follows an account switch.
  - The message and transaction signers promise the _modifying_ interfaces on purpose: a wallet may rewrite a message or transaction before signing it. They handle one item per request and reject a batch with `WALLET_FEATURE_UNSUPPORTED` instead of opening one wallet prompt per item. The sending signer uses the wallet's batch request when available and otherwise sends singular requests in sequence, throwing `PartialSignAndSendError` with the signatures that already landed when a fallback send fails.
  - `chain` must be a Solana chain identifier (`solana:mainnet`, `solana:devnet`, …) and is validated when the signer is created. Signing goes through the connected wallet, so no wallet reports `NO_WALLET_SELECTED`, a disconnected wallet reports `WALLET_NOT_CONNECTED`, and a different connected account reports `INVALID_INPUT`.

  The `@vue-solana/vue` README also gained the depth it was missing on the SWR adapters (key-based cache, per-attempt `getAbortSignal`, why there is no action adapter) and on the selected wallet account context (`filterWallet`, `stateSync`, and the `${walletName}:${accountAddress}` persistence key).

### Patch Changes

- Updated dependencies [8377904]
  - @vue-solana/vue@4.2.0

## 4.1.12

### Patch Changes

- 85da5d1: Report the right error code for a few failures that were filed under the wrong one, and expose the iOS redirect wait helper that the 4.0.0 changelog already documented.
  - `parseAddress()` now rejects a cyclic or absurdly nested ref/getter input with `INVALID_ADDRESS` instead of recursing until the stack overflows. The nesting budget is 32 levels, which no realistic `{ value }` chain or getter reaches.
  - `useSignatureStatus()` sets `INVALID_INPUT` for a `pollIntervalMs` of `0` or less, matching the code core uses for malformed options, instead of reporting it as an `RPC_FAILURE`. A malformed signature still reports `RPC_FAILURE`; only the invalid option changed.
  - `useSignMessage()`, `useSignIn()`, and `useSignTransactions()` normalize a generic wallet failure to `WALLET_FAILURE` instead of `RPC_FAILURE`. These composables only talk to the wallet, so a transport failure there was being presented to apps as a network error. Specific codes thrown before the wallet call (`NO_WALLET_SELECTED`, `WALLET_NOT_CONNECTED`, `WALLET_FEATURE_UNSUPPORTED`, `USER_REJECTED`, `INVALID_SIGNATURE`) are unchanged, and the sign-and-send pair keeps `RPC_FAILURE` because it does reach the network.
  - `waitForRedirect()` and `WaitForRedirectOptions` are now exported from `@vue-solana/core/ios-wallet`. The function was public in name only: `CHANGELOG.md` (4.0.0) gave it a section describing its `timeoutMs` and `signal` options, but the barrel did not re-export it, so apps building a custom iOS deep-link flow could not import it. An already-aborted `signal` now rejects with the signal's reason instead of throwing synchronously before the promise exists, so `.catch()` sees every abort path.

- Updated dependencies [85da5d1]
  - @vue-solana/vue@4.1.12

## 4.1.11

### Patch Changes

- f591bef: Make `useSolanaQrScanner()` read payment QR codes much faster when the browser's `BarcodeDetector` is missing or never finds a code. The JavaScript decoder now reads each frame at 360px and then 480px instead of once at 720px. The smaller sizes average out camera noise, so more frames decode, and each frame costs about a third of the CPU time. The scanner also requests continuous autofocus on cameras that support it.
- Updated dependencies [f591bef]
  - @vue-solana/vue@4.1.11

## 4.1.10

### Patch Changes

- f9b92a2: Fix payments through Android Mobile Wallet Adapter never reaching Phantom's approval prompt. Sign-and-send now has the wallet sign the transaction in this package's own MWA session and submits it through the app's RPC, instead of MWA's `sign_and_send_transactions` request, which Phantom never answered.
- Updated dependencies [f9b92a2]
  - @vue-solana/vue@4.1.10

## 4.1.9

### Patch Changes

- d190deb: `useSolanaQrScanner()` now reads QR codes on phones where the browser's `BarcodeDetector` never finds one (seen on a Galaxy A50 in Chrome), and on iOS and Firefox, which have no `BarcodeDetector`. Each frame still goes to `BarcodeDetector` first, then to the `jsqr` decoder when it finds nothing. The decoder is downloaded on the first `start()`, so apps that never open the camera never load it. It reads the centre square of the frame, matching a square, cropped preview. `start()` now rejects only when there is no camera, or when neither decoder is available.
- Updated dependencies [d190deb]
  - @vue-solana/vue@4.1.9

## 4.1.8

### Patch Changes

- ff9d803: Fix `useSolanaQrScanner()` getting stuck on "scanning". The camera now closes once a valid Solana Pay URL is read, and a QR code that is not a payment URL sets `error` instead of being skipped silently. `start()` rejects without opening the camera when the browser cannot detect QR codes (no `BarcodeDetector`, as on iOS and Firefox, or one without `qr_code` support). It also asks for a 1280x720 stream, because the default 640x480 one is too coarse for a dense payment QR code. Detection no longer overlaps, and it waits for a decoded video frame.
- Updated dependencies [ff9d803]
  - @vue-solana/vue@4.1.8

## 4.1.7

### Patch Changes

- 869a722: Sign and send transactions on the Android Mobile Wallet Adapter through the same recovering session as message signing. Phantom on Android Chrome rejects the saved MWA authorization before every signing request, so `signTransaction`, `signTransactions`, `signAllTransactions`, `signAndSendTransaction`, and `signAndSendTransactions` failed with `WALLET_NOT_CONNECTED`. They now fall back to a fresh authorization in the same wallet visit, and a batch is signed (or signed and sent) in one visit. The wallets guide documents the extra "approve this app" screen Phantom shows before every signing prompt.
- Updated dependencies [869a722]
  - @vue-solana/vue@4.1.7

## 4.1.6

### Patch Changes

- 9b0078c: Sign messages on the Android Mobile Wallet Adapter in a session that recovers from a rejected auth token. Phantom on Android Chrome rejects the re-authorization MWA sends before every signing request, even right after connecting, so `signMessage` opened the wallet with no prompt and failed. A rejected token now falls back to a fresh authorization in the same wallet session, so Phantom asks to approve the app once more and then shows the signing prompt. When both fail, the error includes the wallet's own messages.
- Updated dependencies [9b0078c]
  - @vue-solana/vue@4.1.6

## 4.1.5

### Patch Changes

- 4413223: Reject an Android Mobile Wallet Adapter signing request when the wallet drops its authorization, instead of leaving it pending forever. When a wallet such as Phantom rejected the saved auth token, MWA cleared its session and never settled the request, so `signMessage` (and the transaction signing calls) spun with no prompt and no error. They now fail with `WALLET_NOT_CONNECTED`, and connecting again authorizes afresh.
- Updated dependencies [4413223]
  - @vue-solana/vue@4.1.5

## 4.1.4

### Patch Changes

- 1e0f7c5: Keep the default Android Mobile Wallet Adapter app identity stable across pages. It was named after `document.title`, which changes per route and locale, and MWA wallets re-check the identity before every signing request, so a restored session could reach Phantom under a different name and open with no prompt. The name now comes from `<meta name="application-name">`, then `og:site_name`, then the host. A cross-origin icon is left out, because MWA only accepts a path relative to `uri` or a `data:` URI.
- Updated dependencies [1e0f7c5]
  - @vue-solana/vue@4.1.4

## 4.1.3

### Patch Changes

- dd66290: Fix the Android Mobile Wallet Adapter (Phantom and other MWA wallets):
  - `signMessage` no longer fails with `INVALID_SIGNATURE`. MWA returns the message with the signature appended as `signedMessage`; the adapter now verifies against, and returns, the signed message bytes.
  - `signIn` works while connected. MWA answered from its cached authorization without opening the wallet and threw "no sign in result"; the adapter now clears that authorization first, and a disconnected MWA wallet can sign in with the domain alone (which also connects it). A cancelled or rejected sign-in restores the previous authorization from the cache registered by `registerSolanaMobileWallet()`, so it no longer logs the user out, and a sign-in answered with a different account no longer switches the connected account.
  - `signAndSendTransactions` with more than one transaction signs the whole batch in one wallet session and sends through the app RPC, instead of launching the wallet once per transaction (the later launches had no user gesture and failed with "wallet not found"). A failed send throws `PartialSignAndSendError` with the signatures already sent; the class now lives in `@vue-solana/core/errors` and is still exported from `@vue-solana/vue`.
  - Auto-connect uses a silent connect (`wallet.connect({ silent: true })`), so a page load does not prompt or launch a wallet app for wallets that honour the Wallet Standard `silent` hint; with nothing to restore the wallet stays disconnected. `silent` is a hint, so a wallet that ignores it can still prompt on load.
  - A wallet the user left connected is restored after a page refresh even without `autoConnect`. The selected-wallet entry in `localStorage` records `connected: true` while connected (cleared by `disconnect()`, and by an MWA sign-in that leaves the wallet disconnected; a failed restore keeps it so a locked wallet is retried on the next load), and on load the restored wallet is reconnected silently. Previously the UI showed it as disconnected although the wallet still trusted the site. The iOS deep-link adapter now honours `silent` and never launches the wallet for it.
  - The MWA authorization cache is scoped to the registered chains, so an authorization for another network is dropped instead of reused.

- Updated dependencies [dd66290]
  - @vue-solana/vue@4.1.3

## 4.1.2

### Patch Changes

- 7f1e344: Bump `@solana/kit` to `^8.6.0` (the workspace override moves with it, so the
  workspace still resolves a single copy — two copies mean two `SolanaError`
  classes, and `isSolanaError()` from one rejects errors thrown by the other).

  8.6.0 is additive for this package: the new
  `SOLANA_ERROR__WALLET__FEATURE_VERSION_UNSUPPORTED` error code (raised when an
  app requires a newer version of a wallet feature than the connected wallet
  supports, carrying `featureName`, `requiredVersion`, `actualVersion` and
  `walletName`) reaches consumers through the `kit` subpaths, as do
  `getSignersFromInstructionPlan()`, `decompileTransactionConfig()`,
  `getTransactionConfigMask()` / `getTransactionConfigValues()`, and the
  `LEGACY_TRANSACTION_SIZE_LIMIT` (1232) / `V1_TRANSACTION_SIZE_LIMIT` (4096)
  constants. `decodeTransactionFromRpcResponse()` now also decodes the
  `transactionConfig` of a version 1 `json` RPC response, and the codec sentinel
  and RPC-subscription channel-pool fixes land through the re-exported surface.

  No code change is needed here; `@solana/kit-plugin-rpc` stays on `^0.19.0`,
  whose `^8.5.0` peer range already accepts 8.6.0. Upgrading that plugin to
  `^0.23.0` is tracked separately because it changes the default planner to
  version 1 transaction messages.

- Updated dependencies [7f1e344]
  - @vue-solana/vue@4.1.2

## 4.1.1

### Patch Changes

- 5bf0b8d: Improve README spacing in package docs
- Updated dependencies [5bf0b8d]
  - @vue-solana/vue@4.1.1

## 4.1.0

### Minor Changes

- 3ea686e: Add Solana Pay support with transfer URL encoding/parsing, payment reference generation, confirmation verification, QR code generation/composables, and scanner utilities. Exported from core/vue/nuxt with new composables and auto-imports.

### Patch Changes

- Updated dependencies [3ea686e]
  - @vue-solana/vue@4.1.0

## 4.0.0

### Major Changes

- 8046470: Stop shipping the Node `buffer` polyfill in every consumer's initial chunk, and
  stop shipping duplicate declaration files.

  ## Breaking: `Buffer` is no longer re-exported from the `@vue-solana/core` root barrel

  `@vue-solana/core`'s root barrel did `export * from "./buffer-polyfill"`, which
  re-exports `Buffer` from the browser `buffer/` subpath. That module has
  module-level side effects, so no bundler could drop it — meaning every app that
  imported anything from `@vue-solana/core` paid for the whole polyfill up front:

  ```txt
  import { createSolanaClient } from "@vue-solana/core"
    144.5 KB -> 117.5 KB minified   (-27.0 KB, -18.7%)
  ```

  `@vue-solana/core/kit` was already 117.5 KB, which is exactly what the root
  barrel now costs — the delta was 100% buffer.

  **Fix your imports** if you used the root barrel. The documented, tree-shakeable
  path is unchanged:

  ```diff
  - import { Buffer, installSolanaBufferPolyfill } from "@vue-solana/core";
  + import { Buffer, installSolanaBufferPolyfill } from "@vue-solana/core/buffer-polyfill";
  ```

  `@vue-solana/vue/buffer-polyfill` and `@vue-solana/nuxt/buffer-polyfill` are
  unaffected and still mirror the same two names. Nothing in the docs, the example
  apps, or this repo's own source used the root-barrel form, so the removal is a
  no-op for every documented usage.

  ## Breaking: `ios-wallet` and `mobile-wallet` are no longer re-exported from the `@vue-solana/core` root barrel

  Same class of trim: the root barrel re-exported both modules, so a bare
  `import { createSolanaClient } from "@vue-solana/core"` paid for `tweetnacl`
  (~32 KB via `ios-wallet/crypto.ts`) and `@solana-mobile/wallet-standard-mobile`
  (~98 KB with its protocol graph) up front.

  **Fix your imports** if you used the root barrel. The documented subpaths are
  unchanged:

  ```diff
  - import { getSolanaIosWallets } from "@vue-solana/core";
  + import { getSolanaIosWallets } from "@vue-solana/core/ios-wallet";
  - import { registerSolanaMobileWallet } from "@vue-solana/core";
  + import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
  ```

  The dependency-free `isSolanaMobileWalletSupported()` gate stays available
  through `@vue-solana/core/mobile-wallet-support`.

  ## Smaller tarballs

  unbuild writes both a `.d.ts` and a byte-identical `.d.mts` for every entry
  point when `declaration: true`. Nothing resolves to the `.d.mts` — every
  `exports` condition points at `.d.ts`, including `@vue-solana/nuxt`'s root,
  which is repointed from `module.d.mts` to the identical `module.d.ts` sitting
  next to it (the package is `"type": "module"`, so a `.d.ts` is already ESM).
  All three now exclude the `.d.mts` files:

  | Package            | Before             | After              |
  | ------------------ | ------------------ | ------------------ |
  | `@vue-solana/core` | 123 KB / 59 files  | 97 KB / 41 files   |
  | `@vue-solana/vue`  | 282 KB / 149 files | 200 KB / 111 files |
  | `@vue-solana/nuxt` | 32 KB / 15 files   | 32 KB / 11 files   |

  Unpacked sizes, gzip/cjk excluded. No API, type, or resolution change.

  ## Breaking: `useSignatureStatus` no longer takes a `commitment` option

  `getSignatureStatuses` accepts no commitment parameter, so the option never did
  anything — it was documentation pretending to be configuration. Reads use the
  commitment baked into the RPC endpoint.

  ```diff
  - useSignatureStatus(signature, { commitment: "confirmed" })
  + useSignatureStatus(signature)
  ```

  For a per-call commitment, pass `{ commitment }` to `confirm(signature, opts)`
  from `useTransactionConfirmation()`, or call `confirmTransactionSignature()`
  directly from `@vue-solana/core`.

  Polling semantics also changed: ticks run on a chained `setTimeout` that never
  overlaps a slow RPC, same-signature concurrent `refresh()` calls join the
  in-flight request, and cleanup moved from `onUnmounted` to `onScopeDispose`
  (covering SSR and manual effect scopes). A signature change clears a manual
  `stopPolling()` and restarts polling for the new signature.

  ## Fixed: `commitment` is now honored

  `createSolanaClient()` / `createSolanaPlugin()` / Nuxt `solana.commitment`
  was documented as the default commitment for RPC calls but silently ignored —
  Kit pins `confirmed` unless the RPC stack is built with it. A configured
  `commitment` now builds an explicit RPC stack carrying it; when unset, the
  stock `solanaRpc()` path (and Kit's own defaults) is kept. Apps that set
  `commitment` will now actually send it.

  ## Nuxt runtime plugin forwards unknown public config fields

  The runtime plugin forwards everything in `public.solana` except the
  client-only/build-time keys (`wallet`, `payer`, `payerSecretKey`,
  `clientPlugin`), and tolerates a missing `public.solana` (falls back to
  defaults instead of throwing on `.cluster` access). Future options just work;
  the contract is covered by secret-strip / future-field / missing-config tests.

  Precedence is now explicit per key: a module option wins, then a hand-written
  `runtimeConfig.public.solana` value, then the module default. Previously the
  defaults were spread over the public config, so setting
  `runtimeConfig.public.solana.cluster` (without an equivalent module option) was
  silently overwritten by the `devnet` default.

  ## Fixed: `useSolana()` SSR fallback is per-call, not a singleton

  The uninjected fallback was a module-scoped object whose `wallet` / `status` /
  `wallets` refs would be shared across concurrent SSR requests, leaking one
  user's wallet state into another's render. It is now a fresh inert context per
  call.

  ## New: `plugin.dispose()`

  `createSolanaPlugin()` now returns `dispose()`, which stops the Wallet Standard
  subscription started by `install`. Vue has no plugin unmount hook, so without it
  the subscription outlives the app that created it.

  ```ts
  const solana = createSolanaPlugin();
  createApp(App).use(solana);
  // app teardown:
  app.unmount();
  solana.dispose();
  ```

  Safe to call more than once and before `install`. The Nuxt runtime plugin wires
  it to `vueApp.onUnmount()` automatically; in plain Vue call it after
  `app.unmount()`. After `dispose()`, `refreshWallets()` is a no-op so a late
  resolving mobile-wallet import cannot resurrect the subscription. A connected
  wallet stays connected — `dispose()` stops the subscription and the deferred
  bootstrap only.

  ## Breaking: airdrop failures are typed errors

  `useAirdrop()` failures are now `SolanaError`s with code `RPC_FAILURE` (the
  original error kept as `cause`) instead of plain `Error`s, and a client swapped
  in after setup without the `airdrop` capability throws
  `MissingClientCapabilityError` instead of an opaque RPC failure.

  ## Breaking: `useClientAction` runs on `useExecution`

  `useClientAction()` (and everything built on it) now shares the
  `useExecution` state machine: errors are normalized to `RPC_FAILURE`
  `SolanaError`s, and a scope teardown mid-flight no longer lets the in-flight
  call overwrite the settled state. `status` / `loading` / `error` / `data` keep
  their names and shapes; `data` is a `ShallowRef` again after a brief widening.

  ## `bs58` is no longer a runtime dependency

  Signature encoding now goes through Kit's `getBase58Encoder()`, so `bs58` is
  removed from the runtime dependencies of `@vue-solana/core` (and from
  `@vue-solana/vue` devDependencies, where only tests used it). Apps that import
  `bs58` directly should add it to their own `package.json`.

  ## `buffer` is now an optional peer dependency

  The `buffer` package is only needed by the `@vue-solana/core/buffer-polyfill`
  subpath. It is now an optional peer dependency rather than a hard dependency or
  optional dependency, so consumers that do not serialize transactions no longer
  pull it transitively. Apps that use `buffer-polyfill` must install `buffer`
  themselves.

  ## Lean imports and bundle budget

  `@vue-solana/core`'s root barrel keeps re-exporting the full `@solana/kit`
  mirror (~117 KB), while `address`, `errors`, `timeout`, `clusters`, and
  `types` stay free of iOS/mobile-wallet edges. The repository enforces that via
  `pnpm size:packages` (run in CI and release workflows). Prefer these subpaths
  when bundle size matters.

  ## Nuxt optimize-deps no longer defeats the mobile-wallet lazy split

  The Nuxt module no longer pre-bundles `@solana-mobile/wallet-standard-mobile`
  or `bs58`, and drops the `tweetnacl/nacl-fast.js` alias chain. Dev
  pre-bundling now respects the lazy mobile-wallet import.

  ## New: `deleteSwrKey()` and four more Nuxt auto-imports

  `@vue-solana/vue/swr` gains `deleteSwrKey(key)`, which evicts a single cached
  key instead of `clearSwrCache()`'s all-or-nothing wipe. The cache is capped at
  1024 entries with oldest-first eviction, so a long-lived app that cycles many
  query keys can drop the keys it knows are stale deterministically rather than
  waiting for the cap to push them out:

  ```ts
  import { deleteSwrKey } from "@vue-solana/vue/swr";

  // Key includes the adapter prefix (`request:` / `subscription:` / `tracked:`).
  deleteSwrKey("request:balance");
  ```

  The Nuxt module auto-imports four names it previously omitted:

  | Auto-import                   | Vue source              |
  | ----------------------------- | ----------------------- |
  | `useSolanaClientCapability()` | `useClientCapability()` |
  | `tryUseSolana()`              | `tryUseSolana()`        |
  | `clearSwrCache()`             | `clearSwrCache()`       |
  | `deleteSwrKey()`              | `deleteSwrKey()`        |

  `tryUseSolana()` returns the context or `undefined` outside a provider (the
  SSR-safe counterpart of `useSolana()`, which throws), and
  `useSolanaClientCapability()` fails fast with a `SolanaError` when the active
  client is missing a capability a composable needs.

  Core input validation and error handling also lands in this release.

  ## Breaking: confirmation failures have distinct error codes

  `confirmTransactionSignature()` previously reported a failed transaction and a
  missing signature both as `RPC_FAILURE` (the missing case even started life as a
  raw `Error` before normalization). They are now distinct:
  - Transaction errored before reaching the requested commitment →
    `TRANSACTION_FAILED` (was `RPC_FAILURE`), with the on-chain error kept as
    `cause`.
  - Signature never appeared in `getSignatureStatuses` results before the deadline
    → `TRANSACTION_NOT_FOUND` (was `RPC_FAILURE`).
  - Polls exhausted with a sighted-but-unconfirmed status → `TRANSACTION_TIMEOUT`
    (unchanged).

  ```diff
  - if (error.code === "RPC_FAILURE") { /* failed OR missing OR timed out */ }
  + switch (error.code) {
  +   case "TRANSACTION_FAILED": /* on-chain error in error.cause */ break;
  +   case "TRANSACTION_NOT_FOUND": /* never landed; safe to retry */ break;
  +   case "TRANSACTION_TIMEOUT": /* check status before retrying */ break;
  + }
  ```

  `useTransactionConfirmation()` / `useSignAndSendTransaction()` surface the new
  codes unchanged.

  ## Breaking: `parseAddress()` throws for non-string, non-ref input

  Numbers, booleans, plain objects, and arrays previously fell through to
  `value.value` and silently returned `null` (skipping the read). They now throw
  `INVALID_ADDRESS` like every other malformed input. `null` / `undefined` / `""`
  still mean absent and return `null`; getters and `{ value }` refs now unwrap
  recursively (the `MaybeAddressInput` type widened to match).

  ## `confirmTransactionSignature()` is cancellable and interval-configurable

  New `ConfirmTransactionOptions` fields (all optional): `pollIntervalMs` (default
  1500, must be greater than `0` — `0` would poll with no delay and hammer the
  RPC for the whole timeout), `abortSignal` (rejects with the abort reason
  instead of polling on), and `searchTransactionHistory` (forwarded to
  `getSignatureStatuses`, default `false`). Note `getSignatureStatuses` takes no
  commitment parameter — the commitment check stays client-side, as before.
  A signature older than the recent-status cache never appears in results, so
  confirming one without `searchTransactionHistory: true` resolves to
  `TRANSACTION_NOT_FOUND` after the timeout. A caller-supplied abort reason
  (`controller.abort(new Error("navigation"))`) is now thrown verbatim; it used
  to be normalized to `RPC_FAILURE`.

  ## `waitForRedirect()` no longer hangs forever

  The iOS deep-link wait only ever settled via page reload, so an in-page `await`
  hung indefinitely. It now rejects with `REDIRECT_TIMEOUT` after `timeoutMs`
  (default 10 minutes, matching the pending-request TTL) or when the optional
  `signal` aborts — letting callers reset `connecting` state. It still never
  resolves in-page; settlement via reload + `handleSolanaIosWalletCallback()` is
  unchanged.

  ## New: adapted wallets expose `dispose()`

  `adaptSolanaStandardWallet()` returns `AdaptedSolanaWallet` with a `dispose()`
  that releases the Wallet Standard `change` subscription captured at adapt time
  (idempotent; the wallet stays connected). `SolanaWallet` gains an optional
  `dispose?: () => void`, and the Vue wallet registry adds
  `disposeAllAdaptedWallets()` — it runs from plugin teardown so adapted wallets
  never outlive the app.

  ## Stricter validation elsewhere
  - `getWebSocketEndpoint("not-a-url")` throws `INVALID_INPUT` instead of a raw
    `TypeError`.
  - `withTimeout()` throws `INVALID_INPUT` for `NaN`/negative timeouts, accepts an
    options bag (`{ signal, code, message }`) with or without an error factory, and
    rejects with the abort reason when the caller's `signal` fires first.
  - Token-account parsing validates `mint` / `owner` / `tokenAmount.amount` /
    `tokenAmount.decimals` / `state` / `isNative` and throws `RPC_FAILURE` naming
    the malformed fields instead of a raw `BigInt()` throw.
  - Corrupt iOS sessions whose stored public key fails base58 decoding are purged
    and reported as absent instead of throwing raw.
  - `isSolanaError()` falls back to a structural check (`name` + string `code`) so
    it survives duplicate package copies; Kit's own `SolanaError` (numeric `code`)
    is not misclassified.
  - `STORAGE_FAILURE` is documented as the shared cross-package code: core defines
    it, `@vue-solana/vue`'s selected-wallet persistence throws it (core stays
    DOM-free and never throws it itself).

  Also fixed in this release: `scripts/smoke-standalone-installs.mjs` wrote
  transitive `@vue-solana/*` pins into the consumer `package.json`
  `pnpm.overrides` key, which pnpm 10 no longer reads — the vue/nuxt consumers
  were silently resolving `@vue-solana/core` (and `vue`) from the npm registry
  instead of the packed tarballs, and the install blocked on pnpm 10 build-script
  approval under `CI=1`. Overrides now go into a consumer `pnpm-workspace.yaml`
  with `dangerouslyAllowAllBuilds: true`.

  ## One wallet at a time: connecting disconnects every other discovered wallet

  Connecting a wallet now closes the app's authorization with every other
  discovered wallet. Only one wallet stays authorized at a time, which matters
  because the previous sweep only touched wallets this page had already adapted:
  a wallet the user authorized in an earlier session has no adapter yet, kept its
  authorization, and could keep answering signing requests. The symptom was a
  Phantom connection whose `signMessage` opened Backpack instead — and with
  Backpack disabled, a promise that never settled at all.

  The sweep now runs over the discovered wallet list. Wallets with a cached
  adapter are disconnected through it (so the cached account is cleared too);
  uncached wallets are disconnected through their own `standard:disconnect`
  feature, read straight off the wallet by the new
  `disconnectSolanaStandardWallet()` export from
  `@vue-solana/core/wallet-standard`. That function disconnects without adapting
  the wallet, so a wallet the user never selects does not get a `change`
  subscription for the lifetime of the app. A discovered entry counts as the
  wallet being connected when the wallet object matches, or when `name` and
  `source` match — an extension that unregisters and re-registers comes back as a
  new wallet object and must not be deauthorized by its own connect.

  Per-wallet failures are swallowed and each disconnect is bounded by a 2-second
  timeout, so a disabled extension whose injected script is still in the page can
  never hold up a connect that already succeeded. `connect()` resolves only after
  the sweep, so the guarantee holds once the promise resolves; the worst-case
  extra latency is those 2 seconds.

  `connect` is replaced in place on the adapter, so adapter identity and the
  `publicKey` / `connected` getters behave exactly as before. Every adapter this
  library hands out sweeps, including the one returned by `useWallet()`, so
  calling `connect()` directly does not bypass it. An app that genuinely needs two
  wallets authorized at once has to build the adapter itself with
  `adaptSolanaStandardWallet()`, which does not install the sweep.

  ## Wallet failures are reported as `WALLET_FAILURE`

  `SolanaErrorCode` gains `WALLET_FAILURE` for wallet-side work that failed
  without a more specific code: `useWallet()` connect/disconnect, persisted-wallet
  auto-connect, mobile-wallet registration, and iOS callback handling. These used
  to surface as `RPC_FAILURE` — which the error docs reserve for RPC sends, reads,
  and confirmations — or were swallowed entirely.

  The Vue context `error` ref (through `useSolana()` and `useRpc()`) now receives
  those boot-time failures instead of leaving them in the console alone. The next
  `checkConnection()` or a successful `connect()` clears the ref, so a failed
  auto-connect does not linger beside a wallet that later connected. Debug
  logging for RPC, storage, and wallet boot failures is dev-only and prefixed
  with `[Vue Solana]`.

  ## iOS wallet callback errors are typed

  `handleSolanaIosWalletCallback()` now throws `SolanaError`s instead of plain
  `Error`s: `REDIRECT_TIMEOUT` for an expired callback, `INVALID_INPUT` for one
  received without pending state or payload, `DECRYPTION_FAILED` for a payload
  that fails to decrypt or decode, and `WALLET_FAILURE` for a failure the wallet
  reported (upgraded to `USER_REJECTED` when the wallet's message says the user
  rejected the request). Apps that matched on the old error messages should
  switch to `error.code`.

  ## Sign-in results are bound to the requested account

  `useSignIn()` / `SolanaWallet.signIn()` used to verify the returned signature
  against the account the wallet _reported_, not the account the caller expected.
  A wallet could therefore answer with a different account it controlled, sign for
  itself, and pass the client-side check. The adapter now:
  - rejects a sign-in account absent from `wallet.accounts` (`INVALID_SIGNATURE`);
  - rejects an account that does not match `input.address`, or the active account
    when no input was passed (`INVALID_SIGNATURE`);
  - verifies the signature against the exposed account's public key.

  Server-side SIWS verification remains mandatory.

  ## Malformed signatures are rejected without WebCrypto

  The signature-length check in `assertWalletSignature()` now runs before the
  WebCrypto/Ed25519 availability check. On older Safari or an insecure context,
  where Ed25519 import fails and verification is skipped, a wallet returning a
  3-byte signature used to resolve successfully; it now rejects with
  `INVALID_SIGNATURE` like any other malformed signature. Well-formed signatures
  are still left to server-side verification in those environments.

  ## Nuxt: inline options equal to a default now win over `runtimeConfig.public.solana`

  The Nuxt module no longer passes `cluster` / `autoConnect` to
  `defineNuxtModule` as `defaults`. Nuxt's `defu` merge made an inline
  `{ cluster: "devnet" }` indistinguishable from an untouched default, so
  `runtimeConfig.public.solana.cluster` won. Defaults are applied after the
  per-key merge instead, so:
  - an inline option (`modules: [["@vue-solana/nuxt", { cluster: "devnet" }]]`)
    wins over `runtimeConfig.public.solana.cluster`;
  - an unset option still yields to `runtimeConfig.public.solana` and otherwise
    falls back to `devnet` / `false`.

  The resolved values remain in `runtimeConfig.public.solana` /
  `useRuntimeConfig()`; `nuxt.options.solana` no longer receives those two
  defaults.

  ## Other user-visible changes in this release
  - `MissingClientCapabilityError` now extends `SolanaError` (code
    `MISSING_CLIENT_CAPABILITY`) instead of `Error`, so capability failures answer
    `isSolanaError()`. `isSolanaError()`'s structural fallback also accepts
    `MissingClientCapabilityError` and `PartialSignAndSendError`.
  - `isAbortError` is deprecated in favor of `isSolanaActionAborted`
    (`isAbortError` remains as a deprecated alias).
  - `SolanaWallet.signAllTransactions` is deprecated in favor of
    `signTransactions` (same signature; the latter is tried first).
  - New export `unregisterSolanaMobileWallet()` resets the local deduplication
    guard used by `registerSolanaMobileWallet()`. It cannot unregister an MWA
    wallet already installed into the host registry (upstream provides no
    unregister API); intended for test/HMR reset only.
  - `GetSolanaIosWalletsOptions.appIdentity` was removed — it was never read.

  Verify `signMessage` and `signIn` wallet results against the account's public key
  before resolving.

  A Wallet Standard wallet can return a signature over different bytes than the
  message it was handed, or a signature made by a different key than the account it
  reported. The adapter now checks both before `signMessage()` / `signIn()` resolve
  and rejects a mismatch with a new `SolanaError` code, `INVALID_SIGNATURE` (a
  malformed signature is reported with the same code).

  ```ts
  import { useSignMessage } from "@vue-solana/vue/useSignMessage";

  const { execute, error } = useSignMessage();
  await execute(message);

  if (error.value?.code === "INVALID_SIGNATURE") {
    // The wallet's signature did not match the account or the signed bytes.
  }
  ```

  Details:
  - The check uses Kit 8.5's `verifySignature()` and runs against the account's
    **public key bytes**, so it makes no assumption about the address matching the
    key (custom adapters can report whichever address they like).
  - It is best-effort and degrades gracefully: where Ed25519 is unavailable in the
    WebCrypto API (older Safari, insecure contexts, non-browser runtimes), the key
    import fails and the result resolves unverified rather than rejecting a wallet
    the user already approved.
  - It only covers message signing and SIWS. Transaction signatures are not
    verified client-side; Kit does not verify those either.
  - **Server-side verification is still mandatory.** This is a client-side
    defense-in-depth guard against a misbehaving wallet, not an authentication
    boundary.

  Bump `@solana/kit` to `^8.5.0` (the workspace override moves with it, so the
  workspace still resolves a single copy — two copies mean two `SolanaError`
  classes, and `isSolanaError()` from one rejects errors thrown by the other).

  8.5.0 is additive for this package: the new wallet error codes
  (`SOLANA_ERROR__WALLET__INVALID_MESSAGE_SIGNATURE`,
  `SOLANA_ERROR__WALLET__INVALID_SIGN_IN_OUTPUT`,
  `SOLANA_ERROR__WALLET__INVALID_NUMBER_OF_OUTPUTS`) reach consumers through the
  `kit` subpaths, `getAddressEncoder()` / `getAddressCodec()` now also accept any
  address-bearing object (`HasAddress`), and the codec, sysvar, fixed-point and
  plugin-interface fixes land through the re-exported surface. The stricter
  `verifySignature()` now backs the new client-side `signMessage` / `signIn`
  check. The `@solana/wallet-account-signer` package is still not used here —
  `SolanaWallet` deals in raw signature bytes, so its signer wrapper does not fit.

  Nothing changes for wallets and environments that already return a correct
  signature, and no new dependency is added.

### Patch Changes

- Updated dependencies [8046470]
  - @vue-solana/vue@4.0.0

## 4.0.0-rc.1

### Patch Changes

- Release candidate refresh.
- Updated dependencies
  - @vue-solana/vue@4.0.0-rc.1

## 4.0.0-rc.0

### Major Changes

- 8046470: Stop shipping the Node `buffer` polyfill in every consumer's initial chunk, and
  stop shipping duplicate declaration files.

  ## Breaking: `Buffer` is no longer re-exported from the `@vue-solana/core` root barrel

  `@vue-solana/core`'s root barrel did `export * from "./buffer-polyfill"`, which
  re-exports `Buffer` from the browser `buffer/` subpath. That module has
  module-level side effects, so no bundler could drop it — meaning every app that
  imported anything from `@vue-solana/core` paid for the whole polyfill up front:

  ```txt
  import { createSolanaClient } from "@vue-solana/core"
    144.5 KB -> 117.5 KB minified   (-27.0 KB, -18.7%)
  ```

  `@vue-solana/core/kit` was already 117.5 KB, which is exactly what the root
  barrel now costs — the delta was 100% buffer.

  **Fix your imports** if you used the root barrel. The documented, tree-shakeable
  path is unchanged:

  ```diff
  - import { Buffer, installSolanaBufferPolyfill } from "@vue-solana/core";
  + import { Buffer, installSolanaBufferPolyfill } from "@vue-solana/core/buffer-polyfill";
  ```

  `@vue-solana/vue/buffer-polyfill` and `@vue-solana/nuxt/buffer-polyfill` are
  unaffected and still mirror the same two names. Nothing in the docs, the example
  apps, or this repo's own source used the root-barrel form, so the removal is a
  no-op for every documented usage.

  ## Breaking: `ios-wallet` and `mobile-wallet` are no longer re-exported from the `@vue-solana/core` root barrel

  Same class of trim: the root barrel re-exported both modules, so a bare
  `import { createSolanaClient } from "@vue-solana/core"` paid for `tweetnacl`
  (~32 KB via `ios-wallet/crypto.ts`) and `@solana-mobile/wallet-standard-mobile`
  (~98 KB with its protocol graph) up front.

  **Fix your imports** if you used the root barrel. The documented subpaths are
  unchanged:

  ```diff
  - import { getSolanaIosWallets } from "@vue-solana/core";
  + import { getSolanaIosWallets } from "@vue-solana/core/ios-wallet";
  - import { registerSolanaMobileWallet } from "@vue-solana/core";
  + import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
  ```

  The dependency-free `isSolanaMobileWalletSupported()` gate stays available
  through `@vue-solana/core/mobile-wallet-support`.

  ## Smaller tarballs

  unbuild writes both a `.d.ts` and a byte-identical `.d.mts` for every entry
  point when `declaration: true`. Nothing resolves to the `.d.mts` — every
  `exports` condition points at `.d.ts`, including `@vue-solana/nuxt`'s root,
  which is repointed from `module.d.mts` to the identical `module.d.ts` sitting
  next to it (the package is `"type": "module"`, so a `.d.ts` is already ESM).
  All three now exclude the `.d.mts` files:

  | Package            | Before             | After              |
  | ------------------ | ------------------ | ------------------ |
  | `@vue-solana/core` | 123 KB / 59 files  | 97 KB / 41 files   |
  | `@vue-solana/vue`  | 282 KB / 149 files | 200 KB / 111 files |
  | `@vue-solana/nuxt` | 32 KB / 15 files   | 32 KB / 11 files   |

  Unpacked sizes, gzip/cjk excluded. No API, type, or resolution change.

  ## Breaking: `useSignatureStatus` no longer takes a `commitment` option

  `getSignatureStatuses` accepts no commitment parameter, so the option never did
  anything — it was documentation pretending to be configuration. Reads use the
  commitment baked into the RPC endpoint.

  ```diff
  - useSignatureStatus(signature, { commitment: "confirmed" })
  + useSignatureStatus(signature)
  ```

  For a per-call commitment, pass `{ commitment }` to `confirm(signature, opts)`
  from `useTransactionConfirmation()`, or call `confirmTransactionSignature()`
  directly from `@vue-solana/core`.

  Polling semantics also changed: ticks run on a chained `setTimeout` that never
  overlaps a slow RPC, same-signature concurrent `refresh()` calls join the
  in-flight request, and cleanup moved from `onUnmounted` to `onScopeDispose`
  (covering SSR and manual effect scopes). A signature change clears a manual
  `stopPolling()` and restarts polling for the new signature.

  ## Fixed: `commitment` is now honored

  `createSolanaClient()` / `createSolanaPlugin()` / Nuxt `solana.commitment`
  was documented as the default commitment for RPC calls but silently ignored —
  Kit pins `confirmed` unless the RPC stack is built with it. A configured
  `commitment` now builds an explicit RPC stack carrying it; when unset, the
  stock `solanaRpc()` path (and Kit's own defaults) is kept. Apps that set
  `commitment` will now actually send it.

  ## Nuxt runtime plugin forwards unknown public config fields

  The runtime plugin forwards everything in `public.solana` except the
  client-only/build-time keys (`wallet`, `payer`, `payerSecretKey`,
  `clientPlugin`), and tolerates a missing `public.solana` (falls back to
  defaults instead of throwing on `.cluster` access). Future options just work;
  the contract is covered by secret-strip / future-field / missing-config tests.

  Precedence is now explicit per key: a module option wins, then a hand-written
  `runtimeConfig.public.solana` value, then the module default. Previously the
  defaults were spread over the public config, so setting
  `runtimeConfig.public.solana.cluster` (without an equivalent module option) was
  silently overwritten by the `devnet` default.

  ## Fixed: `useSolana()` SSR fallback is per-call, not a singleton

  The uninjected fallback was a module-scoped object whose `wallet` / `status` /
  `wallets` refs would be shared across concurrent SSR requests, leaking one
  user's wallet state into another's render. It is now a fresh inert context per
  call.

  ## New: `plugin.dispose()`

  `createSolanaPlugin()` now returns `dispose()`, which stops the Wallet Standard
  subscription started by `install`. Vue has no plugin unmount hook, so without it
  the subscription outlives the app that created it.

  ```ts
  const solana = createSolanaPlugin();
  createApp(App).use(solana);
  // app teardown:
  app.unmount();
  solana.dispose();
  ```

  Safe to call more than once and before `install`. The Nuxt runtime plugin wires
  it to `vueApp.onUnmount()` automatically; in plain Vue call it after
  `app.unmount()`. After `dispose()`, `refreshWallets()` is a no-op so a late
  resolving mobile-wallet import cannot resurrect the subscription. A connected
  wallet stays connected — `dispose()` stops the subscription and the deferred
  bootstrap only.

  ## Breaking: airdrop failures are typed errors

  `useAirdrop()` failures are now `SolanaError`s with code `RPC_FAILURE` (the
  original error kept as `cause`) instead of plain `Error`s, and a client swapped
  in after setup without the `airdrop` capability throws
  `MissingClientCapabilityError` instead of an opaque RPC failure.

  ## Breaking: `useClientAction` runs on `useExecution`

  `useClientAction()` (and everything built on it) now shares the
  `useExecution` state machine: errors are normalized to `RPC_FAILURE`
  `SolanaError`s, and a scope teardown mid-flight no longer lets the in-flight
  call overwrite the settled state. `status` / `loading` / `error` / `data` keep
  their names and shapes; `data` is a `ShallowRef` again after a brief widening.

  ## `bs58` is no longer a runtime dependency

  Signature encoding now goes through Kit's `getBase58Encoder()`, so `bs58` is
  removed from the runtime dependencies of `@vue-solana/core` (and from
  `@vue-solana/vue` devDependencies, where only tests used it). Apps that import
  `bs58` directly should add it to their own `package.json`.

  ## `buffer` is now an optional peer dependency

  The `buffer` package is only needed by the `@vue-solana/core/buffer-polyfill`
  subpath. It is now an optional peer dependency rather than a hard dependency or
  optional dependency, so consumers that do not serialize transactions no longer
  pull it transitively. Apps that use `buffer-polyfill` must install `buffer`
  themselves.

  ## Lean imports and bundle budget

  `@vue-solana/core`'s root barrel keeps re-exporting the full `@solana/kit`
  mirror (~117 KB), while `address`, `errors`, `timeout`, `clusters`, and
  `types` stay free of iOS/mobile-wallet edges. The repository enforces that via
  `pnpm size:packages` (run in CI and release workflows). Prefer these subpaths
  when bundle size matters.

  ## Nuxt optimize-deps no longer defeats the mobile-wallet lazy split

  The Nuxt module no longer pre-bundles `@solana-mobile/wallet-standard-mobile`
  or `bs58`, and drops the `tweetnacl/nacl-fast.js` alias chain. Dev
  pre-bundling now respects the lazy mobile-wallet import.

  ## New: `deleteSwrKey()` and four more Nuxt auto-imports

  `@vue-solana/vue/swr` gains `deleteSwrKey(key)`, which evicts a single cached
  key instead of `clearSwrCache()`'s all-or-nothing wipe. The cache is capped at
  1024 entries with oldest-first eviction, so a long-lived app that cycles many
  query keys can drop the keys it knows are stale deterministically rather than
  waiting for the cap to push them out:

  ```ts
  import { deleteSwrKey } from "@vue-solana/vue/swr";

  // Key includes the adapter prefix (`request:` / `subscription:` / `tracked:`).
  deleteSwrKey("request:balance");
  ```

  The Nuxt module auto-imports four names it previously omitted:

  | Auto-import                   | Vue source              |
  | ----------------------------- | ----------------------- |
  | `useSolanaClientCapability()` | `useClientCapability()` |
  | `tryUseSolana()`              | `tryUseSolana()`        |
  | `clearSwrCache()`             | `clearSwrCache()`       |
  | `deleteSwrKey()`              | `deleteSwrKey()`        |

  `tryUseSolana()` returns the context or `undefined` outside a provider (the
  SSR-safe counterpart of `useSolana()`, which throws), and
  `useSolanaClientCapability()` fails fast with a `SolanaError` when the active
  client is missing a capability a composable needs.

  Core input validation and error handling also lands in this release.

  ## Breaking: confirmation failures have distinct error codes

  `confirmTransactionSignature()` previously reported a failed transaction and a
  missing signature both as `RPC_FAILURE` (the missing case even started life as a
  raw `Error` before normalization). They are now distinct:
  - Transaction errored before reaching the requested commitment →
    `TRANSACTION_FAILED` (was `RPC_FAILURE`), with the on-chain error kept as
    `cause`.
  - Signature never appeared in `getSignatureStatuses` results before the deadline
    → `TRANSACTION_NOT_FOUND` (was `RPC_FAILURE`).
  - Polls exhausted with a sighted-but-unconfirmed status → `TRANSACTION_TIMEOUT`
    (unchanged).

  ```diff
  - if (error.code === "RPC_FAILURE") { /* failed OR missing OR timed out */ }
  + switch (error.code) {
  +   case "TRANSACTION_FAILED": /* on-chain error in error.cause */ break;
  +   case "TRANSACTION_NOT_FOUND": /* never landed; safe to retry */ break;
  +   case "TRANSACTION_TIMEOUT": /* check status before retrying */ break;
  + }
  ```

  `useTransactionConfirmation()` / `useSignAndSendTransaction()` surface the new
  codes unchanged.

  ## Breaking: `parseAddress()` throws for non-string, non-ref input

  Numbers, booleans, plain objects, and arrays previously fell through to
  `value.value` and silently returned `null` (skipping the read). They now throw
  `INVALID_ADDRESS` like every other malformed input. `null` / `undefined` / `""`
  still mean absent and return `null`; getters and `{ value }` refs now unwrap
  recursively (the `MaybeAddressInput` type widened to match).

  ## `confirmTransactionSignature()` is cancellable and interval-configurable

  New `ConfirmTransactionOptions` fields (all optional): `pollIntervalMs` (default
  1500, must be greater than `0` — `0` would poll with no delay and hammer the
  RPC for the whole timeout), `abortSignal` (rejects with the abort reason
  instead of polling on), and `searchTransactionHistory` (forwarded to
  `getSignatureStatuses`, default `false`). Note `getSignatureStatuses` takes no
  commitment parameter — the commitment check stays client-side, as before.
  A signature older than the recent-status cache never appears in results, so
  confirming one without `searchTransactionHistory: true` resolves to
  `TRANSACTION_NOT_FOUND` after the timeout.

  ## `waitForRedirect()` no longer hangs forever

  The iOS deep-link wait only ever settled via page reload, so an in-page `await`
  hung indefinitely. It now rejects with `REDIRECT_TIMEOUT` after `timeoutMs`
  (default 10 minutes, matching the pending-request TTL) or when the optional
  `signal` aborts — letting callers reset `connecting` state. It still never
  resolves in-page; settlement via reload + `handleSolanaIosWalletCallback()` is
  unchanged.

  ## New: adapted wallets expose `dispose()`

  `adaptSolanaStandardWallet()` returns `AdaptedSolanaWallet` with a `dispose()`
  that releases the Wallet Standard `change` subscription captured at adapt time
  (idempotent; the wallet stays connected). `SolanaWallet` gains an optional
  `dispose?: () => void`, and the Vue wallet registry adds
  `disposeAllAdaptedWallets()` — it runs from plugin teardown so adapted wallets
  never outlive the app.

  ## Stricter validation elsewhere
  - `getWebSocketEndpoint("not-a-url")` throws `INVALID_INPUT` instead of a raw
    `TypeError`.
  - `withTimeout()` throws `INVALID_INPUT` for `NaN`/negative timeouts, accepts an
    options bag (`{ signal, code, message }`) with or without an error factory, and
    rejects with the abort reason when the caller's `signal` fires first.
  - Token-account parsing validates `mint` / `owner` / `tokenAmount.amount` /
    `tokenAmount.decimals` / `state` / `isNative` and throws `RPC_FAILURE` naming
    the malformed fields instead of a raw `BigInt()` throw.
  - Corrupt iOS sessions whose stored public key fails base58 decoding are purged
    and reported as absent instead of throwing raw.
  - `isSolanaError()` falls back to a structural check (`name` + string `code`) so
    it survives duplicate package copies; Kit's own `SolanaError` (numeric `code`)
    is not misclassified.
  - `STORAGE_FAILURE` is documented as the shared cross-package code: core defines
    it, `@vue-solana/vue`'s selected-wallet persistence throws it (core stays
    DOM-free and never throws it itself).

  Also fixed in this release: `scripts/smoke-standalone-installs.mjs` wrote
  transitive `@vue-solana/*` pins into the consumer `package.json`
  `pnpm.overrides` key, which pnpm 10 no longer reads — the vue/nuxt consumers
  were silently resolving `@vue-solana/core` (and `vue`) from the npm registry
  instead of the packed tarballs, and the install blocked on pnpm 10 build-script
  approval under `CI=1`. Overrides now go into a consumer `pnpm-workspace.yaml`
  with `dangerouslyAllowAllBuilds: true`.

  ## Other user-visible changes in this release
  - `MissingClientCapabilityError` now extends `SolanaError` (code
    `MISSING_CLIENT_CAPABILITY`) instead of `Error`, so capability failures answer
    `isSolanaError()`. `isSolanaError()`'s structural fallback also accepts
    `MissingClientCapabilityError` and `PartialSignAndSendError`.
  - `isAbortError` is deprecated in favor of `isSolanaActionAborted`
    (`isAbortError` remains as a deprecated alias).
  - `SolanaWallet.signAllTransactions` is deprecated in favor of
    `signTransactions` (same signature; the latter is tried first).
  - New export `unregisterSolanaMobileWallet()` resets the local deduplication
    guard used by `registerSolanaMobileWallet()`. It cannot unregister an MWA
    wallet already installed into the host registry (upstream provides no
    unregister API); intended for test/HMR reset only.
  - `GetSolanaIosWalletsOptions.appIdentity` was removed — it was never read.

  Verify `signMessage` and `signIn` wallet results against the account's public key
  before resolving.

  A Wallet Standard wallet can return a signature over different bytes than the
  message it was handed, or a signature made by a different key than the account it
  reported. The adapter now checks both before `signMessage()` / `signIn()` resolve
  and rejects a mismatch with a new `SolanaError` code, `INVALID_SIGNATURE` (a
  malformed signature is reported with the same code).

  ```ts
  import { useSignMessage } from "@vue-solana/vue/useSignMessage";

  const { execute, error } = useSignMessage();
  await execute(message);

  if (error.value?.code === "INVALID_SIGNATURE") {
    // The wallet's signature did not match the account or the signed bytes.
  }
  ```

  Details:
  - The check uses Kit 8.5's `verifySignature()` and runs against the account's
    **public key bytes**, so it makes no assumption about the address matching the
    key (custom adapters can report whichever address they like).
  - It is best-effort and degrades gracefully: where Ed25519 is unavailable in the
    WebCrypto API (older Safari, insecure contexts, non-browser runtimes), the key
    import fails and the result resolves unverified rather than rejecting a wallet
    the user already approved.
  - It only covers message signing and SIWS. Transaction signatures are not
    verified client-side; Kit does not verify those either.
  - **Server-side verification is still mandatory.** This is a client-side
    defense-in-depth guard against a misbehaving wallet, not an authentication
    boundary.

  Bump `@solana/kit` to `^8.5.0` (the workspace override moves with it, so the
  workspace still resolves a single copy — two copies mean two `SolanaError`
  classes, and `isSolanaError()` from one rejects errors thrown by the other).

  8.5.0 is additive for this package: the new wallet error codes
  (`SOLANA_ERROR__WALLET__INVALID_MESSAGE_SIGNATURE`,
  `SOLANA_ERROR__WALLET__INVALID_SIGN_IN_OUTPUT`,
  `SOLANA_ERROR__WALLET__INVALID_NUMBER_OF_OUTPUTS`) reach consumers through the
  `kit` subpaths, `getAddressEncoder()` / `getAddressCodec()` now also accept any
  address-bearing object (`HasAddress`), and the codec, sysvar, fixed-point and
  plugin-interface fixes land through the re-exported surface. The stricter
  `verifySignature()` now backs the new client-side `signMessage` / `signIn`
  check. The `@solana/wallet-account-signer` package is still not used here —
  `SolanaWallet` deals in raw signature bytes, so its signer wrapper does not fit.

  Nothing changes for wallets and environments that already return a correct
  signature, and no new dependency is added.

### Patch Changes

- Updated dependencies [8046470]
  - @vue-solana/vue@4.0.0-rc.0

## 3.0.1

### Patch Changes

- 58951c0: Harden iOS wallet crypto (structured SolanaError codes, input validation, safer decoding), add mobile wallet support detection helper, and minor build/doc updates for mobile wallet support.
- Updated dependencies [58951c0]
  - @vue-solana/vue@3.0.1

## 3.0.0

### Major Changes

- e014159: refactor!: publish ESM only and deduplicate the composable state machines
  - **ESM only:** drop `emitCJS` and every `require` export condition. Remove top-level `main`. This is a breaking change for CommonJS consumers; ESM remains the same.
  - **State machine dedup:** add private helpers `useAddressRead`, `useExecution`, and `client-action` to extract the duplicated logic across read composables, wallet actions, and client-capability actions.
  - **`useRequest` test env constraint:** the shared read helper does not use `useRequest` because Kit's `createReactiveActionStore` touches Node's `AbortSignal` internals and fails in jsdom/happy-dom; the local helper preserves existing behavior and test coverage.
  - **swc/swr + useTrackedData:** replace the hand-rolled `ReactiveActionSource` with Kit's `createReactiveActionStore`, collapse `swr` cache wrappers into `useSwrKeyed`, and trim disposables.
  - **package size:** 1.61 MB → 980 KB (-43%). Dependencies removed: `@vitest/coverage-v8`, `vue-router` (example), `@nuxt/image`, `@nuxtjs/mdc`.
  - **Full Kit mirror:** `@vue-solana/core/kit`, `@vue-solana/vue/kit` and `@vue-solana/nuxt/kit` now `export *` from `@solana/kit` (bumped to `^8.4.0`) instead of a curated list, so every Kit value and type is available without depending on `@solana/kit` yourself. The root barrels of `@vue-solana/core` and `@vue-solana/vue` keep `@vue-solana/core`'s own `SolanaError`, `SolanaErrorCode`, `isSolanaError` and `TransactionStatus`, so `instanceof SolanaError` still matches every error these composables throw; the Kit originals stay reachable through the `kit` subpaths.
  - **Read composables (`useBalance`, `useAccountInfo`, `useProgramAccounts`, `useTokenAccounts`, `useTokenBalance`):** now share `useAddressRead`, which changes three things:
    - `refresh()` returns `null` on an empty input instead of an empty value (`[]` for the list hooks), and **rethrows** a normalized `SolanaError` instead of resolving.
    - `data` resets to its empty value when a read fails. Previously the last successful value stayed visible after an error.
    - `useTokenBalance`'s `balance` and `decimals` are now `ComputedRef`s, so they are read-only. Read them; do not assign.
    - A malformed address passed to `useAccountInfo` now surfaces as an `INVALID_ADDRESS` `SolanaError` in `error` instead of resolving silently to `null`.
  - **`useSubscription` / `useTrackedData` teardown:** re-opening a connection (including a same-source `reconnect()` and a `useTrackedData` `refresh()`) now tears the previous one down first. Subscriptions are no longer orphaned, and `useTrackedData` no longer leaves an abandoned subscription window open.

### Patch Changes

- Updated dependencies [e014159]
  - @vue-solana/vue@3.0.0

## 2.6.1

### Patch Changes

- 1456821: Report the real reason `payerSecretKey` signing failed, instead of blaming a malformed key.

  `signTransactions` remapped _every_ rejection from Kit's lazy key import to the "invalid `payerSecretKey`" error. That was too broad: an unavailable `crypto.subtle` — which is what a browser outside a secure context gives you — is not a malformed key, and the message actively sent people looking for a corrupt secret key. Only `PUBLIC_KEY_MUST_MATCH_PRIVATE_KEY` is remapped now. Every other error, including `SolanaError` codes from Kit, reaches the caller unchanged, and a missing `crypto.subtle` raises an error that names the secure-context requirement.

  `signTransactions` also honors `config.abortSignal` before signing. It was accepted and ignored, so an aborted transaction still signed. The abort is checked once, up front, not per transaction, so a batch is not torn in half partway through.

  `payer.address` is derived from the unverified public half, because the consistency check needs WebCrypto and cannot run inside the synchronous `createSolanaClient`. A keypair whose public half does not match its seed therefore reports an address that no signature will ever match; the mismatch surfaces on the first `signTransactions` call, which rejects. Treat `payer.address` as unconfirmed until a signature succeeds.

- Updated dependencies [1456821]
  - @vue-solana/vue@2.6.1

## 2.6.0

### Minor Changes

- 2ee43a8: Derive the `payerSecretKey` signer with Kit instead of tweetnacl, and declare all three packages side-effect free.

  `resolvePayerFromSecretKey` no longer imports `tweetnacl`. It decodes the address synchronously from the public half and imports the key lazily inside `signTransactions`, via Kit's `createKeyPairFromBytes` and `signBytes`. `createKeyPairSignerFromBytes` was not usable directly: it returns a `Promise`, and `createSolanaClient` is synchronous.

  Because WebCrypto is async, the secret/public consistency check moves from `createSolanaClient` to the first `signTransactions` call. The error is the same, but it now rejects instead of throwing eagerly. The base64 decode and the 64-byte length check stay synchronous and still throw at client creation. This drops about 33 KB (`nacl-fast.js`) from every consumer of `usePayer`, `useIdentity`, `usePlanTransaction`, `useSendTransaction`, and `createSolanaPlugin`.

  `tweetnacl` remains a dependency: `ios-wallet/crypto.ts` still needs `nacl.box.before` for ECDH, so the `VITE_OPTIMIZE_DEPS` and `VITE_NEEDS_INTEROP` entries in the Nuxt module are unchanged.

  Also add `"sideEffects": false` to all three packages. Nothing runs at import time in `buffer-polyfill.ts`, `mobile-wallet.ts`, or the Vue plugin, and every documented Buffer import binds a named export and calls it, so tree-shaking stays correct. Consumers should keep importing the Buffer helper as a named import rather than a bare side-effect import.

  Dedupe `@solana/kit` to a single version. `@solana-mobile/wallet-standard-mobile` pulls `@solana-mobile/mobile-wallet-adapter-protocol@2.2.9`, which declares `@solana/kit: ^6.0.0`, so the workspace carried both kit 8.3.0 and kit 6.9.0 and two copies of `@solana/errors`. A root `pnpm.overrides` entry forces one kit. The MWA protocol only imports `getBase58Decoder`, `getBase58Encoder`, `getBase64Decoder`, `getBase64Encoder`, `getUtf8Encoder`, and `getUtf8Decoder` from `@solana/kit`, all of which are present and unchanged in 8.3.0, so this is safe. An override is a repo-install setting: it is not published and does not change the published dependency ranges, so package self-sufficiency is unaffected.

### Patch Changes

- Updated dependencies [2ee43a8]
  - @vue-solana/vue@2.6.0

## 2.5.0

### Minor Changes

- 92dbe1b: Make each package self-sufficient to install: adding `@vue-solana/nuxt` or `@vue-solana/vue` now pulls in everything an app needs, with no separate `@vue-solana/core`, `@vue-solana/vue`, or `@solana/kit` install. The dependency chain already did this — `@solana/kit` and `@solana/kit-plugin-rpc` are real dependencies of `@vue-solana/core`, and each package depends on the one below it. What was missing was a reachable public surface: a Nuxt or Vue app that needed a Kit symbol the curated re-export list happened to omit had no way to reach it except by depending on `@solana/kit` directly, which breaks under pnpm's strict `node_modules`.

  Widen the `@vue-solana/core/kit` re-export list to cover the Kit symbols apps actually consume, and add the `AccountRole` and `Instruction` types. `@vue-solana/vue/kit` now re-exports `@vue-solana/core/kit` wholesale, and `@vue-solana/nuxt/kit` re-exports `@vue-solana/vue/kit` wholesale, so the surface can only be added in one place instead of drifting across three curated lists.

  The core list stays explicit on purpose. A wildcard `export * from "@solana/kit"` in `@vue-solana/core` would make `SolanaError`, `isSolanaError`, and `isAbortError` ambiguous against this package's own `errors` and `action` modules, and the root barrel would silently drop all three.

  `@vue-solana/vue` now re-exports the core domain types, so `SolanaWalletInfo` and friends are reachable from the package root instead of only from `@vue-solana/core/types`. `@vue-solana/nuxt` re-exports the public types from its own root entry, so a Nuxt app can name `SolanaWalletInfo`, `VueSolanaContext`, and the composable return types without a direct dependency on `@vue-solana/vue` or `@vue-solana/core`. The Nuxt root re-export is types-only on purpose: a value re-export would pull the build-time Nuxt module into the client bundle.

  The Nuxt module also auto-imports everything else an app used to have to import by subpath. Add `useSolanaTransaction()` (the `useTransaction()` alias) alongside the three SWR adapters `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, and `useSolanaTrackedDataSwr()`. Auto-import `createSolanaPlugin`, `solanaInjectionKey`, `selectedWalletAccountInjectionKey`, and `createSelectedWalletAccountContext` for apps that set `solana.clientPlugin: false` to install a client-only `payer`, which module options cannot carry. Those four are registered for that opt-out only, so `createSolanaPlugin` — and with it the ability to construct a client from a `payerSecretKey` — is not in global scope for apps that let the module install the plugin.

  Make the module point the app's auto-imports at the copy of `@vue-solana/vue` it resolved for itself. Nuxt writes a relative specifier into the app's generated `imports.d.ts`, and a relative specifier bypasses the package `exports` map — so `@vue-solana/vue/swr` resolved to `<package root>/swr`, which is not a file because the build output lives under `dist`. The miss landed inside a `.d.ts`, which `skipLibCheck` swallowed, and every composable silently degraded to `any` in the app instead of erroring. The app still installs one package.

  Widen `SolanaTransaction` to Kit's `ReadonlyUint8Array`. It was `Uint8Array`, which rejected the output of `getTransactionEncoder().encode()` — the encoder the docs tell you to use. `Uint8Array` is still assignable to it, so existing code is unaffected.

  No composable signatures or client behavior changed. Apps that already installed `@vue-solana/core` or `@vue-solana/vue` directly to reach a deep import can drop those dependencies once they are on this version.

### Patch Changes

- Updated dependencies [92dbe1b]
  - @vue-solana/vue@2.5.0

## 2.4.0

### Minor Changes

- 150cf15: Compose the official Kit transaction stack by default in `createSolanaClient()`: `solanaRpc()`, `rpcTransactionPlanner()`, and `rpcTransactionPlanSendingExecutor()` from `@solana/kit-plugin-rpc`. The old custom transaction-sending fallback is removed. The default client now exposes `planTransaction(s)` and `sendTransaction(s)` through Kit's official planner and RPC executor; the executor handles blockhashes, resource limits, preflight simulation, signing, submission, and send-and-confirm at `confirmed` commitment.

  Keep `payer` and `payerSecretKey` as direct core/Vue client configuration. `payer` accepts a Kit `TransactionSigner`; `payerSecretKey` is a base64-encoded 64-byte Ed25519 keypair (secret key first) resolved at client creation. Nuxt `ModuleOptions` intentionally omits both fields and strips them from public runtime config. Never place a raw secret or funded key in browser-visible Nuxt config; use a trusted server/relayer boundary or a client-only ephemeral signer for demos.

  Accept `mainnet` as Solana's official mainnet cluster name while retaining `mainnet-beta` as a legacy alias. Both spellings resolve to the same public HTTP and WebSocket endpoints (`https://api.mainnet.solana.com`, `wss://api.mainnet.solana.com`), so Explorer links and endpoint handling treat either spelling as mainnet.

  `useSendTransaction()`, `useSendTransactions()`, `usePlanTransaction()`, and `usePlanTransactions()` now require a `payer`. Calling one of them with a payer-less client throws a `MissingClientCapabilityError` naming `payer` at setup time, instead of failing deep inside Kit with `Cannot read properties of undefined (reading 'address')` later, when a transaction is sent. A payer-less client no longer exposes a phantom `payer: undefined` own key, so `'payer' in client` reports the truth, and `useClientCapability()` treats a `null` capability as missing.

  This is a behavior change for clients that sent a transaction message carrying its own embedded signer without configuring a `payer`: those clients now have to expose a `payer` too. Kit reads `client.payer` to set the fee payer, so there is no way to plan or send without one.

  Add the Nuxt module option `solana.clientPlugin` (`false` skips the module's runtime plugin). Use it when the app installs `createSolanaPlugin` itself to attach a client-only `payer`; installing both creates two Solana contexts, two wallet subscriptions, and two connection checks.

  The module also strips `payer` and `payerSecretKey` from a hand-written `runtimeConfig.public.solana`, not just from its own options, so a secret can no longer reach the client bundle by that route.

### Patch Changes

- Updated dependencies [150cf15]
  - @vue-solana/vue@2.4.0

## 2.3.0

### Minor Changes

- 556600d: Add `useSendTransaction()` / `useSendTransactions()` for sending transactions through the client's transaction-sending capability (`ClientWithTransactionSending`), with no wallet popup: flexible input (instructions, plans, or transaction messages), abort-aware cancellation, and supersede handling — starting a new `execute()` aborts the previous call and discards its state.

  Both composables surface `status` (idle, sending, sent, error), `loading`, `error`, and `data`. `useSendTransactions()` sends one or more transactions, executed in parallel or sequentially as the plan dictates.

  `usePlanTransaction()` / `usePlanTransactions()` now also abort in-flight planner calls when superseded or when the owning component unmounts.

  Expose `useSolanaSendTransaction()` and `useSolanaSendTransactions()` via the Nuxt module, and export the underlying sending plan types (`SingleTransactionPlan`, `TransactionPlanInput`, `TransactionPlanResult`, `SuccessfulSingleTransactionPlanResult`, `ClientWithTransactionSending`) from `@vue-solana/core`.

### Patch Changes

- Updated dependencies [556600d]
  - @vue-solana/vue@2.3.0

## 2.2.0

### Minor Changes

- c09065f: Add `useAirdrop()` for test-network funding: dispatch an airdrop to an address with abort-aware cancellation, resolve `data` to the transaction `Signature` (or `undefined` when the network applies the airdrop without a transaction), and translate common faucet rate-limit errors (HTTP 429 / generic internal JSON-RPC error) into an actionable message.

  Add per-attempt/per-connection cancellation to the reactive data composables:
  - `getAbortSignal` option on `useRequest`, `useSubscription`, and `useTrackedData`, invoked per attempt/connection and reset between attempts to reflect latest state.
  - `refresh({ abortSignal })` / `reconnect({ abortSignal })` per-call overrides that take precedence over the factory; passing no arguments keeps the factory behavior.

  Install the `rpcAirdrop()` capability on the core Solana client so airdrops work out of the box on devnet and local validators, and expose `useSolanaAirdrop()` via the Nuxt module.

### Patch Changes

- Updated dependencies [c09065f]
  - @vue-solana/vue@2.2.0

## 2.1.0

### Minor Changes

- c8e883c: Add React-parity data, wallet, and transaction composables.
  - `useAction()` / `createSolanaActionStore()` (`@vue-solana/core/action`) with abortable, reactive action state, plus `useRequest()`, `useSubscription()`, and `useTrackedData()` for SWR reads, live streams, and slot-deduplicated RPC data.
  - Sign In With Solana: `useSignIn()` composable and wallet-standard `signIn` support (`SolanaSignInFeature`, adapter `signIn`).
  - Wallet selection: `useSelectedWalletAccount()` plus the `SelectedWalletAccountProvider` component, with localStorage persistence, cross-tab sync, and a Nuxt runtime plugin that installs the context app-wide.
  - Batch transactions: `useSignTransactions()` and `useSignAndSendTransactions()` with the wallet's batch capability and fallbacks; a partial batch send rejects with `PartialSignAndSendError` carrying the signatures that were already submitted.
  - `useClientCapability()`, `usePayer()` / `useIdentity()`, and `usePlanTransaction()` / `usePlanTransactions()`.
  - SWR cache adapters (`@vue-solana/vue/swr`): `useRequestSwr()`, `useSubscriptionSwr()`, `useTrackedDataSwr()`, `clearSwrCache()`.
  - Nuxt: all composables auto-imported as `useSolana*` (see the Nuxt docs for the full list).

### Patch Changes

- Updated dependencies [c8e883c]
  - @vue-solana/vue@2.1.0

## 2.0.0

### Major Changes

- 99ee109: v2.0.0: Kit-only — remove the `@solana/web3-compat` bridge and the `web3` subpaths.

  `SolanaContext.connection` is gone; the context exposes `client` (`createSolanaClient`) only. `SolanaWallet.publicKey` is now `Address | null`. `SolanaTransaction` is raw serialized wire bytes (`Uint8Array`). RPC reads return `bigint` lamports and `Uint8Array` account data. `useConnection()` is kept as a deprecated alias returning the Kit client. The Nuxt module no longer injects web3-compat `optimizeDeps` entries. See the `guides/kit-migration` page for the full migration map, including how to install `@solana/kit-plugin-signer` signer/airdrop helpers directly for agent/script contexts.

### Patch Changes

- Updated dependencies [99ee109]
  - @vue-solana/vue@2.0.0

## 1.2.0

### Minor Changes

- 93aee6d: Add `@solana/kit` client support as the first step of the Kit migration (transition release).
  - `createSolanaClient()` from `@vue-solana/core/kit`, building a read-only Kit client (`rpc`, `rpcSubscriptions`) from the same `SolanaConfig`.
  - New `@vue-solana/*/kit` subpaths re-exporting Kit primitives: `address`, `lamports`, and `Address`, `Rpc`, `SolanaRpcApi`, `SolanaClient` types.
  - `useSolanaClient()` composable (returns `{ client, rpc }`), available from `@vue-solana/vue/useSolanaClient` and auto-imported by the Nuxt module.
  - `SolanaContext` now carries the Kit `client` alongside the legacy `connection`; `SolanaWallet` now exposes an optional Kit `address`.
  - Legacy helpers (`createSolanaConnection`, `signAndSendTransaction`, `confirmTransactionSignature`, token helpers, `parsePublicKey`, `web3` subpaths) are marked `@deprecated` but remain fully functional.
  - Nuxt module adds Vite `optimizeDeps.include` entries for the Kit packages.

### Patch Changes

- Updated dependencies [93aee6d]
  - @vue-solana/vue@1.2.0

## 1.1.0

### Minor Changes

- e04ae33: Add SPL token account helpers and composables: `useTokenAccounts`, `useTokenBalance`, token account query functions, and `@solana/spl-token` re-exports.

### Patch Changes

- Updated dependencies [e04ae33]
  - @vue-solana/vue@1.1.0

## 1.0.0

### Major Changes

- 5564b3c: Release v1.0.0 of the vue-solana monorepo. Stabilized public API, wallet UX foundations, transaction lifecycle, reactive account data, message signing, and comprehensive error handling for Vue and Nuxt Solana integrations.

### Patch Changes

- Updated dependencies [5564b3c]
  - @vue-solana/vue@1.0.0

## 0.6.7

### Patch Changes

- 7656f4b: Fix Nuxt dev dependency optimization for the `buffer/` subpath used by the Solana buffer polyfill.

## 0.6.6

### Patch Changes

- caac8a9: Optimize Solana transitive dependencies with pnpm-safe Vite dev entries so Nuxt apps avoid CommonJS interop failures from packages such as eventemitter3.

## 0.6.5

### Patch Changes

- 2b460cd: Force Solana wallet dependencies into Nuxt's final client Vite optimization config and mark `eventemitter3` for interop.

## 0.6.4

### Patch Changes

- 25d5475: Simplify consumer installs by keeping low-level Solana and Buffer dependencies behind Vue Solana packages. `@vue-solana/core` owns the public `@vue-solana/core/web3` and `@vue-solana/core/buffer-polyfill` surfaces, while `@vue-solana/vue` and `@vue-solana/nuxt` now expose their own `web3` and `buffer-polyfill` subpaths so framework consumers do not need direct `@vue-solana/core`, `@solana/web3-compat`, or `buffer` installs for primary transaction examples.

  `@vue-solana/core` also publishes package-owned declaration shims for `@solana/web3-compat` and the `buffer/` subpath so fresh TypeScript consumers can import the core package, `@vue-solana/core/web3`, and `@vue-solana/core/buffer-polyfill` without adding local shims.

  Point the Nuxt package root declaration metadata at the generated ESM declaration so standalone TypeScript consumers can default-import the module from the package root.

- Updated dependencies [25d5475]
  - @vue-solana/vue@0.8.3

## 0.6.3

### Patch Changes

- 16fd954: Improve package README structure for npm with badges, feature summaries, compatibility details, option tables, API tables, and caveats.
- Updated dependencies [16fd954]
  - @vue-solana/core@0.7.1
  - @vue-solana/vue@0.8.2

## 0.6.2

### Patch Changes

- Updated dependencies [1308d50]
  - @vue-solana/vue@0.8.1

## 0.6.1

### Patch Changes

- Updated dependencies [e77115b]
  - @vue-solana/core@0.7.0
  - @vue-solana/vue@0.8.0

## 0.6.0

### Minor Changes

- c060c45: Add wallet message signing support and expose wallet capability flags for Vue and Nuxt applications.

### Patch Changes

- Updated dependencies [c060c45]
  - @vue-solana/core@0.6.0
  - @vue-solana/vue@0.7.0

## 0.5.1

### Patch Changes

- 739a418: Harden reactive account and signature composables, document new public account-data APIs, and keep package export/build metadata aligned.
- Updated dependencies [739a418]
  - @vue-solana/core@0.5.1
  - @vue-solana/vue@0.6.1

## 0.5.0

### Minor Changes

- ed16ec2: Add transaction confirmation helpers, Vue confirmation state, and Nuxt auto-import support.

### Patch Changes

- Updated dependencies [ed16ec2]
  - @vue-solana/core@0.5.0
  - @vue-solana/vue@0.6.0

## 0.4.0

### Minor Changes

- 9809f38: Implement persisted wallet selection restore and opt-in `autoConnect` for previously selected wallets.

  Add optional timeout settings to `useTransaction()` with `timeoutMs` and `timeoutMessage`.

### Patch Changes

- Updated dependencies [9809f38]
  - @vue-solana/vue@0.5.0

## 0.3.2

### Patch Changes

- 6e1f094: Harden native wallet callback handling and transaction signing result validation.

  Validate iOS wallet callback payloads, expire stale pending callback requests, clear consumed callback state on failures, and reject mismatched `signAllTransactions` results from iOS and Wallet Standard adapters. Also prevent stale balance refreshes from overwriting newer state and keep non-serializable Nuxt wallet instances out of public runtime config.

- Updated dependencies [6e1f094]
  - @vue-solana/core@0.4.2
  - @vue-solana/vue@0.4.2

## 0.3.1

### Patch Changes

- f099ba0: Fix Nuxt docs demo loading with tweetnacl by improving Vite dependency interop handling and resolving tweetnacl safely in iOS wallet code.
- Updated dependencies [f099ba0]
  - @vue-solana/core@0.4.1
  - @vue-solana/vue@0.4.1

## 0.3.0

### Minor Changes

- 04a4626: Add iOS mobile wallet support through the unified wallet flow.

  The core package now exports iOS wallet helpers and related wallet metadata, while the Vue plugin and Nuxt module can configure and expose the mobile wallet flow alongside existing browser wallet support.

### Patch Changes

- Updated dependencies [04a4626]
  - @vue-solana/core@0.4.0
  - @vue-solana/vue@0.4.0

## 0.2.8

### Patch Changes

- 337b99f: Document the installable Vue Solana Agent Skill in the published package READMEs.
- Updated dependencies [337b99f]
  - @vue-solana/core@0.3.3
  - @vue-solana/vue@0.3.3

## 0.2.7

### Patch Changes

- Updated dependencies [5244d3b]
  - @vue-solana/core@0.3.2
  - @vue-solana/vue@0.3.2

## 0.2.6

### Patch Changes

- 50009a3: Optimize Solana browser dependency interop in Nuxt dev mode to prevent raw CommonJS modules from causing import errors.

## 0.2.5

### Patch Changes

- e22b88f: Fix Nuxt dev-mode wallet discovery by optimizing Solana mobile wallet dependencies and lazy-loading mobile wallet registration.
- Updated dependencies [e22b88f]
  - @vue-solana/core@0.3.1
  - @vue-solana/vue@0.3.1

## 0.2.4

### Patch Changes

- Updated dependencies [b2bd905]
  - @vue-solana/core@0.3.0
  - @vue-solana/vue@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [d8e0732]
  - @vue-solana/vue@0.2.3

## 0.2.2

### Patch Changes

- 421b8bc: Avoid loading Solana RPC and wallet dependencies during Nuxt server rendering by registering the Nuxt runtime plugin as client-only and skipping the Vue plugin's automatic RPC check on the server.
- Updated dependencies [421b8bc]
  - @vue-solana/vue@0.2.2

## 0.2.1

### Patch Changes

- b0b6ed2: Add a timeout and stale-result guard for RPC connection checks so `useRpc()` and `useSolanaRpc()` cannot remain stuck in the `checking` state indefinitely.
- b0b6ed2: Update package README example links and documentation GitHub links to open in a new tab.
- Updated dependencies [b0b6ed2]
- Updated dependencies [b0b6ed2]
  - @vue-solana/vue@0.2.1
  - @vue-solana/core@0.2.1

## 0.2.0

### Minor Changes

- f3d4e80: add wallet adapter support

### Patch Changes

- Updated dependencies [f3d4e80]
  - @vue-solana/core@0.2.0
  - @vue-solana/vue@0.2.0

## 0.1.3

### Patch Changes

- Updated dependencies [8eea9c3]
  - @vue-solana/vue@0.1.3

## 0.1.2

### Patch Changes

- c0446cc: Update package README files and homepage links.
- Updated dependencies [c0446cc]
  - @vue-solana/core@0.1.2
  - @vue-solana/vue@0.1.2
