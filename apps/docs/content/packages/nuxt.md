---
title: "@vue-solana/nuxt"
description: Nuxt module for Solana applications.
ogSection: Packages
surroundOrder: 18
---

[`@vue-solana/nuxt`](https://www.npmjs.com/package/@vue-solana/nuxt) installs the Vue Solana plugin in Nuxt apps and auto-imports composables.

## Install

```sh
npx nuxt module add @vue-solana/nuxt
```

This installs the package and adds `@vue-solana/nuxt` to the `modules` array in `nuxt.config.ts`.

The package is ESM only. Nuxt already bundles ESM and needs no change; a CommonJS `require("@vue-solana/nuxt")` fails with `No "exports" main defined`, so make the importing module ESM, or stay on `@vue-solana/nuxt@^2`, which still ships a `.cjs` build. See [Upgrading v2 to v3](/guides/migration#upgrading-v2-to-v3).

Browser apps that create or serialize transactions can initialize the Buffer polyfill from `@vue-solana/nuxt/buffer-polyfill`. Use `@vue-solana/nuxt/kit` for the Kit API — it re-exports all of `@solana/kit` — or the auto-imported `useSolanaClient()`.

## Module Setup

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

You can also configure a custom RPC endpoint, ordered fallbacks, and opt-in retry/failover:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    endpoints: ["https://fallback-rpc.example.com"],
    commitment: "confirmed",
    transport: {
      retry: { maxAttempts: 4, backoffMs: 250 },
      failover: { strategy: "ordered" },
    },
  },
});
```

The declarative retry/failover fields are forwarded through public runtime config. The `retryOn`, `onRetry`, and `onFailover` hooks are functions and are stripped, because public runtime config must be serializable; install the plugin yourself with `clientPlugin: false` when you need them. Endpoint URLs may contain API keys and public config is bundled into the browser, so keep secret-bearing URLs in private `runtimeConfig.solanaServer`. See [Retry and Failover](/guides/rpc-and-clusters#retry-and-failover).

Supported clusters are `mainnet` (legacy alias `mainnet-beta`), `devnet`, `testnet`, and `localnet`. Use `mainnet` for Solana mainnet; this is Solana's official mainnet cluster name.

Nuxt module options are stored in public runtime config, so they must be JSON-serializable. Custom `wallet` adapter objects are intentionally excluded from Nuxt config; use the Vue plugin directly in client-only Vue code if you need to inject a custom wallet object.

`ModuleOptions` intentionally omits `payer` and `payerSecretKey` as well. They remain supported by direct `@vue-solana/core` and `@vue-solana/vue` clients, but the Nuxt module does not forward either field and strips it from public runtime config. Never put a raw secret, seed phrase, or `payerSecretKey` in `nuxt.config.ts` or `runtimeConfig.public`: those values are visible to the browser. For a client-owned demo or relayer signer, create it in a client-only plugin with `generateKeyPairSigner()` and install the Vue plugin there, setting `clientPlugin: false` so the module skips its own plugin. Installing both would create two Solana contexts, two wallet subscriptions, and two connection checks, and only the last `provide` would win.

The module's client runtime plugin also installs the app-wide selected wallet account context automatically, so `useSolanaSelectedWalletAccount()` works in every component without mounting a provider. To customize persistence (`stateSync`) or filtering (`filterWallet`), mount `SelectedWalletAccountProvider` from `@vue-solana/vue/useSelectedWalletAccount` deeper in the tree to shadow the default context.

Mobile wallet options are safe to configure in `nuxt.config.ts` when they contain only JSON-serializable app identity and redirect settings:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    mobileWallet: {
      appIdentity: {
        name: "My Nuxt Solana App",
        uri: "https://example.com",
        icon: "favicon.ico",
      },
    },
    iosWallet: {
      appIdentity: {
        name: "My Nuxt Solana App",
      },
      redirectUrl: "https://example.com",
    },
  },
});
```

Pass `mobileWallet: false` or `iosWallet: false` to disable either mobile wallet source. To read raw iOS callback params before Vue Solana clears them, set `iosWallet: { autoHandleCallback: false }` and call `handleSolanaIosWalletCallback()` after your app reads the URL. The module also pre-optimizes common Solana, Wallet Adapter, and mobile wallet dependencies so Vite can bundle browser transaction and wallet code correctly.

## Auto-Imported Composables

The module auto-imports these composables from direct `@vue-solana/vue/*` subpaths rather than the root Vue package barrel. This keeps Nuxt SSR bundles from pulling in unrelated Solana runtime code just because a page uses one composable.

- `useSolana()`: returns the full injected Solana context.
- `useSolanaClient()`: returns the Kit `{ client, rpc }` from the context. Recommended for new code.
- `useSolanaRpc()`: returns cluster, endpoint, RPC status, latest blockhash, the injected Kit `client`, and `checkConnection()`.
- `useSolanaConnection()`: returns the injected Kit `client` (deprecated in favor of `useSolanaClient()`).
- `useSolanaAccountInfo(address, options?)`: reads account info and can subscribe to account changes.
- `useSolanaAirdrop()`: airdrops SOL into an account on test networks and local validators.
- `useSolanaWallet()`: returns selected wallet state, connection state, capabilities, and wallet actions, including `retryAutoConnect()` for a delayed silent restore.
- `useSolanaWallets()`: returns discovered wallets and wallet selection/refresh actions.
- `useSolanaBalance(address, commitment?)`: reads lamport balance for a public key or address.
- `useSolanaTokenAccounts(owner, options?)`: reads all SPL token accounts for an owner, querying both Token and Token-2022 programs by default.
- `useSolanaTokenBalance(mint, owner)`: reads the SPL token balance and decimals for a mint/owner pair via the associated token account.
- `useSolanaTokenPortfolio(owner, options?)`: reads a reactive, read-only token portfolio grouped by mint, with optional slot invalidation and opt-in Token-2022 support.
- `useSolanaProgramAccounts(programId, options?)`: reads program-owned accounts with filters and data slicing.
- `useSolanaTransactionConfirmation(options?)`: confirms an existing transaction signature.
- `useSolanaSignatureStatus(signature, options?)`: reads, polls, or subscribes to signature status.
- `useSolanaSimulateTransaction()`: simulates raw wire transaction bytes without submitting them and exposes normalized errors, logs, balance changes, and loaded addresses.
- `useSolanaComputeBudget(messageSource, policySource?, options?)`: resolves and locally caps an estimated compute budget from simulation output or RPC estimation, without signing or sending.
- `useSolanaSendPolicy(messageSource, policySource?, options?)`: resolves an advisory send-time policy (fee budget, blockhash freshness, confirmation intent) without signing, sending, resubmitting, or polling confirmation.
- `useSolanaTransactionHistory(addressSource, options?)`: lists paginated signature metadata for an address without fetching transaction bodies.
- `useSolanaTransactionDiagnostics(source, options?)`: joins reactive history, simulation, error, and fee-budget inputs into one pure diagnostic report without RPC calls.
- `useSolanaSignMessage()`: signs off-chain authentication or ownership challenge messages.
- `useSolanaWalletAccountMessageSigner()`: returns a Kit `MessageModifyingSigner` for a wallet account.
- `useSolanaWalletAccountTransactionSigner()`: returns a Kit `TransactionModifyingSigner` for a wallet account.
- `useSolanaWalletAccountTransactionSendingSigner()`: returns a Kit `TransactionSendingSigner` that signs and submits through the wallet.
- `useSolanaSignAndSendTransaction()`: signs, sends, and optionally confirms transactions.
- `useSolanaAction(handler)`: generic async action state machine with abort-on-redispatch.
- `useSolanaRequest(source, options?)`: one-shot request that re-fires when its source changes, with stale-while-revalidate.
- `useSolanaSubscription(source, options?)`: live data from RPC subscriptions and other reactive stream sources.
- `useSolanaTrackedData(source, options?)`: RPC subscription seeded by a one-shot fetch, slot-deduplicated.
- `useSolanaSignIn()`: triggers a wallet's Sign In With Solana (SIWS) feature.
- `useSolanaPay()`: builds and parses Solana Pay transfer request URLs and tracks confirmation status by reference.
- `useSolanaPayConfirmation()`: polls payment status for a Solana Pay reference.
- `useSolanaQrCode()`: renders a Solana Pay URL as an SVG QR code.
- `useSolanaQrScanner()`: scans Solana Pay QR codes through the camera and `BarcodeDetector`.

For cache keying across mounts, the SWR adapters and their cache helpers are auto-imported alongside the composables they wrap: `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`, `clearSwrCache()`, and `deleteSwrKey()`. They are aliases of the `@vue-solana/vue/swr` exports:

```ts
const balance = useSolanaRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

You can also import them explicitly from the Vue package subpath:

```ts
import { useRequestSwr } from "@vue-solana/vue/swr";
```

See [Data Fetching Composables](/packages/vue#data-fetching-composables) for the full semantics of the request, subscription, tracked-data, and SWR-cache composables.

- `useSolanaSelectedWalletAccount()`: reads the app-wide selected wallet account context installed by the runtime plugin.
- `useSolanaSignTransactions()`: signs multiple transactions in one wallet request.
- `useSolanaSignTransactionMessageWithSigners()`: composes `extraSigners`, the connected wallet (`resolveWalletTransactionSigner`), and `client.payer` / `client.identity` to sign a Kit transaction message; signs only and never submits.
- `useSolanaSignAndSendTransactions()`: signs and sends multiple transactions in one wallet request.
- `useSolanaPayer()` / `useSolanaIdentity()`: reactive Kit client signers (requires a signer plugin).
- `useSolanaPlanTransaction()` / `useSolanaPlanTransactions()`: plan transaction messages from instruction inputs.
- `useSolanaSendTransaction()` / `useSolanaSendTransactions()`: use the official Kit planner and RPC plan-sending executor installed by the default client; they plan, sign, submit, and wait for `confirmed` commitment with no wallet popup. Configure a `payer` in a client-only Vue plugin; use `useSolanaSignAndSendTransaction(s)` when a connected wallet must approve each transaction.

These are Nuxt aliases for the Vue composables.

- `useSolanaClientCapability()`: fails fast when the installed Kit client is missing a required capability.
- `tryUseSolana()`: safe, non-throwing accessor for the injected Solana context.
- `clearSwrCache()`: clears the module-level SWR cache (see [Data Fetching Composables](/packages/vue#data-fetching-composables)).
- `deleteSwrKey()`: evicts one cached SWR entry by its full key, adapter prefix included (see [Data Fetching Composables](/packages/vue#data-fetching-composables)).

The default client created by the Nuxt module composes the official `solanaRpc()` and `rpcAirdrop()` plugins when no `commitment` is configured (a configured `commitment` builds the same stack explicitly so it reaches the RPC layer); `solanaRpc()` installs the transaction planner and the plan-signing and plan-sending executors itself. The old custom fallback sender is not used. `useSolanaSendTransaction()` and `useSolanaSendTransactions()` therefore expose the official client-sending capability, but the module does not configure a payer because `payer` and `payerSecretKey` are intentionally omitted from `ModuleOptions`, so a client-sent transaction needs a `payer` installed in a client-only plugin with `clientPlugin: false`, as described in [Module Setup](#module-setup). Their `sent` status is reached after the official executor completes its send-and-confirm operation at `confirmed` commitment.

The Vue package uses short names such as `useRpc()` because callers import them explicitly from `@vue-solana/vue/useRpc`.

The Nuxt module exposes prefixed names such as `useSolanaRpc()` because auto-imported composables share the app-wide Nuxt namespace and should avoid collisions with app code or other modules.

`useSolana()` is the exception because it is already namespaced and acts as the canonical context accessor in both Vue and Nuxt.

Use the `useSolana*` names inside Nuxt apps so auto-imports work without explicit imports.

Raw transaction bytes and the browser Buffer helper are explicit imports, not auto-imports:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/nuxt/buffer-polyfill";
```

The Kit API is available both as an auto-import and as an explicit import:

```ts
import { address, lamports } from "@vue-solana/nuxt/kit";

const { client, rpc } = useSolanaClient();
const slot = await rpc.getSlot().send(); // bigint
const owner = address("PASTE_A_SOLANA_ADDRESS");
```

Use direct `@vue-solana/core/*` imports only for lower-level core usage.

Direct package subpaths:

- `@vue-solana/nuxt/buffer-polyfill`
- `@vue-solana/nuxt/core`
- `@vue-solana/nuxt/kit`
- `@vue-solana/nuxt/server`

The runtime plugin's browser half is client-only. A separate server plugin installs a request-scoped context during SSR with the configured cluster and endpoints, so `useSolanaRpc()` renders the configured cluster instead of a hardcoded `devnet`. Wallet state stays inert until hydration provides the real client context. Trigger wallet work from client lifecycle hooks or user actions; see Server-Side RPC During SSR below for data that must be present in the initial HTML.

Android Mobile Wallet Adapter registration also runs only on the client. On Android Chrome and Chrome PWAs, `Mobile Wallet Adapter` can appear in the same `useSolanaWallets()` list as browser extension wallets. On iOS browsers, Phantom, Solflare, and Backpack can appear in the same list through wallet-specific universal links. Desktop native app wallet adapters are planned but not implemented yet.

## Server-Side RPC During SSR

A Nuxt page can render Solana data on the server and hand it to the component with `useAsyncData()`. Auto-imported composables are safe to call during SSR, but they stay inert: no RPC reads, subscriptions, wallet prompts, or sends start before hydration. Anything that must appear in the initial HTML belongs in a Nitro route.

### Private configuration

Keep the RPC URL and any API key in **private** runtime config under `solanaServer`. The server helpers accept only read-side options (`cluster`, `endpoint`, `endpoints`, `transport`, `commitment`), strip `wallet`, `payer`, and `payerSecretKey` at runtime, and return a read-only client with no WebSocket subscriptions. That keeps Kit's Node `ws` channel out of the Nitro bundle, so you do not need `vite.ssr.external: ["ws"]`. The same retry/failover `transport` settings apply server-side, where secret-bearing endpoint URLs are safe because they never reach the browser. Never put secrets in `runtimeConfig.public.solana`, which is bundled into the browser.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "mainnet",
  },
  runtimeConfig: {
    solanaServer: {
      // Private: this value is never bundled into the browser.
      endpoint: process.env.SOLANA_RPC_URL,
      commitment: "confirmed",
    },
  },
});
```

### Direct server client

`createServerSolanaClient()` creates an independent, read-only client when a route needs explicit options or its own lifetime. `useServerSolanaClient()` reads the current request's private config for the common case. Both return the HTTP `rpc` surface only: there is no `rpcSubscriptions`, `airdrop`, planner, or send capability, and no WebSocket is opened. Use `client.rpc.*` and the read helpers below; use the browser composables for subscriptions, signing, and sending.

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Nitro route

Return only the fields the page needs, and convert `bigint` values such as slot numbers and balances to strings.

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

Then fetch it during SSR with `useAsyncData()`:

```vue
<script setup lang="ts">
const { data, refresh } = await useAsyncData("solana-slot", () =>
  $fetch<{ slot: string }>("/api/slot"),
);
</script>

<template>
  <p>Slot: {{ data?.slot ?? "Loading..." }}</p>
  <button type="button" @click="refresh()">Refresh</button>
</template>
```

The result is stored in the Nuxt payload, so hydration does not refetch it.

### Read-only composable patterns

The Vue composables do not fetch or subscribe during server rendering. Use their core equivalents in a Nitro route, then pass the serialized result through `useAsyncData()`.

For the small DOM-free helpers below, import from `@vue-solana/nuxt/core` (no `@vue-solana/core` dependency needed). For the rest, import from `@vue-solana/core` subpaths and add `@vue-solana/core` as a direct dependency (`pnpm add @vue-solana/core`); pnpm's strict `node_modules` layout does not expose transitive packages to app code.

- `useRequest()` / `useTrackedData()` — call `client.rpc.*` directly in the route.
- `useTokenPortfolio()` — `getTokenPortfolio(client, owner)` from `@vue-solana/core/token-portfolio`.
- `useProgramAccount()` — `fetchProgramAccount(client, input)` from `@vue-solana/core/program-client` with a one-shot read; do not subscribe during SSR.
- `useComputeBudget()` — `resolveFeePolicy(message, policy, { client })` from `@vue-solana/core/fee-policy`; it estimates but never signs or sends.
- `useTransactionDiagnostics()` — `buildDiagnosticReport({ ... })` from `@vue-solana/core/diagnostics`; it joins data you already fetched.
- Cluster/confirmation/error helpers — `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, `normalizeSolanaError` from `@vue-solana/nuxt/core`.

```ts
// Inside a Nitro route; wire the serialized result into useAsyncData().
import { buildDiagnosticReport } from "@vue-solana/core/diagnostics";
import { resolveFeePolicy } from "@vue-solana/core/fee-policy";
import { fetchProgramAccount } from "@vue-solana/core/program-client";
import { getTokenPortfolio } from "@vue-solana/core/token-portfolio";
import { confirmTransactionSignature, getClusterEndpoint } from "@vue-solana/nuxt/core";
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

const client = useServerSolanaClient();
const slot = await client.rpc.getSlot().send(); // useRequest / useTrackedData
const portfolio = await getTokenPortfolio(client, owner); // useTokenPortfolio
const account = await fetchProgramAccount(client, input); // useProgramAccount
const budget = await resolveFeePolicy(message, policy, { client }); // useComputeBudget
const report = buildDiagnosticReport({ signature, historyItem }); // useTransactionDiagnostics
const endpoint = getClusterEndpoint("devnet");
const confirmation = await confirmTransactionSignature(client, signature);
```

### SSR lifecycle rules

- Calling the composables during SSR is safe; state stays idle/disabled until hydration.
- `useProgramInstruction()` only requires `sendTransaction` at setup. Its `payer` check and actual `send()` are client-only; do not call `send()` during SSR.
- Start subscriptions after hydration. If streamed data must seed the HTML, take a one-shot read in the Nitro route instead.
- Wallet discovery, signing, and prompts stay in client components. Never move `wallet`, `payer`, or `payerSecretKey` into public runtime config.

## Related Guides

- [RPC and Clusters](/guides/rpc-and-clusters): configure the Nuxt module and read RPC state.
- [Wallets](/guides/wallets): use `useSolanaWallets()` and `useSolanaWallet()` safely in client flows.
- [Account Reads](/guides/account-reads): read balances, account data, program accounts, and signature status.
- [Transactions](/guides/transactions): sign, send, confirm, and handle transaction status from Nuxt.
- [Message Signing](/guides/message-signing): request wallet signatures for off-chain messages.
- [Solana Pay](/guides/solana-pay): use the auto-imported Solana Pay composables for payments and QR codes.
- [E2E Testing](/guides/e2e-testing): mock RPC, RPC subscriptions, and wallets in Playwright tests.
- [Errors](/guides/errors): map auto-imported composable errors to safe UI messages.

## Read RPC State

```vue
<script setup lang="ts">
const { cluster, endpoint, status, error, latestBlockhash, checkConnection } = useSolanaRpc();

const rpcErrorMessage = computed(() => {
  if (!error.value) return null;
  return error.value.code === "RPC_FAILURE"
    ? "Unable to reach the configured Solana RPC endpoint."
    : "Unable to check the Solana connection.";
});
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Status: {{ status }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <p v-if="rpcErrorMessage">{{ rpcErrorMessage }}</p>
    <button type="button" @click="checkConnection">Check RPC</button>
  </section>
</template>
```

## Read Balance

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useSolanaBalance(address);

const balanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load the balance from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="balanceErrorMessage">{{ balanceErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

## Read Token Accounts

```vue
<script setup lang="ts">
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { tokenAccounts, loading, error, refresh } = useSolanaTokenAccounts(owner);

const tokenErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load token accounts from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Token accounts: {{ tokenAccounts.length }}</p>
    <ul>
      <li v-for="(account, i) in tokenAccounts" :key="i">
        {{ account.mint }} — {{ account.amount }}
      </li>
    </ul>
    <p v-if="loading">Loading...</p>
    <p v-if="tokenErrorMessage">{{ tokenErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useSolanaTokenAccounts()` clears state without calling RPC when the owner is null. Pass `programId` in the options to limit results to a single token program.

## Read Token Balance

```vue
<script setup lang="ts">
const mint = ref("PASTE_A_MINT_ADDRESS");
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, decimals, loading, error, refresh } = useSolanaTokenBalance(mint, owner);

const tokenBalanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter valid mint and owner addresses.";
    case "RPC_FAILURE":
      return "Unable to load token balance from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p v-if="balance !== null">Balance: {{ balance }} ({{ decimals }} decimals)</p>
    <p v-else>No token account found.</p>
    <p v-if="loading">Loading...</p>
    <p v-if="tokenBalanceErrorMessage">{{ tokenBalanceErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useSolanaTokenBalance()` returns `null` balance and decimals when the associated token account does not exist, without treating it as an error. Its `balance` and `decimals` are read-only computed refs derived from one read — read them, do not assign to them.

## Read Composable Semantics

`useSolanaBalance()`, `useSolanaAccountInfo()`, `useSolanaProgramAccounts()`, `useSolanaTokenAccounts()`, and `useSolanaTokenBalance()` share one state machine, identical to the Vue composables:

- **`refresh()` rejects on failure** instead of resolving, and resolves with `null` when an input is empty. `await refresh()` without a `try`/`catch` throws. Wiring it straight to `@click` is fine — Vue swallows the rejection — but hand-written callers must handle it. `useSolanaRequest()` is the exception and still resolves with the attempt result.
- **Data drops back to its empty value when a read fails.** The last successful balance does not linger beside a fresh `error`. Branch on `error` to choose what to render.

An unparseable address reports `INVALID_ADDRESS` in `error` and never reaches the RPC. See [Account Reads](/guides/account-reads#refresh-and-error-semantics).

## Error Handling

Nuxt auto-imported composables expose the same normalized `SolanaError | null` refs as `@vue-solana/vue`. Use stable `error.value.code` values for UI branches and keep `error.value.cause` for logging original wallet, RPC, parsing, timeout, or storage failures.

```vue
<script setup lang="ts">
const { error, execute } = useSolanaSignAndSendTransaction();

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
</script>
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
const { wallets, selectedWallet, refreshWallets, selectWallet } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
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
    <button type="button" :disabled="!selectedWallet || connected" @click="connect">Connect</button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Browser extension wallets are discovered through the Solana Wallet Standard. Android Mobile Wallet Adapter wallets are registered through `@solana-mobile/wallet-standard-mobile` on supported Android Chrome clients and exposed through the same wallet list. iOS Phantom, Solflare, and Backpack entries are exposed through wallet-specific universal links on iOS browsers. `refreshWallets()` only updates the discovered wallet list, and `selectWallet()` only configures the active wallet. `connected` remains false until `connect()` succeeds, even if the extension exposes previously authorized accounts after a page refresh.

## Message Signing

```vue
<script setup lang="ts">
const { connected, canSignMessage } = useSolanaWallet();
const { signature, status, error, execute } = useSolanaSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Sign in to example.com"));
}
</script>
```

Message signing is for wallet ownership or authentication challenges. It is not transaction signing and does not authorize on-chain state changes. Wallets that do not expose message signing report `canSignMessage` as false and `execute()` rejects with an unsupported-wallet error.

## Sign, Send, And Confirm A Transaction

Use `useSolanaSignAndSendTransaction()` from a client-side user action when the connected wallet should sign and submit a transaction. Pass `confirm: true` when the UI should wait for confirmation instead of stopping after signature submission.

```vue
<script setup lang="ts">
import type { SolanaTransaction } from "@vue-solana/nuxt/kit";

const { connected, canSignTransaction } = useSolanaWallet();
const { signature, confirmation, status, loading, error, execute } =
  useSolanaSignAndSendTransaction();

const canSubmit = computed(() => connected.value && canSignTransaction.value && !loading.value);

async function submitTransaction(transaction: SolanaTransaction) {
  // Build the transaction message with @vue-solana/nuxt/kit and serialize it to wire bytes first.
  await execute(transaction, {
    confirm: true,
    confirmation: { commitment: "confirmed", timeoutMs: 120_000 },
  });
}
</script>

<template>
  <section>
    <button type="button" :disabled="!canSubmit" @click="submitTransaction">
      Send transaction
    </button>
    <p>Status: {{ status }}</p>
    <p v-if="signature">Submitted: {{ signature }}</p>
    <p v-if="confirmation">Confirmed at {{ confirmation.commitment }}</p>
    <p v-if="error">Unable to complete the transaction.</p>
  </section>
</template>
```

Status moves from `sending` to `sent` after RPC submission. When confirmation is enabled it then moves through `confirming` and ends at the reached commitment, such as `confirmed` or `finalized`. If confirmation times out after submission, `signature` remains available so the app can show an explorer link or poll signature status before retrying.

Client-sent transactions are different: `useSolanaSendTransaction()` and `useSolanaSendTransactions()` use the official RPC plan-sending executor. The executor waits for `confirmed` commitment before `execute()` resolves, so their `sent` status means the client-side send-and-confirm operation completed. They show no wallet popup; install a `payer` in a client-only Vue plugin. Do not try to configure a raw `payerSecretKey` in Nuxt public runtime config.

Wallet prompts must be triggered by user interaction after hydration. Do not call `execute()` during SSR, in server routes, or automatically on page load.

## Confirm An Existing Signature

Use `useSolanaTransactionConfirmation()` when you already have a signature and want reactive confirmation state.

```vue
<script setup lang="ts">
const signature = ref("PASTE_TRANSACTION_SIGNATURE");
const { confirmation, status, error, confirm } = useSolanaTransactionConfirmation({
  commitment: "confirmed",
  timeoutMs: 60_000,
});

async function confirmCurrentSignature() {
  await confirm(signature.value);
}
</script>

<template>
  <section>
    <button type="button" @click="confirmCurrentSignature">Confirm signature</button>
    <p>Status: {{ status }}</p>
    <p v-if="confirmation">Reached {{ confirmation.commitment }}</p>
    <p v-if="error">Unable to confirm the signature.</p>
  </section>
</template>
```

## Track Signature Status

Use `useSolanaSignatureStatus()` when you need ongoing status checks for a submitted signature. This is useful after a timeout because a transaction might still land after the UI stopped waiting.

```vue
<script setup lang="ts">
const signature = ref("PASTE_TRANSACTION_SIGNATURE");
const { status, loading, error, refresh, stopPolling } = useSolanaSignatureStatus(signature, {
  pollIntervalMs: 2_000,
});

onBeforeUnmount(() => {
  stopPolling();
});
</script>
```

For explorer links, use the configured cluster. Devnet links should include `?cluster=devnet`; both `mainnet` and the legacy `mainnet-beta` alias should omit the cluster query.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

## Example App

For a complete runnable Nuxt flow, see the [Nuxt example](/examples/nuxt).
