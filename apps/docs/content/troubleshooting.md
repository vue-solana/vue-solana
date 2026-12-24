---
title: Troubleshooting
description: Common setup, TypeScript, wallet, RPC, and Nuxt issues.
ogSection: Support
surroundOrder: 4
---

Use this guide to diagnose the most common Vue Solana setup issues across Vue, Nuxt, TypeScript, wallet discovery, RPC calls, and transactions. Start with the error message or behavior that matches your app, then follow the checks in order before opening an issue.

## `@solana/web3-compat` Cannot Be Resolved

v2.0.0 removed `@solana/web3-compat` from every Vue Solana package, so a missing-declaration error against that package almost always means your app still imports from the deleted legacy surface: `@vue-solana/core/web3`, `@vue-solana/vue/web3`, `@vue-solana/nuxt/web3`, or a direct `@solana/web3-compat` dependency.

Update those imports to the Kit equivalents — see the [Kit Migration guide](/guides/migration). If you are still on a v1.x package, the v1 packages shipped package-owned declaration shims for the documented core imports, and apps on v1 could add their own `@solana/web3-compat` shim only when importing the package directly. Upgrading to `@vue-solana/*@^2` removes the need for any shim.

## `ERR_PACKAGE_PATH_NOT_EXPORTED` When Requiring A Package

v3 publishes ESM only: the `require` export condition and the top-level `main` field were removed. A CommonJS `require("@vue-solana/core")` therefore fails with `No "exports" main defined`, and requiring a subpath fails with `Package subpath './kit' is not defined by "exports"`.

Make the importing module ESM. Add `"type": "module"` to your `package.json`, or rename the file to `.mjs`:

```js
import { createSolanaClient } from "@vue-solana/core/kit";
```

Nuxt and Vite apps already bundle ESM and are unaffected. If you cannot leave CommonJS, pin `@vue-solana/*` to `^2`, which still ships a `.cjs` build.

## `Vue Solana plugin is not installed`

This means client-side code tried to use the Solana client or wallet actions without installing the plugin. Current composables return inert SSR-safe state when Nuxt renders on the server, but real RPC and wallet operations still require the client plugin context.

For Vue:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

For Nuxt, register the module:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
});
```

The Nuxt module keeps the Vue Solana plugin client-only in the browser and installs a separate server plugin for SSR context, so `useSolanaRpc()` renders the configured cluster on the server. Auto-imported composables can be called during SSR, but client RPC and wallet work should run after hydration or from user actions. If a page needs Solana data in the initial HTML, put the RPC URL in private `runtimeConfig.solanaServer`, call `useServerSolanaClient()` from `@vue-solana/nuxt/server` in a server route, and pass the result to the page with `useAsyncData()` — see the Server-Side RPC During SSR section in the [Nuxt package docs](/packages/nuxt). Never put an RPC URL with credentials in `runtimeConfig.public.solana`; public config is bundled into the browser.

## `No Solana wallet is configured`

No wallet has been selected or manually configured. Use `useWallets()` or `useSolanaWallets()` to select a discovered wallet before calling `connect()` or sending a transaction.

```ts
const { wallets, selectWallet } = useSolanaWallets();

selectWallet(wallets.value[0]);
```

RPC reads and balance reads work without a wallet.

## No Browser Wallets Are Detected

Common causes:

- No Solana wallet extension is installed.
- The wallet extension is disabled for the current browser profile.
- The app is running in SSR or a non-browser environment.
- The wallet does not implement the Wallet Standard.

Install a wallet such as Phantom, Solflare, or Backpack, then call `refreshWallets()` after the page loads.

## Mobile Wallet Adapter Is Not Detected

Android Mobile Wallet Adapter web registration works only on Android browsers served over a secure context (HTTPS).

Common causes:

- The app is running on desktop, iOS, Firefox Android, Brave Android, Opera Android, or another unsupported browser.
- No compatible Solana mobile wallet is installed.
- `mobileWallet: false` was passed to the Vue plugin or Nuxt module.
- Wallet discovery ran before hydration or before the page could access `window`.

Open the app in Android Chrome, install a compatible wallet, then call `refreshWallets()` after the page loads.

## iOS Wallet Link Does Not Complete

iOS wallet support uses Phantom, Solflare, and Backpack universal links. The wallet app redirects back to your app URL after approval.

Common causes:

- The app is not running in an iOS browser.
- Phantom, Solflare, or Backpack is not installed on the device.
- `iosWallet: false` was passed to the Vue plugin or Nuxt module.
- The configured `redirectUrl` does not return to the same app page that refreshes wallet state.
- Wallet refresh or callback handling is only running during SSR instead of on the client.

Keep iOS wallet work client-side, make sure the redirect URL loads the app again, and call `refreshWallets()` after the redirected page loads. The Vue plugin handles iOS callbacks during wallet refresh; apps using core helpers directly should call `handleSolanaIosWalletCallback()` before relying on the adapted wallet session.

## iOS Wallet Is Disconnected After Returning From The Wallet

A silent restore never launches an iOS wallet link: it only reports a session already in shared storage or consumes a callback already in the current URL. Params read after plugin bootstrap have usually been cleared.

Check the flow in order:

- Keep iOS wallet work on the client; the redirect URL must return to a page that installs the plugin or calls core helpers.
- Vue and Nuxt apps consume callback params during bootstrap (after the Nuxt client plugin's `order: -10` registration) and rebuild discovery when the session is stored. To read raw params first, set `iosWallet: { autoHandleCallback: false }`, call `handleSolanaIosWalletCallback({ clearUrl: true, storage })` with the same storage mode, then call `refreshWallets()`.
- Core-only apps should call `handleSolanaIosWalletCallback()` early. Use `hasIosWalletCallbackParams()` if the URL must be inspected first.
- When the wallet responds in another tab, the launching tab waits for the shared session through the `storage` event and sees no callback params in its own URL. Use the same `storage` mode in both tabs (`localStorage` by default).
- An explicit `disconnect()`, or a silent restore rejected with `USER_REJECTED`, suppresses silent restores until the wallet is selected again.
- To start a new wallet approval, use a visible action that calls `connect()` without `silent`. Neither `connect({ silent: true })` nor `retryAutoConnect()` launches a wallet.

## `Solana wallet is not connected`

The transaction helper was called before the wallet reported `connected: true` and a non-null `publicKey`.

Call `connect()` first, or check `connected.value` before sending.

## Wallet Appears Connected After Refresh During Local Development

Selecting a discovered wallet should not mark it connected. `connected` should become true only after `connect()` succeeds, even if the browser extension exposes previously authorized accounts.

If local Vue or Nuxt examples still appear connected immediately after refresh, rebuild the workspace packages and fully restart the dev server so Vite/Nuxt drop stale package output:

```sh
pnpm build:packages
pnpm dev:vue
```

For Nuxt, use `pnpm dev:nuxt` after rebuilding packages.

## `Solana wallet does not support signTransaction`

The configured wallet does not expose either `signAndSendTransaction` or `signTransaction`. Use a wallet that supports transaction signing for the selected Solana chain.

## Wallet Transaction Did Not Return A Result

This can happen when a wallet adapter starts a mobile handoff but never settles its browser promise. Vue Solana clears `loading` and sets `error` instead of leaving the app stuck in a sending state. The transaction may still have succeeded if the wallet submitted it before the response was lost, so check the wallet activity or a Solana explorer before retrying.

Android Mobile Wallet Adapter wallets prefer wallet signing plus app-side RPC submission when `signTransaction` is available. That path avoids the common case where the wallet sends successfully but the browser page never receives the adapter's returned signature.

## `Buffer is not defined`

Some Solana transaction serialization paths still expect a Node-compatible `Buffer` global in browser runtimes. In browser Vue apps, initialize the Vue package Buffer polyfill before creating or serializing transactions. Use `@vue-solana/nuxt/buffer-polyfill` in Nuxt apps.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

The helper is provided by the framework packages, so apps do not need to install or import `buffer` directly for Vue Solana transaction examples.

## Module `buffer` Has Been Externalized

If the console says `Module "buffer" has been externalized for browser compatibility`, replace direct app imports from `buffer` with `installSolanaBufferPolyfill()` from `@vue-solana/vue/buffer-polyfill` or `@vue-solana/nuxt/buffer-polyfill`, then restart the dev server. Vite may cache the previously optimized dependency.

## Nuxt SSR Fails On `ws`

Older server clients imported `@solana/kit` through the full client, which builds RPC subscriptions and pulls Node's CommonJS `ws` package into the ESM server bundle. `@vue-solana/nuxt/server` and the SSR context now use a subscription-free read-only client, so remove `vite.ssr.external: ["ws"]` from `nuxt.config.ts` after upgrading. A server client you build yourself with `createSolanaClient()` still installs subscriptions and may need the externalization.

## RPC Requests Fail With 429

A `429` (or a JSON-RPC message such as `Too many requests`) means the RPC provider's rate limit rejected the request before it ran. Check for a retry/failover transport first: pass `endpoints` and `transport` to `createSolanaPlugin()`, `createSolanaClient()`, or `createServerSolanaClient()` so a rate-limited read backs off and tries the next endpoint.

```ts
createSolanaPlugin({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250 },
    failover: { strategy: "ordered" },
  },
});
```

With default config there is no retry, so a `429` surfaces as `RPC_FAILURE`. Writes are not replayed by default: `sendTransaction`, `sendRawTransaction`, and `requestAirdrop` fail fast even when retries are configured, because submitting them twice can double-spend or duplicate a transfer. If the same endpoint keeps answering `429`, move to a keyed provider or spread reads across `endpoints`; the [RPC and Clusters guide](/guides/rpc-and-clusters#retry-and-failover) lists every option and the `RpcTransportError.details` fields.

## Balance Reads Fail

Common causes:

- The address string is not a valid Solana public key.
- The RPC endpoint is unavailable or rate-limited.
- The wallet address is on a different cluster than the configured RPC endpoint.

Check the configured cluster and endpoint with `useRpc()` or `useSolanaRpc()`.

If the shared endpoint is throttling you, a free keyed endpoint from [Chainstack or Alchemy](/concepts/clusters#hosted-rpc-providers) gives your app its own quota and a dashboard. Start on devnet, and check method availability before moving to mainnet.

## Nuxt Auto-Imports Are Missing

Make sure `@vue-solana/nuxt` is listed in `modules` and restart the Nuxt dev server after installing the package.

If TypeScript still does not recognize auto-imports, regenerate Nuxt types:

```sh
npx nuxi prepare
```

## Still Need Help?

If none of the sections above match your error, search [existing issues](https://github.com/vue-solana/vue-solana/issues) and [open a new issue](https://github.com/vue-solana/vue-solana/issues/new) with the package and version, your Vue or Nuxt version, a minimal reproduction, and the full error text. See the [Contact page](/contact) for other channels — do not open public issues for security vulnerabilities.
