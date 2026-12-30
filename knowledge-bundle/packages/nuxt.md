---
type: Package Reference
title: "@vue-solana/nuxt API Reference"
description: Nuxt module configuration, auto-imported composables, and explicit imports for Solana integration.
tags:
  - nuxt
  - API
  - module
  - auto-imports
resource: https://github.com/vue-solana/vue-solana
timestamp: 2025-07-17T00:00:00Z
---

# `@vue-solana/nuxt` API Reference

## Module Config

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    endpoint: "https://api.devnet.solana.com",
    endpoints: ["https://fallback-rpc.example.com"],
    wsEndpoint: "wss://api.devnet.solana.com",
    commitment: "confirmed",
    transport: {
      retry: { maxAttempts: 4, backoffMs: 250 },
      failover: { strategy: "ordered" },
    },
    iosWallet: {
      redirectUrl: "https://example.com/wallet-callback",
    },
  },
});
```

Nuxt module options are written to public runtime config, so they must be JSON-serializable. Use `wallet` only with the Vue plugin in client-only Vue code; Nuxt config intentionally omits custom wallet adapter objects. `ModuleOptions` also intentionally omits `payer` and `payerSecretKey`: direct core/Vue clients support them, but the module strips them and never forwards a raw secret to public runtime config. Install a client-owned `payer` in a client-only plugin with `clientPlugin: false`. The declarative `endpoints` and `transport` settings are forwarded; the `retryOn` / `onRetry` / `onFailover` hooks are functions and are stripped, so install the plugin yourself when you need them. Endpoint URLs may contain API keys and public config is browser-visible: keep secret-bearing URLs in private `runtimeConfig.solanaServer` and use `@vue-solana/nuxt/server`.

## Auto-Imports

The Nuxt module installs the runtime plugin on the client only and auto-imports composables from the direct `@vue-solana/vue/*` subpaths. This keeps SSR bundles from pulling in the full Vue package barrel solely because a page uses one composable.

- `useSolana()`
- `useSolanaAccountInfo()`
- `useSolanaAction()`
- `useSolanaAirdrop()`
- `useSolanaBalance()`
- `useSolanaClient()`
- `useSolanaClientCapability()`
- `useSolanaComputeBudget()`
- `useSolanaSendPolicy()`
- `useSolanaConnection()`
- `useSolanaIdentity()`
- `useSolanaPayer()`
- `useSolanaPlanTransaction()`
- `useSolanaPlanTransactions()`
- `useSolanaProgramAccounts()`
- `useSolanaRequest()`
- `useSolanaRequestSwr()`
- `useSolanaRpc()`
- `useSolanaSelectedWalletAccount()`
- `useSolanaSendTransaction()`
- `useSolanaSendTransactions()`
- `useSolanaSignAndSendTransaction()`
- `useSolanaSignAndSendTransactions()`
- `useSolanaSignIn()`
- `useSolanaPay()`
- `useSolanaPayConfirmation()`
- `useSolanaQrCode()`
- `useSolanaQrScanner()`
- `useSolanaSignMessage()`
- `useSolanaSignTransactions()`
- `useSolanaSignTransactionMessageWithSigners()`
- `useSolanaWalletAccountMessageSigner()`
- `useSolanaWalletAccountTransactionSendingSigner()`
- `useSolanaWalletAccountTransactionSigner()`
- `useSolanaSignatureStatus()`
- `useSolanaSimulateTransaction()`
- `useSolanaSubscription()`
- `useSolanaSubscriptionSwr()`
- `useSolanaTokenAccounts()`
- `useSolanaTokenBalance()`
- `useSolanaTokenPortfolio()`
- `useSolanaTrackedData()`
- `useSolanaTrackedDataSwr()`
- `useSolanaTransaction()`
- `useSolanaTransactionConfirmation()`
- `useSolanaTransactionDiagnostics()`
- `useSolanaTransactionHistory()`
- `useSolanaWallet()`
- `useSolanaWallets()`
- `tryUseSolana()`
- `clearSwrCache()`
- `deleteSwrKey()`

The Nuxt runtime plugin also installs the selected wallet account context app-wide (via `createSelectedWalletAccountContext`), so `useSolanaSelectedWalletAccount()` works in any component without an explicit provider. Apps that need a custom filter or storage can mount `SelectedWalletAccountProvider` deeper in the component tree to shadow the default context.

The default client uses the official `solanaRpc()` and `rpcAirdrop()` composition when no `commitment` is configured (a configured `commitment` builds the same stack explicitly so it reaches the RPC layer); `solanaRpc()` installs the transaction planner and the plan-signing and plan-sending executors itself. The old custom fallback sender is not used. `useSolanaSendTransaction()` and `useSolanaSendTransactions()` use that official sender, which waits for `confirmed` commitment before reporting `sent`; the module does not provide a payer, so install a client-owned `payer` in a client-only plugin with `clientPlugin: false`.

## Explicit Solana Imports

The browser Buffer helper is an explicit import, not an auto-import:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/nuxt/buffer-polyfill";
```

Use the auto-imported `useSolanaClient()` and explicit imports from `@vue-solana/nuxt/kit`, which re-exports all of `@solana/kit` (`createSolanaClient`, `address`, `lamports`, the types `Address`, `Commitment`, `Rpc`, `Signature`, `SolanaRpcApi`, `SolanaClient`, and everything else):

```ts
import { address } from "@vue-solana/nuxt/kit";

const { rpc } = useSolanaClient();
const slot = await rpc.getSlot().send(); // bigint
```

Use direct `@vue-solana/core/*` imports only for lower-level core usage.

Available package subpaths:

- `@vue-solana/nuxt/buffer-polyfill`
- `@vue-solana/nuxt/core`
- `@vue-solana/nuxt/kit`
- `@vue-solana/nuxt/server`

`@vue-solana/nuxt/core` is a small, DOM-free helper subpath for Nuxt apps that do not depend on `@vue-solana/core` directly: `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, and `normalizeSolanaError`. It is intentionally narrow and is not a mirror of core.

`@vue-solana/nuxt/server` exposes `createServerSolanaClient()` and `useServerSolanaClient()` from private `runtimeConfig.solanaServer`. Both return a subscription-free read-only client with only `rpc` (`cluster`, `endpoint`, `endpoints`, `transport`, and `commitment` are accepted; wallet, payer, and WebSocket fields are stripped), so Kit's Node `ws` channel stays out of Nitro bundles and `vite.ssr.external: ["ws"]` is unnecessary. The same opt-in retry/failover settings apply server-side. The SSR context uses the same read-only client; composables remain inert on the server.

## Error Handling

Nuxt auto-imported composables expose the same normalized `SolanaError` values as `@vue-solana/vue`. Branch on `error.value?.code` for UI states and use `error.value?.cause` for diagnostics.

```vue
<script setup lang="ts">
const rpc = useSolanaRpc();
const rpcError = rpc.error;

async function checkConnection() {
  await rpc.checkConnection();
}
</script>

<template>
  <button type="button" @click="checkConnection">Check RPC</button>

  <p v-if="rpcError?.code === 'RPC_FAILURE'">RPC is unavailable. Try again in a moment.</p>
</template>
```
