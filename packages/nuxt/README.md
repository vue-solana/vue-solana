# @vue-solana/nuxt

[![npm version](https://img.shields.io/npm/v/@vue-solana/nuxt.svg)](https://www.npmjs.com/package/@vue-solana/nuxt)
[![npm downloads](https://img.shields.io/npm/dt/@vue-solana/nuxt.svg)](https://www.npmjs.com/package/@vue-solana/nuxt)
[![license](https://img.shields.io/npm/l/@vue-solana/nuxt.svg)](https://github.com/vue-solana/vue-solana/blob/main/LICENSE)
[![docs](https://img.shields.io/badge/docs-vue--solana-blue)](https://vue-solana-docs.vercel.app/packages/nuxt)

Nuxt module for Solana wallet, RPC, account, token, message signing, live data, and transaction composables with auto-imports.

## Install

```sh
npx nuxt module add @vue-solana/nuxt
```

This installs the package and adds `@vue-solana/nuxt` to the `modules` array in `nuxt.config.ts`.

Since v3.0.0 this package is ESM only. There is no `require` export condition and no top-level `main`, so `require("@vue-solana/nuxt")` fails with `No "exports" main defined`. Nuxt apps are unaffected; pin to `@vue-solana/nuxt@^2` if you must stay on CommonJS.

## Related packages

This package is part of the Vue Solana family. Choose based on your app framework:

- [`@vue-solana/core`](https://www.npmjs.com/package/@vue-solana/core) — framework-agnostic Solana primitives: Kit RPC client helpers, wallet types, Android MWA registration, iOS browser wallet helpers, message signing, token account reads, and transaction helpers. **Use this directly** when you want shared RPC/wallet/transaction helpers without installing a Vue plugin (non-Vue apps, server/relayer code, or your own framework integration).

- [`@vue-solana/vue`](https://www.npmjs.com/package/@vue-solana/vue) — Vue 3 plugin plus composables for RPC, account, balance, wallet, message signing, live data, and transactions. **Use this** in plain Vue 3 apps (Vite, etc.).

- [`@vue-solana/nuxt`](https://www.npmjs.com/package/@vue-solana/nuxt) — Nuxt module that installs the Vue plugin and auto-imports the composables. **Use this** in Nuxt 3/4/5 apps. (This package.)

This package builds on `@vue-solana/vue` and `@vue-solana/core`; it is the recommended entry point for Nuxt apps.

Use this package in Nuxt apps that need the Vue Solana plugin installed automatically plus auto-imported composables for RPC, wallet state, message signing, live data, and transactions.

New to Solana? Start with the official docs and the project concepts guide:

- [Solana Documentation](https://solana.com/docs)

- [Solana RPC Methods](https://solana.com/docs/rpc)

- [Solana Clusters](https://solana.com/docs/references/clusters)

- [Vue Solana Concepts Guide](https://vue-solana-docs.vercel.app/concepts/solana-for-vue-developers)

- [`@vue-solana/nuxt` docs](https://vue-solana-docs.vercel.app/packages/nuxt)

- [Agent Skill](https://vue-solana-docs.vercel.app/agent-skill)

- [Live demo](https://vue-solana-docs.vercel.app/demo)

## Features

- Installs the Vue Solana plugin automatically.

- Auto-imports Solana RPC, wallet, account, token, message signing, Solana Pay and QR, live data, and transaction composables.

- Builds the default client with the official Kit RPC planner and transaction-sending executor; payer secrets are never accepted through public runtime config.

- Uses direct Vue package subpaths to avoid pulling unrelated runtime code into Nuxt bundles.

- Client-only runtime plugin with SSR-safe inert composable state before hydration, plus a server plugin that provides the configured cluster during SSR.

- Read-only server RPC client through `@vue-solana/nuxt/server` using private `runtimeConfig.solanaServer`, for pages that need Solana data in the initial HTML.

- DOM-free endpoint, confirmation, and error helpers through `@vue-solana/nuxt/core`, so apps can use them without adding `@vue-solana/core` as a direct dependency.

- Public `SolanaClient` type and `UseSolanaClientReturn`, `UseSolanaWalletReturn`, and `UseSignAndSendTransactionReturn` aliases re-exported from the package root.

- Unified wallet discovery for browser extensions, Android Mobile Wallet Adapter, and supported iOS browser wallets.

- App-wide selected wallet account context installed by the runtime plugin.

- Nuxt 3, Nuxt 4, and Nuxt 5 support.

## Compatibility

| Requirement   | Supported                                                         |
| ------------- | ----------------------------------------------------------------- |
| Nuxt          | `^3.0.0 \|\| ^4.0.0 \|\| ^5.0.0`                                  |
| TypeScript    | TypeScript 5.x recommended                                        |
| Solana client | Provided through `@vue-solana/core`                               |
| Clusters      | `mainnet` (alias `mainnet-beta`), `devnet`, `testnet`, `localnet` |

<br>

## Module Setup

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

You can also configure a custom RPC endpoint:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    commitment: "confirmed",
  },
});
```

Supported clusters are `mainnet` (legacy alias `mainnet-beta`), `devnet`, `testnet`, and `localnet`. Use `mainnet` for Solana mainnet; this is Solana's official mainnet cluster name.

Nuxt module options are stored in public runtime config, so they must be JSON-serializable. Custom `wallet` adapter objects are intentionally excluded from Nuxt config; use the Vue plugin directly in client-only Vue code if you need to inject a custom wallet object.

`ModuleOptions` also intentionally omits `payer` and `payerSecretKey`. Direct core/Vue clients support both, but the Nuxt module does not forward either field and strips it from public runtime config. Never put a raw secret, seed phrase, or `payerSecretKey` in `nuxt.config.ts` or `runtimeConfig.public`: those values are visible in the browser. For a client-owned signer, install a `payer` in a client-only plugin and set `clientPlugin: false` so the module does not install a second plugin; a client-sent transaction always needs one.

### Module Options

| Option         | Type                                                                 | Default                              | Description                                                                                   |
| -------------- | -------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `cluster`      | `"mainnet" \| "mainnet-beta" \| "devnet" \| "testnet" \| "localnet"` | `"devnet"`                           | Solana cluster used when `endpoint` is omitted.                                               |
| `endpoint`     | `string`                                                             | Public endpoint for `cluster`        | HTTP RPC endpoint. Use a dedicated RPC provider for production apps.                          |
| `wsEndpoint`   | `string`                                                             | Derived from `endpoint`              | WebSocket RPC endpoint.                                                                       |
| `commitment`   | Solana commitment                                                    | Solana client default                | Default commitment for created connections.                                                   |
| `autoConnect`  | `boolean`                                                            | `false`                              | Reconnects only a previously selected discovered wallet identity when it is discovered again. |
| `mobileWallet` | JSON-serializable mobile wallet options or `false`                   | Enabled on supported Android clients | Configures or disables Android Mobile Wallet Adapter registration.                            |
| `iosWallet`    | JSON-serializable iOS wallet options or `false`                      | Enabled on iOS browsers              | Configures or disables iOS browser wallet universal links (Phantom, Solflare, Backpack).      |
| `clientPlugin` | `boolean`                                                            | `true`                               | Set to `false` to skip the module's runtime plugin and install `createSolanaPlugin` yourself. |

<br>

For development, use `devnet` and request free test SOL from the official faucet:

```txt
https://faucet.solana.com
```

## Server-Side RPC

During SSR a server plugin provides a request-scoped context with the configured cluster and endpoints, so `useSolanaRpc()` renders the configured cluster instead of a hardcoded `devnet`. Wallet state stays inert until hydration; wallet discovery, signing, and prompts must stay in client components.

For Solana data in the initial HTML, keep the RPC URL and any API key in private runtime config and read them from a Nitro route with `useServerSolanaClient()`:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  runtimeConfig: {
    solanaServer: {
      endpoint: process.env.SOLANA_RPC_URL,
      commitment: "confirmed",
    },
  },
});
```

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

```vue
<script setup lang="ts">
const { data } = await useAsyncData("solana-slot", () => $fetch<{ slot: string }>("/api/slot"));
</script>

<template>
  <p>Slot: {{ data?.slot ?? "Loading..." }}</p>
</template>
```

`useAsyncData()` puts the result in the Nuxt payload so the client does not refetch it during hydration. Convert `bigint` values to strings in the route, and return only the fields the page needs. The utility accepts only read-side options (`cluster`, `endpoint`, `commitment`), strips `wallet`, `payer`, `payerSecretKey`, and `wsEndpoint` at runtime, and returns a subscription-free client with only the HTTP `rpc` surface. That keeps Kit's Node `ws` channel out of the Nitro bundle, so you do not need `vite.ssr.external: ["ws"]`. Never put a credential or signing key in `runtimeConfig.public.solana`.

Use `createServerSolanaClient()` from the same subpath when a route needs explicit options or its own client lifetime. Both server helpers expose only `client.rpc.*`: there is no `rpcSubscriptions`, `airdrop`, planner, or send capability, and no WebSocket is opened. Vue composables stay inert during SSR: for token portfolios, one-shot program accounts, compute budgets, and diagnostics, call the corresponding core read helpers in the Nitro route and pass the serialized result to `useAsyncData()`. See the [Nuxt package docs](https://vue-solana-docs.vercel.app/packages/nuxt#server-side-rpc-during-ssr) for the full examples.

## Auto-Imported Composables

The module auto-imports these composables from direct `@vue-solana/vue/*` subpaths rather than the root Vue package barrel. This keeps Nuxt SSR bundles from pulling in unrelated Solana runtime code just because a page uses one composable.

- `useSolana()`

- `useSolanaClient()`

- `useSolanaRpc()`

- `useSolanaConnection()`

- `useSolanaAccountInfo()`

- `useSolanaAirdrop()`

- `useSolanaBalance()`

- `useSolanaProgramAccounts()`

- `useSolanaTokenAccounts()`

- `useSolanaTokenBalance()`

- `useSolanaWallet()`

- `useSolanaWalletAccountMessageSigner()`

- `useSolanaWalletAccountTransactionSendingSigner()`

- `useSolanaWalletAccountTransactionSigner()`

- `useSolanaWallets()`

- `useSolanaSignMessage()`

- `useSolanaSignIn()`

- `useSolanaPay()`

- `useSolanaPayConfirmation()`

- `useSolanaQrCode()`

- `useSolanaQrScanner()`

- `useSolanaSignAndSendTransaction()`

- `useSolanaSignTransactions()`

- `useSolanaSignTransactionMessageWithSigners()`

- `useSolanaSignAndSendTransactions()`

- `useSolanaTransactionConfirmation()`

- `useSolanaSignatureStatus()`

- `useSolanaTransaction()`

- `useSolanaAction()`

- `useSolanaRequest()`

- `useSolanaSubscription()`

- `useSolanaTrackedData()`

- `useSolanaRequestSwr()`

- `useSolanaSubscriptionSwr()`

- `useSolanaTrackedDataSwr()`

- `useSolanaSelectedWalletAccount()`

- `useSolanaPayer()`

- `useSolanaIdentity()`

- `useSolanaPlanTransaction()`

- `useSolanaPlanTransactions()`

- `useSolanaSendTransaction()`

- `useSolanaSendTransactions()`

| Composable                                         | Purpose                                                                                                                                      |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `useSolana()`                                      | Full Solana context.                                                                                                                         |
| `useSolanaClient()`                                | Reactive Kit RPC client and its compositions.                                                                                                |
| `useSolanaRpc()`                                   | Cluster, endpoint, connection status, latest blockhash, and `checkConnection()`.                                                             |
| `useSolanaConnection()`                            | Deprecated alias for the Kit client returned by `useSolanaClient()`.                                                                         |
| `useSolanaAccountInfo()`                           | Account info reads and optional subscriptions.                                                                                               |
| `useSolanaAirdrop()`                               | Airdrops SOL into an account on test networks and local validators.                                                                          |
| `useSolanaBalance()`                               | Lamport balance reads.                                                                                                                       |
| `useSolanaProgramAccounts()`                       | Program account scans with filters and `dataSlice`.                                                                                          |
| `useSolanaTokenAccounts()`                         | SPL token account reads for an owner.                                                                                                        |
| `useSolanaTokenBalance()`                          | SPL token balance reads for a mint/owner pair.                                                                                               |
| `useSolanaWallet()`                                | Active wallet state and connect/disconnect actions.                                                                                          |
| `useSolanaWalletAccountMessageSigner()`            | Kit message signer (`MessageModifyingSigner`) backed by a wallet account.                                                                    |
| `useSolanaWalletAccountTransactionSendingSigner()` | Kit sending signer (`TransactionSendingSigner`): the wallet signs and submits.                                                               |
| `useSolanaWalletAccountTransactionSigner()`        | Kit transaction signer (`TransactionModifyingSigner`) backed by a wallet account.                                                            |
| `useSolanaWallets()`                               | Wallet discovery, selected wallet state, and selection actions.                                                                              |
| `useSolanaSignMessage()`                           | Wallet message signing.                                                                                                                      |
| `useSolanaSignIn()`                                | Sign In With Solana (SIWS) trigger returning a server-verifiable result.                                                                     |
| `useSolanaPay()`                                   | Builds/parses Solana Pay transfer request URLs, generates a reference, and verifies settlement against it.                                   |
| `useSolanaPayConfirmation()`                       | Polls payment status for a Solana Pay reference.                                                                                             |
| `useSolanaQrCode()`                                | Renders a Solana Pay URL as an SVG QR code.                                                                                                  |
| `useSolanaQrScanner()`                             | Scans Solana Pay QR codes through the camera and `BarcodeDetector`.                                                                          |
| `useSolanaSignAndSendTransaction()`                | Wallet transaction signing, sending, and optional confirmation.                                                                              |
| `useSolanaSignTransactions()`                      | Batch transaction signing (falls back to `signAllTransactions`).                                                                             |
| `useSolanaSignTransactionMessageWithSigners()`     | Multi-signer Kit message signing (`extraSigners`, wallet, `client.payer`/`identity`); never sends.                                           |
| `useSolanaSignAndSendTransactions()`               | Batch sign-and-send returning one signature per transaction.                                                                                 |
| `useSolanaTransactionConfirmation()`               | Confirmation state for an already submitted signature.                                                                                       |
| `useSolanaSignatureStatus()`                       | Signature status reads with optional polling.                                                                                                |
| `useSolanaClientCapability()`                      | Fails fast when the installed client is missing a required capability.                                                                       |
| `tryUseSolana()`                                   | Returns the injected Solana context or `null` when no plugin context is available.                                                           |
| `useSolanaTransaction()`                           | Generic async transaction state helper with optional timeout settings.                                                                       |
| `useSolanaAction()`                                | Generic async action state machine; each dispatch aborts the prior attempt.                                                                  |
| `useSolanaRequest()`                               | One-shot Kit request with stale-while-revalidate as its source changes.                                                                      |
| `useSolanaSubscription()`                          | Live data over a Kit reactive stream store (e.g. RPC subscriptions).                                                                         |
| `useSolanaTrackedData()`                           | Slot-deduplicated fetch plus subscription over Kit's slot-tracking store.                                                                    |
| `useSolanaRequestSwr()`                            | Cache-keyed SWR adapter for one-shot Kit requests.                                                                                           |
| `useSolanaSubscriptionSwr()`                       | Cache-keyed SWR adapter for Kit reactive stream stores.                                                                                      |
| `useSolanaTrackedDataSwr()`                        | Cache-keyed SWR adapter for slot-tracked data.                                                                                               |
| `clearSwrCache()`                                  | Clears every cached SWR entry.                                                                                                               |
| `deleteSwrKey()`                                   | Removes a single cached SWR entry by full cache key.                                                                                         |
| `useSolanaClientCapability()`                      | Fails fast when the installed client is missing a required capability.                                                                       |
| `tryUseSolana()`                                   | Returns the injected Solana context or `null` when no plugin context is available.                                                           |
| `useSolanaSelectedWalletAccount()`                 | App-wide selected wallet account context provided by the runtime plugin.                                                                     |
| `useSolanaPayer()`                                 | Reactive Kit client `payer` signer ref. Nuxt config intentionally does not provide one; use a client-only plugin with `clientPlugin: false`. |
| `useSolanaIdentity()`                              | Reactive Kit client `identity` signer ref.                                                                                                   |
| `useSolanaPlanTransaction()`                       | Plans a single transaction message from instruction inputs without signing.                                                                  |
| `useSolanaPlanTransactions()`                      | Plans a batch of transaction messages from instruction inputs.                                                                               |
| `useSolanaSendTransaction()`                       | Plans, signs, submits, and confirms one transaction through the client.                                                                      |
| `useSolanaSendTransactions()`                      | Sends a batch of transactions (parallel or sequential) through the client.                                                                   |

<br>

The default client built by the module composes `solanaRpc()` followed by `rpcAirdrop()` when no `commitment` is configured (a configured `commitment` builds the same stack explicitly so it reaches the RPC layer); `solanaRpc()` installs `rpcTransactionPlanner()`, `rpcTransactionPlanSigningExecutor()`, and `rpcTransactionPlanSendingExecutor()` itself. The old custom fallback sender is not used. `useSolanaSendTransaction()` and `useSolanaSendTransactions()` therefore use the official client-sending capability, but the module does not configure a payer because `payer` and `payerSecretKey` are omitted from `ModuleOptions`. Their `sent` status is reached after the official executor completes its send-and-confirm operation at `confirmed` commitment.

The runtime plugin is client-only. Auto-imported composables can be called during SSR and return inert state until hydration provides the real client context. Trigger RPC and wallet work from client lifecycle hooks or user actions.

Android Mobile Wallet Adapter registration also runs only on the client. On Android Chrome and Chrome PWAs, `Mobile Wallet Adapter` can appear in the same `useSolanaWallets()` list as browser extension wallets. On iOS browsers, Phantom, Solflare, and Backpack can appear in the same list through wallet-specific universal links. Desktop native app wallet adapters are planned but not implemented yet.

The module also installs the app-wide selected wallet account context, so `useSolanaSelectedWalletAccount()` works in any component without an explicit provider.

The package also exposes Solana helper subpaths for Nuxt apps that need Kit re-exports, small DOM-free core helpers, or the browser Buffer polyfill without importing lower-level packages directly:

- `@vue-solana/nuxt/kit`

- `@vue-solana/nuxt/server`

- `@vue-solana/nuxt/core` — `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, and `normalizeSolanaError`, so a server route does not need a direct `@vue-solana/core` dependency for them. It is intentionally narrow and is not a mirror of `@vue-solana/core`.

- `@vue-solana/nuxt/buffer-polyfill`

## Read RPC State

```vue
<script setup lang="ts">
const { cluster, endpoint, status, latestBlockhash, checkConnection } = useSolanaRpc();
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Status: {{ status }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <button type="button" @click="checkConnection">Check RPC</button>
  </section>
</template>
```

## Read Balance

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useSolanaBalance(address);
</script>

<template>
  <section>
    <p>Lamports: {{ balance }}</p>
    <p v-if="loading">Loading...</p>
    <pre v-if="error">{{ error }}</pre>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

## Read Account Data

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");
const signature = ref("PASTE_A_TRANSACTION_SIGNATURE");

const account = useSolanaAccountInfo(address, { commitment: "confirmed" });
const programAccounts = useSolanaProgramAccounts(programId, {
  dataSlice: { offset: 0, length: 32 },
  filters: [{ dataSize: 165 }],
});
const signatureStatus = useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 });
</script>
```

Use `useSolanaProgramAccounts()` carefully on public RPC nodes. Prefer narrow filters, use `dataSlice` for partial reads, and avoid polling broad scans.

## Wallet State

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, canSignMessage, connect, disconnect } = useSolanaWallet();
</script>

<template>
  <section>
    <button type="button" @click="refreshWallets">Refresh Wallets</button>
    <button
      v-for="wallet in wallets"
      :key="wallet.name"
      type="button"
      @click="selectWallet(wallet)"
    >
      {{ wallet.name }}
    </button>
    <p>Selected: {{ selectedWallet?.name ?? "None" }}</p>
    <p>Connected: {{ connected }}</p>
    <p>Public key: {{ publicKey }}</p>
    <p>Can sign messages: {{ canSignMessage }}</p>
    <button type="button" :disabled="!selectedWallet || connected" @click="connect">Connect</button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Browser extension wallets are discovered through the Solana Wallet Standard. Android Mobile Wallet Adapter wallets are registered through `@solana-mobile/wallet-standard-mobile` on supported Android Chrome clients and exposed through the same wallet list. iOS Phantom, Solflare, and Backpack entries are exposed through wallet-specific universal links on iOS browsers. Wallet actions work after selecting a discovered wallet or configuring a custom `SolanaWallet`.

Selected discovered wallets are persisted under `localStorage["vue-solana:selected-wallet"]` as non-sensitive identity metadata: `name`, `platform`/`source` when available, and `connected: true` while the wallet is connected. On reload, Vue Solana restores the selected wallet if the same wallet is discovered again. A wallet the user left connected is restored after a reload even without `autoConnect`, through a silent connect (`connect({ silent: true })`) that does not prompt or launch a wallet app for wallets that honour the Wallet Standard `silent` hint (a wallet that ignores it can prompt on page load); an explicit `disconnect()` forgets that session. Set `solana.autoConnect: true` to also connect a restored wallet that was only selected; arbitrary installed wallets are never auto-connected. Calling `selectWallet(null)` or `setWallet(customWallet)` clears the stored selection.

## Message Signing

```vue
<script setup lang="ts">
const { connected, canSignMessage } = useSolanaWallet();
const { signature, status, error, execute } = useSolanaSignMessage();

async function signIn() {
  const message = new TextEncoder().encode("Sign in to My Nuxt Solana App");
  await execute(message);
}
</script>

<template>
  <section>
    <button type="button" :disabled="!connected || !canSignMessage" @click="signIn">
      Sign message
    </button>
    <p>Status: {{ status }}</p>
    <p v-if="signature">Signature bytes: {{ signature.length }}</p>
    <pre v-if="error">{{ error.message }}</pre>
  </section>
</template>
```

Message signing is for wallet ownership or authentication challenges. It is separate from transaction signing and does not authorize on-chain activity. For auth flows, use a server-issued nonce and verify the returned signature server-side. The adapter also checks the signature against the account's public key before resolving, where Ed25519 (WebCrypto) is available — a best-effort client-side guard that rejects with `INVALID_SIGNATURE`, not a replacement for server-side verification. Sign-in results are bound to the requested account; a mismatch is rejected with `INVALID_SIGNATURE`. Connecting a wallet disconnects every other discovered wallet so only one wallet stays authorized.

## Client-Sent Transactions

`useSolanaSendTransaction()` and `useSolanaSendTransactions()` use the official Kit transaction-sending capability installed by the default module client. The RPC executor plans, signs, submits, and waits for `confirmed` commitment without a wallet popup, so the composable reports `sent` only after send-and-confirm completes. Install a client-owned `payer` in a client-only Vue plugin with `clientPlugin: false`; do not put `payerSecretKey` or any raw secret in public runtime config.

The wallet flow remains separate: `useSolanaSignAndSendTransaction()` can return after RPC submission by default, or wait for a selected commitment when `confirm: true` is passed. Keep that flow when the connected user must approve each transaction.

## Example App

This README includes small snippets for quick reference. For a complete runnable Nuxt flow, see the example app:

```sh
pnpm dev:nuxt
```

Docs: <a href="https://vue-solana-docs.vercel.app/examples/nuxt" target="_blank" rel="noopener noreferrer"><code>examples/nuxt</code></a>

Live demo: [vue-solana-docs.vercel.app/demo](https://vue-solana-docs.vercel.app/demo)

## AI Agent Skill

If you use an AI coding agent, install the Vue Solana Agent Skill for Nuxt module setup, auto-imported composables, SSR caveats, wallet flow guidance, and transaction gotchas:

```sh
npx skills add vue-solana/vue-solana --skill vue-solana
```

Docs: [Vue Solana Agent Skill](https://vue-solana-docs.vercel.app/agent-skill)

## Caveats

- The runtime plugin is client-only. Auto-imported composables are SSR-safe, but client RPC and all wallet work should run after hydration or in user actions. Use `@vue-solana/nuxt/server` and `useAsyncData()` for data that must be rendered on the server.

- The SWR cache (`useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`) is module-level and shared across a server process. The Nuxt server plugin calls `clearSwrCache()` at the start of each request, so SSR renders do not leak entries between requests. In other SSR setups, namespace cache keys per request or call `clearSwrCache()` yourself at the start of each request. The cache is capped at 1024 entries with oldest-first eviction; `deleteSwrKey()` (auto-imported) evicts a single key by its full cache key.

- Nuxt module options are stored in public runtime config, so they must be JSON-serializable.

- Public Solana RPC endpoints are useful for development, but production apps should use dedicated RPC infrastructure.

- Broad `useSolanaProgramAccounts()` scans can be expensive or blocked on public RPC nodes. Prefer narrow filters and `dataSlice`.

- Use `mainnet` for Solana mainnet. This is Solana's official mainnet cluster name; the legacy `mainnet-beta` spelling is still accepted and redirects to the same endpoint.

- Desktop native app wallets are planned but not implemented yet.

## Status

This package provides RPC, balance, account, token, browser extension wallet, Android mobile wallet, iOS browser wallet, message signing, SIWS, live data, and transaction composables for Nuxt apps.
