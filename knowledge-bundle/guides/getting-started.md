---
type: Guide
title: Getting Started
description: Install, configure, and test the Vue Solana packages with RPC reads, wallet connection, and devnet transfers.
tags:
  - getting-started
  - install
  - setup
  - devnet
  - testing
resource: https://solana.com/docs
timestamp: 2025-07-17T00:00:00Z
---

# Getting Started

This guide covers installing the Vue Solana packages, configuring Vue or Nuxt, testing RPC reads, connecting supported wallets, and sending a transaction. The examples use devnet by default for safe testing.

More references:

- [Solana Concepts For Vue Developers](../concepts/solana-for-vue-developers.md)
- [API Reference](../packages/index.md)
- [Wallet Support](./wallets.md)
- [Troubleshooting](./troubleshooting.md)

Official Solana references:

- [Solana Documentation](https://solana.com/docs)
- [Solana RPC Methods](https://solana.com/docs/rpc)
- [Solana Clusters](https://solana.com/docs/references/clusters)

## Before You Start

Use `@vue-solana/core` directly if you need framework-agnostic Solana helpers such as `createSolanaContext()`, `createSolanaClient()`, `parseAddress()`, and token-account reads without Vue/Nuxt integration. Use `@vue-solana/vue` or `@vue-solana/nuxt` when you want framework integration. Build transaction messages with the Kit helpers from `@vue-solana/vue/kit` (`@vue-solana/nuxt/kit` in Nuxt) or `@vue-solana/core/kit`.

Supported clusters:

- `mainnet`: Solana's production cluster. This is Solana's official mainnet cluster name.
- `devnet`: best default for app development.
- `testnet`: validator and protocol testing network.
- `localnet`: local validator.

Use `devnet` while learning and testing. Use `mainnet` only when you are ready to interact with real SOL.

Current wallet support:

- Browser extension wallets through Solana Wallet Standard packages.
- Android native mobile wallets through `@solana-mobile/wallet-standard-mobile` on Android Chrome and Chrome PWAs.
- iOS browser wallets for Phantom, Solflare, and Backpack through wallet-specific universal links.
- Manual/custom wallet objects that implement `SolanaWallet`.

Planned but not supported yet:

- Desktop native app wallets through wallet-specific protocol links or future native Wallet Standard registration.
- A built-in wallet modal. Build your own wallet selection UI with `useWallets()`.

Install the package for your framework:

```sh
pnpm add @vue-solana/vue
```

Since v3.0.0 every `@vue-solana/*` package is ESM only: the `require` export condition and the top-level `main` field were removed. Vite and Nuxt apps already bundle ESM and need no change; a CommonJS `require("@vue-solana/vue")` fails with `No "exports" main defined`. Make the importing module ESM (`"type": "module"` or a `.mjs` file), or pin `@vue-solana/*` to `^2`, which still ships a `.cjs` build.

For local development, use workspace linking instead:

```sh
pnpm add '@vue-solana/vue@workspace:*'
```

That only works inside this monorepo or another pnpm workspace that includes these packages.

For an external example app before publishing, use one of these:

```sh
pnpm add ../path-to/vue-solana/packages/vue
```

For Nuxt:

```sh
npx nuxt module add @vue-solana/nuxt
```

This installs the package and adds `@vue-solana/nuxt` to the `modules` array in `nuxt.config.ts`.

Again, for local development, use workspace linking instead:

```sh
pnpm add '@vue-solana/nuxt@workspace:*'
```

That only works inside this monorepo or another pnpm workspace that includes these packages.

For an external example app before publishing, use one of these:

```sh
pnpm add ../path-to/vue-solana/packages/nuxt
```

## v2 Note

`@vue-solana/*@^2` is Kit-only. `@solana/web3-compat` was removed from every package, the context no longer carries `connection`, and the `web3` subpaths were deleted. All composables are Kit-first and `SolanaWallet.publicKey` is a base58 `Address` string. The v1 shims for the broken `@solana/web3-compat` metadata are gone; the only remaining package-owned shim covers the browser `buffer/` subpath used by the Buffer polyfill.

If you are migrating an app from v1, see [Kit Migration](../guides/kit-migration.md) for the full before/after map.

## Vue

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";

createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

For Vue composables, prefer direct subpath imports in new code:

```ts
import { useRpc } from "@vue-solana/vue/useRpc";
import { useBalance } from "@vue-solana/vue/useBalance";
```

## Nuxt

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

The Nuxt module installs the runtime plugin on the client only and auto-imports composables from direct `@vue-solana/vue/*` subpaths. Composables are safe to call during SSR, but real RPC and wallet operations should run after hydration, such as from `onMounted()` or user actions.

Direct core/Vue clients accept `payer` and `payerSecretKey` for client-sent transactions. Nuxt `ModuleOptions` intentionally omits both, and public runtime config must never contain a raw secret or funded keypair. Install a client-owned `payer` in a client-only plugin with `clientPlugin: false`; a client-sent transaction always needs one. The default client uses the official `solanaRpc()` stack, which installs the transaction planner and the plan-signing and plan-sending executors itself.

## Hosted RPC Endpoints

The built-in devnet endpoint is enough for a first read. For an example you plan to keep, or for an app that uses WebSocket subscriptions, create a free keyed endpoint with [Chainstack or Alchemy](../concepts/clusters.md#hosted-rpc-providers) and pass its HTTP URL as `endpoint`:

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint` is optional. Vue Solana converts `https` to `wss` automatically, so the WebSocket URL is derived from the HTTP URL above. Pass `wsEndpoint` explicitly only when the provider uses a different host or port.

In Nuxt, keep a server-only key in private runtime config and read it with `useServerSolanaClient()`. Never put a raw key in `runtimeConfig.public.solana`; public config is bundled into the browser. In a pure client app the endpoint string is visible by design, so use the provider's domain/IP allowlist and keep the key out of source control.

Free tiers are for learning and low traffic. Before relying on `useProgramAccounts()`, `useTokenAccounts()`, or historical lookups, check the provider's method availability: the same method can be included on devnet and restricted on mainnet, or require an archive plan.

## Manual Dev Testing

This guide tests the current libraries against Solana devnet. Devnet uses test SOL with no real value.

### 1. Install Workspace Dependencies

From the repository root:

```sh
pnpm install
```

### 2. Build The Local Packages

```sh
pnpm build:packages
```

This builds:

- `@vue-solana/core`
- `@vue-solana/vue`
- `@vue-solana/nuxt`

### 3. Run Type Checks

```sh
pnpm typecheck
```

This catches TypeScript issues before testing in an app.

### 4. Install A Browser Wallet

Install one Solana wallet browser extension:

- Phantom: `https://phantom.com`
- Solflare: `https://solflare.com`
- Backpack: `https://backpack.app`

Create a new wallet for development only. Do not use a wallet that holds real assets.

### 5. Switch The Wallet To Devnet

Open the wallet extension settings and switch the network to `Devnet`.

The exact setting name depends on the wallet. It is usually under developer settings, network settings, or advanced settings.

### 6. Get Devnet Or Testnet SOL

Copy your wallet address and request devnet or testnet SOL from the Solana faucet:

```txt
https://faucet.solana.com
```

Choose `Devnet` while following this guide. Choose `Testnet` only if you are testing against the testnet cluster.

If you have the Solana CLI installed, you can also run:

```sh
solana airdrop 1 YOUR_WALLET_ADDRESS --url devnet
```

```sh
solana airdrop 1 YOUR_WALLET_ADDRESS --url testnet
```

Devnet and testnet SOL have no real value. Never use a wallet with real funds while testing.

### 7. Test RPC Without A Wallet

The current packages can already test RPC access without connecting a browser wallet.

This guide keeps copy-paste snippets inline so you can see the moving parts. For a complete runnable Vue app, use the Vite example:

```sh
pnpm dev:vue
```

The app lives at [`examples/vue-vite`](../examples/vue-vite) and demonstrates plugin setup, RPC state, direct connection calls, balance reads, unified wallet discovery, wallet state, generic transaction state, and transaction transfer flows. It uses devnet by default for safe testing.

If you are wiring your own playground, use these dependencies:

```json
{
  "dependencies": {
    "@vue-solana/vue": "workspace:*",
    "vue": "^3.5.0"
  }
}
```

Vue apps can import the Buffer helper from `@vue-solana/vue/buffer-polyfill` and Kit helpers/types from `@vue-solana/vue/kit` without installing `@vue-solana/core` or `buffer` directly.

Then install again from the repository root:

```sh
pnpm install
```

In a Vue app, register the plugin:

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

createApp(App)
  .use(
    createSolanaPlugin({
      cluster: "devnet",
    }),
  )
  .mount("#app");
```

Then test `useRpc()` inside a component:

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, client } = useRpc();
const latestBlockhash = ref<string | null>(null);
const error = ref<unknown>(null);

onMounted(async () => {
  try {
    const { value } = await client.rpc.getLatestBlockhash().send();
    latestBlockhash.value = value.blockhash;
  } catch (cause) {
    error.value = cause;
  }
});
</script>

<template>
  <main>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <pre v-if="error">{{ error }}</pre>
  </main>
</template>
```

Expected result:

- `Cluster` shows `devnet`.
- `Endpoint` shows a devnet RPC URL.
- `Latest blockhash` eventually shows a non-empty string.

### 8. Test Balance Reads

Use the wallet address from your devnet wallet.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_YOUR_DEVNET_WALLET_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);
</script>

<template>
  <main>
    <p>Address: {{ address }}</p>
    <p>Loading: {{ loading }}</p>
    <p>Balance in lamports: {{ balance }}</p>
    <button type="button" @click="refresh">Refresh</button>
    <pre v-if="error">{{ error }}</pre>
  </main>
</template>
```

Expected result:

- The balance loads as a number in lamports.
- `1 SOL` equals `1_000_000_000` lamports.
- After an airdrop, clicking `Refresh` should show the updated balance.

To run the Vue example app:

```sh
pnpm dev:vue
```

You can also run it by package name:

```sh
pnpm --filter @vue-solana/example-vue-vite dev
```

### 9. Test The Nuxt Module

For a complete runnable Nuxt app, use the Nuxt example:

```sh
pnpm dev:nuxt
```

The app lives at [`examples/nuxt`](../examples/nuxt) and demonstrates module setup, Nuxt auto-imports, RPC state, direct connection calls, balance reads, unified wallet discovery, wallet state, generic transaction state, and transaction transfer flows. It uses devnet by default for safe testing.

If you are wiring your own Nuxt app, use these dependencies:

```json
{
  "dependencies": {
    "@vue-solana/nuxt": "workspace:*",
    "nuxt": "^3.0.0",
    "vue": "^3.5.0"
  }
}
```

Nuxt apps can import the Buffer helper from `@vue-solana/nuxt/buffer-polyfill` and Kit helpers/types from `@vue-solana/nuxt/kit` without installing `@vue-solana/core`, `@vue-solana/vue`, or `buffer` directly.

Then install again from the repository root:

```sh
pnpm install
```

In a Nuxt app, configure the module:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

Then use the auto-imported composables in a page:

```vue
<script setup lang="ts">
const { cluster, endpoint, client } = useSolanaRpc();
const blockhash = ref<string | null>(null);

onMounted(async () => {
  const { value } = await client.rpc.getLatestBlockhash().send();
  blockhash.value = value.blockhash;
});
</script>

<template>
  <main>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Blockhash: {{ blockhash }}</p>
  </main>
</template>
```

Expected result:

- Nuxt starts without module errors.
- The composables are auto-imported.
- The page can read a latest devnet blockhash.

To run the Nuxt example app:

```sh
pnpm dev:nuxt
```

You can also run it by package name:

```sh
pnpm --filter @vue-solana/example-nuxt dev
```

### 10. Test Wallet Discovery

Install a Solana browser wallet such as Phantom, Solflare, or Backpack, switch it to devnet, and open one of the example apps.

On Android Chrome or an Android Chrome PWA, install a compatible Solana mobile wallet such as Phantom, Solflare, or Seed Vault Wallet. `Mobile Wallet Adapter` can appear in the same wallet list after `refreshWallets()`.

On iOS Safari or another iOS browser, install Phantom, Solflare, or Backpack. Those wallets can appear as universal-link wallet entries in the same wallet list after `refreshWallets()`.

In Vue, discover and select wallets with `useWallets()`:

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets, selectedWallet, refreshWallets, selectWallet } = useWallets();
const { publicKey, connected, connecting, connect, disconnect } = useWallet();
</script>

<template>
  <main>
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

    <button type="button" :disabled="!selectedWallet || connecting || connected" @click="connect">
      Connect
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </main>
</template>
```

In Nuxt, use the auto-imported composables:

```ts
const { wallets, selectedWallet, refreshWallets, selectWallet } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
```

Expected result:

- Installed standard wallets appear in the wallet list.
- On Android Chrome, `Mobile Wallet Adapter` appears when a compatible native wallet is available through Solana Mobile Wallet Standard.
- On iOS browsers, Phantom, Solflare, and Backpack can appear as universal-link entries.
- Selecting a wallet configures the active wallet, but does not connect it.
- `connect()` opens the wallet extension approval flow.
- After approval, `publicKey` shows the connected wallet address.
- The example shows whether the connected wallet supports message signing before enabling the sign-message button.

Some extensions expose previously authorized accounts after a page refresh. Vue Solana still keeps `connected` false until the app explicitly calls `connect()` and that call succeeds.

### Test Message Signing

Use message signing for wallet ownership or authentication challenges. It does not submit a transaction and does not authorize on-chain state changes.

In Vue:

```ts
import { useSignMessage } from "@vue-solana/vue/useSignMessage";
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage } = useWallet();
const signMessage = useSignMessage();

if (connected.value && canSignMessage.value) {
  await signMessage.execute(new TextEncoder().encode("Sign in to example.com"));
}
```

In Nuxt:

```ts
const { connected, canSignMessage } = useSolanaWallet();
const signMessage = useSolanaSignMessage();

if (connected.value && canSignMessage.value) {
  await signMessage.execute(new TextEncoder().encode("Sign in to example.com"));
}
```

Manual message-signing flow:

- Select and connect a browser extension, Android MWA, or iOS browser wallet.
- Confirm the example reports `Can sign messages: Yes` before clicking `Sign Message`.
- Approve the wallet prompt and confirm the example displays a signature.
- If the wallet reports `Can sign messages: No`, keep the button disabled and render an unsupported-capability message instead of calling `execute()`.

### Android Mobile Wallets

Vue Solana registers Solana Mobile Wallet Adapter on supported Android Chrome mobile web and PWA runtimes. Mobile wallets are exposed in the same `useWallets()` list as browser extension wallets, so apps do not need separate mobile composables.

The Vue plugin enables Android mobile wallet registration by default on supported clients:

```ts
createApp(App).use(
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
);
```

To disable Android mobile wallet registration:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
    mobileWallet: false,
  }),
);
```

Support notes:

- Any Android browser served over a secure context (HTTPS) is a supported target for local Mobile Wallet Adapter.
- iOS browsers do not support Mobile Wallet Adapter. iOS wallet support uses wallet-specific universal links instead.
- Registration is SSR-safe. Nuxt installs the runtime plugin on the client, and core mobile wallet registration returns `false` when `window` is unavailable.
- `@solana-mobile/wallet-standard-mobile` handles installed-wallet fallback UI through its default wallet-not-found handler.
- New browser Local Network Access prompts may appear on first connection. Keep `@solana-mobile/wallet-standard-mobile` at `0.5.0` or newer.

Manual Android testing flow:

- Open the Vue or Nuxt example on Android Chrome or an Android Chrome PWA.
- Install a compatible Solana mobile wallet such as Phantom, Solflare, or Seed Vault Wallet.
- Tap `Refresh Wallets` and select `Mobile Wallet Adapter` from the same wallet list.
- Call `connect()` from a direct user action, then approve the wallet prompt.
- Test a devnet balance read or small transfer. Keep manual testing on devnet unless you intentionally configure mainnet and use real SOL.

### iOS Browser Wallets

iOS browser wallet support is available for Phantom, Solflare, and Backpack through universal links. These entries appear through the same `useWallets()` list as browser extension and Android MWA wallets.

Configure a callback URL when installing the plugin:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
    iosWallet: {
      appIdentity: {
        name: "My Vue Solana App",
        uri: "https://example.com",
      },
      redirectUrl: "https://example.com/wallet-callback",
    },
  }),
);
```

Support notes:

- Use HTTPS for browser callback URLs.
- Phantom supports connect, sign transaction, and sign all transactions. Phantom's sign-and-send deeplink is deprecated, so that capability is not exposed.
- Solflare and Backpack support connect, sign transaction, sign all transactions, and sign-and-send transaction.
- Redirect pending requests and sessions are stored in `localStorage` by default so a wallet response that lands in another tab still completes; pass `storage: "session"` to keep them in `sessionStorage` instead. Clearing site data disconnects iOS browser wallet sessions.

Manual iOS testing flow:

- Open the Vue or Nuxt example on iOS Safari or another iOS browser.
- Install Phantom, Solflare, or Backpack.
- Tap `Refresh Wallets` and select the wallet entry.
- Call `connect()` from a direct user action, approve in the wallet app, and return through the configured callback URL.
- Test devnet balance reads or a small transfer with a wallet that supports the requested signing capability.

### Desktop Native Wallet Status

Desktop native wallet adapters are intentionally deferred from v1. On desktop, manually verify that browser extension wallets still appear through `useWallets()` and that documentation describes desktop native apps as post-v1 work rather than a supported v1 path.

### 11. Send A Real Devnet Transfer

Use a devnet wallet with enough devnet SOL for fees. The examples include recipient address and amount fields. Start with a tiny amount such as `0.000001` SOL.

The transfer flow builds a Kit v0 transaction message and serializes it to raw wire bytes, which is what `useSignAndSendTransaction()` accepts. In browser apps, initialize the Buffer polyfill before transaction code that serializes transactions.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  compileTransaction,
  createTransactionMessage,
  getTransactionEncoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from "@vue-solana/vue/kit";

installSolanaBufferPolyfill();

const SYSTEM_PROGRAM_ADDRESS = address("11111111111111111111111111111111");

const { value: latestBlockhash } = await client.rpc.getLatestBlockhash().send();
const recipientAddress = address(recipientInput.value.trim());
const data = new Uint8Array(12);
const view = new DataView(data.buffer);

view.setUint32(0, 2, true);
view.setBigUint64(4, BigInt(lamports), true);

const transactionMessage = appendTransactionMessageInstruction(
  {
    programAddress: SYSTEM_PROGRAM_ADDRESS,
    accounts: [
      { address: publicKey.value, role: AccountRole.WRITABLE_SIGNER },
      { address: recipientAddress, role: AccountRole.WRITABLE },
    ],
    data,
  },
  setTransactionMessageLifetimeUsingBlockhash(
    latestBlockhash,
    setTransactionMessageFeePayer(publicKey.value, createTransactionMessage({ version: 0 })),
  ),
);

const transaction = getTransactionEncoder().encode(compileTransaction(transactionMessage));

await sendTransaction.execute(transaction, {
  confirm: true,
  confirmation: { commitment: "confirmed" },
  skipPreflight: false,
});
```

`confirm: true` keeps the simple signature flow available while letting this example wait for confirmation. During the send, `sendTransaction.status.value` moves through `sending`, `confirming`, and then `processed`, `confirmed`, or `finalized` depending on the requested commitment. If confirmation times out, the submitted `signature` remains available for troubleshooting.

After a signature is available, link to an explorer that matches the active cluster:

```ts
const explorerUrl = `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
```

Expected result:

- The wallet prompts you to approve the transfer.
- The example displays a submitted transaction signature and confirmation status.
- The example shows a Solana Explorer link after receiving a signature.
- The sender balance decreases by the transfer amount plus fees.

The client-send flow is different: `useSendTransaction()` and `useSendTransactions()` use the official RPC plan-sending executor, wait for `confirmed` commitment, and report `sent` without a wallet popup. Configure a payer only in a trusted direct client or ephemeral client-only plugin installed with `clientPlugin: false`.

### 12. Final Verification

After manual testing, run:

```sh
pnpm typecheck
pnpm build:packages
```
