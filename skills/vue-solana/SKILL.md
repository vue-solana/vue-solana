---
name: vue-solana
description: Build, debug, review, and document Solana apps using @vue-solana/core, @vue-solana/vue, and @vue-solana/nuxt. Use when working with Vue Solana package setup, composables, Nuxt module config, wallet discovery, Android Mobile Wallet Adapter, iOS browser wallets, RPC (including opt-in retry and endpoint failover), balances, transactions, Solana Pay payment requests and QR codes (build, scan, verify settlement), or Solana primitives in Vue/Nuxt apps.
license: MIT
metadata:
  author: vue-solana
---

# Vue Solana

Use this skill when helping with apps or libraries that use the Vue Solana ecosystem.

## Contents

- [Package Selection](#package-selection)
- [Install Commands](#install-commands)
- [Vue Setup](#vue-setup)
- [Nuxt Setup](#nuxt-setup)
- [Wallet Flow](#wallet-flow)
- [RPC, Account, And Balance Reads](#rpc-account-and-balance-reads)
- [RPC Retry And Endpoint Failover](#rpc-retry-and-endpoint-failover)
- [Data Layer (Request, Subscription, Tracked Data)](#data-layer-request-subscription-tracked-data)
- [Solana Pay](#solana-pay)
- [Sign In With Solana](#sign-in-with-solana)
- [Error Handling](#error-handling)
- [Transactions](#transactions)
- [Client Capabilities, Payer, Identity, And Transaction Planning](#client-capabilities-payer-identity-and-transaction-planning)
- [Common Gotchas](#common-gotchas)
- [Project Audit Checklist](#project-audit-checklist)
- [Machine-Readable API Catalog](#machine-readable-api-catalog)
- [Updating This Skill](#updating-this-skill)
- [Verification Checklist](#verification-checklist)

## Package Selection

- Use `@vue-solana/vue/kit` in Vue apps and `@vue-solana/nuxt/kit` in Nuxt apps for Kit primitives (types and values such as `Address`, `Commitment`, `Signature`, `address()`, `lamports()`, and `createSolanaClient()`). Build transaction messages with `@vue-solana/vue/kit` helpers (e.g. `createTransactionMessage()`, `compileTransaction()`); transactions flow through the packages as raw `Uint8Array` wire bytes. The default client is Kit's official stack: `solanaRpc()` installs the transaction planner and the signing/sending executors itself, and `createSolanaClient()` composes them explicitly only when a custom `commitment` or a custom `transport` / multiple `endpoints` is configured, so those settings reach the RPC request transformer and transport. The old custom fallback sender is not used.
- Use `@vue-solana/core` for framework-agnostic config, cluster endpoint helpers, wallet types, Wallet Standard adapters, Android Mobile Wallet Adapter registration, iOS browser wallet helpers, transaction helpers, and core subpath exports.
- Use `@vue-solana/vue` in Vue 3 apps for the plugin and composables.
- Use `@vue-solana/nuxt` in Nuxt apps for module setup and auto-imported composables.
- Use `@vue-solana/nuxt/server` in Nuxt server routes for read-only Solana RPC during SSR (`useServerSolanaClient()` reads private `runtimeConfig.solanaServer`); pass results to pages with `useAsyncData()`.
- Use `@vue-solana/nuxt/core` in Nuxt server routes for DOM-free endpoint, confirmation, and error helpers (`getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, `normalizeSolanaError`) without adding `@vue-solana/core` as a direct dependency. It is intentionally narrow, not a core mirror.
- Public types are on the package roots: `import type { SolanaClient, UseSolanaClientReturn, UseSolanaWalletReturn, UseSignAndSendTransactionReturn } from "@vue-solana/vue"` (the same types are available from `@vue-solana/nuxt`). Prefer these over `ReturnType<typeof useSolanaClient>`.

Since v3.0.0 every `@vue-solana/*` package is ESM only (no `require` export condition, no top-level `main`). Never advise adding `@solana/kit` to a consumer's `package.json`: the `kit` subpaths re-export all of it. Four names exist in both Kit and this library — `SolanaError`, `SolanaErrorCode`, `isSolanaError`, `TransactionStatus` — and the package root resolves them to this library's versions, while the `/kit` subpath keeps Kit's. Import `isSolanaError` from `@vue-solana/*/kit` when checking Kit-thrown errors.

- Prefer `devnet` for examples and tests. Use `mainnet` for Solana mainnet; this is Solana's official mainnet cluster name. The legacy `mainnet-beta` spelling is still accepted and redirects to the same endpoint.

## Install Commands

For Vue:

```sh
pnpm add @vue-solana/vue
```

Vue apps do not need `@vue-solana/core` or `buffer` directly for primary composable, Kit primitive, or Buffer-helper usage.

For Nuxt:

```sh
npx nuxt module add @vue-solana/nuxt
```

Nuxt apps do not need `@vue-solana/core`, `@vue-solana/vue`, or `buffer` directly for primary module, composable, Kit primitive, or Buffer-helper usage.

## Vue Setup

Install the plugin once in the app entry:

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

const solana = createSolanaPlugin({
  cluster: "devnet",
  mobileWallet: {
    appIdentity: {
      name: "My Vue Solana App",
      uri: "https://example.com",
      icon: "favicon.ico",
    },
  },
});

createApp(App).use(solana).mount("#app");
// app.unmount(); solana.dispose();
```

Prefer direct composable subpath imports in Vue apps:

```ts
import { useAccountInfo } from "@vue-solana/vue/useAccountInfo";
import { useProgramAccounts } from "@vue-solana/vue/useProgramAccounts";
import { useRpc } from "@vue-solana/vue/useRpc";
import { useSignatureStatus } from "@vue-solana/vue/useSignatureStatus";
import { useSolanaPay } from "@vue-solana/vue/useSolanaPay";
import { useSolanaQrCode } from "@vue-solana/vue/useSolanaQrCode";
import { useTransactionConfirmation } from "@vue-solana/vue/useTransactionConfirmation";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";
```

## Nuxt Setup

Register the module in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

Nuxt auto-imports these composables (source of truth: `packages/nuxt/src/imports.ts`):

- `useSolana()`, `useSolanaClient()`
- `useSolanaRpc()`, `useSolanaConnection()`
- `useSolanaWallet()`, `useSolanaWallets()`, `useSolanaSelectedWalletAccount()`
- `useSolanaAccountInfo()`, `useSolanaBalance()`, `useSolanaProgramAccounts()`, `useSolanaSignatureStatus()`, `useSolanaTransactionConfirmation()`, `useSolanaTokenAccounts()`, `useSolanaTokenBalance()`, `useSolanaTokenPortfolio()`
- `useSolanaProgramAccount()`, `useSolanaProgramEvents()`, `useSolanaProgramInstruction()`
- `useSolanaRequest()`, `useSolanaSubscription()`, `useSolanaTrackedData()`, `useSolanaAction()`, `useSolanaAirdrop()`
- `useSolanaSignMessage()`, `useSolanaSignIn()`
- `useSolanaWalletAccountMessageSigner()`, `useSolanaWalletAccountTransactionSigner()`, `useSolanaWalletAccountTransactionSendingSigner()`
- `useSolanaSignAndSendTransaction()`, `useSolanaSignTransactions()`, `useSolanaSignAndSendTransactions()`, `useSolanaSignTransactionMessageWithSigners()`, `useSolanaTransaction()`
- `useSolanaPayer()`, `useSolanaIdentity()`, `useSolanaPlanTransaction()`, `useSolanaPlanTransactions()`, `useSolanaSendTransaction()`, `useSolanaSendTransactions()`
- `useSolanaPay()`, `useSolanaPayConfirmation()`, `useSolanaQrCode()`, `useSolanaQrScanner()`
- `useSolanaSimulateTransaction()`, `useSolanaTransactionHistory()`, `useSolanaTransactionDiagnostics()`, `useSolanaComputeBudget()`, `useSolanaSendPolicy()`
- `useSolanaClientCapability()`, `tryUseSolana()`, `clearSwrCache()`, `deleteSwrKey()`
- SWR adapters: `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`
- Setup values for `solana.clientPlugin: false` (client-only `payer`): `createSolanaPlugin()`, `solanaInjectionKey()`, `selectedWalletAccountInjectionKey()`, `createSelectedWalletAccountContext()`

`useClientCapability` / `useSolanaClientCapability()` fail fast when the client lacks a capability (throws `MissingClientCapabilityError`, normalized to `SolanaError`). In Nuxt it's auto-imported as `useSolanaClientCapability()`; in plain Vue import from `@vue-solana/vue/useClientCapability` or rely on hooks that call it internally. `tryUseSolana()` returns the context or `null` without creating an SSR fallback. `createSolanaPlugin()` returns `dispose()` to stop wallet discovery/subscriptions; Nuxt wires it automatically.

The Nuxt browser runtime plugin is client-only, but a server plugin provides a request-scoped context with the configured cluster and endpoints during SSR, so `useSolanaRpc()` renders the configured cluster instead of a hardcoded `devnet`. Composables are SSR-safe and wallet state is inert until hydration; run client RPC and all wallet work after hydration, in client lifecycle hooks, or from user actions. For Solana data in the initial HTML, configure private `runtimeConfig.solanaServer`, call `useServerSolanaClient()` from `@vue-solana/nuxt/server` in a Nitro route, and pass the result to the page with `useAsyncData()`. Never put credentials, a `payer`, or `payerSecretKey` in `runtimeConfig.public.solana`. Opt-in retry/failover travels through public runtime config as the declarative `endpoints` / `transport` fields; the function hooks are stripped, so install the plugin yourself with `clientPlugin: false` only when you need them and never give that client a secret-bearing URL. The one scanner exception: never call `useSolanaQrScanner().start()` during SSR, and wrap scanner UI in `<ClientOnly>` (see Solana Pay).

Nuxt `ModuleOptions` intentionally omits `payer` and `payerSecretKey`. Direct `@vue-solana/core` and `@vue-solana/vue` clients accept both: `payer` is a Kit `TransactionSigner`, and `payerSecretKey` is a base64 64-byte Ed25519 keypair. Never put a raw secret or `payerSecretKey` in Nuxt public runtime config. Install a client-owned `payer` in a client-only plugin with `clientPlugin: false` so the module does not install a second plugin; a client-sent transaction always needs one.

## Wallet Flow

Use one public wallet flow for all supported wallet sources:

1. Use `useWallets()` or `useSolanaWallets()` to discover wallets and select one. Connecting a wallet disconnects every other discovered wallet (swept over discovery; uncached wallets disconnected via `standard:disconnect` with a 2 s timeout), so only one wallet stays authorized at a time. Per-wallet failures are swallowed and `connect()` resolves after the sweep.
2. Use `useWallet()` or `useSolanaWallet()` for active wallet state.
3. Call `connect()` only after selecting a wallet.
4. Treat `connected` as false until `connect()` resolves, even if an extension exposes previously authorized accounts.
5. Call `disconnect()` from the active wallet composable.

To persist a wallet choice across sessions, mount `SelectedWalletAccountProvider` once near the app root and use `useSelectedWalletAccount()` (or `useSolanaSelectedWalletAccount()` in Nuxt) to read and set the selected account. The Nuxt runtime plugin installs an app-wide selected-wallet-account context automatically, so `useSolanaSelectedWalletAccount()` works without a provider. The selection persists as `${walletName}:${accountAddress}` through `stateSync` (default `localStorage`), syncs across tabs, and is restored when the wallet reconnects.

Current wallet support:

- Browser extension wallets discovered through Solana Wallet Standard packages.
- Android native mobile wallets through `@solana-mobile/wallet-standard-mobile` on Android Chrome and Chrome PWAs.
- iOS browser wallets through wallet-specific universal links for Phantom, Solflare, and Backpack.
- Manual or custom wallet objects that implement `SolanaWallet`.

Current wallet limits:

- Desktop native app wallets are not implemented yet. They require wallet-specific protocol links or future native Wallet Standard registration.
- There is no built-in wallet modal. Apps should build their own selection UI with `useWallets()`.
- `autoConnect` is active behavior only when explicitly enabled. It may reconnect a restored, previously selected wallet, but must never be used to connect an arbitrary installed wallet.
- `useWallet().retryAutoConnect()` is the supported recovery action when an extension injects after the plugin's one boot attempt. Use it in a `wallets` watcher or retry timer instead of reading `localStorage["vue-solana:selected-wallet"]` or hand-rolling silent connects. It never prompts, respects an explicit disconnect, and stops on `USER_REJECTED` or a silent restore with no prior authorization, until the wallet is selected again.

## RPC, Account, And Balance Reads

Use `useRpc()` or `useSolanaRpc()` to show cluster, endpoint, the resolved `endpoints` list, connection status, latest blockhash, and `checkConnection()`.

Use `useBalance(address, commitment?)` or `useSolanaBalance(address, commitment?)` for lamport balances. The address is a base58 address string (or a ref/getter of one); pass `null` or `undefined` to disable the read.

Use `useAccountInfo(address, options?)` or `useSolanaAccountInfo(address, options?)` to read account data (`commitment`; `subscribe: true` opts into live `accountNotifications` updates, default `false` for one-shot/SSR reads, disposed with the component scope).

Use `useProgramAccounts(programId, config?)` or `useSolanaProgramAccounts(programId, config?)` for program-owned account scans. Program scans can be expensive on public RPC nodes; prefer narrow filters, `dataSlice`, and dedicated RPC infrastructure for production reads.

Use `useSignatureStatus(signature, options?)` or `useSolanaSignatureStatus(signature, options?)` to read or poll submitted transaction status. Polling uses chained timeouts; `stopPolling()` clears the timer and polling restarts when the signature changes. Optional `commitment` and `minContextSlot` are forwarded to `getSignatureStatuses` only when explicitly provided; otherwise the endpoint or plugin commitment applies. For waiting on a target confirmation commitment separately from polling, use `useTransactionConfirmation()`.

Use `useTransactionHistory(address, options?)` or `useSolanaTransactionHistory()` for paginated signature history (reactive address). `refresh()` replaces page 1 and supersedes in-flight requests; `loadMore()` appends the next older page from the cursor; scope disposal aborts. `data` is `null` for an unconfigured address and resets on address change.

Use `useTokenPortfolio(owner, options?)` or `useSolanaTokenPortfolio()` for a reactive, read-only SPL token portfolio aggregated by mint (resolved decimals, UI amounts, totals). Classic SPL by default; set `includeToken2022: true` to opt into the lazy-loaded Token-2022 path (`@vue-solana/core/token-portfolio-2022`, never in the default graph). Slot-driven invalidation is on by default when subscriptions exist (`invalidateOnSlot: false` disables). Data is only exposed after a successful read, so a failed refresh or owner change never shows stale balances; prices/metadata are the app's job.

For Codama-generated program clients (no IDL parsing/codegen/registry), use the reactive adapters: `useProgramAccount()` / `useSolanaProgramAccount()` for a decoded account read (`subscribe: false` for a one-shot SSR-safe fetch, otherwise `accountNotifications` live updates); `useProgramEvents()` / `useSolanaProgramEvents()` for decoded `logsNotifications` events (bounded by `maxEvents`, stale-stream-safe); `useProgramInstruction()` / `useSolanaProgramInstruction()` for explicit `send()` state (`refresh()` only re-reads confirmation of the last signature). They take reactive addresses/args and a generated client namespace, never auto-submit, and share core decode/error semantics.

RPC, balance, account, program-account, token-portfolio, transaction-history, and signature-status reads do not require a connected wallet.

## RPC Retry And Endpoint Failover

Configure `endpoints` and `transport` when an app reads through rate-limited public RPC or needs a fallback. The default stays one endpoint, one attempt, and no retry; retries and failover only run when these are set.

```ts
const solana = createSolanaPlugin({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250, maxBackoffMs: 2_000 },
    failover: { strategy: "ordered" },
  },
});
```

The same fields go to `createSolanaContext()` in core and to the `solana` key in `nuxt.config.ts`.

- `endpoint` is always tried first; `endpoints` adds ordered fallbacks and duplicate URLs are removed. `useRpc()` exposes the resolved list as `endpoints`.
- `retry.maxAttempts` is the total budget across endpoints (defaults to `max(3, endpoints.length)` once `retry` is configured). Backoff is exponential with jitter, bounded by `maxBackoffMs`, and a provider `Retry-After` header wins over the computed delay.
- Default retryable failures: HTTP `408`, `429`, and `5xx`, provider rate-limit errors delivered inside an HTTP 200 JSON-RPC body, transport timeouts, and common transient network errors (including Safari's `TypeError: Load failed`). Caller aborts (`AbortError` or an aborted signal) never retry.
- `sendTransaction`, `sendRawTransaction`, and `requestAirdrop` are never replayed by the default policy. `retry.retryOn` **replaces** the default classification (the mutation guard included), so widen it deliberately and only for idempotent work.
- `failover.strategy` is `ordered` (walk the list once, then stay on the last endpoint) or `round-robin`. Failover without a `retry` block makes one attempt per endpoint.
- `retry.onRetry` / `failover.onFailover` receive attempt numbers, endpoint indexes, and status codes — never endpoint URLs. Nothing logs by default; use them for app logging or metrics.
- When the budget is exhausted the transport throws `RpcTransportError` (code `RPC_FAILURE`) with non-secret `details` (`attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex`, optional `statusCode`) and the final error as `cause`. Non-retryable errors pass through unchanged.
- Failover is HTTP-only. `wsEndpoint` keeps its single value and `rpcSubscriptions` never fail over.

Nuxt forwards the declarative `endpoints` / `transport` settings through public runtime config and strips the function hooks (`retryOn`, `onRetry`, `onFailover`) because public config must be serializable. Endpoint URLs can contain provider API keys: keep secret-bearing URLs in private `runtimeConfig.solanaServer` and read them with `useServerSolanaClient()` (the SSR context forwards `endpoints` / `transport` too). `solana.clientPlugin: false` only skips the module's plugin so an app can install its own when it needs the hooks — it does not make a URL passed to a browser plugin secret-safe.

## Data Layer (Request, Subscription, Tracked Data)

Use the Kit-reactive data composables for SWR-style reads instead of hand-rolled `watch` + `try/catch` state:

- `useRequest(source, options?)` or auto-imported `useSolanaRequest(source, options?)` for one-shot requests. The source may be a request function, a Kit request object (`rpc.getBalance(address)`), a `ref`/`computed` of either, or `null` to disable. Statuses: `fetching`, `success`, `error`, `disabled`.
- `useSubscription(source, options?)` or `useSolanaSubscription(...)` for live streams. The source is a Kit reactive stream source (for example `rpcSubscriptions.slotNotifications()`), a ref of it, or `null`. Statuses: `loading`, `loaded`, `error`, `disabled`. `reconnect()` re-opens with stale-while-revalidate.
- `useTrackedData(source, options?)` or `useSolanaTrackedData(...)` for RPC data seeded by a fetch and updated by a subscription (for example `getAccountInfo` + `accountNotifications`). The store slot-deduplicates both sources so out-of-order arrivals cannot regress the value.
- SWR cache adapters from `@vue-solana/vue/swr` (`useRequestSwr`, `useSubscriptionSwr`, `useTrackedDataSwr`) key results across mounts. Keys are namespaced per adapter; a `null` source clears the key's cache. Cache is capped at 1024 entries with oldest-first eviction; use `clearSwrCache()` or `deleteSwrKey(key)` (full key includes the adapter prefix). In Nuxt these are auto-imported as `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`, plus `clearSwrCache()` and `deleteSwrKey()`; in plain Vue import from `@vue-solana/vue/swr`.
- `useAction(handler, options?)` or `useSolanaAction(handler, options?)` for generic async actions, backed by `createSolanaActionStore` from `@vue-solana/core/action`. The handler receives a fresh `AbortSignal` per call. Exposes `data`, `dispatch`, `error`, `isRunning`, `reset`, and `status` (`idle`, `running`, `success`, `error`). Re-dispatch aborts the in-flight call; failures keep the previous `data` for stale-while-revalidate.

For `useTrackedData`, the `rpcValueMapper` / `rpcSubscriptionValueMapper` callbacks receive the unwrapped value; the returned `data` ref keeps the full `SolanaRpcResponse` envelope (`data.value.value`, `data.value.context.slot`).

Tests touching these composables or real Kit reactive stores must run under the `node` vitest environment (Kit stores call Node's `setMaxListeners` on `AbortSignal`); tag the test file with `// @vitest-environment node`.

## Solana Pay

Solana Pay is implemented directly on Kit. No extra Solana Pay package is required, and `qrcode` is loaded lazily only when a QR code is rendered.

Core entry points:

- `@vue-solana/core/solana-pay`: `encodeURL()`, `encodeTransferRequestURL()`, `encodeTransactionRequestURL()`, `parseURL()`, `createQR()`, `createQRDataURL()`, `createQRCanvas()`, `createQROptions()`, and `ParseURLError`.
- `@vue-solana/core/solana-pay-confirmation`: `createSolanaPayReference()`, `verifySolanaPayPayment()`, `findTransactionSignaturesByReference()`.
- `@vue-solana/core/solana-pay-status`: `getSolanaPayPaymentStatus()`.

These helpers live in `@vue-solana/core`. In a Vue or Nuxt app prefer the composables below; if you call the helpers directly, add `@vue-solana/core` as a direct dependency, because a transitive copy is not resolvable from app source under pnpm's strict `node_modules`.

`encodeTransactionRequestURL()` only builds the URL: the linked HTTPS endpoint, its authorization, and the transaction it returns are the app's responsibility, and this library never fetches or signs the linked transaction.

Amounts are `bigint` lamports (`100_000_000n` encodes `amount=0.1`), while `recipient`, `splToken`, and `reference` are Kit `Address` values. A `reference` is a lookup key, never proof of payment on its own.

Vue composables (Nuxt auto-imports all four):

- `useSolanaPay()`: `createTransferRequest({ recipient, amount, splToken?, label?, message?, memo? })` mints a reference, returns the URL string, and fills `requestUrl`, `parsedRequest`, `reference`, `status` (`idle`, `pending`, `found`, `confirmed`, `finalized`, `expired`, `error`), `loading`, and `error`. `parseRequest(value)` parses untrusted input, `createReference()` mints a standalone reference, `confirmTransfer(options?)` verifies against the parsed request and stores the outcome, and `reset()` clears state.
- `useSolanaPayConfirmation()`: `startPolling(rpc, reference, 2_000)` / `stopPolling()` plus `check(rpc, reference)` over the cheaper non-verifying `getSolanaPayPaymentStatus()`. Pass the `rpc` surface from `useSolanaClient()`; polling stops on unmount.
- `useSolanaQrCode()`: `generate(url, options?)` resolves an SVG string (render with `v-html`; the markup comes from the encoder, not user input) and `reset()` clears it. `SolanaQrCodeOptions` accepts core's styled fields (`width`/`size`, `margin`, `color` as a string or `{ dark, light }`, `background`, `logo`, `logoSize`, `logoBackgroundColor`, `logoMargin`) and the legacy positional `generate(url, size, background, color)` shape still works. Use `createQRDataURL()` for a percent-encoded `data:` URL that needs no `Buffer` polyfill.
- `useSolanaQrScanner()`: camera plus `BarcodeDetector` scanning. `start({ video, scanIntervalMs })`, `stop()`, `reset()`, and `scanFromText(text)` for a paste fallback. It is browser-only: never call `start()` during SSR, and wrap scanner UI in `<ClientOnly>` in Nuxt. When `BarcodeDetector` is unavailable the camera still opens but nothing is detected, so always offer a paste field.

Security boundaries: parse every scanned or pasted URL before displaying it; show recipient, amount, token, and memo and require an explicit user action before any wallet prompt; never auto-send; fulfil only when `verifySolanaPayPayment()` returns `verified: true`; never store private keys or secrets in client code or Nuxt public runtime config.

The example apps' `SolanaPayPanel` (request, QR, status polling, settlement verification) and `SolanaPayScannerPanel` (scan or paste, parsed preview, wallet handoff with no send path) are runnable references.

## Sign In With Solana

Use `useSignIn()` or `useSolanaSignIn()` to trigger a wallet's SIWS feature. `signIn(input?)` resolves `{ account, signedMessage, signature }` for **server-side verification**: verify the signature against `account.publicKey` on your backend before trusting the identity (see the message-signing guide). The adapter verifies message/sign-in signatures against the account's public key (best-effort, rejects malformed signatures even if Ed25519 unavailable) and binds sign-in results to the requested account (rejects mismatch/unknown accounts with `INVALID_SIGNATURE`). State exposes `status` (`idle`, `signing-in`, `signed-in`, `error`), `loading`, `error`, and `signInResult`; wallet cancellations normalize to `USER_REJECTED`.

The composable does not auto-connect: `signIn()` rejects with `WALLET_NOT_CONNECTED` when no wallet is connected.

## Error Handling

Vue Solana normalizes common failures into `SolanaError` from `@vue-solana/core/errors`. Public examples and docs should branch on stable `error.code` values instead of rendering raw error objects or parsing wallet/RPC messages.

Stable codes:

- `NO_WALLET_SELECTED`
- `WALLET_NOT_CONNECTED`
- `WALLET_FEATURE_UNSUPPORTED`
- `WALLET_FAILURE`
- `USER_REJECTED`
- `INVALID_ADDRESS`
- `INVALID_INPUT`
- `TRANSACTION_TIMEOUT`
- `TRANSACTION_NOT_FOUND`
- `TRANSACTION_FAILED`
- `REDIRECT_TIMEOUT`
- `DECRYPTION_FAILED`
- `RPC_FAILURE`
- `STORAGE_FAILURE`
- `MISSING_CLIENT_CAPABILITY`
- `INVALID_SIGNATURE`

Use `error.cause` only for debugging/logging the original wallet adapter, RPC, parsing, timeout, or storage failure. Do not show raw `cause` details to users by default.

Exhausted retry/failover attempts surface as `RpcTransportError` with code `RPC_FAILURE` and typed `details` (`attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex`, optional `statusCode`); `details` never includes endpoint URLs, and `cause` is the final provider or transport error. Non-retryable failures pass through unchanged (a provider validation error is not masked as a network failure), so branch on `error.code` first and treat `details` as non-secret diagnostics.

Vue composables expose `Ref<SolanaError | null>` error refs. Nuxt auto-imported composables expose the same error shape.

```ts
const message = computed(() => {
  switch (error.value?.code) {
    case "NO_WALLET_SELECTED":
      return "Choose a wallet first.";
    case "USER_REJECTED":
      return "The wallet request was rejected.";
    case "TRANSACTION_TIMEOUT":
      return "The transaction is taking longer than expected.";
    case "RPC_FAILURE":
      return "The Solana RPC request failed.";
    default:
      return null;
  }
});
```

## Transactions

Use `useSignAndSendTransaction()` or `useSolanaSignAndSendTransaction()` after a wallet is selected and connected. This wallet flow can return after RPC submission or wait for a selected commitment with `confirm: true`.

Use `useSendTransaction()` / `useSendTransactions()` (and their Nuxt aliases) for client-owned signing. The default client exposes Kit's official planner and signing/sending capabilities (`solanaRpc()` installs them; `createSolanaClient()` re-adds them explicitly for a custom `commitment`). The official executor waits for `confirmed` commitment before the composable reports `sent`, with no wallet popup. Configure `payer`, and keep funded keys in a trusted server or relayer context.

The active wallet must support either `signAndSendTransaction` or `signTransaction`. Android Mobile Wallet Adapter wallets prefer `signTransaction` plus app-side RPC submission when available so the app can reliably return the submitted signature.

Use `useSimulateTransaction()` or `useSolanaSimulateTransaction()` to simulate wire transaction bytes before submission (fees, account changes, likely failures) without spending SOL. It reads `rpc.simulateTransaction` (capability-checked at setup) and is read-only — a non-null `err` in the result is simulation data, not a thrown error. Pair with a real wallet send only on explicit user action.

Use `useTransactionConfirmation()` or `useSolanaTransactionConfirmation()` when an app already has a submitted signature and wants to wait for a requested commitment separately from signing and sending.

Use `useTransaction(handler, { timeoutMs? })` or `useSolanaTransaction()` to track `{ signature, loading, error }` around a custom transaction builder. A newer execution supersedes an in-flight one, and a timeout normalizes to `TRANSACTION_TIMEOUT`.

Use `useTransactionDiagnostics(source, options?)` or `useSolanaTransactionDiagnostics()` to join already-available history, simulation, normalized error, fee budget, and app-supplied program labels into one pure, RPC-free report (`buildDiagnosticReport()` / `createTransactionDiagnostics()` in `@vue-solana/core/diagnostics`). It never fetches, decodes instructions, interprets memos/token transfers, or retries — render the report next to the normalized error.

Use `useComputeBudget()` (alias `useFeePolicy()`) or `useSolanaComputeBudget()` to resolve a capped compute-budget policy over a reactive Kit message (`resolveFeePolicy()` in `@vue-solana/core/fee-policy`). It applies Kit's compute-budget setters locally, can derive limits from a simulation result, enforces spend caps, and never signs or sends. Values are estimates, not guarantees; missing estimation capability throws `MISSING_CLIENT_CAPABILITY`.

Use `useSendPolicy()` or `useSolanaSendPolicy()` (`@vue-solana/vue/useSendPolicy`) to join that fee/compute-budget policy with blockhash freshness and confirmation intent over an already-planned Kit message. It is advisory: it never signs, sends, resubmits, replaces transactions, or uses durable nonces; thread the returned `message` into `useSendTransaction()` yourself.

Use `useAirdrop()` or `useSolanaAirdrop()` on devnet/testnet/local validators to dispatch `(address, lamports)`. It requires the client's `airdrop` capability (installed by `rpcAirdrop()` in the default client) and a `payer` signer. Rate-limited or drained faucets normalize to `RPC_FAILURE` with an actionable message; point users at `https://faucet.solana.com` or a local validator.

For multi-signer composition (a wallet account plus `extraSigners`, `client.payer` / `client.identity`, or a `createNoopSigner()` placeholder for an external co-signer), use `useSignTransactionMessageWithSigners()` or `useSolanaSignTransactionMessageWithSigners()`. It signs only and never sends: pass a `createNoopSigner()` slot through an external co-signer flow and check completeness with `assertIsFullySignedTransaction()` from `@vue-solana/vue/kit` before submitting yourself. Use core's `resolveWalletTransactionSigner(wallet)` (from `@vue-solana/core/wallet` or `@vue-solana/core`) to turn a connected `SolanaWallet` into a Kit `TransactionModifyingSigner` (`modifyAndSignTransactions`) outside a component; it keeps wallet `messageBytes` rewrites paired with their signature, so run it before partial signers. `sign(message, extraSigners?, { abortSignal }?)` runs modifying signers first (non-wallet modifiers, then the wallet bridge last if still required) and partial signers concurrently on the final bytes, strips extra signature keys, and lets only `createNoopSigner()` slots stay `null` (other unsigned slots reject with `INVALID_INPUT`). A cancelled `sign()` rejects with an `AbortError` without setting `error`.

For batch flows, use `useSignTransactions()` / `useSolanaSignTransactions()` (sign multiple transactions in one wallet request) and `useSignAndSendTransactions()` / `useSolanaSignAndSendTransactions()` (sign and send a batch). Both prefer the wallet's batch capability: `useSignTransactions` falls back to the legacy `signAllTransactions` feature, while `useSignAndSendTransactions` falls back to sending sequentially with the singular capability. A partial batch send rejects with `PartialSignAndSendError` (from `@vue-solana/vue/useSignAndSendTransactions`); its `signatures` array lists the transactions already submitted, so inspect it before retrying to avoid double-spends.

When browser transaction code needs `Buffer`, use the framework package helper:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

Use `@vue-solana/nuxt/buffer-polyfill` for the same helper in Nuxt apps. Use `@vue-solana/core/buffer-polyfill` only for framework-agnostic core usage.

Do not assign the Buffer global manually in public examples.

Since 4.0.0 the root barrels no longer re-export `Buffer` or `installSolanaBufferPolyfill`; always import the `buffer-polyfill` subpath so the polyfill is not pulled into every consumer's initial chunk.

## Client Capabilities, Payer, Identity, And Transaction Planning

- `useClientCapability(methods, options?)` / `useSolanaClientCapability()` fail fast when the installed Solana client does not expose a named capability, throwing `MissingClientCapabilityError` (extends `SolanaError`, code `MISSING_CLIENT_CAPABILITY`). Auto-imported in Nuxt as `useSolanaClientCapability()`. `tryUseSolana()` returns the context or `null` without creating an SSR fallback; `useSolana()` returns a fresh inert SSR context per call if uninstalled. `createSolanaPlugin()` returns `dispose()` to stop wallet discovery/subscriptions (Nuxt wires automatically).
- `usePayer()` / `useIdentity()` (or `useSolanaPayer()` / `useSolanaIdentity()`) expose the Kit client's `payer` / `identity` `TransactionSigner`, re-read on change when the client advertises `subscribeToPayer` / `subscribeToIdentity`. A direct Vue/core client can receive `payer` through plugin options; custom clients can install signer plugins (e.g. `generatedPayer()` / `generatedIdentity()` from `@solana/kit-plugin-signer`). Nuxt does not forward payer options through public runtime config.
- `usePlanTransaction()` / `usePlanTransactions()` (or `useSolanaPlanTransaction()` / `useSolanaPlanTransactions()`) expose the client's transaction planning capability. `usePlanTransaction` requires `planTransaction` and `payer`; `usePlanTransactions` requires `planTransactions` and `payer`. Kit reads `client.payer` to set the fee payer, so a client-sent transaction always needs one.
- `useSendTransaction()` / `useSendTransactions()` (or `useSolanaSendTransaction()` / `useSolanaSendTransactions()`) plan, sign, submit, and confirm through the client's sending executor. Same rule: they require `sendTransaction`/`sendTransactions` **and** `payer`.

## Common Gotchas

- Do not import Solana primitives from `@solana/web3.js`, `@solana/web3-compat`, or the removed `@vue-solana/*/web3` subpaths in new Vue Solana examples; use `@vue-solana/vue/kit`, `@vue-solana/nuxt/kit`, or `@vue-solana/core/kit` for the Kit primitive surface.
- v2.0.0 removed `@solana/web3-compat` from every package, deleted the `web3` subpaths, dropped the `connection` field from the context, and removed the declaration shims v1 published for the broken `web3-compat` metadata. Do not suggest local `types/web3-compat.d.ts` shims; upgrade examples to `@vue-solana/*@^2` instead.
- Do not split browser, Android mobile, iOS browser, and future desktop native wallet sources into separate public flows. Keep them unified through `useWallets()` and `useWallet()`.
- Do not mark a discovered wallet as connected just because accounts are visible. Connection state begins after `connect()` succeeds.
- In Nuxt, avoid server-side RPC and wallet actions unless the app explicitly provides server-safe behavior. Keep `payerSecretKey` and all raw secrets out of public runtime config; create client-owned signers in a client-only plugin and set `clientPlugin: false`.
- Public Solana RPC endpoints can be rate-limited. For production, suggest a dedicated RPC provider and custom `endpoint`; add `endpoints` + `transport` for opt-in retry/failover instead of hand-rolled retry loops. Keep secret-bearing endpoint URLs in server-only config — never in `runtimeConfig.public.solana` or a browser-installed plugin.
- When example-app behavior changes, extend the Playwright e2e suite (`e2e/`) rather than relying on unit tests alone. `mockSolanaRpc(page)` answers the reads the examples use (including `getSignaturesForAddress` and `getTransaction` for Solana Pay settlement), and `mockSolanaSubscriptions(page)` fakes the Kit RPC-subscriptions websocket protocol (subscribe, id-correlated result, then `<method>Notification` frames keyed on `params.subscription`); see the E2E Testing guide. Never depend on a real camera in CI: the scanner spec stubs `navigator.mediaDevices.getUserMedia` with a canvas `captureStream()` and a fake `BarcodeDetector`.

## Project Audit Checklist

Run these deterministic checks when scaffolding or reviewing a Vue/Nuxt + Solana app; each failure has an exact fix:

- **ESM only since v3:** no `require("@vue-solana/*")`; add `"type": "module"` or use `.mjs`.
- **Kit-only imports:** no `@solana/web3.js`, `@solana/web3-compat`, or removed `@vue-solana/*/web3` subpaths; use `@vue-solana/*/kit` and never add `@solana/kit` to a consumer's `package.json`.
- **Buffer polyfill:** call `installSolanaBufferPolyfill()` from `@vue-solana/vue/buffer-polyfill` or `@vue-solana/nuxt/buffer-polyfill`; never from a root barrel or a direct `buffer` import.
- **Secrets and payer:** no `payer`, `payerSecretKey`, credentials, or secret-bearing RPC URLs in `runtimeConfig.public.solana`; use private `runtimeConfig.solanaServer` with `useServerSolanaClient()` or a client-only plugin.
- **Single plugin:** set `solana.clientPlugin: false` only when installing a custom client plugin (for example a client-only `payer`); installing both creates two contexts and two wallet subscriptions.
- **Single Kit copy (monorepo):** `pnpm-workspace.yaml` `overrides["@solana/kit"]` equals the core `package.json` range.
- **QR scanner SSR:** never call `useSolanaQrScanner().start()` during SSR; wrap scanner UI in `<ClientOnly>` in Nuxt.
- **Nuxt transport config:** `endpoints` and `transport` pass through public runtime config as declarative fields; function hooks (`retryOn`, `onRetry`, `onFailover`) are stripped unless the app installs its own plugin.
- **Cluster name:** use `mainnet`, not the legacy `mainnet-beta` alias; `useConnection` is a deprecated alias for `useSolanaClient`.
- **Error handling:** branch on stable `SolanaError` codes, never render raw wallet/RPC messages or `error.cause` to users.

Do not build a separate `doctor` CLI or MCP server for these checks without a demonstrated demand signal; if agents repeatedly miss them, promote this checklist to a local `doctor` CLI first and only then to a small stdio MCP server.

## Machine-Readable API Catalog

For a quick, version-scoped lookup instead of fetching prose docs, read `https://vue-solana-docs.vercel.app/api-surface.json`. It is a small static JSON catalog whose `version` is the exact published release `apps/docs` is pinned to (derived from workspace sources, so check the installed version before relying on a newly added API):

- `version` and `scope`: the exact published `@vue-solana/*` release described (check the user's installed version before relying on a newly added API).
- `exports`: public subpaths for `@vue-solana/core`, `@vue-solana/vue`, and `@vue-solana/nuxt`.
- `nuxtAutoImports`: every auto-imported name mapped to its source subpath.
- `errorCodes`: stable `SolanaError` codes.
- `symbolDocs`: documented API symbols mapped to their English doc route; fetch `<siteUrl><route>.md` for the details.

Companion endpoints: `/llms.txt` for page indexes, `/guides/llms.txt` (and sibling section indexes) for narrower reading, and `/openapi.json` for the full machine surface contract.

## General Solana Agent Setup

This skill covers the `@vue-solana/*` packages. For general Solana/Kit development context (programs, transaction patterns, protocol concepts) outside this package surface, consult the official Solana agent setup: https://solana.com/developers/docs/intro/agent-setup.md. Follow only the steps that are actually needed for the current task and environment (for example, add the Solana MCP server or install the `solana-dev` skill only when missing or relevant); do not run setup/install commands blindly. Prefer `solana-dev` for protocol/Kit questions and this skill for Vue Solana package usage.

## Updating This Skill

This skill lives at `skills/vue-solana/SKILL.md` in `vue-solana/vue-solana` (installed as `vue-solana`). If the guidance here disagrees with the current code, or a Vue Solana API/composable you need is missing, update it with the Skills CLI (pulls from the repo default branch):

```sh
# update this skill (project install)
npx skills update vue-solana
# global install
npx skills update vue-solana -g
# or re-install
npx skills add vue-solana/vue-solana --skill vue-solana
```

After updating, re-read this file before relying on it.

## Verification Checklist

For changes inside the Vue Solana repository, run these from the repo root:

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

After touching a barrel, `exports` map, or `package.json` `files`, also run `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, `pnpm size:packages`, and `pnpm pack:size`.

For consumer app examples, verify the app starts and the relevant flow works on `devnet`. For wallet or transaction work, include manual browser testing with a Solana wallet when feasible. For Solana Pay settlement, note that the automated suite only covers the no-payment (`expired`) branch; confirm a real `confirmed` result manually with a wallet.
