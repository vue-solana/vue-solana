---
type: Package Reference
title: "@vue-solana/vue API Reference"
description: Vue plugin, provide/inject context, and composables for Solana wallet and RPC integration.
tags:
  - vue
  - API
  - plugin
  - composables
  - wallet
resource: https://github.com/vue-solana/vue-solana
timestamp: 2025-07-17T00:00:00Z
---

# `@vue-solana/vue` API Reference

The root export remains supported for existing apps. For composables, prefer direct subpath imports in new code so bundlers do not need to evaluate the full Vue package barrel:

```ts
import { useRpc } from "@vue-solana/vue/useRpc";
import { useWallet } from "@vue-solana/vue/useWallet";
```

Available package subpaths:

- `@vue-solana/vue/buffer-polyfill`
- `@vue-solana/vue/useAction`
- `@vue-solana/vue/useRequest`
- `@vue-solana/vue/useSubscription`
- `@vue-solana/vue/useTrackedData`
- `@vue-solana/vue/useSignIn`
- `@vue-solana/vue/useSolanaPay`
- `@vue-solana/vue/useSolanaPayConfirmation`
- `@vue-solana/vue/useSolanaQrCode`
- `@vue-solana/vue/useSolanaQrScanner`
- `@vue-solana/vue/useSelectedWalletAccount`
- `@vue-solana/vue/useSignTransactions`
- `@vue-solana/vue/useSignAndSendTransactions`
- `@vue-solana/vue/useClientCapability`
- `@vue-solana/vue/useComputeBudget`
- `@vue-solana/vue/usePayer`
- `@vue-solana/vue/useIdentity`
- `@vue-solana/vue/usePlanTransaction`
- `@vue-solana/vue/usePlanTransactions`
- `@vue-solana/vue/useSendTransaction`
- `@vue-solana/vue/useSendTransactions`
- `@vue-solana/vue/swr`
- `@vue-solana/vue/useSolana`
- `@vue-solana/vue/useSolanaClient`
- `@vue-solana/vue/useRpc`
- `@vue-solana/vue/useConnection`
- `@vue-solana/vue/useAccountInfo`
- `@vue-solana/vue/useBalance`
- `@vue-solana/vue/useProgramAccounts`
- `@vue-solana/vue/useWallet`
- `@vue-solana/vue/useWalletAccountMessageSigner`
- `@vue-solana/vue/useWalletAccountTransactionSendingSigner`
- `@vue-solana/vue/useWalletAccountTransactionSigner`
- `@vue-solana/vue/useWallets`
- `@vue-solana/vue/useTransaction`
- `@vue-solana/vue/useTransactionConfirmation`
- `@vue-solana/vue/useTransactionDiagnostics`
- `@vue-solana/vue/useSignatureStatus`
- `@vue-solana/vue/useSimulateTransaction`
- `@vue-solana/vue/useTransactionHistory`
- `@vue-solana/vue/useSignMessage`
- `@vue-solana/vue/useSignAndSendTransaction`
- `@vue-solana/vue/useSignTransactionMessageWithSigners`
- `@vue-solana/vue/useTokenAccounts`
- `@vue-solana/vue/useTokenBalance`
- `@vue-solana/vue/useTokenPortfolio`
- `@vue-solana/vue/kit`

Use `@vue-solana/vue/kit` for the Kit API — it re-exports all of `@solana/kit`, so `createSolanaClient`, `address`, `lamports`, the types `Address`, `Commitment`, `Rpc`, `Signature`, `SolanaRpcApi`, `SolanaClient`, and everything else need no extra dependency — and `@vue-solana/vue/useSolanaClient` for the Kit client composable. Use `@vue-solana/vue/buffer-polyfill` when browser transaction code needs the Buffer polyfill. Import `installSolanaBufferPolyfill()` as a named import and call it; a bare side-effect import installs nothing, because every `@vue-solana/*` package is marked `"sideEffects": false`. Direct `@vue-solana/core/*` imports remain supported for lower-level core usage.

## `createSolanaPlugin(options?)`

Installs the Solana context into a Vue app.

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
    commitment: "confirmed",
    mobileWallet: {
      appIdentity: {
        name: "My Vue Solana App",
        uri: "https://example.com",
        icon: "favicon.ico",
      },
    },
    iosWallet: {
      redirectUrl: "https://example.com/wallet-callback",
    },
  }),
);
```

`VueSolana` is an alias for `createSolanaPlugin`.

The returned object exposes `context` (the live injected context, available after `install()`) and `dispose()`, which stops the Wallet Standard discovery subscription and the deferred bootstrap. Vue has no plugin unmount hook, so call it from your own teardown:

```ts
const solana = createSolanaPlugin({ cluster: "devnet" });
createApp(App).use(solana);
// on teardown
solana.dispose();
```

It is safe to call repeatedly and before `install()`. Nuxt apps need no code: the module's runtime plugin wires it to `vueApp.onUnmount()`.

`mobileWallet` controls Android Mobile Wallet Adapter registration. It defaults to enabled on supported Android Chrome clients, accepts `RegisterSolanaMobileWalletOptions`, and can be disabled with `mobileWallet: false`.

`iosWallet` controls iOS browser wallet universal-link entries. It defaults to enabled on iOS browser clients, accepts app identity, redirect URL, and `storage` (`"local"` by default, `"session"` for per-tab state) options, and can be disabled with `iosWallet: false`.

The plugin accepts `payer` as a Kit `TransactionSigner` and `payerSecretKey` as a base64 64-byte Ed25519 keypair (secret key first). A client-sent transaction requires one of those signers. `payerSecretKey` derives its address at client creation from the unverified public half, so treat `payer.address` as unconfirmed until the first signature succeeds, and a mismatched keypair is rejected at the first signature rather than at creation. Signing imports the key through WebCrypto, which browsers expose only in a secure context (`https`, or `http` on `localhost`). These options are for direct Vue/core clients only: Nuxt's public runtime config must never receive a raw secret or `payerSecretKey`. The default client uses the official `solanaRpc()` and `rpcAirdrop()` composition when no `commitment` is configured (a configured `commitment` builds the same stack explicitly so it reaches the RPC layer), and `solanaRpc()` installs the transaction planner and the plan-signing and plan-sending executors itself; the old custom fallback sender is not used.

## `useSolana()` / `tryUseSolana()`

`useSolana()` returns the full injected Vue Solana context. If the plugin has not been installed, such as during Nuxt SSR before the client-only plugin runs, it returns a fresh inert SSR-safe context per call (not a singleton) instead of throwing. Runtime RPC and wallet actions still require the plugin-provided client context. `tryUseSolana()` returns the injected context or `null` without creating a fallback.

## `useSolanaClient()`

Returns the `@solana/kit` client from the injected context as `{ client, rpc }`. It is the recommended RPC path and the replacement for `useRpc().connection` (now `client`) and the deprecated `useConnection()` alias:

```ts
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { client, rpc } = useSolanaClient();
const slot = await rpc.getSlot().send(); // bigint
```

`client.rpc` exposes the read-only `@solana/kit` RPC API. Read calls return `bigint` numerics and `Uint8Array` account data — not `Buffer`. In Nuxt SSR before the client-only plugin runs, it follows `useSolana()` and throws the "Vue Solana plugin is not installed" error instead of returning an inert client. For the full before/after map, see the [Kit Migration guide](../guides/kit-migration.md).

The package root also exports the `SolanaClient` type and the `UseSolanaClientReturn`, `UseSolanaWalletReturn`, and `UseSignAndSendTransactionReturn` aliases, so app code can name a client handle or a composable return without importing `@vue-solana/core` or writing `ReturnType<typeof useSolanaClient>`.

## `useRpc()`

Returns RPC state and the injected Kit client:

- `cluster`
- `endpoint`
- `endpoints`
- `wsEndpoint`
- `status`
- `error`
- `latestBlockhash`
- `checkConnection()`
- `client`

`error` is `SolanaError | null`. For example, connection checks normalize RPC failures to `RPC_FAILURE` while preserving the original thrown value on `error.cause`. Wallet boot failures (mobile-wallet registration, persisted-wallet auto-connect, iOS callback handling) report `WALLET_FAILURE`, or `USER_REJECTED` when the wallet reports a rejection; `checkConnection()` and a successful `connect()` clear the ref.

## `useConnection()`

Returns the injected Kit `client`. Deprecated in favor of `useSolanaClient()`; kept as a backward-compatible alias in v2.

## `useWallet()`

Returns wallet state and actions:

- `wallet`
- `publicKey`
- `connected`
- `connecting`
- `disconnecting`
- `loading`
- `capabilities`
- `canConnect`
- `canDisconnect`
- `canSignMessage`
- `canSignTransaction`
- `canSignAllTransactions`
- `canSignAndSendTransaction`
- `setWallet(wallet)`
- `connect()`
- `disconnect()`
- `retryAutoConnect()`

`retryAutoConnect()` retries the silent restore after a wallet extension injects later than the plugin's boot attempt. It resolves `true` when the selected wallet is connected, `false` when there is nothing to restore or the restore is suppressed, and never rejects. It stops after an explicit disconnect, a `USER_REJECTED` silent connect, or a silent connect that reports no prior authorization, until a wallet is selected again.

## `useWallets()`

Returns discovered wallet metadata and selection actions. Browser extension wallets, Android Mobile Wallet Adapter wallets, and supported iOS browser wallets share this list:

- `wallets`
- `selectedWallet`
- `refreshWallets()`
- `selectWallet(wallet)`

`refreshWallets()` only updates discovered wallet metadata, and `selectWallet(wallet)` only chooses the active wallet. Call `connect()` from `useWallet()` to enter the connected state.

For wallet behavior and platform support, see [Wallet Support](../guides/wallets.md).

## `useBalance(address, commitment?)`

Loads the lamport balance (as a number) for an address string.

`useBalance()` parses the address string through `parseAddress()`. Invalid address strings set a normalized `INVALID_ADDRESS` error before any RPC call is made.

Returns:

- `balance`
- `loading`
- `error`
- `refresh()`

## `useTokenAccounts(owner, options?)`

Loads all SPL token accounts for a wallet owner address.

Options:

- `commitment`: RPC commitment for the read.
- `programId`: filter by a single token program (`TOKEN_PROGRAM_ID` or `TOKEN_2022_PROGRAM_ID`). By default queries both.

Returns:

- `tokenAccounts`
- `loading`
- `error`
- `refresh()`

Null input clears state without calling RPC. Invalid address strings set `error` before any RPC call.

## `useTokenBalance(mint, owner)`

Loads the SPL token balance for a specific mint and owner, deriving the associated token account (ATA) automatically.

Returns:

- `balance`: `bigint | null` (the raw token amount, or `null` if the ATA does not exist)
- `decimals`: `number | null`
- `loading`
- `error`
- `refresh()`

Null `mint` or `owner` clears state without calling RPC. Missing ATA returns `null` balance and decimals (not an error).

## `useTokenPortfolio(owner, options?)`

Loads a reactive, read-only classic SPL token portfolio grouped by mint. `commitment`, `invalidateOnSlot` (default `true`, disabled automatically when the client has no slot notifications), and `includeToken2022` (loaded through a dynamic import of the opt-in core subpath) accept refs or getters.

Returns:

- `items`, `byMint`, and `totals`: per-instance derived computed refs that are empty until a successful read and clear immediately when a read fails or the owner changes
- `portfolio`: the full core result ref, including `unresolvedMints`
- `status`, `loading`, `error`, `slotStatus`, `slotError`, and `refresh()`

A null owner disables both the read and the slot subscription. Newer reads supersede older ones via `useRequest`; slot notifications that arrive during an in-flight read are coalesced into one follow-up read. `refresh()` resolves with `undefined` on failure, so render `error` rather than relying on a thrown value.

## Error Handling

Composable `error` refs use normalized `SolanaError` values for common failures, including wallet selection, unsupported features, user rejection, invalid addresses, transaction timeouts, RPC failures, and wallet-selection storage failures.

```ts
import { isSolanaError } from "@vue-solana/core/errors";

const sendTransaction = useSignAndSendTransaction();

try {
  await sendTransaction.execute(transaction, { confirm: true });
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "NO_WALLET_SELECTED":
        // Ask the user to choose a wallet.
        break;
      case "USER_REJECTED":
        // Keep the user on the same screen and let them retry.
        break;
      case "TRANSACTION_TIMEOUT":
        // Show the submitted signature if one is available.
        break;
      case "RPC_FAILURE":
        // Surface a retry action and log error.cause for diagnostics.
        break;
    }
  }
}
```

## `useAccountInfo(address, options?)`

Loads normalized account data (`executable`, `lamports`, `owner`, `space`, `data` as `Uint8Array`) for an address string.

Options:

- `commitment`: RPC commitment for the read.
- `subscribe`: defaults to `false` (one-shot, SSR-safe). Set to `true` to seed from `getAccountInfo()` and keep `accountInfo` live via `accountNotifications`; requires a client with RPC subscriptions (`wsEndpoint`) and stops on component scope disposal. There is no `stopWatching()` API.

Returns:

- `accountInfo`
- `loading`
- `error`
- `refresh()`

Null input clears state without calling RPC. Invalid address strings set `error` and do not call `getAccountInfo()`.

## `useProgramAccounts(programId, options?)`

Loads accounts owned by a program id, with optional `getProgramAccounts()` filters and data slicing.

> Warning: `useProgramAccounts()` can be expensive. Each refresh may scan a large program-owned account set, consume significant RPC credits, hit provider rate limits, or time out. Do not run broad scans from high-traffic UI paths. Use narrow `filters`, `dataSlice`, caching, indexing, pagination strategies, or dedicated RPC infrastructure for production reads.

Options:

- `commitment`: RPC commitment for the read.
- `filters`: `dataSize` or `memcmp` filters forwarded to `getProgramAccounts()`, including optional `memcmp.encoding`.
- `dataSlice`: byte range returned for each account's data.

Returns:

- `accounts`
- `loading`
- `error`
- `refresh()`

Null input clears state without calling RPC. Invalid program id strings set `error` and do not call `getProgramAccounts()`.

## `useTransaction(handler, options?)`

Wraps an async transaction handler with state.

Options:

- `timeoutMs`: rejects `execute()` if the handler does not resolve before this many milliseconds.
- `timeoutMessage`: custom error message for timeout failures. Defaults to `Transaction did not return a result before timing out.`

Returns:

- `signature`
- `loading`
- `error`
- `execute(...args)`

## `useSignAndSendTransaction()`

Uses the current connection and configured wallet to sign and send a transaction.

By default, `execute(transaction, options?)` returns after submission and sets `status` to `sent`. Pass `confirm: true` to wait for confirmation after the signature is submitted:

```ts
await sendTransaction.execute(transaction, {
  confirm: true,
  confirmation: { commitment: "confirmed", timeoutMs: 60_000 },
  skipPreflight: false,
});
```

Returns:

- `signature`
- `confirmation`
- `status`: `idle`, `sending`, `sent`, `confirming`, `processed`, `confirmed`, `finalized`, or `error`
- `loading`
- `error`
- `execute(transaction, options?)`

The submitted signature remains available if confirmation times out or RPC confirmation fails, so apps can still link users to an explorer.

## `useSimulateTransaction()`

Simulates raw wire transaction bytes without submitting them and without requiring a `payer`. The result is the normalized core `SimulatedTransactionResult`; a non-null `err` is simulation data, not a thrown error.

```ts
const { data, status, loading, error, execute, reset } = useSimulateTransaction();
await execute(transaction, { replaceRecentBlockhash: true });
```

Returns:

- `data`: `SimulatedTransactionResult | null`
- `status`: `idle`, `simulating`, `simulated`, or `error`
- `loading`
- `error`
- `execute(transaction, options?)`
- `reset()`

A new execution aborts the previous one; the composable also aborts in-flight work when its Vue scope is disposed. Missing `rpc.simulateTransaction` throws `MISSING_CLIENT_CAPABILITY` at setup.

## `useComputeBudget()`

Resolves a local fee policy against a reactive Kit transaction message without signing or sending it. `useFeePolicy()` is an alias.

```ts
const { budget, message, status, loading, error, apply, refresh, reset } = useComputeBudget(
  messageRef,
  { mode: "standard", maxLamports: 6_000n },
  { simulationResult: simulationResultRef },
);

await apply();
```

Returns:

- `budget`: `FeeBudget | null`, including compute-unit limit, price, priority/base/estimated fees, `capped`, and `cappedBy`
- `message`: the policy-applied Kit message
- `status`: `idle`, `computing`, `computed`, or `error`
- `loading`
- `error`
- `apply()` and `refresh()` (the same resolver)
- `reset()`

Reactive message, policy, and simulation changes supersede in-flight work; scope disposal aborts it. Without a simulation source, setup requires `rpc.simulateTransaction` and throws `MISSING_CLIENT_CAPABILITY` when it is absent. Values are local estimates, not send-time guarantees.

## `useSendPolicy()`

```ts
const {
  message,
  budget,
  lifetime,
  confirmation,
  notes,
  status,
  loading,
  error,
  apply,
  refresh,
  reset,
} = useSendPolicy(
  messageRef,
  { fee: { mode: "standard" }, confirmation: "confirmed" },
  { simulationResult: simulationResultRef, currentBlockHeight: currentBlockHeightRef },
);
```

Advisory send-time decision: applies `resolveSendPolicy()` reactively, or skips fees with `fee: null`. `lifetime.status` is `fresh|stale|unknown`; `notes` explains defaults/caveats. Supersedes in-flight work, SSR inert, never signs/sends/polls. Nuxt auto-import: `useSolanaSendPolicy()`.

## `useTransactionHistory()`

Lists signature metadata for a reactive address source without fetching parsed transaction bodies or requiring a connected wallet or `payer`.

```ts
const { data, items, hasMore, status, loading, loadingMore, error, refresh, loadMore, reset } =
  useTransactionHistory(address);

await refresh();
if (hasMore.value) await loadMore();
```

Returns:

- `data`: `TransactionHistoryResult | null`; `items` and `hasMore` are computed aliases.
- `status`: `idle`, `loading`, `loaded`, or `error`
- `loading`, `loadingMore`, `error`
- `refresh()`, `loadMore()`, `reset()`

`refresh()` replaces page 1 and supersedes and aborts in-flight work. `loadMore()` appends the next older page using `nextBefore` and is a no-op without a cursor. Address, `limit`, `commitment`, and `until` changes reload page 1; scope disposal aborts pending requests. Missing `rpc.getSignaturesForAddress` throws `MISSING_CLIENT_CAPABILITY` at setup. In Nuxt, use `useSolanaTransactionHistory()`.

## `useTransactionDiagnostics()`

Joins a reactive signature/history item, simulation result, error, fee budget, and app-supplied program labels into a pure diagnostic report. It never calls RPC, decodes instructions, interprets memos, categorizes token transfers, or retries.

```ts
const { report, status, error, loading, refresh, reset } = useTransactionDiagnostics(failedItem, {
  simulationResult,
  error,
  feeBudget,
  labels: { [programAddress]: "My program" },
});

await refresh();
```

`status` is `idle`, `building`, `built`, or `error`. Source changes supersede in-flight builds; scope disposal resets the composable. It is SSR-inert unless `immediate: true`. In Nuxt, use `useSolanaTransactionDiagnostics()`.

## `useSignMessage()`

Uses the current connected wallet to sign arbitrary message bytes for wallet-auth flows. Message signing is not transaction signing: signed messages do not authorize token transfers, account changes, or on-chain execution.

```ts
const { canSignMessage, connected } = useWallet();
const signMessage = useSignMessage();

if (connected.value && canSignMessage.value) {
  const message = new TextEncoder().encode("Sign in to example.com: nonce-123");
  const { signature } = await signMessage.execute(message);
}
```

Returns:

- `signedMessage`
- `signature`
- `status`: `idle`, `signing`, `signed`, or `error`
- `loading`
- `error`
- `execute(message)`

Apps should render message-auth UI only when `useWallet().canSignMessage` is true. Unsupported wallets throw `Solana wallet does not support signMessage`.

## `useTransactionConfirmation(options?)`

Waits for a submitted signature to reach a requested commitment without coupling confirmation to the send step.

```ts
const confirmation = useTransactionConfirmation({ commitment: "confirmed" });

await confirmation.confirm(signature, { timeoutMs: 60_000 });
```

Returns:

- `signature`
- `confirmation`
- `status`: `idle`, `confirming`, `processed`, `confirmed`, `finalized`, or `error`
- `loading`
- `error`
- `confirm(signature, options?)`
- `reset()`

For explorer links, render after `signature` is set. For devnet, use a URL such as `https://explorer.solana.com/tx/${signature}?cluster=devnet`. Treat both `mainnet` and the legacy `mainnet-beta` alias as the mainnet explorer cluster; use `testnet` or `localnet` to match the app cluster.

An aborted confirmation rejects and stores `RPC_FAILURE` with the abort reason on `error.cause`: the composable's `error` ref is typed `SolanaError`, so it does not pass a raw abort reason through. Call `confirmTransactionSignature()` directly when you need the caller's reason unchanged.

## `useSignatureStatus(signature, options?)`

Reads the current status for a submitted signature. Pass `pollIntervalMs` to poll. Polling intervals are cleaned up on component unmount.

Options:

- `pollIntervalMs`: interval in milliseconds for repeated `getSignatureStatuses()` calls.
- `searchTransactionHistory`: forwards to `getSignatureStatuses()` for older signatures.

There is no per-call `commitment`: `getSignatureStatuses` accepts none, so reads use the commitment baked into the endpoint. Set it on the endpoint or `createSolanaPlugin`. For a per-call commitment use `useTransactionConfirmation()`, or `confirmTransactionSignature()` in `@vue-solana/core`.

Returns:

- `status`
- `loading`
- `error`
- `refresh()`
- `stopPolling()`

Null input clears state without calling RPC. Invalid signatures are rejected before RPC: the signature must be base58-encoded and decode to exactly 64 bytes. Invalid `pollIntervalMs` values less than or equal to `0` set an `INVALID_INPUT` `SolanaError` and do not start polling. Calling `stopPolling()` clears the current timer and prevents further automatic ticks — until the watched signature changes, which restarts polling for the new signature.

## `useAction(action, options?)`

Generic async action state machine. Accepts any async function that receives a fresh `AbortSignal` per call and tracks state through Vue reactive refs.

```ts
const { data, dispatch, error, isRunning, reset, status } = useAction(
  async (signal, address) => {
    const { value } = await client.rpc.getBalance(address).send({ abortSignal: signal });
    return value;
  },
  {
    onSuccess: (data) => console.log("balance", data),
    onError: (cause) => console.error(cause),
  },
);
```

- `dispatch(...args)` always invokes the latest closure, so handlers reading reactive state never see stale values. `dispatch` keeps a stable identity across the component lifetime. Calling `dispatch` again while a call is in flight aborts the previous call; superseded calls reject with an abort reason and never corrupt state.
- `status`: `idle`, `running`, `success`, or `error`. Failures surface on `error` while the previous `data` is preserved for stale-while-revalidate rendering.
- `reset()` clears data and error and aborts any in-flight dispatch.
- Built on `createSolanaActionStore` from `@vue-solana/core/action`, shared with non-Vue consumers.

## `useClientCapability(capability, options?)`

Synchronous fail-fast assertion that a capability is installed on the (loosely-typed) Solana client. Accepts one capability name or an array. Throws `MissingClientCapabilityError` — with `hookName`, `capabilities`, and `providerHint` fields — if any requested capability is missing, so a misconfigured client fails during setup with a clear error instead of a cryptic `undefined is not a function` later.

```ts
import { useClientCapability } from "@vue-solana/vue/useClientCapability";

useClientCapability(["planTransaction"], {
  hookName: "usePlanTransaction",
  providerHint:
    "Install a planner plugin, e.g. `createClient().use(rpcTransactionPlanner())` from `@solana/kit-plugin-rpc`.",
});
```

The default `providerHint` points at adding the corresponding `@solana/kit` plugin with `createClient().use(...)`.

## `usePayer()` / `useIdentity()`

Return the client's signers as `Ref<TransactionSigner>`.

- `usePayer()`: the signer that pays transaction fees and storage costs. The default Vue client exposes a `payer` when it is supplied through plugin options; a custom client can install a signer plugin (e.g. `createClient().use(generatedPayer())` from `@solana/kit-plugin-signer`).
- `useIdentity()`: the acting identity signer — the wallet whose assets the application acts upon. Requires the client `identity` capability (e.g. `createClient().use(generatedIdentity())`).

Both throw `MissingClientCapabilityError` with a signer-plugin hint when the capability is missing, and re-read the current signer on change when the client advertises `subscribeToPayer` / `subscribeToIdentity`.

## `usePlanTransaction()` / `usePlanTransactions()`

Plan a transaction message (or full transaction plan) from instruction inputs without signing or sending, using the official planner installed by the default client. Custom clients must provide `rpcTransactionPlanner()` from `@solana/kit-plugin-rpc`.

```ts
const { transactionMessage, status, loading, error, execute } = usePlanTransaction();
await execute(instructionInput, { abortSignal });
```

- `usePlanTransaction()` returns `transactionMessage`, `status` (`idle`, `planning`, `planned`, `error`), `loading`, `error`, and `execute(input, config?)`.
- `usePlanTransactions()` returns `transactionPlan` with the same status/loading/error/execute shape and produces a plan of possibly multiple transaction messages.
- `config` accepts an optional `abortSignal`. Starting a new `execute()` while one is in flight aborts the previous call; unmounting the owning component also aborts in-flight work.
- Both throw a clear capability error when the client does not plan (e.g. `rpcTransactionPlanner` is not installed).

## `useSendTransaction()` / `useSendTransactions()`

Plan, sign, submit, and confirm transactions through the official `ClientWithTransactionSending` capability installed by `createSolanaClient()` and `createSolanaPlugin()`. The default composition uses `solanaRpc()` and `rpcAirdrop()`, and `solanaRpc()` installs the transaction planner and the plan-signing and plan-sending executors itself; the old custom fallback sender is not used. The official executor waits for `confirmed` commitment before `execute()` resolves, so `status` becomes `sent` only after send-and-confirm completes. There is no wallet popup.

Reserve these for trusted contexts (relayer, automated flows): the client signs with its own keypairs, so do not register app-signing keypairs on a client exposed to end-user browsers. Configure `payer` directly for a Vue/core client, but never put `payerSecretKey` or a raw secret in Nuxt public runtime config.

```ts
const single = useSendTransaction(); // data.context.signature is the submitted Signature
const batch = useSendTransactions(); // resolves to the full plan result tree
await single.execute(instructionInput, { abortSignal });
```

- `useSendTransaction().execute()` accepts instructions, an instruction plan, a transaction message, or a single transaction plan; `status` is `idle`, `sending`, `sent`, or `error`.
- `useSendTransactions().execute()` accepts instructions or a transaction plan (messages and nested batches), parallel where possible, sequential where dependencies require it.
- Both surface `status`, `loading`, `error`, and `data`. Starting a new `execute()` while one is in flight aborts the previous call; unmounting the owning component also aborts in-flight work. Superseded or cancelled attempts reject, so check the rejection's `cause` (e.g. an `AbortError` `DOMException`) to tell it apart from a real failure.

## `useSignTransactions()`

Signs multiple serialized transactions in a single wallet request, preferring the wallet's batch `signTransactions` capability and falling back to `signAllTransactions` (the legacy naming) when only that is present.

```ts
const { signedTransactions, status, loading, error, execute } = useSignTransactions();
const signed = await execute(transactions); // SolanaTransaction[]
```

- `status`: `idle`, `signing`, `signed`, or `error`.
- In the Wallet Standard a batch request is atomic: every transaction is signed or the request rejects. A failure clears the previous result.

## `useSignAndSendTransactions()`

Signs and sends multiple serialized transactions in a single wallet request, returning one signature per transaction. Prefers the wallet's batch `signAndSendTransactions` capability and falls back to sending singular `signAndSendTransaction` requests in sequence.

```ts
const { signatures, status, loading, error, execute } = useSignAndSendTransactions();
const sigs = await execute(transactions, options); // Signature[]
```

- `status`: `idle`, `sending`, `sent`, or `error`.
- When the sequential fallback fails partway through, `execute()` rejects with `PartialSignAndSendError` (a `SolanaError`), carrying `.signatures` for the transactions already sent so a retry can skip them. There is no batch rollback in the wallet.
- The whole batch is subject to a 120 second timeout.

## Wallet account signers

Three composables adapt a wallet account to the Kit signer interfaces so it can be passed anywhere Kit expects a signer. Each accepts the account object from `useWallets()` / `useSelectedWalletAccount()` or its address, optionally inside a ref or getter; the signer's `address` is reactive and follows an account switch. An empty ref makes `address` and signing throw `INVALID_INPUT`.

```ts
const [selectedAccount] = useSelectedWalletAccount();
const messageSigner = useWalletAccountMessageSigner(selectedAccount);
const transactionSigner = useWalletAccountTransactionSigner(selectedAccount, "solana:devnet");
const sendingSigner = useWalletAccountTransactionSendingSigner(selectedAccount, "solana:devnet");
```

- `useWalletAccountMessageSigner(account)` returns a Kit `MessageModifyingSigner` (`modifyAndSignMessages`).
- `useWalletAccountTransactionSigner(account, chain)` returns a Kit `TransactionModifyingSigner` (`modifyAndSignTransactions`). It signs one wire transaction per request, preserves the lifetime constraint the caller attached, and derives a fresh one from the signed message when the wallet rewrites the message bytes.
- `useWalletAccountTransactionSendingSigner(account, chain)` returns a Kit `TransactionSendingSigner`: the wallet signs and submits, and the signer resolves signature bytes. For one transaction it prefers the singular `signAndSendTransaction` request when available; otherwise it uses the batch request, or falls back to one singular request per transaction in sequence. A fallback that fails partway throws `PartialSignAndSendError` with the signatures that already landed. Each send request times out after 120 seconds with `TRANSACTION_TIMEOUT`.
- The modifying interfaces are deliberate: a wallet may rewrite a message or transaction before signing. Batches are rejected with `WALLET_FEATURE_UNSUPPORTED` rather than opening one wallet prompt per item.
- Signing uses the connected wallet: no wallet throws `NO_WALLET_SELECTED`, a disconnected wallet throws `WALLET_NOT_CONNECTED`, and a different connected account throws `INVALID_INPUT`.
- `chain` must start with `solana:` (`solana:devnet`, `solana:mainnet`, …). It is validated at creation and not forwarded with the request. When the account is passed as an object that declares `chains`, the signer also rejects a chain the account does not support.
- The transaction-modifying signer keeps the lifetime constraint the caller attached, or derives a fresh one from the signed message when the wallet rewrote the message bytes.

## `useSignTransactionMessageWithSigners()`

Signs a Kit `TransactionMessage` with multiple signers — attached account-meta/fee-payer signers, `extraSigners`, the connected wallet (bridged with core's `resolveWalletTransactionSigner()`), and `client.payer` / `client.identity` — without ever sending it. Nuxt auto-imports it as `useSolanaSignTransactionMessageWithSigners()`.

```ts
const { signedTransaction, status, loading, error, sign, reset } =
  useSignTransactionMessageWithSigners();
const partiallySigned = await sign(message, [createNoopSigner(externalCoSignerAddress)]);
```

- `sign(message, extraSigners?, options?)` returns a Kit `Transaction` (also stored in `signedTransaction`); `status` is `idle`, `signing`, `signed`, or `error`, and `loading` is a computed boolean. Signing runs in two phases: non-wallet modifying signers run sequentially, then the wallet bridge runs last (only while its address is still required), then partial signers run concurrently over the final bytes (one transaction per call).
- `createNoopSigner()` placeholders are skipped and may leave their slot `null`; non-noop partial signers must return a non-zero 64-byte signature for their own address, and `signatures` is rebuilt with exactly the final required signer keys in message order (extra keys stripped). Any other unsigned or all-zero required slot rejects with `INVALID_INPUT`. Merge external co-signer signatures into `signatures` and call `assertIsFullySignedTransaction()` from `/kit` before sending explicitly yourself. Sending-only signers are never invoked.
- Per address, an already-attached signer wins, then `extraSigners`, then the connected wallet, then `client.payer` / `client.identity`. A missing fee payer falls back to the first client signer, wallet signer, or pool signer. When `wallet` is `null`, `extraSigners` and client signers can sign alone (`NO_WALLET_SELECTED` only if required signatures remain uncovered). A disconnected or non-`signTransaction` selected wallet is never consulted eagerly and only fails with `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` when an uncovered required signature needs it; uncovered addresses that do not belong to the selected wallet reject with `INVALID_INPUT`.
- Calling `sign()` again aborts the prior `AbortSignal` and supersedes state updates; `reset()` aborts in-flight signing and resets `signedTransaction`, `status`, and `error`; scope disposal aborts in-flight signing and clears `signedTransaction` without writing `status` or `error`; `options.abortSignal` cancels a single call. A cancelled call never writes `error` or `"error"` status and rejects with `signal.reason ?? createAbortError()` (an `AbortError` by default). Never submits via `client.rpc.sendTransaction` or `wallet.signAndSendTransaction`.
- Error policy: `INVALID_INPUT` for malformed input, account switches, partial/modifier contract violations, uncovered signers while an unrelated wallet is selected, and unexpected non-wallet signer failures (non-SolanaError wallet rejections map to `USER_REJECTED`, other non-wallet failures normalize with `INVALID_INPUT` unless already a core `SolanaError`); `NO_WALLET_SELECTED` when `wallet` is `null` and signatures remain uncovered; `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` when the uncovered signature needs the selected wallet; `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` from the wallet bridge.
- Core helper: `resolveWalletTransactionSigner(wallet)` from `@vue-solana/core/wallet` (or core root) returns a Kit `TransactionModifyingSigner` (`modifyAndSignTransactions`) for `wallet.publicKey` that calls `wallet.signTransaction()` one wire transaction at a time, decodes the returned bytes, pairs them with their signature (verifying it against `messageBytes`, `INVALID_SIGNATURE` on mismatch), and keeps or re-derives `lifetimeConstraint`.

## `useSelectedWalletAccount()`

App-wide selected wallet account state, mirroring `@solana/react`'s `SelectedWalletAccountContextProvider`. Call `provideSelectedWalletAccount(options?)` once near the root of your app, or mount the `SelectedWalletAccountProvider` component; then read state anywhere.

```ts
// Root of your app:
<SelectedWalletAccountProvider>
  <App />
</SelectedWalletAccountProvider>
```

```ts
const [selectedWalletAccount, setSelectedWalletAccount, filteredWallets] =
  useSelectedWalletAccount();
```

- Returns a tuple: the selected account ref (`SelectedWalletAccount | null`), a setter accepting the account or `null` to clear, and a computed list of filtered wallets.
- `SelectedWalletAccount` adds `walletName` to a discovered account. The setter persists the selection as `${walletName}:${accountAddress}` through `stateSync` (defaults to `localStorage`; pass `null` to disable) and syncs across tabs via the `storage` event.
- Options: `filterWallet(walletName, account)` — return `false` to hide an account (a wallet with no remaining accounts is hidden entirely).
- Throws `useSelectedWalletAccount must be used inside a SelectedWalletAccountProvider` when called outside a provider.
- In Nuxt, the runtime plugin installs this context app-wide automatically; mounting your own `SelectedWalletAccountProvider` shadows it with custom options.

## `useRequest(source, options?)`

One-shot SWR request over any async source: a request function `(signal) => Promise<T>`, a Kit request object (anything with `send()`), a `ref`/`computed` of either, or `null` to disable.

```ts
const { data, error, status, refresh } = useRequest(
  computed(() => (someAddress.value ? rpc.getBalance(someAddress.value) : null)),
  { getAbortSignal: () => AbortSignal.timeout(5_000) },
);
```

Statuses: `fetching`, `success`, `error`, `disabled`. While a revalidation runs, the previous `data` stays populated. `refresh()` re-fires manually. Changing a ref source re-fires; a `null` source clears state and reports `disabled`.

## `useSubscription(source, options?)`

Live data from Kit reactive stream sources (duck-typed on `reactiveStore()`), for example `rpcSubscriptions.slotNotifications()` or `rpcSubscriptions.accountNotifications(address)`. The connection tears down on unmount.

```ts
const { data, error, status, reconnect } = useSubscription(
  computed(() => (someAddress.value ? rpcSubscriptions.slotNotifications() : null)),
  { onError: (cause) => console.error(cause) },
);
```

Statuses: `loading`, `loaded`, `error`, `disabled`. `reconnect()` re-opens the stream while `data` keeps the last known value. Errors preserve stale `data`.

## `useTrackedData(source, options?)`

RPC data seeded by a one-shot fetch and updated by a subscription, slot-deduplicated so out-of-order arrivals cannot regress the value:

```ts
const { data, status, refresh } = useTrackedData({
  rpcRequest: rpc.getAccountInfo(someAddress, { encoding: "base64" }),
  rpcValueMapper: (value) => value.lamports,
  rpcSubscriptionRequest: rpcSubscriptions.accountNotifications(someAddress),
  rpcSubscriptionValueMapper: (value) => value.lamports,
});

// data.value keeps the SolanaRpcResponse envelope:
// data.value.value is the mapped item, data.value.context.slot the slot.
```

The mappers receive the unwrapped value; the returned `data` keeps the envelope. `refresh()` re-runs both sources with stale-while-revalidate. A `null` request or subscription disables the composable.

## SWR Cache Adapters (`@vue-solana/vue/swr`)

`useRequestSwr(key, source, options?)`, `useSubscriptionSwr(key, source, options?)`, and `useTrackedDataSwr(key, source, options?)` wrap the composables above with cache keying. Components mounted with the same key seed from the last-known value while their own request revalidates; results are written back for the next mount. Keys are namespaced per adapter, a `null` source disables and clears the key, and `clearSwrCache()` empties the cache (use per-request namespacing or clearing on the server). The cache is capped at 1024 entries with oldest-first eviction; `deleteSwrKey(key)` evicts a single entry by its full cache key (full key includes the adapter prefix). There is no `useAction` adapter: actions are mutations, not cacheable reads.

## `useSignIn()`

Triggers a wallet's Sign In With Solana (SIWS) feature when the selected wallet supports it.

```ts
const { signInResult, status, loading, error, signIn } = useSignIn();

const { account, signedMessage, signature } = await signIn({
  statement: "Sign in to My App",
  nonce: nonceFromBackend,
});
```

Statuses: `idle`, `signing-in`, `signed-in`, `error`. The result must be verified server-side (signature over `signedMessage` against `account.publicKey`, nonce check) before creating a session.

## Solana Pay Composables

Solana Pay URL and QR primitives come from `@vue-solana/core/solana-pay` (implemented on `@solana/kit`). The Vue layer wraps them:

- `useSolanaPay()`: `createTransferRequest`, `parseRequest`, `createReference`, `confirmTransfer`, and `reset`. State is exposed as `requestUrl`, `parsedRequest`, `reference`, `status`, `loading`, and `error`. Amounts are `bigint` lamports.
- `useSolanaPayConfirmation()`: `check(rpc, reference)`, `startPolling(rpc, reference, interval?)`, and `stopPolling()` over `getSolanaPayPaymentStatus()`.
- `useSolanaQrCode()`: `generate(url, options?)` returns SVG text; `SolanaQrCodeOptions` accepts core's styled fields (including `logo`, `margin`, and `background`) through `createStyledQRCode()`, and the legacy positional `(url, size, background, color)` call shape still works.
- `useSolanaQrScanner(options?)`: `start({ video?, scanIntervalMs?, decoder?, useBuiltInDecoder? })`, `stop()`, `reset()`, and `scanFromText(text)`. Requires `navigator.mediaDevices`. Frames go to `BarcodeDetector` when it supports `qr_code`, then to an optional custom `decoder` (exported as `SolanaQrDecoder`, sync or async), then to the `jsqr` decoder (lazy-loaded on the first `start()` unless `useBuiltInDecoder: false`), which covers iOS, Firefox, and Android phones whose detector never finds a code; all decoders read the same centre square of the frame. A decoder that throws, rejects, or takes longer than two seconds counts as a miss, and frames from a stopped or restarted session are discarded. The camera closes after the first valid Solana Pay URL; a non-payment QR code sets `error` and scanning continues. Never call it during SSR.

Scanned input is untrusted: parse it, show recipient/amount/token/memo to the user, and only then use the normal wallet signing flow. There is no auto-send path.

RPC cost note: `useAccountInfo()` performs one `getAccountInfo()` call per refresh, and subscriptions consume websocket resources until cleaned up. `useSignatureStatus()` polling calls `getSignatureStatuses()` on every interval, so prefer modest intervals and stop polling once the signature reaches the status your UI needs. `useProgramAccounts()` is the highest-risk read in this group because broad program scans can consume significant RPC credits, hit rate limits, or time out. Use filters, data slicing, caching, pagination/indexing strategies, or dedicated RPC infrastructure for production-scale reads.
