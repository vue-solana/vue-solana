---
title: "Wallets"
description: Discover wallets, select an active wallet, connect, disconnect, and check capabilities.
ogSection: Guides
surroundOrder: 8
---

Vue Solana exposes browser extension wallets, Android Mobile Wallet Adapter wallets, and supported iOS browser wallet links through one wallet flow.

Use `useWallets()` to discover and select a wallet. Use `useWallet()` to connect, disconnect, read the active public key, and check wallet capabilities.

Current wallet support is built on these libraries:

- Browser extension wallets: `@wallet-standard/app`, `@wallet-standard/base`, `@wallet-standard/features`, and `@solana/wallet-standard-features`.
- Android mobile native wallets: `@solana-mobile/wallet-standard-mobile`, which registers Solana Mobile Wallet Adapter as a Wallet Standard wallet on supported Android Chrome mobile web and PWA runtimes.
- iOS browser wallets: wallet-specific universal links for Phantom, Solflare, and Backpack.
- Solana primitives and transaction helpers: `@solana/kit` types and message builders, re-exported in full through `@vue-solana/vue/kit`, `@vue-solana/nuxt/kit`, and `@vue-solana/core/kit`.

## Wallet Sources

Current wallet sources are:

- Browser extension wallets through Solana Wallet Standard.
- Android Mobile Wallet Adapter through Wallet Standard registration on supported Android Chrome clients.
- iOS browser wallet links for supported wallets such as Phantom, Solflare, and Backpack.

All sources appear in the same discovered wallet list. Apps should not build separate public flows for browser, Android, and iOS wallets unless they need platform-specific UI copy.

## Support Matrix

| Wallet path                   | Status                                      | How it appears                                          | Notes                                                                |
| ----------------------------- | ------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------- |
| Browser extension wallets     | Supported                                   | `platform: "browser"`, `source: "wallet-standard"`      | Uses Solana Wallet Standard registration.                            |
| Android native mobile wallets | Supported on Android Chrome and Chrome PWAs | `platform: "mobile"`, `source: "mobile-wallet-adapter"` | Registered through `@solana-mobile/wallet-standard-mobile`.          |
| iOS browser wallets           | Supported for configured wallet links       | `platform: "mobile"`, `source: "deep-link"`             | Phantom, Solflare, and Backpack are exposed through universal links. |
| Manual/custom wallet objects  | Supported                                   | App-provided wallet                                     | Must implement the `SolanaWallet` interface.                         |
| Desktop native app wallets    | Not supported yet                           | Not exposed by default                                  | Reserved `protocol-link` metadata is available for future adapters.  |

What works today:

- Discovering wallets from all supported sources in one `wallets` list.
- Selecting one active wallet without immediately connecting it.
- Persisting selected wallet identity metadata for optional reconnect flows.
- Connecting, disconnecting, signing messages, signing transactions, and signing/sending transactions when the selected wallet supports those capabilities.
- Disconnecting every other discovered wallet when one connects, so only one wallet stays authorized.
- Rendering unsupported-capability UI from `canSignMessage`, `canSignTransaction`, `canSignAllTransactions`, and `canSignAndSendTransaction`.

What is not included yet:

- A built-in wallet modal or UI package.
- Desktop native protocol-link adapters.
- Server-side wallet prompts.
- Private-key or seed-phrase handling.

## Vue Wallet Flow

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets, selectedWallet, refreshWallets, selectWallet } = useWallets();
const { publicKey, connected, connecting, connect, disconnect } = useWallet();
</script>

<template>
  <section>
    <button type="button" @click="refreshWallets">Refresh wallets</button>

    <button
      v-for="wallet in wallets"
      :key="`${wallet.source ?? 'unknown'}:${wallet.name}`"
      type="button"
      @click="selectWallet(wallet)"
    >
      {{ wallet.name }}
    </button>

    <p>Selected: {{ selectedWallet?.name ?? "None" }}</p>
    <p>Connected: {{ connected }}</p>
    <p>Public key: {{ publicKey ?? "None" }}</p>

    <button type="button" :disabled="!selectedWallet || connected || connecting" @click="connect">
      Connect
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Selecting a wallet does not connect it. The wallet remains disconnected until `connect()` resolves successfully.

Connecting a wallet also disconnects every other discovered wallet. Only one wallet stays authorized for the app at a time, which matters because an extension the user authorized earlier can keep answering signing requests — the usual cause of the wrong wallet asking for a `signMessage` confirmation.

## Nuxt Wallet Flow

Nuxt auto-imports the same wallet flow with `useSolanaWallets()` and `useSolanaWallet()`.

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>
```

Trigger wallet work on the client from user actions. Wallet prompts should not run during SSR.

## Capability Checks

Wallets may support different features. Check capabilities before rendering actions.

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage, canSignTransaction, connect } = useWallet();
</script>

<template>
  <button type="button" :disabled="connected" @click="connect">Connect</button>
  <button type="button" :disabled="!connected || !canSignMessage">Sign message</button>
  <button type="button" :disabled="!connected || !canSignTransaction">Sign transaction</button>
</template>
```

iOS deep-link wallets (Phantom, Solflare, and Backpack universal links) do not expose `signMessage`. For those wallets, `canSignMessage` is `false`; render an unavailable or disabled state with a short explanation instead of a generic sign-message button.

For framework-agnostic code, use wallet assertions from `@vue-solana/core/wallet`.

```ts
import { assertWalletCanSign, assertWalletConnected } from "@vue-solana/core/wallet";

assertWalletConnected(wallet);
console.log(wallet.publicKey);

assertWalletCanSign(wallet);
const signed = await wallet.signTransaction(transaction);
```

## Auto Connect

`autoConnect` reconnects only a wallet identity that the user previously selected and that is discovered again on the client.

A wallet the user left connected is restored after a page refresh even when `autoConnect` is off. The restore is a silent connect (`connect({ silent: true })`): a wallet that honours the Wallet Standard `silent` flag only reports an authorization it already granted, without a prompt or launching a wallet app. `silent` is a hint, not a guarantee, so a wallet that ignores it can show its connect prompt on page load. If the wallet no longer authorizes the site, it stays disconnected. An explicit `disconnect()` forgets the session.

Vue Solana stores only wallet identity metadata under `localStorage["vue-solana:selected-wallet"]`: `name`, `platform`/`source` when available, and `connected: true` while the wallet is connected. It never stores private keys, session data, or transaction data.

Call `selectWallet(null)` when users explicitly clear wallet selection. Call `setWallet(customWallet)` from `useWallet()` only when your app owns a custom wallet object; normal app UI should select from `useWallets()`.

If local storage is unavailable, wallet selection still works for the current page session but persisted restore can fail with a normalized `STORAGE_FAILURE` error.

### Retrying After Delayed Wallet Discovery

Browser extensions inject their Wallet Standard provider at different times, and a locked wallet can refuse the silent restore even after it is discovered. Vue Solana makes one auto-connect attempt while the app boots; if that attempt lands before the extension answers, it is spent and the wallet stays disconnected until something retries it.

`useWallet()` exposes `retryAutoConnect()` for that race. It retries only a session the boot attempt would have restored: a wallet the user left connected, or, with `autoConnect`, a previously selected one. It always uses `connect({ silent: true })` semantics, so it does not add a prompt of its own.

```vue
<script setup lang="ts">
import { watch } from "vue";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets } = useWallets();
const { retryAutoConnect } = useWallet();

// Discovery grows when a browser extension finishes injecting.
watch(wallets, () => {
  void retryAutoConnect();
});
</script>
```

Nuxt exposes the same action from `useSolanaWallet()`. It is safe to call repeatedly: concurrent calls share one attempt, and it resolves `false` when there is nothing to restore. Once the user disconnects, a silent restore is rejected with `USER_REJECTED`, or the wallet reports no prior authorization, it stops for the rest of the page session; selecting a wallet again re-enables it. It never rejects and never writes a normalized error into the shared `error` ref, so it is safe inside watchers, timers, and retry loops.

### iOS Return Tabs And Silent Restore

For iOS deep-link wallets, `connect({ silent: true })` is restore-only: it consumes callback params already in the URL and reports the session in shared storage. It never launches a wallet link. With no callback or session it resolves with the wallet disconnected; a visible `connect()` without `silent` starts a new approval.

The Vue plugin consumes callback params during bootstrap and rebuilds discovery after the session is stored, so the return tab shows the restored account. A wallet in another tab stores the session; the launching tab settles through `storage` (`waitForIosWalletSession()` in core) with no callback params in its URL. With `iosWallet: { autoHandleCallback: false }`, consume the callback yourself and call `refreshWallets()` afterwards. An explicit `disconnect()` or a `USER_REJECTED` silent restore suppresses further silent restores until the wallet is selected again.

## Message Signing For Auth

Message signing proves wallet control for off-chain auth. It does not authorize an on-chain transaction. Use clear challenge text and verify it on your backend.

```ts
const { connected, canSignMessage } = useWallet();
const { execute, signature } = useSignMessage();

async function signIn() {
  if (!connected.value || !canSignMessage.value) return;

  const message = new TextEncoder().encode(
    "Sign in to example.com\nNonce: 8f1a2c\nExpires: 2026-07-03T12:00:00Z",
  );

  await execute(message);
  await fetch("/api/verify-wallet", {
    method: "POST",
    body: JSON.stringify({ signature: Array.from(signature.value ?? []) }),
  });
}
```

Keep nonces single-use and short-lived. Do not use raw wallet or RPC error messages as user-facing auth errors.

## Mobile Wallets

Android Mobile Wallet Adapter registration is enabled by default in the Vue plugin and Nuxt module on supported Android Chrome clients.

```ts
createSolanaPlugin({
  cluster: "devnet",
  mobileWallet: {
    appIdentity: {
      name: "My Vue Solana App",
      uri: "https://example.com",
      icon: "favicon.ico",
    },
  },
});
```

Pass `mobileWallet: false` to disable Android Mobile Wallet Adapter registration.

iOS wallet links are enabled by default on iOS browsers. Pass `iosWallet` options to customize app identity, redirect URL, chains, cluster, or storage. Pass `iosWallet: false` to disable iOS wallet link discovery.

A pending deep-link request and the wallet session that follows it are written to `localStorage` under `vue-solana:ios-wallet:*`, because iOS can deliver the wallet response to a different tab or browsing context than the one that launched the link, and `sessionStorage` is per tab. The session holds an ephemeral dapp encryption key pair and the wallet-issued session token, never a private key. Other tabs see the write through the `storage` event and refresh discovery, so a connection completed in a returning tab also shows up in the tab that launched the link. If the callback lands in another tab and the wallet rejects or cancels, the launching tab rejects with the same `SolanaError`; a callback that never arrives still rejects with `REDIRECT_TIMEOUT` after ten minutes. A second launch for the same wallet supersedes the earlier request and records `WALLET_FAILURE` for that earlier handoff. When the earlier wait sees the storage change (cross-tab), it rejects promptly instead of waiting out the redirect timeout; same-document launches do not receive a browser `storage` event. Pass `storage: "session"` to keep that state in `sessionStorage` instead; the callback must then land in the same tab. Pending requests and handoff-failure records expire after ten minutes and are swept on write and on the next discovery pass. Callbacks that carry a request id are only applied to the matching pending request.

Android notes:

- Android MWA registration is client-only and no-ops during SSR.
- It is expected to work only in Android browsers served over a secure context that support the mobile wallet adapter bridge.
- The wallet handoff can leave the browser and return to the app; preserve UI state so users can see the submitted signature after redirect.
- Vue Solana adapts MWA wallets into the same `SolanaWallet` interface as extension wallets.
- The mobile wallet package handles installed-wallet fallback UI through its default wallet-not-found handler.
- Browsers may show a one-time Local Network Access prompt before MWA can connect to an installed wallet app.
- The default MWA app identity is named from `<meta name="application-name">`, then `og:site_name`, then the host, never the page title: wallets bind the authorization to the identity, so it must stay the same on every page and locale. Set `mobileWallet.appIdentity` to pin it explicitly.
- Phantom on Android Chrome rejects the saved MWA authorization on every signing request, even right after connecting. Vue Solana then asks for a fresh authorization in the same wallet visit, so Phantom shows an "approve this app" screen before each message or transaction prompt. This is expected; wallets that accept the saved authorization go straight to the prompt.
- Sign-and-send through Android MWA is signed by the wallet and submitted through your app's RPC, not the wallet's. Phantom never answers MWA's sign-and-send request, so the payment prompt never appeared. Send options such as `skipPreflight` apply to your RPC.
- For Android MWA transaction sends, Vue Solana asks the mobile wallet to sign and then submits the signed transaction through the app's RPC connection when the wallet supports `signTransaction`. This keeps the returned signature under app control and avoids a mobile handoff edge case where the wallet sends successfully but the browser page does not receive the wallet adapter response.

iOS notes:

| Capability                 | Current behavior                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Discovery                  | Phantom, Solflare, and Backpack entries can appear on iOS browsers.                                           |
| Connection                 | Uses wallet-specific universal links and redirect callbacks.                                                  |
| Session handling           | Apps should handle callback state before assuming a wallet is connected after redirect.                       |
| Storage                    | Pending requests and sessions use `localStorage` by default; `storage: "session"` opts into `sessionStorage`. |
| Message signing            | Not exposed by iOS deep-link wallets; `canSignMessage` is `false`.                                            |
| Transactions               | Capability depends on the wallet link and returned session data.                                              |
| Desktop Safari native apps | Not implemented.                                                                                              |

If you use iOS core helpers directly, call `handleSolanaIosWalletCallback()` early in client startup so redirect data is validated and decrypted before the app reads wallet state.

For a custom callback route, inspect the URL with the exported helpers instead of hardcoding parameter names:

```ts
import {
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
} from "@vue-solana/core/ios-wallet";

const url = new URL(window.location.href);

if (hasIosWalletCallbackParams(url)) {
  // Read only the params your app needs before consuming the callback.
  const walletParams = Object.fromEntries(
    IOS_WALLET_CALLBACK_PARAM_NAMES.flatMap((name) => {
      const value = url.searchParams.get(name);
      return value ? [[name, value]] : [];
    }),
  );

  console.debug("iOS wallet callback params", walletParams);
  await handleSolanaIosWalletCallback({ clearUrl: true });
}
```

`IOS_WALLET_REQUEST_ID_PARAM` (`vue_solana_ios_request_id`) is also recognized by `hasIosWalletCallbackParams()` and is cleared by the handler. It is an internal correlation id for pending requests, so most apps should ignore it.

By default, Vue Solana handles this during plugin bootstrap. The Nuxt module registers the client plugin with `order: -10`, but the Vue plugin schedules bootstrap work in a `setTimeout(...)`; during that refresh it checks `hasIosWalletCallbackParams()`, lazy-loads the iOS callback handler, and calls `handleSolanaIosWalletCallback({ clearUrl: true, storage })`.

If your app must read raw callback params before Vue Solana clears them, disable automatic handling:

```ts
import { createSolanaPlugin } from "@vue-solana/vue";

createSolanaPlugin({
  cluster: "devnet",
  iosWallet: { autoHandleCallback: false },
});
```

With `autoHandleCallback: false`, Vue Solana does not inspect or clear callback params and does not import the callback handler. Normal wallet discovery still runs. After your app reads the URL, call `handleSolanaIosWalletCallback({ clearUrl: true, storage })` yourself (use the same `storage` mode as your plugin config). In Nuxt, you can also set `solana.clientPlugin: false` when the app needs full manual control over plugin installation.

## Manual Wallet Interface

Custom wallet integrations can provide a `SolanaWallet` object directly through the Vue plugin or `setWallet()`.

```ts
import type { SolanaWallet } from "@vue-solana/core/types";

const customWallet: SolanaWallet = {
  publicKey: null,
  connected: false,
  async connect() {
    // Open your wallet UI and assign publicKey after approval.
  },
  async disconnect() {
    // Clear local wallet state.
  },
  async signTransaction(transaction) {
    // Return the signed transaction.
    return transaction;
  },
};
```

Manual wallet objects should never expose private keys to Vue Solana. Keep key custody inside the wallet provider.

## Direct Core Helpers

Use direct core helpers only when you are building your own wallet integration layer.

```ts
import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
import { getRegisteredSolanaWallets } from "@vue-solana/core/wallet-standard";

registerSolanaMobileWallet();

const wallets = getRegisteredSolanaWallets();
```

If you use iOS core helpers directly, call `handleSolanaIosWalletCallback()` before relying on a returned iOS wallet connection after redirect.

## Security Notes

- Never request private keys from users.
- iOS wallet pending requests and sessions contain credentials (an ephemeral encryption key pair and a wallet session token), so treat the `vue-solana:ios-wallet:*` storage keys as secrets: never copy them into logs, URLs, or server requests, and call `disconnect()` to clear them. `storage: "session"` narrows their lifetime to one tab.
- Treat wallet names, icons, and metadata as untrusted display data.
- Ask for explicit user action before signing messages or transactions.
- Show disabled or explanatory UI for unsupported capabilities instead of attempting wallet calls blindly.
- Keep devnet as the default for examples and tutorials; use `mainnet` only when real funds are intended.

Official references:

- <a href="https://github.com/wallet-standard/wallet-standard" target="_blank" rel="noopener noreferrer">Wallet Standard</a>
- <a href="https://github.com/anza-xyz/wallet-adapter/tree/master/packages/wallets/wallet-standard" target="_blank" rel="noopener noreferrer">Solana Wallet Standard</a>
- [Solana Documentation](https://solana.com/docs)

## UI Recipes

Vue Solana documents copyable UI patterns instead of shipping a component library. Start with the [wallets guide](/guides/wallets) and the [transactions guide](/guides/transactions). The current recipes are:

- Connect button: the connect action in the wallets guide, disabled until a wallet is selected and while it is connecting or already connected.
- Wallet list: the discovery results from `useWallets()` in the wallets guide.
- Account chip: the connected `publicKey` from `useWallet()` in the wallets guide.
- Transaction status badge: `status`, `signature`, and `confirmation` from `useSignAndSendTransaction()` in the transactions guide.
- Read-only activity list: `items`, `hasMore`, and `loadMore()` from `useTransactionHistory()` in the transactions guide.

Copy and adapt these snippets into your own components. To request a new recipe or extend one, open a [UI recipe request](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Search existing issues first; repeated requests are how we decide whether a separate UI plan is warranted.
