# Kit Signer Composition Helpers Plan

Expose Kit's `@solana/signers` composition APIs (already mirrored by `@vue-solana/*/kit`) through a core helper and a Vue/Nuxt composable for multi-signer and externally-signed transaction messages.

Status: **implemented and archived** on PR #213 (`feat/kit-signer-composition`), including review hardening of the signer bridge, two-phase signing, signature-map sanitization, missing-signer error policy, and cancellation semantics.

### Implementation notes (as shipped)

- `resolveWalletTransactionSigner(wallet)` lives in `packages/core/src/wallet.ts` (`@vue-solana/core/wallet` and the core root barrel) and returns a `TransactionModifyingSigner` for `wallet.publicKey` backed by `wallet.signTransaction()` (one wire transaction per prompt, sequential loop). It decodes the wallet's returned wire bytes, pairs the decoded `messageBytes` with their signature (keeping `lifetimeConstraint` when `messageBytes` or `lifetimeToken` is unchanged, re-deriving otherwise), and verifies the signature (`INVALID_SIGNATURE` on mismatch). Account switches reject with `INVALID_INPUT`; wallet guard and failure codes (`WALLET_NOT_CONNECTED`, `WALLET_FEATURE_UNSUPPORTED`, `USER_REJECTED`, `WALLET_FAILURE`) are preserved, `abortSignal` is honoured, and it never sends.
- The composable uses `getSignersFromTransactionMessage` (Kit 8.7 name), `addSignersToTransactionMessage`, and two-phase signing instead of `signTransactionMessageWithSigners` or `partiallySignTransactionWithSigners` (the wallet bridge is itself a modifying signer, so wrapping the whole flow in `partiallySignTransactionWithSigners` would risk prompting the wallet or rewriting bytes after partial signers have signed). Phase 1 runs non-wallet modifying signers sequentially (while still required), checks that no required addresses are already uncovered by non-wallet pool signers before prompting the wallet, then runs the wallet bridge last (only while its address is still required), keeping wallet `messageBytes` rewrites paired with their signature. Phase 2 ensures `lifetimeConstraint` and runs partial signers concurrently (one transaction per call) over the final bytes.
- Precedence per required address: already-attached signer, then deduped signing-capable pool (`extraSigners`, wallet signer, `client.payer` / `client.identity`), with `addSignersToTransactionMessage()` attaching pool signers and a missing fee payer falling back to `client.payer`/`identity`, wallet signer, or `pool[0]`. Sending-only signers are filtered out and never invoked. A selected wallet that is disconnected or lacks `signTransaction()` is only bridged lazily and consulted when an uncovered required address needs it.
- `signatures` is rebuilt as a frozen dictionary with exactly the final required signer keys in message order (`null` for `createNoopSigner()` slots; non-noop partial signers must return a non-zero 64-byte signature for their own address, otherwise `INVALID_INPUT`). Extra dictionary keys from modifiers or partial signers are stripped so `getTransactionEncoder()` never shifts signature slots.
- Missing-signer policy: `NO_WALLET_SELECTED` iff `wallet.value === null`; `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` via `assertWalletConnected()` / `assertWalletCanSign()` when an uncovered address belongs to the selected wallet (or it has no `publicKey`); otherwise `INVALID_INPUT` listing the uncovered addresses (no wallet prompt).
- Cancellation: `useExecution()` (`failureCode: "WALLET_FAILURE"`) is kept with a local `ABORTED` sentinel so cancelled calls settle through `execute` (writing `"idle"` only if still current) without writing `error` or `"error"` status. `sign()` then throws `signal.reason ?? createAbortError()` (an `AbortError`, never `WALLET_FAILURE`). Supersede (`sign()` again), `reset()`, scope disposal, and `options.abortSignal` all cancel in-flight work.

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
// @vue-solana/core/wallet (and @vue-solana/core root)
export function resolveWalletTransactionSigner(wallet: SolanaWallet): TransactionModifyingSigner;

// @vue-solana/vue/useSignTransactionMessageWithSigners (and root barrel)
export function useSignTransactionMessageWithSigners(): {
  signedTransaction: Ref<Transaction | null>;
  status: Ref<"idle" | "signing" | "signed" | "error">;
  loading: ComputedRef<boolean>;
  error: Ref<SolanaError | null>;
  sign: (
    message: TransactionMessage,
    extraSigners?: readonly TransactionSigner[],
    options?: { abortSignal?: AbortSignal },
  ) => Promise<Transaction>;
  reset: () => void;
};
```

Notes:

- `sign()` attaches `extraSigners` (plus the lazy wallet bridge and `client.payer` / `client.identity` fallbacks) with `addSignersToTransactionMessage()`, resolves signer-bearing account metas via `getSignersFromTransactionMessage()` and account-key inspection, and runs two-phase signing (modifying signers then partial signers) rather than `signTransactionMessageWithSigners()` (which asserts full signatures and rejects `createNoopSigner()` placeholders).
- `resolveWalletTransactionSigner()` uses `assertWalletConnected()`, `assertWalletCanSign()`, and `wallet.publicKey === address` checks before and after each wallet prompt (the wallet adapter already validates `solana:` chains on connect).
- Never sends a transaction. Callers pass the returned signed `Transaction` to `sendSignedTransaction()` or a wallet's `signAndSendTransaction()` explicitly.
- `createNoopSigner()` is available through the Kit mirror for apps that need a placeholder fee payer or co-signer; document the pattern rather than adding a bespoke noop-signer wrapper.

## Implementation

### 1. Core helper

- `packages/core/src/wallet.ts`: `resolveWalletTransactionSigner(wallet)` returns a `TransactionModifyingSigner` whose `address` is `wallet.publicKey` and whose `modifyAndSignTransactions` encodes each transaction and delegates to `wallet.signTransaction()`, returning decoded wire transactions with paired `messageBytes`, verified signature, and lifetime constraint. Keep the existing `assertWalletConnected()` / `assertWalletCanSign()` behavior and error codes (`WALLET_NOT_CONNECTED`, `WALLET_FEATURE_UNSUPPORTED`, `WALLET_FAILURE`, `USER_REJECTED`, plus `INVALID_SIGNATURE` on signature mismatch and `INVALID_INPUT` on account switch).
- The helper lives on the existing `/wallet` entry (and the core root barrel), adding no new subpath or static heavy edge.

### 2. Vue composable

- `packages/vue/src/composables/useSignTransactionMessageWithSigners.ts`:
  - Use `useSolanaClient()` for `client.payer` / `client.identity` fallback (never require `payerSecretKey` or any Nuxt config secret).
  - Use the existing `useExecution()` state machine with `failureCode: "WALLET_FAILURE"` (this composable does not perform network work), plus a local `ABORTED` sentinel so cancelled calls never write `error` and reject with an `AbortError` instead of `WALLET_FAILURE`. Abort superseded calls on `reset()` and scope disposal as well.
  - Validate inputs up front: `INVALID_INPUT` for a missing signer/account, `WALLET_FEATURE_UNSUPPORTED` / `WALLET_NOT_CONNECTED` only when an uncovered required address actually needs the selected wallet.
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
