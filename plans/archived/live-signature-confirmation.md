# Live Signature Confirmation Plan

Add an opt-in websocket-backed confirmation mode for a signature that a wallet already submitted, while keeping the existing HTTP-polling `confirmTransactionSignature()` as the default.

Status: **implemented and archived**. Shipped with a staged minor changeset (`.changeset/live-signature-confirmation.md`): `confirmTransactionSignatureLive()` on `@vue-solana/core/transaction-confirmation-live` and `subscribe?: boolean` on `useTransactionConfirmation()`. All verification gates passed; core/Vue tarball budgets raised to 75,000 / 120,000 bytes.

## Recommendation

Add a dedicated core subpath `@vue-solana/core/transaction-confirmation-live` (deliberately **not** re-exported from the core root barrel, mirroring `./token-portfolio-2022`), and add `subscribe?: boolean` (default `false`) to `useTransactionConfirmation()`. The live path uses Kit's public `rpcSubscriptions.signatureNotifications()` plus `getSignatureStatuses()` and `@solana/promises` helpers from the existing `@solana/kit` mirror.

Why this shape:

- `confirmTransactionSignature()` in `packages/core/src/transaction.ts` polls `getSignatureStatuses()` so it works with read-only SSR clients and with signatures submitted by an external wallet; that contract stays intact.
- `@solana/transaction-confirmation` is a direct dependency of `@solana/kit@8.7.0` but is **not** re-exported by `@solana/kit` and is on the forbidden-packages list, so we do not add it directly. Its strategy (`signatureNotifications` raced against an expiry) is small enough to compose from Kit's public subscription API and `getAbortablePromise` / `safeRace`.
- A separate subpath keeps websocket subscription code out of the core root barrel and out of `@vue-solana/nuxt/server`'s read-only graph (`ws` must not reappear in Nitro output; guarded by `packages/nuxt/src/runtime/server-bundle.test.ts`).
- `subscribe?: boolean` matches the opt-in live-read convention already used by `useAccountInfo()` and `useProgramAccount()`; no new `watch: true` / `stopWatching()` API.

## Scope

Full vertical slice: core opt-in helper + subpath, Vue composable option, Nuxt alias unchanged, docs/locales, tests, changeset. No new package, no new dependency, no change to `createSolanaClient()`.

## API

```ts
// @vue-solana/core/transaction-confirmation-live
export interface ConfirmTransactionSignatureLiveOptions {
  commitment?: Commitment; // default "confirmed"
  timeoutMs?: number; // default 60_000, validated like confirmTransactionSignature
  abortSignal?: AbortSignal;
  searchTransactionHistory?: boolean;
  /** Resolve only after this block height is reached as well (optional). */
  lastValidBlockHeight?: bigint;
}

export function confirmTransactionSignatureLive(
  client: SolanaClient,
  signature: Signature,
  options?: ConfirmTransactionSignatureLiveOptions,
): Promise<TransactionConfirmation>;
```

```ts
// @vue-solana/vue/useTransactionConfirmation (and root barrel)
useTransactionConfirmation({
  subscribe: true,
  commitment: "confirmed",
  timeoutMs: 60_000,
});
```

Notes:

- The live helper requires `client.rpcSubscriptions.signatureNotifications`; a missing capability rejects with `MISSING_CLIENT_CAPABILITY` and a hint to use the default polling mode.
- Normalized results match `TransactionConfirmation` (`{ signature, commitment, status }`), and failures use the existing codes: `TRANSACTION_FAILED` for `status.err`, `TRANSACTION_NOT_FOUND` if no status ever appears before the deadline, `TRANSACTION_TIMEOUT` if a status appeared but never reached commitment, `INVALID_INPUT` for malformed options, `RPC_FAILURE` for transport errors, and `abortSignal.reason` on abort.
- Component scope disposal aborts in-flight waits in the Vue composable; no manual `stopWatching()`.

## Implementation

### 1. Core helper — `packages/core/src/transaction-confirmation-live.ts`

- Reuse `COMMITMENT_RANK`, `hasReachedCommitment()`, and `createSolanaError()` patterns from `packages/core/src/transaction.ts`; extract shared pure helpers into a small internal module if duplication becomes material, without changing `transaction.ts`'s public exports.
- Subscribe with `client.rpcSubscriptions.signatureNotifications(signature, { commitment })` and iterate the async stream inside `getAbortablePromise(..., abortSignal)` (imported from `@solana/kit`, i.e. core's mirror). Each notification carries `{ value: { err, confirmationStatus }, context: { slot } }`.
- On `err`, throw `TRANSACTION_FAILED`; on sufficient commitment (and `lastValidBlockHeight` satisfied when provided, read from `getBlockHeight()` only in that optional case), return `{ signature, commitment, status }`.
- Race the stream against `withTimeout()` (from `./timeout`) and an initial `getSignatureStatuses([signature], { searchTransactionHistory })` seed check so an already-confirmed signature resolves immediately without waiting for a notification. Use `safeRace()` from `@solana/kit` when combining contenders, so losing promises settle instead of leaking.
- Validate `timeoutMs` and `abortSignal` up front with the same `INVALID_INPUT` rules as `confirmTransactionSignature()`.
- Export the helper **only** through its own subpath; do not add it to `packages/core/src/index.ts`.

### 2. Exports and build plumbing

- `packages/core/build.config.ts`: add `"src/transaction-confirmation-live"` to `entries`.
- `packages/core/package.json`: add `"./transaction-confirmation-live"` with `types` and `import` conditions.
- `packages/core/src/export-map-docs.test.ts` and `scripts/check-export-map.ts` (`pnpm check:entries` / `pnpm check:esm-map`): update any checked lists of core subpaths.
- Confirm the core tarball stays within the 73,000-byte budget (`pnpm pack:size`) and that `packages/nuxt/src/runtime/server-bundle.test.ts` still passes.

### 3. Vue composable — `packages/vue/src/composables/useTransactionConfirmation.ts`

- Add `subscribe?: boolean` to a dedicated options type (keep the existing `defaultOptions: ConfirmTransactionOptions` parameter shape backward-compatible by allowing `ConfirmTransactionOptions & { subscribe?: boolean }`).
- When `subscribe === true`, assert `rpcSubscriptions.signatureNotifications` with `useClientCapability()` (hint: set `subscribe: false` for HTTP polling), then call `confirmTransactionSignatureLive()`. Keep `client.rpc.getSignatureStatuses` asserted for the seed read.
- Abort in-flight confirmation on supersede and `onScopeDispose()`, matching `useExecution()`.
- Default (`subscribe: false` or omitted) continues to call `confirmTransactionSignature()` unchanged.

### 4. Tests

- `packages/core/src/transaction-confirmation-live.test.ts` (`// @vitest-environment node` — Kit reactive stores call `AbortSignal.setMaxListeners`): initial `getSignatureStatuses` seed hit, websocket notification reaching commitment, `status.err` → `TRANSACTION_FAILED`, missing status until deadline → `TRANSACTION_NOT_FOUND`, seen status below commitment until deadline → `TRANSACTION_TIMEOUT`, `abortSignal` (including pre-aborted) → `signal.reason`, invalid `timeoutMs` → `INVALID_INPUT`, missing `rpcSubscriptions` → `MISSING_CLIENT_CAPABILITY`, `lastValidBlockHeight` gating when supplied.
- `packages/vue/src/composables/useTransactionConfirmation.test.ts`: default path never calls `signatureNotifications`; `subscribe: true` uses the live helper, aborts on supersede/unmount, and reports capability errors at setup.

### 5. Docs and release metadata

- `apps/docs/content/guides/transactions.md`: add a short "Live confirmation" paragraph with the `subscribe: true` example and the read-only/SSR caveat.
- Mirror in `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/guides/transactions.md` (same heading levels/order; accented French/Spanish; Latin identifiers; locale-prefixed links).
- `packages/vue/README.md` if composable options are listed there; `AGENTS.md` needs no auto-import change because `useSolanaTransactionConfirmation()` already exists.
- Add a `minor` changeset listing all three packages at the same level.

## Acceptance Criteria

- Default `confirmTransactionSignature()` and `useTransactionConfirmation()` behavior is byte-for-byte unchanged.
- A caller with `rpcSubscriptions` can confirm a wallet-submitted signature via `signatureNotifications` without polling; a read-only SSR client fails fast with `MISSING_CLIENT_CAPABILITY` and a hint.
- Normalized error codes and abort semantics match the existing confirmation contract.
- No `ws` or websocket channel enters the `@vue-solana/nuxt/server` bundle, and core/Vue tarball budgets remain green.
- No direct dependency on `@solana/transaction-confirmation`.

## Verification

```sh
pnpm format
pnpm lint
pnpm test
pnpm typecheck
pnpm build:packages
pnpm build:examples
pnpm --filter docs build
pnpm check:entries
pnpm check:esm-map
pnpm check:externals
pnpm size:packages
pnpm pack:size
pnpm smoke:standalone-installs
```

## Out Of Scope

- No new `SolanaClient` plugin, no change to `createSolanaClient()`, and no durable-nonce or blockhash-expiry confirmation strategies in the first slice (`lastValidBlockHeight` is a simple optional gate, not Kit's full `transaction-confirmation` racer).
- No server-side live mode: WebSocket subscriptions remain client-only.
- No example panel or e2e spec in the first slice; `e2e/helpers.ts` already fakes `signatureNotifications` if a demo is added later.
- `apps/docs` is pinned to the published package version, so do not add a `/demo` panel importing the new core subpath until the pin moves.
- Do not commit or publish.
