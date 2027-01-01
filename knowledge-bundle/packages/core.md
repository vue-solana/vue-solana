---
type: Package Reference
title: "@vue-solana/core API Reference"
description: Framework-agnostic Solana primitives, config types, Kit RPC client, wallet types, token account reads, and transaction helpers.
tags:
  - core
  - API
  - configuration
  - wallet
  - transaction
resource: https://github.com/vue-solana/vue-solana
timestamp: 2025-07-17T00:00:00Z
---

# `@vue-solana/core` API Reference

The root export remains supported. Direct subpath exports are also available when you want narrower imports:

- `@vue-solana/core/address`
- `@vue-solana/core/action`
- `@vue-solana/core/buffer-polyfill`
- `@vue-solana/core/types`
- `@vue-solana/core/clusters`
- `@vue-solana/core/diagnostics`
- `@vue-solana/core/errors`
- `@vue-solana/core/ios-wallet`
- `@vue-solana/core/kit`
- `@vue-solana/core/mobile-wallet`
- `@vue-solana/core/rpc`
- `@vue-solana/core/timeout`
- `@vue-solana/core/transaction`
- `@vue-solana/core/transaction-history`
- `@vue-solana/core/wallet`
- `@vue-solana/core/token-accounts`
- `@vue-solana/core/token-portfolio`
- `@vue-solana/core/token-portfolio-2022`
- `@vue-solana/core/solana-pay`
- `@vue-solana/core/solana-pay-confirmation`
- `@vue-solana/core/solana-pay-status`
- `@vue-solana/core/wallet-standard`

## Configuration

```ts
type SolanaCluster = "mainnet" | "mainnet-beta" | "testnet" | "devnet" | "localnet";
type SolanaChain = "solana:mainnet" | "solana:testnet" | "solana:devnet" | "solana:localnet";

interface SolanaConfig {
  cluster?: SolanaCluster;
  endpoint?: string;
  endpoints?: string[];
  wsEndpoint?: string;
  transport?: SolanaRpcTransportConfig;
  commitment?: Commitment;
  autoConnect?: boolean;
  payer?: TransactionSigner;
  payerSecretKey?: string;
}
```

If `endpoint` is omitted, the default public endpoint for the selected cluster is used. If `wsEndpoint` is omitted, it is derived from the selected cluster or custom endpoint. `endpoints` adds ordered HTTP fallbacks after the primary `endpoint`. `transport` enables opt-in retry/failover for HTTP RPC only: retries default to `max(3, endpoints.length)` attempts with jittered exponential backoff, `Retry-After` is honoured, aborted requests never retry, and `sendTransaction` / `sendRawTransaction` / `requestAirdrop` are never replayed by the default policy. Failover is HTTP-only, so `wsEndpoint` and `rpcSubscriptions` are unchanged. With neither field configured the client keeps the previous single-endpoint, single-attempt behavior.

`autoConnect` defaults to `false`. When enabled in the Vue plugin or Nuxt module, Vue Solana reconnects only a wallet identity that the user previously selected and that is discovered again on the client. Independently of `autoConnect`, a wallet the user left connected is restored after a reload through a silent connect (`connect({ silent: true })`; no prompt or wallet app launch for wallets that honour the Wallet Standard `silent` hint, which is not a guarantee). It stores only wallet identity metadata under `localStorage["vue-solana:selected-wallet"]`: `name`, `platform`/`source` when available, and `connected: true` while the wallet is connected. It never stores private keys, session data, or transaction data, and it never connects an arbitrary installed wallet. Calling `selectWallet(null)` or `setWallet(customWallet)` clears the stored selection. `useWallet().retryAutoConnect()` repeats that silent restore when a browser extension injects after the plugin's boot attempt; it respects an explicit disconnect and stops on `USER_REJECTED` or a silent restore with no prior authorization, until a wallet is selected again.

`payer` is a Kit `TransactionSigner` used as the client fee payer and signer. `payerSecretKey` is its base64-encoded 64-byte Ed25519 keypair form, with the secret key first: the client derives its address at creation and imports the signing key on first use, so a keypair whose public half does not match its seed is rejected at the first signature instead of at client creation. The address comes from the unverified public half, so treat `payer.address` as unconfirmed until the first signature succeeds. Signing imports the key through WebCrypto, which browsers expose only in a secure context (`https`, or `http` on `localhost`); outside one, the first `signTransactions()` call throws a WebCrypto-specific error rather than an invalid-key error. Both are supported by direct core/Vue clients. A client-sent transaction requires a payer. Never put a raw secret or `payerSecretKey` in Nuxt public runtime config, and never expose a funded keypair to an end-user browser.

`createSolanaClient()` composes the official `@solana/kit-plugin-rpc` stack by default: `solanaRpc()` followed by `rpcAirdrop()`. `solanaRpc()` installs `rpcTransactionPlanner()`, `rpcTransactionPlanSigningExecutor()`, and `rpcTransactionPlanSendingExecutor()` itself. The old custom fallback sender is removed. The official executor adds a fresh blockhash, resource-limit and preflight handling, signs, submits, and waits for `confirmed` commitment before the send resolves.

## `@solana/kit` Client

The modern path re-exports all of `@solana/kit` plus a client factory from `@vue-solana/core/kit`:

```ts
import { createSolanaClient, address, lamports } from "@vue-solana/core/kit";
import type { Address, SolanaClient } from "@vue-solana/core/kit";
```

`createSolanaClient(config?)` builds a `@solana/kit` client (with `rpc`, `rpcSubscriptions`, `planTransaction(s)`, and `sendTransaction(s)`) from `SolanaConfig`. The official RPC planner and transaction-sending executor are installed by default.

```ts
const client = createSolanaClient({ cluster: "devnet" });
const slot = await client.rpc.getSlot().send(); // bigint
```

`createReadOnlySolanaClient(config?)` builds a subscription-free client with only `rpc` from `cluster`, `endpoint`, `endpoints`, `transport`, and `commitment`. Use it in server-side reads so Kit's Node `ws` channel can be tree-shaken out of the bundle. Core read helpers accept `SolanaRpcClient` (`Pick<SolanaClient, "rpc">`), so both client factories work with them.

`@vue-solana/core/kit` re-exports all of `@solana/kit`, so every helper and type is available without installing that package: `address`, `lamports`, and the types `Address`, `Commitment`, `Lamports`, `Rpc`, `Signature`, `SolanaRpcApi`, `SolanaClient`, and the rest. Read calls return `bigint` numerics and base64-encoded account data — not `Buffer`. For the full before/after map, see [Kit Migration](../guides/kit-migration.md) (the docs-site guide lives at [`apps/docs/content/guides/kit-migration.md`](../../apps/docs/content/guides/kit-migration.md)).

`SolanaError`, `SolanaErrorCode`, `isSolanaError`, and `TransactionStatus` exist in both Kit and this package. The root barrel resolves them to this package's own versions; the Kit originals are reachable from `@vue-solana/core/kit`. Use the `/kit` `isSolanaError` when checking errors thrown by Kit itself.

`@vue-solana/core` is ESM only since v3.0.0. There is no `require` export condition and no top-level `main`, so `require("@vue-solana/core")` fails with `No "exports" main defined`. Bundlers are unaffected; plain Node consumers must be ESM, or stay on `@vue-solana/core@^2`.

## Legacy Compatibility Removed In v2

`@solana/web3-compat` was removed from every package in v2.0.0. There is no `connection` on the context, the `web3` subpaths (`@vue-solana/core/web3`, `@vue-solana/vue/web3`, `@vue-solana/nuxt/web3`) were deleted, `SolanaTransaction` is raw serialized `Uint8Array`, and `SolanaWallet.publicKey` is an `Address` string. The declaration shims that v1 published for the broken `web3-compat` metadata were removed.

Browser apps that create or serialize transactions can initialize the Buffer polyfill from core:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/core/buffer-polyfill";

installSolanaBufferPolyfill();
```

Every `@vue-solana/*` package is marked `"sideEffects": false`, so the named import and the call are both required. A bare `import "@vue-solana/core/buffer-polyfill"` is tree-shaken away and installs nothing.

Supported clusters:

- `mainnet`: Solana's production cluster. This is the official Solana mainnet cluster name.
- `mainnet-beta`: legacy spelling of `mainnet`. Still accepted and redirects to the same endpoint.
- `devnet`: developer network with free test SOL from the [Solana Faucet](https://faucet.solana.com).
- `testnet`: validator and protocol testing network. Testnet SOL is also available from the [Solana Faucet](https://faucet.solana.com).
- `localnet`: local validator, usually `http://127.0.0.1:8899`.

Use `mainnet` in Vue Solana code. The legacy `mainnet-beta` spelling is still accepted and redirects to the same endpoint.

## Context

```ts
interface SolanaContext {
  cluster: SolanaCluster;
  endpoint: string;
  endpoints: readonly string[];
  wsEndpoint: string;
  client: SolanaClient;
}
```

`client` is the `@solana/kit` client from `createSolanaClient()` exposing `rpc` and `rpcSubscriptions`. `endpoints` is the complete ordered HTTP list with the primary first. `createSolanaContext()` builds it after resolving cluster, endpoints, and WebSocket endpoint.

## Wallet

```ts
interface SolanaWallet {
  publicKey: Address | null;
  connected: boolean;
  connecting?: boolean;
  disconnecting?: boolean;
  platform?: "browser" | "mobile" | "desktop";
  source?: "wallet-standard" | "mobile-wallet-adapter" | "deep-link" | "protocol-link";
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage?: (message: Uint8Array) => Promise<{
    signedMessage: Uint8Array;
    signature: Uint8Array;
  }>;
  signTransaction?: <T extends SolanaTransaction>(transaction: T) => Promise<T>;
  signAllTransactions?: <T extends SolanaTransaction>(transactions: T[]) => Promise<T[]>;
  signAndSendTransaction?: (
    transaction: SolanaTransaction,
    options?: SendOptions,
  ) => Promise<{ signature: Signature }>;
}
```

Browser wallets discovered through the Solana Wallet Standard are adapted into this interface. Android Mobile Wallet Adapter is registered through `@solana-mobile/wallet-standard-mobile` and then adapted through the same Wallet Standard adapter. Apps can also provide a custom object that implements `SolanaWallet`. A discovered wallet remains disconnected until `connect()` resolves successfully, even if the browser extension exposes previously authorized accounts.

## Wallet Discovery

```ts
interface SolanaWalletInfo {
  name: string;
  icon: string;
  chains: readonly string[];
  platform?: "browser" | "mobile" | "desktop";
  source?: "wallet-standard" | "mobile-wallet-adapter" | "deep-link" | "protocol-link";
  appUrl?: string;
  installUrl?: string;
  callbackUrl?: string;
  capabilities?: {
    connect?: boolean;
    disconnect?: boolean;
    signMessage?: boolean;
    signTransaction?: boolean;
    signAllTransactions?: boolean;
    signAndSendTransaction?: boolean;
  };
  accounts: readonly {
    address: string;
    publicKey: Uint8Array;
    chains: readonly string[];
    label?: string;
    icon?: string;
  }[];
  wallet: unknown;
}
```

Current metadata values:

- Browser extension wallets use `platform: "browser"` and `source: "wallet-standard"`.
- Android Mobile Wallet Adapter uses `platform: "mobile"` and `source: "mobile-wallet-adapter"`.
- iOS browser wallets use `platform: "mobile"` and `source: "deep-link"`.
- `protocol-link` is reserved for possible desktop native wallet adapters.

For wallet behavior and platform support, see [Wallet Support](../guides/wallets.md).

## Action State (`@vue-solana/core/action`)

A framework-agnostic action state machine for Solana async work, wrapped around Kit's `createReactiveActionStore`. Vue bridges it into `useAction()`; non-Vue consumers can use the store directly.

```ts
import { createSolanaActionStore, isSolanaActionAborted } from "@vue-solana/core/action";

const store = createSolanaActionStore(async (signal, address) => {
  const { value } = await client.rpc.getBalance(address).send({ abortSignal: signal });
  return value;
});
```

- Each `dispatch` aborts the previous in-flight call with a fresh `AbortSignal`. Superseded calls reject with an abort error and never corrupt state; real failures surface on state.
- `withSignal` composes a caller-provided cancellation source per dispatch (per-attempt timeouts, shared kill switches).
- `isAbortError(error)` / `isSolanaActionAborted(error)`: detect aborted dispatches so callers can ignore supersession.
- Types: `SolanaActionStore<TArgs, TResult>`, `SolanaActionState<TResult>`.

## Helpers

Normalized errors:

```ts
type SolanaErrorCode =
  | "NO_WALLET_SELECTED"
  | "WALLET_NOT_CONNECTED"
  | "WALLET_FEATURE_UNSUPPORTED"
  | "WALLET_FAILURE"
  | "USER_REJECTED"
  | "INVALID_SIGNATURE"
  | "INVALID_ADDRESS"
  | "INVALID_INPUT"
  | "TRANSACTION_TIMEOUT"
  | "TRANSACTION_NOT_FOUND"
  | "TRANSACTION_FAILED"
  | "REDIRECT_TIMEOUT"
  | "DECRYPTION_FAILED"
  | "MISSING_CLIENT_CAPABILITY"
  | "RPC_FAILURE"
  | "STORAGE_FAILURE";

class SolanaError extends Error {
  readonly code: SolanaErrorCode;
  readonly cause?: unknown;
  readonly feature?: string;
}

class RpcTransportError extends SolanaError {
  readonly code: "RPC_FAILURE";
  readonly details: RpcTransportFailureDetails;
}
```

Vue Solana throws or stores `SolanaError` for common wallet, address, transaction, RPC, and storage failures. Apps should branch UI on `error.code` and use `error.cause` only for diagnostics or logging. When a retry/failover transport exhausts its attempt budget it throws `RpcTransportError`; `details` carries `attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex`, and the final `statusCode`, never endpoint URLs.

Transaction confirmation types:

```ts
interface ConfirmTransactionOptions {
  commitment?: Commitment;
  timeoutMs?: number;
  pollIntervalMs?: number;
  abortSignal?: AbortSignal;
  searchTransactionHistory?: boolean;
}

type TransactionStatus = {
  slot: bigint;
  confirmations: bigint | null;
  err: unknown | null;
  confirmationStatus: Commitment | null;
};

interface TransactionConfirmation {
  signature: Signature;
  commitment: Commitment;
  status: TransactionStatus;
}
```

- `DEFAULT_CLUSTER`: the default cluster, currently `devnet`.
- `getClusterEndpoint(cluster?)`: returns the HTTP RPC endpoint for a cluster.
- `getClusterWebSocketEndpoint(cluster?)`: returns the WebSocket endpoint for a cluster.
- `getWebSocketEndpoint(endpoint)`: converts `http`/`https` endpoints to `ws`/`wss` endpoints.
- `resolveSolanaEndpoints(config?)`: returns `{ cluster, endpoint, endpoints, wsEndpoint }` with client-construction defaults and the primary endpoint first in the deduplicated list.
- `createReadOnlySolanaClient(config?)`: creates a subscription-free client with only `rpc` for server-side reads; accepts `endpoints` and `transport`.
- `createSolanaContext(config?)`: resolves cluster, endpoints, and WebSocket endpoint into a `SolanaContext` with the `@solana/kit` `client`.
- `createSolanaClient(config?)`: creates a `@solana/kit` client with `rpc`, `rpcSubscriptions`, the official transaction planner, and the official RPC transaction-sending executor. `transport` adds HTTP retry/failover without touching `rpcSubscriptions`.
- `createSolanaError(code, message, options?)`: creates a normalized `SolanaError` with optional original `cause` and wallet `feature` metadata.
- `isSolanaError(error)`: checks whether an unknown thrown value is a `SolanaError`.
- `normalizeSolanaError(cause, fallbackCode, fallbackMessage?, options?)`: preserves existing `SolanaError` values, maps wallet rejection values to `USER_REJECTED`, and otherwise wraps the original cause in a fallback `SolanaError`.
- `isWalletConnected(wallet)`: returns whether a wallet is connected and has a public key.
- `assertWalletConnected(wallet)`: throws if the wallet is not connected.
- `assertWalletCanSign(wallet)`: throws if the wallet cannot sign transactions.
- `assertWalletCanSignMessage(wallet)`: throws if the wallet cannot sign messages.
- `resolveWalletTransactionSigner(wallet)` from `@vue-solana/core/wallet` (also on `@vue-solana/core`): returns a Kit `TransactionModifyingSigner` (`modifyAndSignTransactions`) for `wallet.publicKey` over `wallet.signTransaction()` (one wire transaction per prompt, never sends). Decodes the wallet's returned wire bytes, keeps `messageBytes` paired with their signature (lifetime constraint kept when unchanged or same token, re-derived otherwise), and verifies the signature (`INVALID_SIGNATURE` on mismatch). Account switches reject with `INVALID_INPUT`, wallet rejections normalize to `USER_REJECTED` / `WALLET_FAILURE` (`WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` from guards), and `abortSignal` is honoured.
- `parseAddress(value)`: validates and returns an `Address` from an `Address`, address string, ref-like object, getter, `null`, or `undefined`. Invalid address strings throw `INVALID_ADDRESS`; numbers, booleans, and other non-string shapes throw `INVALID_ADDRESS` too instead of silently returning `null`.
- `signAndSendTransaction(client, wallet, transaction, options?)`: signs and sends a transaction using wallet capabilities (raw wire bytes). Android Mobile Wallet Adapter wallets prefer `signTransaction` plus app-side RPC submission when available so the app can reliably return the submitted signature. Serializes signed bytes and calls `client.rpc.sendTransaction(...)`.
- `simulateTransaction(client, transaction, options?)`: simulates raw wire transaction bytes without submitting them and returns normalized `err`, logs, fees, lamport and token balance changes, loaded addresses, return data, replacement blockhash, and units consumed. A non-null `err` is returned as data, not thrown. `sigVerify` and `replaceRecentBlockhash` are mutually exclusive; invalid input throws `INVALID_INPUT` and transport failures throw `RPC_FAILURE`.
- `getTransactionHistory(client, address, options?)` from `@vue-solana/core/transaction-history`: lists signature metadata for an address without fetching transaction bodies. Returns newest-first `items` with `signature`, `slot`, optional `blockTime`, `err`, optional `memo`, and optional `confirmationStatus`, plus `hasMore` and a `nextBefore` cursor. Accepts `before`, `until`, `limit` (1–1000, default 50), `commitment`, and `abortSignal` (`processed` is not accepted). Invalid limits throw `INVALID_INPUT`, missing or invalid addresses throw `INVALID_ADDRESS`, and transport failures throw `RPC_FAILURE`.
- `resolveFeePolicy(message, policy?, options?)` from `@vue-solana/core/fee-policy`: applies fixed compute-budget presets (`economy`, `standard`, `priority`), a compute-unit buffer, and local caps to a Kit message. Returns `{ message, budget }`; the budget explains `computeUnitLimit`, `computeUnitPriceMicroLamports`, `priorityFeeLamports`, `baseFeeLamports`, `estimatedFeeLamports`, `capped`, and `cappedBy`. Pass `simulationResult` to avoid RPC work, or a client with `rpc.simulateTransaction` for a Kit resource-limit estimate. All values are estimates; local caps are not network guarantees. Invalid policy values throw `INVALID_INPUT`, a missing estimator throws `MISSING_CLIENT_CAPABILITY`, and transport failures throw `RPC_FAILURE`. It never signs or sends.
- `resolveSendPolicy(message, policy?, options?)` from `@vue-solana/core/fee-policy`: advisory send-time layer over `resolveFeePolicy()`. Returns `{ message, budget, lifetime, confirmation, notes }`. `fee: null` skips fee adjustment. `lifetime.status` is `fresh|stale|unknown` from a caller-supplied `currentBlockHeight`; `confirmation` defaults to `confirmed`. Never signs, sends, resubmits, or polls confirmation.
- `buildDiagnosticReport(input)` (alias `createTransactionDiagnostics(input)`) from `@vue-solana/core/diagnostics`: joins a history item, simulation result, normalized `SolanaError`, fee budget, and app-supplied program labels into one pure report without RPC calls. The report always has `summary`, `code`, `outcome`, `signature`, `slot`, `logs`, `balanceChanges`, `unitsConsumed`, `feeBudget`, `programs`, `sources`, and `suggestions`. Known code suggestions are stable; unknown codes pass through unchanged. It does not decode instructions, interpret memos, categorize token transfers, or retry. Malformed input throws `INVALID_INPUT`.
- `confirmTransactionSignature(client, signature, options?)`: waits for a submitted signature to reach the requested commitment by polling `client.rpc.getSignatureStatuses([signature]).send()`. Defaults to `confirmed` commitment, a 60 second timeout, and a 1500 ms poll interval. Accepts `pollIntervalMs` (must be greater than `0`), `abortSignal`, and `searchTransactionHistory`. Returns `TransactionConfirmation`; a failed transaction throws `TRANSACTION_FAILED`, a signature that never appears throws `TRANSACTION_NOT_FOUND`, and an exhausted wait throws `TRANSACTION_TIMEOUT`. Pass `searchTransactionHistory: true` when the signature may have left the recent status cache — without it an older signature never appears in results and resolves to `TRANSACTION_NOT_FOUND` after the timeout.
- Client-sent transactions use the official `ClientWithTransactionSending` capability installed by `createSolanaClient()`. The sender waits for `confirmed` commitment, exposes a single result signature at `data.context.signature`, and has no wallet popup.
- `getSolanaChain(cluster)`: maps a package cluster to a Wallet Standard chain ID.
- `isSolanaStandardWallet(wallet)`: checks whether a Wallet Standard wallet supports Solana.
- `getRegisteredSolanaWallets()`: returns discovered Solana Wallet Standard wallets in browser environments, including Android Mobile Wallet Adapter after it is registered on supported clients.
- `subscribeSolanaWallets(listener)`: subscribes to Wallet Standard register/unregister events.
- `adaptSolanaStandardWallet(walletInfo, options?)`: adapts a discovered wallet into `SolanaWallet`. The result exposes `dispose()`, which releases the captured Wallet Standard `change` subscription (idempotent; the wallet stays connected).
- `disconnectSolanaStandardWallet(walletInfo)`: disconnects a discovered wallet through its own `standard:disconnect` feature without adapting it, so no `change` subscription is captured. Resolves `false` when the wallet exposes no disconnect feature and rejects with the wallet's own error.
- `registerSolanaMobileWallet(options?)`: registers Android Mobile Wallet Adapter through Wallet Standard on supported Android Chrome clients.
- `isSolanaMobileWalletSupported()`: returns whether the current runtime supports Android MWA web registration.
- `getDefaultMobileWalletAppIdentity()`: derives a default Mobile Wallet Adapter app identity from the current document.
- `getSolanaIosWallets(options?)`: returns Phantom, Solflare, and Backpack iOS browser wallet entries on iOS browsers.
- `adaptSolanaIosWallet(walletInfo, options?)`: adapts an iOS deep-link wallet entry into `SolanaWallet`.
- `handleSolanaIosWalletCallback(options?)`: validates and decrypts iOS wallet redirect callbacks.
- `waitForRedirect(options?)`: never resolves in-page (the redirect reloads the page); rejects with `REDIRECT_TIMEOUT` after `timeoutMs` (default 10 minutes) or with the signal's reason on abort, so custom deep-link flows can reset `connecting`.
- `waitForIosWalletSession(walletId, options?)`: resolves once a session for that wallet appears in shared storage, including one written by another tab; the adapter's `connect()` waits on it. Rejects on `timeoutMs` or `signal` abort like `waitForRedirect()`. Pending requests and sessions live in `localStorage` by default so a response that lands in another tab still completes; pass `storage: "session"` to the discovery, adapter, and callback helpers to keep them in `sessionStorage` and require the callback in the same tab.
- `isSolanaIosBrowserWalletSupported()`: returns whether the current runtime should expose iOS browser wallet links.

## SPL Token Reads (`@vue-solana/core/token-accounts`)

Token account reads go through Kit RPC `jsonParsed` responses. `@solana/spl-token` and its `unpack` helpers are no longer used; token accounts are returned as `TokenAccountInfo`:

```ts
interface TokenAccountInfo {
  address: Address;
  mint: Address;
  owner: Address;
  amount: bigint;
  decimals: number;
  state: string;
  isNative: boolean;
}
```

- `getTokenAccountsByOwner(client, owner, options?)`: fetches all token accounts for an owner address. Queries both `TOKEN_PROGRAM_ID` and `TOKEN_2022_PROGRAM_ID` by default, or a single `programId` via options. Returns `TokenAccountInfo[]`.
- `getTokenAccount(client, address, commitment?)`: fetches and parses a single token account by address. Returns `TokenAccountInfo | null`.
- `getTokenBalance(client, mint, owner, commitment?)`: reads the balance of an owner's associated token account for a mint. Returns `{ amount: bigint, decimals: number } | null`.

## Token Portfolios (`@vue-solana/core/token-portfolio`)

- `getTokenPortfolio(client, owner, options?)`: aggregates token accounts into `accounts`, `byMint`, `totals`, and `unresolvedMints`. Mint decimals come from batched `getMultipleAccounts` reads (at most 100 addresses each) and fall back to parsed account decimals. Options are `commitment`, `abortSignal`, and `programId` (default: classic SPL Token); untrusted parsed mint payloads are rejected before their decimals can scale a balance.
- `getTokenPortfolio2022(client, owner, options?)`: the opt-in Token-2022 entry point from `@vue-solana/core/token-portfolio-2022`. It uses the same aggregation with the Token-2022 program filter fixed internally, ignores a caller-supplied `programId`, and stays out of the root barrel.
- All reads are RPC-derived and read-only: no prices, metadata indexing, signing, or sending.

## Solana Pay (`@vue-solana/core/solana-pay`)

Implemented directly on `@solana/kit`; no `@solana-commerce/solana-pay` or `gill` dependency. Transfer request amounts are `bigint` lamports and are encoded as decimal SOL strings.

- `encodeURL(fields)` / `encodeTransferRequestURL(fields)` / `encodeTransactionRequestURL(fields)`: build `solana:` transfer or transaction request URLs. Transfer fields are `recipient`, `amount`, `splToken`, `reference`, `label`, `message`, and `memo`.
- `parseURL(value)`: returns typed transfer fields or a transaction `link`. Throws `ParseURLError` for invalid protocol, recipient, token mint, reference, amount, or malformed input.
- `createQR(url, size?, background?, color?)`: renders an SVG string. `createQRDataURL(url, options)` returns a `data:` URL and `createQRCanvas(canvas, url, options)` writes to a canvas. `qrcode` is loaded lazily.
- `createRecipient(address)`, `createSPLToken(address)`, `isValidSolanaAddress(value)`: address helpers.
- `createSolanaPayReference()` / `verifySolanaPayPayment()` are exported from `@vue-solana/core/solana-pay-confirmation`. `getSolanaPayPaymentStatus()` is exported from `@vue-solana/core/solana-pay-status`.

```ts
import { createQR, encodeURL, parseURL } from "@vue-solana/core/solana-pay";
import { address } from "@vue-solana/core/kit";

const url = encodeURL({ recipient: address("PASTE_A_SOLANA_ADDRESS"), amount: 100_000_000n });
const parsed = parseURL(url.toString());
const svg = await createQR(url);
```
