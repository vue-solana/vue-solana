---
type: Guide
title: Troubleshooting
description: Common issues and solutions for Vue Solana setup, ESM/Kit migration, wallet connection, RPC rate limits, transaction signing, and Nuxt auto-imports.
tags:
  - troubleshooting
  - errors
  - wallet
  - buffer
  - nuxt
  - rpc
resource: https://github.com/vue-solana/vue-solana
timestamp: 2026-12-24T00:00:00Z
---

# Troubleshooting

Use this guide to diagnose common Vue Solana setup issues across Vue, Nuxt, TypeScript, wallet discovery, RPC calls, and transactions. The canonical, continuously updated page is [Troubleshooting](https://vue-solana-docs.vercel.app/troubleshooting).

## `@solana/web3-compat` Cannot Be Resolved

v2.0.0 removed `@solana/web3-compat` from every Vue Solana package. A missing-declaration error against that package almost always means the app still imports a deleted legacy surface (`@vue-solana/core/web3`, `@vue-solana/vue/web3`, `@vue-solana/nuxt/web3`, or a direct `@solana/web3-compat` dependency). Update those imports to the Kit equivalents — see the [Kit Migration guide](../guides/kit-migration.md). Do not add local `web3-compat` declaration shims; upgrade to `@vue-solana/*@^2` instead. The archived v1 workaround note lives at [@solana/web3-compat TypeScript Workaround (v1, archived)](../concepts/web3-compat.md).

## `ERR_PACKAGE_PATH_NOT_EXPORTED` When Requiring A Package

v3 publishes ESM only: the `require` export condition and top-level `main` field are gone. Make the importing module ESM (`"type": "module"` in `package.json`, or rename the file to `.mjs`) and use `import { createSolanaClient } from "@vue-solana/core/kit"`. Nuxt and Vite apps are unaffected. If CommonJS is unavoidable, pin `@vue-solana/*` to `^2`, which still ships a `.cjs` build.

## `Vue Solana plugin is not installed`

This means client-side code tried to use the Solana connection or wallet actions without installing the plugin. Current composables return inert SSR-safe state when Nuxt renders on the server, but real RPC and wallet operations still require the client plugin context.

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

The Nuxt module keeps the Vue Solana plugin client-only. Auto-imported composables can be called during SSR, but avoid doing direct RPC or wallet work on the server. Trigger RPC reads from client lifecycle hooks or user actions when you need the real Solana connection.

## `No Solana wallet is configured`

No wallet has been selected or manually configured. Browser wallets are discovered with `useWallets()`, but your app must select one before calling `connect()`.

```ts
const { wallets, selectWallet } = useWallets();

selectWallet(wallets.value[0]);
```

RPC reads and balance reads work without a wallet.

## No Browser Wallets Are Detected

Common causes:

- No Solana wallet extension is installed.
- The wallet extension is disabled for the current browser profile.
- The app is running in SSR or a non-browser environment.
- The wallet does not implement the Wallet Standard.

Install a Solana wallet such as Phantom, Solflare, or Backpack, then call `refreshWallets()` after the page loads.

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

The selected wallet does not expose either `solana:signAndSendTransaction` or `solana:signTransaction`. Use a wallet that supports transaction signing for the selected Solana chain.

## `Buffer is not defined`

Some Solana transaction serialization paths still expect a Node-compatible `Buffer` global. In browser Vue apps, initialize the Vue package Buffer polyfill before creating or serializing transactions. Use `@vue-solana/nuxt/buffer-polyfill` in Nuxt apps.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

The helper is provided by the framework packages, so apps do not need to install or import `buffer` directly for Vue Solana transaction examples.

## Module `buffer` Has Been Externalized

If the console says `Module "buffer" has been externalized for browser compatibility`, replace direct app imports from `buffer` with `installSolanaBufferPolyfill()` from `@vue-solana/vue/buffer-polyfill` or `@vue-solana/nuxt/buffer-polyfill`, then restart the dev server. Vite may cache the previously optimized dependency.

## Balance Reads Fail

Common causes:

- The address string is not a valid Solana public key.
- The RPC endpoint is unavailable or rate-limited.
- The wallet address is on a different cluster than the configured RPC endpoint.

Check the configured cluster and endpoint with `useRpc()` or `useSolanaRpc()`.

If the shared endpoint is throttling requests, switch to a free keyed endpoint from [Chainstack or Alchemy](../concepts/clusters.md#hosted-rpc-providers). Start on devnet and check method availability before moving to mainnet: the same method can be included on devnet but paid-only or restricted on mainnet, or require an archive plan.

## Nuxt Auto-Imports Are Missing

Make sure `@vue-solana/nuxt` is listed in `modules` and restart the Nuxt dev server after installing the package.

If TypeScript still does not recognize auto-imports, regenerate Nuxt types:

```sh
npx nuxi prepare
```

## Mobile Wallet Adapter Is Not Detected

Android MWA web registration works only on Android browsers served over HTTPS, with a compatible mobile wallet installed and `mobileWallet` not disabled. Desktop, iOS, Firefox/Brave/Opera Android, and SSR/non-browser environments are unsupported. Open the app in Android Chrome and call `refreshWallets()` after the page loads.

## iOS Wallet Link Does Not Complete

iOS wallet support uses Phantom, Solflare, and Backpack universal links. Keep the work client-side, make sure `redirectUrl` returns to the page that installs the plugin, call `refreshWallets()` after the redirect, and call `handleSolanaIosWalletCallback()` when using core helpers directly. A silent restore never launches an iOS wallet link; use a visible `connect()` action to start a new approval.

## Nuxt SSR Fails On `ws`

Use `@vue-solana/nuxt/server` (`useServerSolanaClient()`) and the SSR context's subscription-free read-only client instead of importing `@solana/kit` through a full client on the server. Remove `vite.ssr.external: ["ws"]` after upgrading.

## RPC Requests Fail With 429

Pass `endpoints` and `transport` to `createSolanaPlugin()`, `createSolanaClient()`, or `createServerSolanaClient()` for opt-in HTTP retry/failover. Default config has no retry, so a `429` surfaces as `RPC_FAILURE`. Writes (`sendTransaction`, `sendRawTransaction`, `requestAirdrop`) are never replayed by default. See [RPC and Clusters](https://vue-solana-docs.vercel.app/guides/rpc-and-clusters#retry-and-failover).

## Still Need Help?

If none of the sections above match your error, search [existing issues](https://github.com/vue-solana/vue-solana/issues) and [open a new issue](https://github.com/vue-solana/vue-solana/issues/new) with the package and version, your Vue or Nuxt version, a minimal reproduction, and the full error text. See the [Contact page](https://github.com/vue-solana/vue-solana/blob/main/apps/docs/content/contact.md) for other channels — do not open public issues for security vulnerabilities.
