---
title: "@vue-solana/vue"
description: Vue plugin and composables for Solana applications.
ogSection: Packages
surroundOrder: 17
---

[`@vue-solana/vue`](https://www.npmjs.com/package/@vue-solana/vue) provides a Vue plugin and composables for Solana RPC access, balance reads, wallet state, and transaction helper state.

## Install

```sh
pnpm add @vue-solana/vue
```

The package is ESM only. Vite apps already bundle ESM and need no change; a CommonJS `require("@vue-solana/vue")` fails with `No "exports" main defined`, so make the importing module ESM, or stay on `@vue-solana/vue@^2`, which still ships a `.cjs` build. See [Upgrading v2 to v3](/guides/migration#upgrading-v2-to-v3).

Browser apps that create or serialize transactions can initialize the Buffer polyfill from `@vue-solana/vue/buffer-polyfill`.

## Plugin Setup

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

createApp(App)
  .use(
    createSolanaPlugin({
      cluster: "devnet",
      mobileWallet: {
        appIdentity: {
          name: "My Vue Solana App",
          uri: "https://example.com",
          icon: "favicon.ico",
        },
      },
    }),
  )
  .mount("#app");
```

Android Mobile Wallet Adapter registration is enabled by default on supported Android Chrome clients. Pass `mobileWallet` options to customize the MWA app identity, or pass `mobileWallet: false` to disable Android mobile wallet registration.

iOS browser wallet links are enabled by default on iOS browsers for Phantom, Solflare, and Backpack. Pass `iosWallet` options to customize app identity, redirect URL, chains, cluster, storage, or `autoHandleCallback`, or pass `iosWallet: false` to disable iOS wallet link discovery. By default the plugin inspects callback URLs during bootstrap refresh, lazy-loads the iOS handler, and clears callback params after consuming them; set `iosWallet: { autoHandleCallback: false }` when your app must read raw params first.

You can also pass a custom RPC endpoint:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    commitment: "confirmed",
  }),
);
```

Supported clusters are `mainnet` (legacy alias `mainnet-beta`), `devnet`, `testnet`, and `localnet`. Use `mainnet` for Solana mainnet; this is Solana's official mainnet cluster name.

### Plugin Options

| Option           | Type                           | Default            | Description                                                                                                                  |
| ---------------- | ------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `cluster`        | Solana cluster                 | `devnet`           | Cluster used when `endpoint` is omitted. `mainnet-beta` is accepted as a legacy alias for `mainnet`.                         |
| `endpoint`       | `string`                       | Cluster endpoint   | HTTP RPC endpoint.                                                                                                           |
| `wsEndpoint`     | `string`                       | Derived endpoint   | WebSocket RPC endpoint.                                                                                                      |
| `endpoints`      | `string[]`                     | `[]`               | Ordered HTTP RPC fallbacks tried after `endpoint`. Failover is HTTP-only.                                                    |
| `transport`      | `SolanaRpcTransportConfig`     | Disabled           | Opt-in HTTP retry/failover settings. Omit for the default single-attempt behavior.                                           |
| `commitment`     | Commitment                     | Kit default        | Default commitment for RPC calls.                                                                                            |
| `autoConnect`    | `boolean`                      | `false`            | Reconnect only a previously selected discovered wallet.                                                                      |
| `payer`          | `TransactionSigner`            | None               | Client fee payer and signer for client-sent transactions.                                                                    |
| `payerSecretKey` | `string`                       | None               | Base64 64-byte Ed25519 keypair, secret key first. Address derived at client creation; signing key imported on first use.     |
| `wallet`         | `SolanaWallet`                 | Disabled           | Custom wallet adapter.                                                                                                       |
| `mobileWallet`   | `MobileWalletOptions \| false` | Enabled on Android | Android Mobile Wallet Adapter options.                                                                                       |
| `iosWallet`      | `iOSWalletOptions \| false`    | Enabled on iOS     | iOS wallet universal-link options. Set `autoHandleCallback: false` to inspect callback params before Vue Solana clears them. |

`payer` and `payerSecretKey` are supported by direct Vue plugin/core clients. A client-sent transaction requires a `payer`. `payerSecretKey` derives its address at client creation from the unverified public half, so treat `payer.address` as unconfirmed until the first signature succeeds, and a mismatched keypair is rejected at the first signature rather than at creation. Signing imports the key through WebCrypto, which browsers expose only in a secure context (`https`, or `http` on `localhost`). Never put a raw secret or `payerSecretKey` in Nuxt public runtime config, and never ship a funded signing key to an end-user browser.

The default client created by `createSolanaPlugin()` uses the official `solanaRpc()` + `rpcAirdrop()` composition when no `commitment` is configured; `solanaRpc()` itself installs the planner, the plan-signing executor, and the plan-sending executor. A configured `commitment` builds the same stack explicitly so the commitment reaches the RPC layer. The old custom fallback sender is not used. The official sending executor waits for `confirmed` commitment before `execute()` resolves and sets `status` to `sent`.

### Client and Plugin Lifecycle

`createSolanaPlugin()` builds the Kit client once, during `install()`. Create the plugin at module scope and reuse the instance:

```ts
// solana.ts
import { createSolanaPlugin } from "@vue-solana/vue";

export const solana = createSolanaPlugin({ cluster: "devnet" });
```

Calling `createSolanaPlugin()` again builds a new client and context, discarding the existing wallet selection and RPC state. If your config is reactive — a cluster toggle, for example — memoize on the config so a new plugin (and client) is built only when the value actually changes, not on every render:

```ts
import { computed, ref } from "vue";

const cluster = ref<SolanaCluster>("devnet");
const plugin = computed(() => createSolanaPlugin({ cluster: cluster.value }));
```

Dispose of the plugin when you tear your app down. `createSolanaPlugin()` starts a Wallet Standard discovery subscription and a deferred bootstrap; `dispose()` stops both so they do not outlive the app:

```ts
export const solana = createSolanaPlugin({ cluster: "devnet" });
const app = createApp(App).use(solana);

app.unmount();
solana.dispose();
```

It is safe to call more than once and before `use()`. Nuxt apps need no code: the module's runtime plugin wires it to `vueApp.onUnmount()`.

A Kit client runs its `createClient().use(...)` plugins during construction. When one of those plugins is async, the client — and any context built from it — only activates after that promise resolves. Defer real RPC and wallet work to client lifecycle hooks or user actions after hydration rather than running it during setup or SSR.

## Composables

The root export remains supported. For composables, prefer direct subpath imports in new code so bundlers can avoid evaluating unrelated package entry code:

```ts
import { useRpc } from "@vue-solana/vue/useRpc";
import { useWallet } from "@vue-solana/vue/useWallet";
```

Direct package subpaths:

- `@vue-solana/vue/buffer-polyfill`
- `@vue-solana/vue/useAction`
- `@vue-solana/vue/useAirdrop`
- `@vue-solana/vue/useRequest`
- `@vue-solana/vue/useSubscription`
- `@vue-solana/vue/useTrackedData`
- `@vue-solana/vue/useSignIn`
- `@vue-solana/vue/useSelectedWalletAccount`
- `@vue-solana/vue/useSignTransactions`
- `@vue-solana/vue/useSignTransactionMessageWithSigners`
- `@vue-solana/vue/useSignAndSendTransactions`
- `@vue-solana/vue/useClientCapability`
- `@vue-solana/vue/useComputeBudget`
- `@vue-solana/vue/useSendPolicy`
- `@vue-solana/vue/usePayer`
- `@vue-solana/vue/useIdentity`
- `@vue-solana/vue/usePlanTransaction`
- `@vue-solana/vue/usePlanTransactions`
- `@vue-solana/vue/useSendTransaction`
- `@vue-solana/vue/useSendTransactions`
- `@vue-solana/vue/swr`
- `@vue-solana/vue/useSolana`
- `@vue-solana/vue/useSolanaClient`
- `@vue-solana/vue/useSolanaPay`
- `@vue-solana/vue/useSolanaPayConfirmation`
- `@vue-solana/vue/useSolanaQrCode`
- `@vue-solana/vue/useSolanaQrScanner`
- `@vue-solana/vue/useRpc`
- `@vue-solana/vue/useConnection`
- `@vue-solana/vue/useAccountInfo`
- `@vue-solana/vue/useBalance`
- `@vue-solana/vue/useProgramAccount`
- `@vue-solana/vue/useProgramAccounts`
- `@vue-solana/vue/useProgramEvents`
- `@vue-solana/vue/useProgramInstruction`
- `@vue-solana/vue/useWallet`
- `@vue-solana/vue/useWalletAccountMessageSigner`
- `@vue-solana/vue/useWalletAccountTransactionSendingSigner`
- `@vue-solana/vue/useWalletAccountTransactionSigner`
- `@vue-solana/vue/useWallets`
- `@vue-solana/vue/useTransaction`
- `@vue-solana/vue/useTransactionConfirmation`
- `@vue-solana/vue/useTransactionDiagnostics`
- `@vue-solana/vue/useTransactionHistory`
- `@vue-solana/vue/useSignatureStatus`
- `@vue-solana/vue/useSimulateTransaction`
- `@vue-solana/vue/useSignMessage`
- `@vue-solana/vue/useSignAndSendTransaction`
- `@vue-solana/vue/useTokenBalance`
- `@vue-solana/vue/useTokenAccounts`
- `@vue-solana/vue/useTokenPortfolio`
- `@vue-solana/vue/kit`

Use `@vue-solana/vue/buffer-polyfill` for browser transaction code that needs the Buffer polyfill. Import `installSolanaBufferPolyfill()` as a named import and call it; a bare side-effect import such as `import "@vue-solana/vue/buffer-polyfill"` installs nothing, because every `@vue-solana/*` package is marked `"sideEffects": false` and the subpath only exports the function. Use `@vue-solana/vue/kit` for the Kit API — it re-exports all of `@solana/kit`, so you never install that package yourself. Direct `@vue-solana/core/*` imports remain supported for lower-level core usage.

- `useSolana()`: returns the full injected Solana context.
- `useSolanaClient()`: returns the Kit `{ client, rpc }` from the context. Recommended for new code.
- `useRpc()`: returns cluster, endpoint, endpoints, connection status, latest blockhash, the injected Kit `client`, and `checkConnection()`.
- `useConnection()`: returns the injected Kit client (deprecated in favor of `useSolanaClient()`).
- `useAccountInfo(address, options?)`: loads normalized account data (executable, lamports, owner, space, data bytes), with optional `subscribe: true` live updates.
- `useProgramAccounts(programId, options?)`: loads accounts owned by a program id with optional filters and data slicing.
- `useWallet()`: returns active wallet refs, computed connection state, and wallet actions, including `retryAutoConnect()` for a delayed silent restore.
- `useWalletAccountMessageSigner(account)`: returns a Kit `MessageModifyingSigner` for a wallet account.
- `useWalletAccountTransactionSigner(account, chain)`: returns a Kit `TransactionModifyingSigner` for a wallet account.
- `useWalletAccountTransactionSendingSigner(account, chain)`: returns a Kit `TransactionSendingSigner` that signs and submits through the wallet.
- `useWallets()`: returns discovered browser extension wallets, Android Mobile Wallet Adapter wallets, supported iOS browser wallet entries, and wallet selection actions.
- `useBalance(address, commitment?)`: loads lamport balance for an address string.
- `useAirdrop()`: airdrops SOL into an account on test networks and local validators.
- `useTokenAccounts(owner, options?)`: loads all SPL token accounts for an owner, querying both Token and Token-2022 programs by default.
- `useTokenBalance(mint, owner)`: loads the SPL token balance and decimals for a mint/owner pair via the associated token account.
- `useTokenPortfolio(owner, options?)`: loads a reactive, read-only portfolio of an owner's classic SPL accounts with per-mint totals and optional slot-driven invalidation. `includeToken2022` switches to the opt-in Token-2022 helper via a dynamic import. Options accept refs/getters; `items`, `byMint`, and `totals` clear on failed refresh or owner change, and `slotStatus` / `slotError` expose the optional subscription state.
- `useTransaction(handler, options?)`: generic async transaction state helper with optional timeout settings.
- `useTransactionConfirmation(options?)`: confirms a submitted signature with reactive status and timeout/error state.
- `useTransactionDiagnostics(source, options?)`: joins reactive history, simulation, error, and fee-budget inputs into one pure diagnostic report without RPC calls.
- `useSignatureStatus(signature, options?)`: reads, polls, or subscribes to signature status updates.
- `useSignMessage()`: signs arbitrary authentication messages through the configured wallet when supported.
- `useSignAndSendTransaction()`: signs and sends a transaction through the configured wallet, with optional confirmation waiting.
- `useAction(handler)`: generic async action state machine with abort-on-redispatch; the foundation for the data composables.
- `useRequest(source, options?)`: one-shot async request that re-fires when its source changes, with stale-while-revalidate.
- `useSubscription(source, options?)`: live data from RPC subscriptions and other reactive stream sources.
- `useTrackedData(source, options?)`: RPC subscription seeded by a one-shot fetch, slot-deduplicated.
- `useSignIn()`: triggers a wallet's Sign In With Solana (SIWS) feature.
- `useSolanaPay()`: builds and parses Solana Pay transfer request URLs and tracks confirmation status by reference.
- `useSolanaPayConfirmation()`: polls payment status for a Solana Pay reference.
- `useSolanaQrCode()`: renders a Solana Pay URL as an SVG QR code.
- `useSolanaQrScanner(options?)`: scans Solana Pay QR codes through the camera and `BarcodeDetector`. Frames go to `BarcodeDetector` first, then to an optional custom `decoder` and the lazily loaded `jsqr` decoder; `useBuiltInDecoder: false` skips the `jsqr` fetch. `SolanaQrDecoder` describes the sync or async decoder signature, and a decoder that throws, rejects, or takes longer than two seconds counts as a miss.
- `useSelectedWalletAccount()`: reads the app-wide selected wallet account from `SelectedWalletAccountProvider` (or `provideSelectedWalletAccount()`).
- `useSignTransactions()`: signs multiple serialized transactions in one wallet request.
- `useSignAndSendTransactions()`: signs and sends multiple transactions in one wallet request.
- `useSignTransactionMessageWithSigners()`: signs a Kit transaction message with `extraSigners`, the connected wallet, and `client.payer` / `client.identity`; signs only and never sends.
- `useClientCapability(capability)`: asserts a capability is installed on the Kit client, failing fast with a clear error.
- `usePayer()` / `useIdentity()`: reactively track the fee payer / acting identity signer from the Kit client.
- `usePlanTransaction()` / `usePlanTransactions()`: plan transaction messages from instruction inputs without sending.
- `useSendTransaction()` / `useSendTransactions()`: use the official Kit planner and RPC plan-sending executor installed by `createSolanaClient()`; they plan, sign, submit, and wait for `confirmed` commitment with no wallet popup. Configure `payer`.

## Related Guides

- [RPC and Clusters](/guides/rpc-and-clusters): read connection state and configure endpoints.
- [Wallets](/guides/wallets): discover, select, connect, disconnect, and check wallet capabilities.
- [Account Reads](/guides/account-reads): read balances, account info, program accounts, and signature status.
- [Transactions](/guides/transactions): sign, send, confirm, and show transaction progress.
- [Message Signing](/guides/message-signing): sign off-chain authentication or ownership challenges.
- [Solana Pay](/guides/solana-pay): build payment requests with `useSolanaPay()` and render or scan QR codes.
- [E2E Testing](/guides/e2e-testing): mock RPC, RPC subscriptions, and wallets in Playwright tests.
- [Errors](/guides/errors): map composable `error` refs to safe UI messages.

## Read RPC State

```vue
<script setup lang="ts">
import { computed } from "vue";
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, status, error, latestBlockhash, checkConnection } = useRpc();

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

## Use The Kit Client

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { client, rpc } = useSolanaClient();
const slot = ref<bigint>();

async function checkSlot() {
  slot.value = await rpc.getSlot().send();
}

onMounted(checkSlot);
</script>

<template>
  <section>
    <p>Slot: {{ slot }}</p>
    <button type="button" @click="checkSlot">Check Slot</button>
  </section>
</template>
```

`useSolanaClient()` returns the same context as `useSolana()` but shapes it for Kit reads: `client` is the full `@solana/kit` client and `rpc` is its read API. RPC results are `bigint` and account data is `Uint8Array`. See [Kit Migration](/guides/migration).

The package root also exports the `SolanaClient` type and the `UseSolanaClientReturn`, `UseSolanaWalletReturn`, and `UseSignAndSendTransactionReturn` aliases. Use them to name a client handle or a composable return without importing `@vue-solana/core` or writing `ReturnType<typeof useSolanaClient>`; Nuxt apps can import the same types from `@vue-solana/nuxt`.

## Read Balance

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);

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
import { computed, ref } from "vue";
import { useTokenAccounts } from "@vue-solana/vue/useTokenAccounts";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { tokenAccounts, loading, error, refresh } = useTokenAccounts(owner);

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

`useTokenAccounts()` clears state without calling RPC when the owner is null. Pass `programId` in the options to limit results to a single token program.

## Read Token Balance

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useTokenBalance } from "@vue-solana/vue/useTokenBalance";

const mint = ref("PASTE_A_MINT_ADDRESS");
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, decimals, loading, error, refresh } = useTokenBalance(mint, owner);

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

`useTokenBalance()` returns `null` balance and decimals when the associated token account does not exist, without treating it as an error. Its `balance` and `decimals` are read-only computed refs derived from one read — read them, do not assign to them.

## Read Composable Semantics

`useBalance()`, `useAccountInfo()`, `useProgramAccounts()`, `useTokenAccounts()`, and `useTokenBalance()` share one state machine. Two of its rules surprise people coming from v2:

- **`refresh()` rejects on failure** instead of resolving, and resolves with `null` when an input is empty. `await refresh()` without a `try`/`catch` throws. Wiring it straight to `@click` is fine — Vue swallows the rejection — but hand-written callers must handle it. `useRequest()` is the exception and still resolves with the attempt result.
- **Data drops back to its empty value when a read fails.** The last successful balance does not linger beside a fresh `error`, because a stale value next to an error reads as current data when it is not. Branch on `error` to choose what to render.

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="balanceErrorMessage" />
  <p v-else-if="loading">Loading…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

An unparseable address reports `INVALID_ADDRESS` in `error` and never reaches the RPC. With `subscribe: true`, `useAccountInfo()` also keeps the account live via `accountNotifications` (requires RPC subscriptions/`wsEndpoint`) while keeping the same refresh/error semantics. See [Account Reads](/guides/account-reads#refresh-and-error-semantics).

## Error Handling

Composable `error` refs use `SolanaError | null` from `@vue-solana/core/errors`. Branch on `error.value.code` for user-facing UI and keep `error.value.cause` for debugging original wallet, RPC, address parsing, timeout, or storage failures.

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

watchEffect(() => {
  if (error.value?.cause) {
    console.debug("Original Solana error", error.value.cause);
  }
});
```

The injected context `error` ref behind `useSolana()` and `useRpc()` is shared with wallet boot work: mobile-wallet registration, persisted-wallet auto-connect, and iOS callback handling write `WALLET_FAILURE` (or `USER_REJECTED` when the wallet reports a rejection) there. The next `checkConnection()` or a successful `connect()` clears it. Those wallet paths log to `console.error` with a `[Vue Solana]` prefix in development only.

## Read Account Info

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useAccountInfo } from "@vue-solana/vue/useAccountInfo";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
});

const accountInfoErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load account data from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ accountInfo?.lamports ?? "Unknown" }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="accountInfoErrorMessage">{{ accountInfoErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useAccountInfo()` clears state without calling RPC when the address is null. Invalid address strings clear stale `accountInfo`, set `error`, and do not call `getAccountInfo()`.

Pass `subscribe: true` to seed from `getAccountInfo()` and keep `accountInfo` live via `accountNotifications`. `subscribe` defaults to `false` (one-shot, SSR-safe); live mode requires a client with RPC subscriptions (`wsEndpoint`) and stops automatically when the component scope is disposed. There is no `stopWatching()` API.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## Read Program Accounts

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useProgramAccounts } from "@vue-solana/vue/useProgramAccounts";

const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");
const { accounts, loading, error, refresh } = useProgramAccounts(programId, {
  commitment: "confirmed",
  filters: [{ dataSize: 165 }],
  dataSlice: { offset: 0, length: 32 },
});

const programAccountsErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana program id.";
    case "RPC_FAILURE":
      return "Unable to load program accounts from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Accounts: {{ accounts.length }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="programAccountsErrorMessage">{{ programAccountsErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useProgramAccounts()` clears state without calling RPC when the program id is null. Invalid program id strings clear stale `accounts`, set `error`, and do not call `getProgramAccounts()`.

> Warning: `useProgramAccounts()` can be expensive. Each refresh may scan a large program-owned account set, consume significant RPC credits, hit provider rate limits, or time out. Do not run broad scans from high-traffic UI paths. Use narrow filters, `dataSlice`, caching, indexing, pagination strategies, or dedicated RPC infrastructure for production reads.

## Wallet State

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets, selectedWallet, refreshWallets, selectWallet } = useWallets();
const { publicKey, connected, connecting, connect, disconnect } = useWallet();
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
    <p v-if="connecting">Connecting...</p>
    <button type="button" :disabled="!selectedWallet || connected || connecting" @click="connect">
      Connect
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Browser extension wallets are discovered through the Solana Wallet Standard. Android Mobile Wallet Adapter wallets are registered through `@solana-mobile/wallet-standard-mobile` and exposed through the same `useWallets()` list on supported Android Chrome clients. iOS Phantom, Solflare, and Backpack entries are exposed through wallet-specific universal links on iOS browsers. `refreshWallets()` only updates the discovered wallet list, and `selectWallet()` only configures the active wallet. `connected` remains false until `connect()` succeeds, even if the extension exposes previously authorized accounts after a page refresh. A successful `connect()` also disconnects every other discovered wallet through its `standard:disconnect` feature, so only one wallet stays authorized for the app.

Desktop native app wallet adapters are not implemented yet. Desktop native support requires wallet-specific protocol links or future native Wallet Standard registration.

Composables return inert SSR-safe state when no plugin context is available. Real RPC and wallet operations still require the plugin-provided client context.

## Message Signing

```ts
import { useSignMessage } from "@vue-solana/vue/useSignMessage";
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage } = useWallet();
const { signature, status, error, execute } = useSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Sign in to example.com"));
}
```

Message signing is for wallet ownership or authentication challenges. It is not transaction signing and does not authorize on-chain state changes. Wallets that do not expose message signing report `canSignMessage` as false and `execute()` rejects with an unsupported-wallet error.

## Sign In With Solana

```ts
import { useSignIn } from "@vue-solana/vue/useSignIn";

const { signInResult, status, loading, error, signIn } = useSignIn();

async function handleSignIn() {
  const { account, signedMessage, signature } = await signIn({
    statement: "Sign in to My App",
    // Generate the nonce server-side and verify it on the server.
    nonce: await fetchNonceFromBackend(),
  });

  // Send { account.address, signature, signedMessage } to your backend for
  // verification before creating a session.
}
```

The wallet must support the SIWS feature (`canSignIn` is false otherwise, and `signIn()` rejects with a `WALLET_FEATURE_UNSUPPORTED` error). The sign-in uses the wallet's currently selected account; if no wallet is connected, `signIn()` rejects with a `WALLET_NOT_CONNECTED` error — connect first, the composable does not do it for you.

### Verifying the signature on your server

The wallet returns a signature over `signedMessage` — the SIWS message the user consented to. Trusting the result without verification would let a malicious client forge an identity, so verify server-side before issuing a session:

1. **Check the message**: decode `signedMessage` and confirm the domain matches your origin, the `uri` is yours, the `nonce` matches the one your server issued for this session, and the statement/resources match what you expect.
2. **Verify the signature**: the signature is an Ed25519 signature of the SIWS message bytes. Verify it with `tweetnacl` (`nacl.sign.detached.verify(signedMessage, signature, account.publicKey)`) or any Ed25519 library, against the account's `publicKey` from the sign-in result.
3. **Bind the session**: only after the message checks and the signature verifies should you create the session — keyed to `account.address`.

The server must re-derive the expected message from the nonce it issued (or validate every field of the received message) so expired or replayed nonces are rejected.

Before either `signMessage()` or `signIn()` resolves, the adapter also checks the returned signature against the account's `publicKey` where Ed25519 (WebCrypto) is available, rejecting with `INVALID_SIGNATURE` on a mismatch. That is a best-effort client-side guard against a misbehaving wallet — it is skipped where Ed25519 is unavailable, so the server-side check above is what actually authenticates the user.

## Data Fetching Composables

`useRequest`, `useSubscription`, and `useTrackedData` are the SWR-style data layer, built on the Kit reactive-store primitives:

```ts
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import { useTrackedData } from "@vue-solana/vue/useTrackedData";
import { address } from "@vue-solana/vue/kit";

const { rpc, rpcSubscriptions } = useSolanaClient().client;
const someAddress = address("...");

const { data, status, refresh } = useTrackedData({
  rpcRequest: rpc.getBalance(someAddress),
  rpcValueMapper: (lamports) => lamports,
  rpcSubscriptionRequest: rpcSubscriptions.accountNotifications(someAddress),
  rpcSubscriptionValueMapper: ({ lamports }) => lamports,
});

// data.value is a SolanaRpcResponse envelope: data.value.value and
// data.value.context.slot.
```

- `useRequest` re-fires when a ref/computed source changes identity; passing `null` disables it (status `disabled`).
- `useSubscription` keeps the stale value while reconnecting; `reconnect()` re-opens the stream.
- `useTrackedData` slot-deduplicates the fetch and subscription so out-of-order arrivals cannot regress the value.

The `rpcValueMapper` and `rpcSubscriptionValueMapper` callbacks receive the **unwrapped** response value (`value.lamports` for a balance), while the returned `data` ref keeps the full `SolanaRpcResponse` envelope so you can read `data.value?.context.slot`.

### One-Shot Requests With `useRequest`

`useRequest` is the general-purpose SWR request. It accepts a request function, a Kit request object (anything with `send()`), or a `ref`/`computed` of either, or `null` to disable:

```ts
import { computed } from "vue";
import { useRequest } from "@vue-solana/vue/useRequest";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpc } = useSolanaClient();
const someAddress = ref("...");

const { data, error, status, refresh } = useRequest(
  computed(() => (someAddress.value ? rpc.getBalance(someAddress.value) : null)),
  {
    // Optional per-attempt cancellation composed with the internal signal.
    getAbortSignal: () => AbortSignal.timeout(5_000),
  },
);

// data.value is the raw response value; status is
// "fetching" | "success" | "error" | "disabled".
```

While a revalidation runs, the previous `data` and `error` stay populated, so the UI keeps rendering. `refresh()` re-fires manually and resolves with the attempt result.

### Streams With `useSubscription`

`useSubscription` consumes any Kit reactive stream source (duck-typed on `reactiveStore()`), tears the connection down on unmount, and supports manual reconnection with stale-while-revalidate:

```ts
import { useSubscription } from "@vue-solana/vue/useSubscription";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpcSubscriptions } = useSolanaClient().client;

const { data, error, status, reconnect } = useSubscription(
  computed(() => (someAddress.value ? rpcSubscriptions.slotNotifications() : null)),
  { onError: (cause) => console.error(cause) },
);

// Status is "loading" | "loaded" | "error" | "disabled".
// reconnect() re-opens the stream while data keeps the last known value.
```

Errors preserve the last known `data`; a `null` source disables the subscription and clears state.

### Cache Keying Across Mounts

```ts
import {
  useRequestSwr,
  useSubscriptionSwr,
  useTrackedDataSwr,
  clearSwrCache,
} from "@vue-solana/vue/swr";

const balance = useRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

Components mounted with the same key seed from the last-known value while their own request revalidates. There is no `useAction` adapter — actions are mutations, not cacheable reads; use the mutation API of your data layer (or `useAction` itself).

Cache behavior details:

- Keys are namespaced per adapter (`request:`, `subscription:`, `tracked:`), so the same key is safe across adapters.
- A `null`/`undefined` source disables the composable and **clears** the cached entry for that key — including when a component mounts with its source already disabled.
- `useTrackedDataSwr` caches the full `SolanaRpcResponse` envelope, so remounting components restore both the value and its slot context.
- The cache is a module-level `Map`. On the server, namespace keys per request or call `clearSwrCache()` between requests to avoid cross-request leakage.
- `deleteSwrKey(key)` evicts one entry by its **full** cache key, including the adapter prefix (`deleteSwrKey("request:balance")`, not `"balance"`). Use it when a single stale value must go; `clearSwrCache()` still empties everything.
- The cache holds at most 1024 entries and evicts the oldest write first. Re-writing an existing key (a remount or a revalidated result) refreshes its position, so actively used keys are not evicted while idle ones are.

For a runnable demonstration of all five composables (including SWR remount behavior) against devnet, see the Live Data Panels in the [Vue Vite example](/examples/vue-vite).

## Transaction State

```ts
import { useSignAndSendTransaction } from "@vue-solana/vue/useSignAndSendTransaction";

const { signature, confirmation, status, loading, error, execute } = useSignAndSendTransaction();

await execute(transaction, {
  confirm: true,
  confirmation: { commitment: "confirmed" },
  skipPreflight: false,
});
```

The current wallet must be connected and support either `signAndSendTransaction` or `signTransaction`. Android Mobile Wallet Adapter wallets prefer `signTransaction` plus app-side RPC submission when available. This avoids a mobile handoff edge case where the wallet sends successfully but the browser page does not receive the wallet adapter's returned signature.

Without `confirm: true`, `execute()` returns after submission and sets `status` to `sent`. With confirmation enabled, status moves through `sending`, `confirming`, and then `processed`, `confirmed`, or `finalized` to match the requested commitment. If confirmation times out or fails, the submitted `signature` remains available so the app can link to an explorer.

`useSignAndSendTransaction()` also clears `loading` if a wallet adapter never returns a result. In that stale case, `error` is set and the chain status may be unknown, so check the connected wallet or an explorer before retrying.

### Wallet Request Inputs and Returns

Wallet signing flows accept transaction input as raw `Uint8Array` wire bytes that conform to the Solana transaction schema. Build them with the Kit helpers from `@vue-solana/vue/kit` (or decode them from a base64/base58 RPC response); base64 strings, transaction objects, and instruction lists are not accepted here.

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` takes the raw message bytes to sign. Every wallet send request also accepts the Kit `SendTransactionOptions`:

| Option                | Description                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `skipPreflight`       | Skip preflight simulation before sending.                                                                     |
| `maxRetries`          | RPC node retry count (`bigint`).                                                                              |
| `minContextSlot`      | Slot at which any blockhash or nonce in the transaction is known to exist; sending before it can be rejected. |
| `preflightCommitment` | Commitment used for preflight simulation.                                                                     |

Return shapes:

- `useSignMessage().execute(bytes)` resolves to `{ signedMessage, signature }`, both `Uint8Array`.
- `useSignTransactions().execute(transactions)` resolves to the signed `Uint8Array[]` (also exposed as `signedTransactions`); pass a single-element array for one transaction.
- `useSignAndSendTransaction().execute(transaction)` resolves to the submitted `signature` string; with `confirm: true` it also fills `confirmation`.
- `useSignAndSendTransactions().execute(transactions)` resolves to a `string[]` of signatures (also exposed as `signatures`).

A wallet may modify the message or transaction before signing — for example to add its own instruction or change the fee payer — and the Wallet Standard explicitly allows it. Re-read the returned `signedMessage` or signed transaction bytes instead of assuming they match your input byte-for-byte.

### Client-Sent Transactions

`useSendTransaction()` and `useSendTransactions()` use the client's transaction-sending capability instead of the connected wallet. `createSolanaClient()` and `createSolanaPlugin()` install the official `solanaRpc()` stack by default, and `solanaRpc()` installs the planner and the plan-signing and plan-sending executors itself, so these composables do not require a custom fallback or a second manual plugin installation.

The executor reads a fresh blockhash, estimates or respects resource limits, performs preflight simulation unless configured otherwise, signs with the client signers, submits over RPC, and waits for `confirmed` commitment. `status` changes from `sending` to `sent` only after that send-and-confirm operation completes. A single result exposes `data.context.signature`; a batch result contains the plan result tree. There is no wallet popup, so use this path only when the client owns an appropriate signer.

Configure a `payer` directly in a Vue/core client with `payer` or `payerSecretKey`; a client with no payer cannot plan or send. A server or relayer should own funded production keys. Do not put a raw secret or `payerSecretKey` in Nuxt public runtime config, and do not ship a funded keypair to an end-user browser.

The wallet composables remain separate: `useSignAndSendTransaction()` can return after RPC submission, or wait for a selected commitment when `confirm: true` is passed. Client-sent transactions always use the official executor's `confirmed` send-and-confirm behavior.

## Simulate A Transaction

`useSimulateTransaction()` previews raw wire transaction bytes without submitting them or requiring a `payer`. It calls the core `simulateTransaction()` helper and exposes normalized `err`, logs, fees, lamport and token balance changes, loaded addresses, and return data as `data`. A non-null `err` is a failed simulation returned as data; only invalid input, a missing RPC method, or a transport failure rejects.

```vue
<script setup lang="ts">
import { useSimulateTransaction } from "@vue-solana/vue/useSimulateTransaction";

const { data, status, loading, error, execute, reset } = useSimulateTransaction();

async function preview() {
  await execute(transaction, { replaceRecentBlockhash: true });
  console.log(data.value?.err, data.value?.logs, data.value?.balanceChanges);
}
</script>
```

`status` moves through `idle`, `simulating`, `simulated`, and `error`; starting a new preview aborts the previous one. In Nuxt the auto-imported alias is `useSolanaSimulateTransaction()`.

## Compute Budget Policy

`useComputeBudget(messageSource, policySource?, options?)` resolves a local fee policy against a reactive Kit transaction message. It accepts simulation output through `options.simulationResult`; without it, the client's `rpc.simulateTransaction` is used for a Kit resource-limit estimate. It never signs or sends.

```vue
<script setup lang="ts">
import { useComputeBudget } from "@vue-solana/vue/useComputeBudget";

const { budget, message, status, loading, error, apply, refresh, reset } = useComputeBudget(
  messageRef,
  { mode: "standard", maxLamports: 6_000n },
  { simulationResult: simulationResultRef },
);

await apply();
</script>
```

`status` moves through `idle`, `computing`, `computed`, and `error`. Reactive message, policy, and simulation changes supersede in-flight work, and scope disposal aborts an active estimation. `budget` includes `computeUnitLimit`, `computeUnitPriceMicroLamports`, `priorityFeeLamports`, `baseFeeLamports`, `estimatedFeeLamports`, `capped`, and `cappedBy`. These are local estimates, not network guarantees. `useFeePolicy()` is an alias, and the Nuxt auto-import is `useSolanaComputeBudget()`.

## Send Policy

`useSendPolicy(messageSource, policySource?, options?)` resolves an advisory send-time decision without signing, sending, resubmitting, or polling confirmation. It applies the local fee policy (or skips it with `fee: null`), classifies blockhash freshness from a caller-supplied `currentBlockHeight`, and reports a confirmation intent.

```vue
<script setup lang="ts">
import { useSendPolicy } from "@vue-solana/vue/useSendPolicy";

const { message, budget, lifetime, confirmation, notes, status, apply } = useSendPolicy(
  messageRef,
  { fee: { mode: "standard" }, confirmation: "confirmed" },
  { simulationResult: simulationResultRef, currentBlockHeight: currentBlockHeightRef },
);
</script>
```

`status` moves through `idle`, `resolving`, `resolved`, and `error`. `lifetime.status` is `fresh`, `stale`, or `unknown`; without `currentBlockHeight` it is `unknown`. `notes` explains defaults and caveats, including that Kit's executor may replace the blockhash during submission and that `confirmation` is guidance for `useTransactionConfirmation()`. In Nuxt the auto-imported alias is `useSolanaSendPolicy()`.

## Transaction History

`useTransactionHistory(addressSource, options?)` lists signature metadata for a reactive address without fetching transaction bodies. It exposes `data`, convenience aliases `items` and `hasMore`, `status`, `loading`, `loadingMore`, `error`, `refresh()`, `loadMore()`, and `reset()`. `refresh()` replaces the first page and supersedes in-flight work; `loadMore()` appends the next older page using `nextBefore`. No connected wallet or `payer` is required.

```vue
<script setup lang="ts">
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";

const { data, items, hasMore, loading, loadingMore, error, refresh, loadMore } =
  useTransactionHistory(walletAddress);
</script>
```

`status` moves through `idle`, `loading`, `loaded`, and `error`. Changing the address source or the effective `limit`, `commitment`, or `until` option starts a fresh first page; scope disposal aborts in-flight requests. In Nuxt the auto-imported alias is `useSolanaTransactionHistory()`.

## Batch Transactions

```ts
import { useSignTransactions } from "@vue-solana/vue/useSignTransactions";
import { useSignAndSendTransactions } from "@vue-solana/vue/useSignAndSendTransactions";

const { signedTransactions, execute: signMany } = useSignTransactions();
const { signatures, execute: signAndSendMany } = useSignAndSendTransactions();

// One wallet request for N transactions.
const signed = await signMany([transactionA, transactionB]);

// One wallet request for N signatures.
const sent = await signAndSendMany([transactionA, transactionB], { minContextSlot });
```

Both prefer the wallet's batch capability. `useSignTransactions` falls back to the legacy batch `signAllTransactions` feature; `useSignAndSendTransactions` falls back to sending the singular request in sequence. Batch signing is all-or-nothing (a rejection signs nothing), but the sign-and-send fallback can leave earlier transactions submitted. When that happens it rejects with a `PartialSignAndSendError` whose `signatures` lists the transactions already sent, so a retry can skip them:

```ts
import { PartialSignAndSendError } from "@vue-solana/vue/useSignAndSendTransactions";

try {
  await signAndSendMany([transactionA, transactionB]);
} catch (error) {
  if (error instanceof PartialSignAndSendError) {
    // error.signatures: the ones that already landed — resend only the rest.
  }
}
```

## Selected Wallet Account

For app-wide selected-account state with persistence and filtering, mount the provider once near the root and read it anywhere:

```vue
<script setup lang="ts">
import { SelectedWalletAccountProvider } from "@vue-solana/vue/useSelectedWalletAccount";
</script>

<template>
  <SelectedWalletAccountProvider :filter-wallet="filter">
    <RouterView />
  </SelectedWalletAccountProvider>
</template>
```

```ts
import { useSelectedWalletAccount } from "@vue-solana/vue/useSelectedWalletAccount";

const [selectedAccount, setSelectedAccount, filteredWallets] = useSelectedWalletAccount();
```

The selection persists as `${walletName}:${accountAddress}` in `localStorage` by default (pass `stateSync` to customize or `null` to disable) and is restored on the next visit when the wallet and account are available. `filterWallet` restricts which wallet accounts are offered. In Nuxt, the module's runtime plugin installs this context automatically.

## Wallet Account Signers

Expose a wallet account as the Kit signer interfaces so you can pass it anywhere Kit expects a signer instead of hand-rolling a wallet wrapper. The three composables accept either the account object from `useWallets()` / `useSelectedWalletAccount()` or its address, optionally inside a ref or getter, so one signer created in `setup()` can follow the selected account:

```ts
import { useSelectedWalletAccount } from "@vue-solana/vue/useSelectedWalletAccount";
import { useWalletAccountMessageSigner } from "@vue-solana/vue/useWalletAccountMessageSigner";
import { useWalletAccountTransactionSigner } from "@vue-solana/vue/useWalletAccountTransactionSigner";
import { useWalletAccountTransactionSendingSigner } from "@vue-solana/vue/useWalletAccountTransactionSendingSigner";

const [selectedAccount] = useSelectedWalletAccount();

const messageSigner = useWalletAccountMessageSigner(selectedAccount);
const transactionSigner = useWalletAccountTransactionSigner(selectedAccount, "solana:devnet");
const sendingSigner = useWalletAccountTransactionSendingSigner(selectedAccount, "solana:devnet");
```

- `useWalletAccountMessageSigner(account)` returns a Kit `MessageModifyingSigner` (`modifyAndSignMessages`). The modifying interface is deliberate because a wallet may rewrite the message before signing (for example to add its own authentication envelope).
- `useWalletAccountTransactionSigner(account, chain)` returns a Kit `TransactionModifyingSigner` (`modifyAndSignTransactions`) for cases where your app submits the signed bytes through its own RPC. It signs one wire transaction per request and keeps the lifetime constraint the caller attached, or derives a fresh one from the signed message when the wallet rewrote the message bytes.
- `useWalletAccountTransactionSendingSigner(account, chain)` returns a Kit `TransactionSendingSigner` (`signAndSendTransactions`) for flows where the wallet signs and submits the transaction itself and the signer resolves signature bytes. For one transaction it prefers the singular `signAndSendTransaction` request when available; otherwise it uses the batch request, or falls back to one singular request per transaction in sequence. A fallback that fails partway rejects with `PartialSignAndSendError` carrying the signatures that already landed, and each send request times out after 120 seconds with `TRANSACTION_TIMEOUT`.

The account is resolved at call time. Signing goes through the connected wallet, so no wallet throws `NO_WALLET_SELECTED`, a disconnected wallet throws `WALLET_NOT_CONNECTED`, and a different connected account throws `INVALID_INPUT`. An empty ref (nothing selected yet) also makes `address` and signing throw `INVALID_INPUT`. The message and transaction-modifying signers reject batches with `WALLET_FEATURE_UNSUPPORTED` rather than opening one wallet prompt per item.

`chain` must be a Solana chain identifier (`solana:mainnet`, `solana:devnet`, …). It is validated at creation and not forwarded with the request, because the adapter already selected a chain when the wallet was adapted. When the account is passed as an object that declares `chains`, the signer also rejects a chain the account does not support.

## Multi-Signer Message Signing

`useSignTransactionMessageWithSigners()` signs a Kit `TransactionMessage` with signers from multiple sources and never submits it. In Nuxt it is auto-imported as `useSolanaSignTransactionMessageWithSigners()`.

```ts
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { address, createNoopSigner } from "@vue-solana/vue/kit";

const { signedTransaction, status, loading, error, sign, reset } =
  useSignTransactionMessageWithSigners();

const coSigner = createNoopSigner(address("Vote111111111111111111111111111111111111111"));

// `message` is a Kit TransactionMessage; coSigner's signature slot stays null.
const partiallySigned = await sign(message, [coSigner]);
```

- `sign(message, extraSigners?, options?)` resolves to the signed Kit `Transaction` and stores it in `signedTransaction`. `status` is `"idle"`, `"signing"`, `"signed"`, or `"error"`, and `loading` is a computed boolean. Calling `sign()` again aborts the prior `AbortSignal` and supersedes its state updates; `reset()` aborts in-flight signing and resets `signedTransaction`, `status`, and `error`, while scope disposal aborts in-flight signing and clears `signedTransaction` without writing `status` or `error`. You can also pass `options.abortSignal` to cancel an individual call.
- Per required signature address, a signer already attached to that account meta or fee payer wins, then `extraSigners`, then the connected wallet (bridged by `resolveWalletTransactionSigner()` as a `TransactionModifyingSigner`), then `client.payer` / `client.identity`. Signing runs in two phases so wallet or modifier rewrites never invalidate co-signer signatures: non-wallet modifying signers run first, then the wallet bridge runs last (only if its address is still required) and keeps any `messageBytes` rewrites paired with its signature, and partial signers then run concurrently over the final message bytes. Sending-only signers (`signAndSendTransactions` only) are filtered out and never invoked; a selected wallet that is disconnected or cannot `signTransaction()` is never prompted eagerly and only consulted when an uncovered required signature needs it. Pool signers are attached with `addSignersToTransactionMessage()`; a missing fee payer falls back to the first client signer, wallet signer, or `pool` entry.
- `createNoopSigner(address)` from `/kit` is a placeholder for an external co-signer: its slot stays `null` so partial signing succeeds and the transaction still encodes with `getTransactionEncoder()`. Non-noop partial signers must return a non-zero 64-byte signature for their own address; extra dictionary keys are stripped and `signatures` is rebuilt with exactly the final required signer addresses in message order, so encoding and decoding never shift slots. A non-noop slot that remains unsigned or zero fails with `INVALID_INPUT`. This composable never calls `client.rpc.sendTransaction` or `wallet.signAndSendTransaction`; merge external signatures, check `assertIsFullySignedTransaction()`, and submit explicitly yourself.
- A cancelled call — superseded by a newer `sign()`, `reset()`, scope disposal, or `options.abortSignal` — never writes `error` or `"error"` status and rejects with the abort reason (`signal.reason`, an `AbortError` by default), even if a wallet prompt settles later. Error codes: `INVALID_INPUT` for a malformed message, invalid `extraSigners`, no fee payer and no fallback signer, an account switch, a partial signer omitting its own signature, an invalid modifying-signer result, uncovered required addresses while an unrelated wallet is selected, or unexpected non-wallet signer failures (`USER_REJECTED` errors still map to `USER_REJECTED`); `NO_WALLET_SELECTED` when `wallet` is `null` and required signatures remain uncovered (so `extraSigners` or `client.payer` / `client.identity` alone can sign); `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` when an uncovered required signature needs the selected wallet and it is disconnected or cannot `signTransaction()`; and `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` from the wallet bridge.

Outside Vue, `resolveWalletTransactionSigner(wallet)` from `@vue-solana/core/wallet` (also on `@vue-solana/core`) wraps a connected `SolanaWallet` into a Kit `TransactionModifyingSigner` (`modifyAndSignTransactions`) for `wallet.publicKey` backed by `wallet.signTransaction()`, preserving wallet `messageBytes` rewrites with their matching signature.

## Client Capabilities and Planning

```ts
import { usePayer, useIdentity } from "@vue-solana/vue/usePayer";
import { usePlanTransaction } from "@vue-solana/vue/usePlanTransaction";

// Reactive signers from the Kit client (requires a signer plugin).
const payer = usePayer();
const identity = useIdentity();

// Plan transaction messages from instructions without sending.
const { transactionMessage, execute } = usePlanTransaction();
const message = await execute(instructions);
```

`useClientCapability("payer")` asserts a capability is installed on the client and throws a descriptive error (naming the hook and how to install it) during setup when it is missing. The error is a `MissingClientCapabilityError` — a `SolanaError` subclass whose `code` is `MISSING_CLIENT_CAPABILITY` — so `isSolanaError()` narrows it like any other package error. The default Vue client already gets the planner and the plan-signing and plan-sending executors from `solanaRpc()`; a client built by hand (for example with `createClient()` plus only `rpcTransactionPlanner()`) must install `rpcTransactionPlanSendingExecutor()` and a signer plugin itself. The same code surfaces from `usePlanTransaction()` / `useSendTransaction()` when the capability disappears after setup.

## Confirm an Existing Signature

Use `useTransactionConfirmation()` when your app already has a submitted signature and wants to wait for a specific commitment separately from signing and sending:

```ts
import { useTransactionConfirmation } from "@vue-solana/vue/useTransactionConfirmation";

const { signature, confirmation, status, loading, error, confirm, reset } =
  useTransactionConfirmation({ commitment: "confirmed", timeoutMs: 60_000 });

await confirm("PASTE_SUBMITTED_SIGNATURE", { commitment: "finalized" });
```

The composable preserves the submitted `signature` when confirmation times out or the RPC call fails, so apps can still show an explorer link while surfacing `error` to the user. Options pass through to `confirmTransactionSignature()`: `commitment`, `minContextSlot`, `timeoutMs`, `pollIntervalMs`, `abortSignal`, and `searchTransactionHistory`. `commitment` is the target confirmation level to wait for; `minContextSlot` is passed through to `getSignatureStatuses` reads. A failed transaction surfaces `TRANSACTION_FAILED`, a signature that never appears surfaces `TRANSACTION_NOT_FOUND`, and an exhausted wait surfaces `TRANSACTION_TIMEOUT`. Because this composable's `error` ref is always a `SolanaError`, aborting a confirmation normalizes the abort reason to `RPC_FAILURE` with the original reason on `error.cause`; call `confirmTransactionSignature()` directly when you need the raw abort reason.

## Track Signature Status

```ts
import { useSignatureStatus } from "@vue-solana/vue/useSignatureStatus";

const { status, loading, error, refresh, stopPolling } = useSignatureStatus(
  "PASTE_SUBMITTED_SIGNATURE",
  {
    commitment: "confirmed",
    minContextSlot: 123n,
    pollIntervalMs: 5_000,
    searchTransactionHistory: true,
  },
);
```

`useSignatureStatus()` forwards optional `commitment` and `minContextSlot` read options to `getSignatureStatuses()`. When omitted, the client's configured/default RPC commitment is used. For a separate wait-until-confirmed flow (and commitment as a target level), use `useTransactionConfirmation()`.

Polling uses `getSignatureStatuses()` on a chained `setTimeout`, so a slow RPC delays the next tick but never overlaps itself. Calling `stopPolling()` clears the current timer and prevents further automatic ticks — until the watched signature changes, which restarts polling for the new signature. Invalid signatures clear stale `status`, set `error`, and do not call RPC or start polling. Invalid `pollIntervalMs` values less than or equal to `0` set an `INVALID_INPUT` `SolanaError` (the same code core uses for malformed options) and do not start polling.

## Example App

For a complete runnable Vue and Vite flow, see the [Vue Vite example](/examples/vue-vite).
