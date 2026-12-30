# Kit Signer Composition Helpers Plan

Expose Kit's `@solana/signers` composition APIs (already mirrored by `@vue-solana/*/kit`) through a core helper and a Vue/Nuxt composable for multi-signer and externally-signed transaction messages.

Status: **implemented** (uncommitted; full vertical slice in the working tree).

### Implementation notes (as shipped)

- `resolveWalletTransactionSigner(wallet)` lives in `packages/core/src/wallet.ts` (`@vue-solana/core/wallet` and the core root barrel) and returns a `TransactionPartialSigner` for `wallet.publicKey` backed by `wallet.signTransaction()`, returning only `{ [address]: signature }` dictionaries so signature merging never touches `messageBytes` or `lifetimeConstraint`. Account switches reject with `INVALID_INPUT`; wallet guard and failure codes (`WALLET_NOT_CONNECTED`, `WALLET_FEATURE_UNSUPPORTED`, `USER_REJECTED`, `WALLET_FAILURE`) are preserved and `abortSignal` is honoured.
- The composable builds on `getSignersFromTransactionMessage` (Kit 8.7 name; there is no `getSignerFromTransactionMessage`) and `partiallySignTransactionWithSigners` instead of `signTransactionMessageWithSigners`. `signTransactionMessageWithSigners()` calls `assertIsFullySignedTransaction()` and therefore rejects `createNoopSigner()` placeholders; `partiallySignTransactionWithSigners()` runs modifying signers first, passes the modified transaction to partial signers, and leaves noop slots `null`. Precedence per required address: already-attached signer, then deduped pool (`extraSigners`, wallet signer, `client.payer` / `client.identity`), with `addSignersToTransactionMessage()` attaching pool signers and a missing fee payer falling back to `client.payer`/`identity`, wallet signer, or `pool[0]`. Sending-only signers are filtered out and never invoked.
- When `wallet.value === null`, `extraSigners` and client signers can sign alone; `NO_WALLET_SELECTED` is thrown only when required signatures remain uncovered and no wallet is selected (`INVALID_INPUT` when a wallet is selected). Wallet selection guards (`WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`) run up front for a selected wallet.

## Recommendation

Add one core helper `resolveWalletTransactionSigner()` (bridging a `SolanaWallet` to a Kit `TransactionSigner` for the active account) and one Vue composable `useSignTransactionMessageWithSigners()`. Build both on `signTransactionMessageWithSigners`, `addSignersToTransactionMessage`, `getSignerFromTransactionMessage`, and `createNoopSigner` from `@solana/kit` — no new direct dependency, no IDL/codegen, no automatic submission.

Why this shape:

- Our existing wallet-account signers (`useWalletAccountTransactionSigner()`, `useWalletAccountMessageSigner()`, `useWalletAccountTransactionSendingSigner()`) model one wallet account as a Kit signer. They do not cover a message whose account metas carry signers from multiple sources (e.g. client `payer` from `usePayer()` plus a connected wallet account, or a `createNoopSigner()` placeholder for a server co-signer).
- `usePlanTransaction()` produces a `TransactionMessage`, and `useProgramInstruction()` exposes an explicit `send()`; a composable that signs a message with all of its attached signers fills the gap between "planned" and "sent" without ever submitting automatically.
- `@solana/signers` is a direct dependency of `@solana/kit@8.7.0` and re-exported by `packages/core/src/kit.ts` (`export * from "@solana/kit"`), guaranteed by `packages/core/src/kit-mirror.test.ts`. Adding it as a direct dep would violate the forbidden-packages policy and risk a second Kit copy.

## Scope

Full vertical slice: core helper, Vue composable + top-level subpath re-export, Nuxt auto-import, docs/locales, tests, changeset. No new package, no new dependency, no change to `createSolanaClient()`.

## API

```ts
// @vue-solana/core/wallet (or @vue-solana/core/signers if a subpath is needed)
export function resolveWalletTransactionSigner(wallet: SolanaWallet): TransactionSigner;

// @vue-solana/vue/useSignTransactionMessageWithSigners (and root barrel)
export function useSignTransactionMessageWithSigners(): {
  signedTransaction: Ref<Transaction | null>;
  status: Ref<"idle" | "signing" | "signed" | "error">;
  error: Ref<SolanaError | null>;
  sign: (
    message: TransactionMessage,
    extraSigners?: readonly TransactionSigner[],
  ) => Promise<Transaction>;
  reset: () => void;
};
```

Notes:

- `sign()` attaches `extraSigners` with `addSignersToTransactionMessage()`, resolves any signer-bearing account metas via `getSignerFromTransactionMessage()`, merges Kit `client.payer` / `client.identity` when present and no fee-payer signer is attached, and calls `signTransactionMessageWithSigners()`.
- `resolveWalletTransactionSigner()` wraps the active wallet through the existing `getAccountSigningWallet()` / `assertWalletConnected()` guards (account match and `solana:` chain validation), reusing the same error codes as `useWalletAccountTransactionSigner.ts`.
- Never sends a transaction. Callers pass the returned signed `Transaction` to `sendSignedTransaction()` or a wallet's `signAndSendTransaction()` explicitly.
- `createNoopSigner()` is available through the Kit mirror for apps that need a placeholder fee payer or co-signer; document the pattern rather than adding a bespoke noop-signer wrapper.

## Implementation

### 1. Core helper

- `packages/core/src/wallet.ts` (or a new `src/signer-composition.ts` subpath if tree-shaking the root barrel matters): add `resolveWalletTransactionSigner(wallet)` returning a `TransactionSigner` whose `address` is `wallet.publicKey` and whose `signTransactions` delegates to `wallet.signTransaction()` with the normalized `SolanaTransaction` bytes. Keep the existing `assertWalletConnected()` / `assertWalletCanSign()` behavior and error codes (`WALLET_NOT_CONNECTED`, `WALLET_FEATURE_UNSUPPORTED`, `WALLET_FAILURE`, `USER_REJECTED`).
- Do not add the helper to the core root barrel if it would create new static edges; if a new subpath is added, update `packages/core/build.config.ts`, `packages/core/package.json` `exports`, and `packages/core/src/export-map-docs.test.ts`.

### 2. Vue composable

- `packages/vue/src/composables/useSignTransactionMessageWithSigners.ts`:
  - Use `useSolanaClient()` for `client.payer` / `client.identity` fallback (never require `payerSecretKey` or any Nuxt config secret).
  - Use the existing `useExecution()` state machine with `failureCode: "WALLET_FAILURE"` (this composable does not perform network work, following the error-code policy in `AGENTS.md` for wallet-only hooks), and abort superseded calls on scope disposal.
  - Validate inputs up front: `INVALID_INPUT` for a missing signer/account, `MISSING_CLIENT_CAPABILITY` only when an optional client path is explicitly requested and unavailable, `WALLET_FEATURE_UNSUPPORTED` when the wallet cannot sign transactions.
  - Accept a `MaybeRefOrGetter` for the wallet account source if needed, matching `wallet-account-signer.ts`.
- `packages/vue/src/useSignTransactionMessageWithSigners.ts`: top-level subpath re-export (Nuxt auto-import source convention).
- `packages/vue/src/index.ts`: export from the root barrel; `packages/vue/build.config.ts` and `packages/vue/package.json` `exports`: add the subpath.

### 3. Nuxt

- `packages/nuxt/src/imports.ts`: add `["useSignTransactionMessageWithSigners", "useSolanaSignTransactionMessageWithSigners"]` to `SOLANA_COMPOSABLE_IMPORTS`.
- `AGENTS.md`: add `useSolanaSignTransactionMessageWithSigners()` to the auto-imported Nuxt composables list.

### 4. Tests

- `packages/core/src/wallet.test.ts`: `resolveWalletTransactionSigner()` address, sign delegation, and wallet guard errors.
- `packages/vue/src/composables/useSignTransactionMessageWithSigners.test.ts`:
  - signs a message with a wallet-account signer attached to an account meta;
  - signs with `extraSigners` and client `payer` combined (multiple signatures present);
  - accepts `createNoopSigner()` as a placeholder for an external co-signer;
  - never calls `client.rpc.sendTransaction` or any wallet `signAndSendTransaction`;
  - account mismatch / disconnected wallet / unsupported feature reject with the established codes;
  - superseded `sign()` call aborts the prior one; scope disposal cleans up.

### 5. Docs and release metadata

- `apps/docs/content/guides/transactions.md` and `apps/docs/content/packages/vue.md`: document the multi-signer flow with the `useSolanaSignTransactionMessageWithSigners()` alias and the "signs only, never sends" rule.
- Mirror the same sections in all six `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/guides/transactions.md` and `.../packages/vue.md` (heading structure gated by `packages/core/src/locale-docs.test.ts`).
- `packages/vue/README.md` and `AGENTS.md` auto-import list.
- Add a `minor` changeset listing all three packages at the same level.

## Acceptance Criteria

- A `TransactionMessage` with signers attached via Kit's `addSignersToTransactionMessage()` can be signed through core/Vue/Nuxt and produce a signed `Transaction`.
- Multiple signers (client `payer`, wallet account, `createNoopSigner()`) compose without manual signature merging.
- The composable never submits a transaction and never requires a funded key or `payerSecretKey` in Nuxt config.
- Error codes follow the existing action-composable policy (`WALLET_FAILURE` for wallet-only failures, `INVALID_INPUT` for malformed inputs, `WALLET_FEATURE_UNSUPPORTED` for missing wallet signing).
- Every new export appears in build config, `exports` map, `check:entries`, and Nuxt auto-imports.
- No new direct dependency and no tarball budget overrun.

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
pnpm size:packages
pnpm pack:size
pnpm smoke:standalone-installs
```

## Out Of Scope

- No direct dependency on `@solana/signers`, `@solana/transaction-messages`, or `@solana/transactions`; use the Kit mirror only.
- No durable-nonce flows, multisig program integration, or server-side co-signer transport.
- No wallet-modal UI, example panel, or e2e flow in the first slice.
- No change to `useSendTransaction()` / `usePlanTransaction()` client-capability assertions or to the `payer`-required send policy.
- `apps/docs` is pinned to the published version, so defer any runnable `/demo` panel until after the next release pin update.
- Do not commit or publish.
