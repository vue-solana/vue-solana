---
title: "Transactions"
description: Sign, send, confirm, and handle transaction state with Vue Solana.
ogSection: Guides
surroundOrder: 10
---

Vue Solana provides wallet-aware helpers for submitting transactions and composables for reactive transaction state.

This guide covers the Vue Solana boundary: wallet capability checks, signing, sending, confirmation, and errors. Build transaction messages with the Kit helpers re-exported from `@vue-solana/vue/kit` (`@vue-solana/nuxt/kit` in a Nuxt app) and your program client's instruction helpers. You never need to install `@solana/kit` yourself.

## Core Send Helper

Use `signAndSendTransaction()` from `@vue-solana/core/transaction` when you already have a Kit client, wallet, and raw wire transaction bytes.

```ts
import { signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction, {
  skipPreflight: false,
});
```

The helper returns the RPC signature string.

For Android Mobile Wallet Adapter wallets, Vue Solana prefers `signTransaction` plus app-side RPC submission through `client.rpc.sendTransaction(...).send()` when available so the app owns submission and can reliably return the RPC signature after the wallet handoff.

## Simulate A Transaction

Use `simulateTransaction()` from `@vue-solana/core/transaction` to preview a raw wire transaction before submitting it. The helper returns normalized `err`, `logs`, `fee`, lamport and token balance changes, loaded addresses, return data, and units consumed. A non-null `err` is a failed simulation returned as data; only invalid input or an RPC/transport failure rejects. Simulation never submits the transaction and is not a guarantee of future inclusion.

```ts
import { simulateTransaction } from "@vue-solana/core/transaction";
import { useSimulateTransaction } from "@vue-solana/vue/useSimulateTransaction";

const transaction = await createTransferTransaction({
  rpc: client.rpc,
  from,
  to: recipient,
  lamports: 1_000,
});

const preview = await simulateTransaction(client, transaction, {
  replaceRecentBlockhash: true,
});
console.log(
  preview.err,
  preview.fee,
  preview.logs,
  preview.balanceChanges,
  preview.loadedAddresses,
);

// Inside a Vue component setup:
const { data, status, error, execute } = useSimulateTransaction();
await execute(transaction, { replaceRecentBlockhash: true });
```

`useSimulateTransaction()` exposes the same result as `data`, with `status` values `idle`, `simulating`, `simulated`, and `error`. It follows the shared action-state pattern and does not require a `payer`. In Nuxt, call `useSolanaSimulateTransaction()` without an import.

## Fee and compute budget policy

Use `resolveFeePolicy()` from `@vue-solana/core/fee-policy` to choose a compute-unit limit and price from a Kit transaction message. It returns a new message with the compute-budget instructions applied and a report explaining the budget. Pass a simulation result when you already have one; otherwise the helper can use a client's `rpc.simulateTransaction` for a Kit resource-limit estimate.

```ts
import { resolveFeePolicy } from "@vue-solana/core/fee-policy";
import { useComputeBudget } from "@vue-solana/vue/useComputeBudget";

const { message: budgetedMessage, budget } = await resolveFeePolicy(
  message,
  {
    mode: "standard",
    computeUnitBufferPercent: 20,
    maxLamports: 6_000n,
  },
  { simulationResult: preview },
);

// Inside a Vue component setup:
const {
  budget: reactiveBudget,
  status,
  error,
  apply,
} = useComputeBudget(
  messageRef,
  { mode: "priority", maxMicroLamportsPerComputeUnit: 50_000n },
  { simulationResult: simulationResultRef },
);
await apply();
```

Preset modes are `economy`, `standard`, and `priority`. `computeUnitBufferPercent` adds headroom over observed units, `maxMicroLamportsPerComputeUnit` caps the price per compute unit, and `maxLamports` caps the estimated total fee by lowering the priority fee. Local caps are enforced by this helper; they are not a network guarantee. A base fee above `maxLamports` cannot be capped away, and the report's `capped` and `cappedBy` fields explain what was applied. Every fee and unit value is an estimate, not a send-time promise.

`useComputeBudget()` exposes `budget`, `message`, `status`, `error`, `loading`, `apply()`, `refresh()`, and `reset()`. It supersedes in-flight work when reactive sources change or the scope is disposed. In Nuxt, call `useSolanaComputeBudget()` without an import. Neither layer signs or sends the message.

## Send policy

Use `resolveSendPolicy()` from `@vue-solana/core/fee-policy` when a message is ready to send and you want one advisory decision: apply the fee policy, report blockhash freshness, and record the confirmation level your app should wait for. It returns a new message, the fee budget (or `null` when `fee` is skipped), lifetime status, confirmation intent, and notes.

```ts
import { resolveSendPolicy } from "@vue-solana/core/fee-policy";
import { useSendPolicy } from "@vue-solana/vue/useSendPolicy";

const result = await resolveSendPolicy(
  message,
  { fee: { mode: "priority", maxLamports: 100_000n }, confirmation: "finalized" },
  { simulationResult: preview, currentBlockHeight },
);

// Inside a Vue component setup:
const { budget, lifetime, confirmation, notes, apply } = useSendPolicy(
  messageRef,
  { fee: { mode: "standard" }, confirmation: "confirmed" },
  { simulationResult: simulationResultRef, currentBlockHeight: currentBlockHeightRef },
);
await apply();
```

`lifetime.status` is `fresh`, `stale`, or `unknown`. Pass `currentBlockHeight` for a freshness check; without it the status is `unknown`. Set `fee: null` to skip fee adjustment while still getting lifetime and confirmation guidance. The helper never signs, sends, resubmits, or polls confirmation. Kit's executor may replace the blockhash during submission, and `confirmation` is guidance for `useTransactionConfirmation()`, not a send-time promise.

`useSendPolicy()` exposes `message`, `budget`, `lifetime`, `confirmation`, `notes`, `status`, `error`, `loading`, `apply()`, `refresh()`, and `reset()`. It supersedes in-flight work when reactive sources change or the scope is disposed and stays inert on SSR. In Nuxt, call `useSolanaSendPolicy()` without an import.

## Transaction History

Use `getTransactionHistory()` from `@vue-solana/core/transaction-history` to list what happened to an address without fetching parsed transactions. Each item is signature metadata: `signature`, `slot`, optional `blockTime`, `err`, optional `memo`, and optional `confirmationStatus`. A non-null `err` is a failed transaction returned as data. A full page sets `hasMore` and exposes `nextBefore`; pass it back as `before` to load older transactions.

```ts
import { getTransactionHistory } from "@vue-solana/core/transaction-history";
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";

const page = await getTransactionHistory(client, address, { limit: 50 });
const older = page.nextBefore
  ? await getTransactionHistory(client, address, { before: page.nextBefore, limit: 50 })
  : null;

// Inside a Vue component setup:
const { items, hasMore, loadingMore, refresh, loadMore } = useTransactionHistory(address);
await refresh();
if (hasMore.value) await loadMore();
```

`useTransactionHistory()` watches a ref or getter address, supersedes stale requests, and aborts in-flight work when the scope is disposed. Its `status` values are `idle`, `loading`, `loaded`, and `error`. In Nuxt, call `useSolanaTransactionHistory()` without an import.

## Confirm a Signature

Use `confirmTransactionSignature()` when you need to wait until a submitted signature reaches a commitment level.

```ts
import { confirmTransactionSignature } from "@vue-solana/core/transaction";

const confirmation = await confirmTransactionSignature(client, signature, {
  commitment: "confirmed",
  timeoutMs: 60_000,
});

console.log(confirmation.signature, confirmation.commitment);
```

Confirmation defaults to `confirmed` commitment and a 60 second timeout. It polls `client.rpc.getSignatureStatuses([signature]).send()`, so the transaction must already be submitted.

For browser clients with WebSocket subscriptions, opt into live confirmation with `useTransactionConfirmation({ subscribe: true })` or `confirmTransactionSignatureLive()` from `@vue-solana/core/transaction-confirmation-live`. It listens to `rpcSubscriptions.signatureNotifications()` and races it against an initial `getSignatureStatuses()` seed check instead of polling, and the composable aborts in-flight waits when the component scope is disposed:

```ts
const confirmation = useTransactionConfirmation({ subscribe: true, commitment: "confirmed" });

await confirmation.confirm(signature);
```

Live confirmation requires `rpcSubscriptions.signatureNotifications` on the client. Read-only SSR clients fail fast with `MISSING_CLIENT_CAPABILITY` and a hint to set `subscribe: false` for HTTP polling.

## Client-Sent Transactions

`createSolanaClient()` composes the official `@solana/kit-plugin-rpc` transaction stack by default: `solanaRpc()` followed by `rpcAirdrop()`. `solanaRpc()` installs the transaction planner and the plan-signing and plan-sending executors itself. The old custom fallback sender is not used.

Use `useSendTransaction()` or `useSendTransactions()` when the client should plan, sign, submit, and confirm without a wallet popup. The official executor fetches a fresh blockhash, handles resource limits and preflight simulation, signs with the client signers, submits through RPC, and waits for `confirmed` commitment. The composable sets `status` to `sent` only after that send-and-confirm operation completes. A single result exposes `data.context.signature`; a batch result contains the plan result tree.

Configure a direct core or Vue client with `payer` or `payerSecretKey`; the client-sent path requires a `payer`. `payerSecretKey` is a base64-encoded 64-byte Ed25519 keypair and is only appropriate for trusted development or server-side flows. Never put a raw secret or `payerSecretKey` in Nuxt public runtime config, and never expose a funded signing key to an end-user browser.

The wallet flow is separate: `useSignAndSendTransaction()` can return after RPC submission by default, or wait for a selected commitment with `confirm: true`. Keep that behavior when a connected user must approve a transaction in their wallet.

## Build A Real Devnet Transfer

This example creates a tiny system transfer on devnet. It builds a Kit v0 transaction message and serializes it to wire bytes that Vue Solana hands to the wallet for signing.

Browser apps that create or serialize transactions should initialize the Vue package Buffer polyfill once before transaction code runs:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

```ts
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  compileTransaction,
  createTransactionMessage,
  getTransactionEncoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
} from "@vue-solana/vue/kit";

const SYSTEM_PROGRAM_ADDRESS = address("11111111111111111111111111111111");

function createTransferInstruction(from: Address, to: Address, lamports: number) {
  const data = new DataView(new ArrayBuffer(12));
  data.setUint32(0, 2, true); // System program transfer instruction index
  data.setBigUint64(4, BigInt(lamports), true);

  return {
    programAddress: SYSTEM_PROGRAM_ADDRESS,
    accounts: [
      { address: from, role: AccountRole.WRITABLE_SIGNER },
      { address: to, role: AccountRole.WRITABLE },
    ],
    data: new Uint8Array(data.buffer),
  };
}

async function createTransferTransaction(params: {
  rpc: { getLatestBlockhash(): { send(): Promise<{ value: { blockhash: string } }> } };
  from: Address;
  to: string;
  lamports: number;
}) {
  const recipient = address(params.to);
  const { value: latestBlockhash } = await params.rpc.getLatestBlockhash().send();

  const message = setTransactionMessageLifetimeUsingBlockhash(
    latestBlockhash,
    setTransactionMessageFeePayer(
      params.from,
      appendTransactionMessageInstruction(
        createTransferInstruction(params.from, recipient, params.lamports),
        createTransactionMessage({ version: 0 }),
      ),
    ),
  );

  return getTransactionEncoder().encode(compileTransaction(message));
}
```

`createTransferTransaction` returns raw wire transaction bytes (`Uint8Array`), which is what `SolanaWallet.signTransaction` and `useSignAndSendTransaction()` accept.

Use devnet SOL while testing. Start with a tiny value such as `1_000` lamports (`0.000001` SOL). Never use a wallet with real funds while validating a tutorial or example flow.

## Vue Sign and Send Flow

Use `useSignAndSendTransaction()` when a Vue component needs reactive status, errors, and optional confirmation.

```vue
<script setup lang="ts">
import { computed } from "vue";
import { useSignAndSendTransaction } from "@vue-solana/vue/useSignAndSendTransaction";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import { useWallet } from "@vue-solana/vue/useWallet";

const recipient = ref("PASTE_DEVNET_RECIPIENT_ADDRESS");
const lamports = ref(1_000);
const { client } = useSolanaClient();
const { publicKey, connected, canSignTransaction } = useWallet();
const { signature, confirmation, status, error, execute } = useSignAndSendTransaction();

const canSubmit = computed(() => connected.value && canSignTransaction.value);

async function submitTransaction() {
  const from = publicKey.value;
  if (!from) return;

  const transaction = await createTransferTransaction({
    rpc: client.rpc,
    from,
    to: recipient.value,
    lamports: lamports.value,
  });

  await execute(transaction, {
    confirm: true,
    confirmation: { commitment: "confirmed" },
  });
}
</script>

<template>
  <section>
    <button type="button" :disabled="!canSubmit" @click="submitTransaction">
      Send transaction
    </button>
    <p>Status: {{ status }}</p>
    <p v-if="signature">Signature: {{ signature }}</p>
    <p v-if="confirmation">Confirmed at {{ confirmation.commitment }}</p>
    <p v-if="error">Unable to send transaction.</p>
  </section>
</template>
```

`status` distinguishes submission from confirmation. A returned `signature` means the transaction was submitted to RPC. `confirmation` means the submitted signature reached the requested commitment. If confirmation times out after submission, keep showing the signature and check its status before retrying.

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

## Multi-Signer Message Signing

When a message needs signatures from more than one source — for example the connected wallet plus a server co-signer or an extra program signer — use `useSignTransactionMessageWithSigners()` (`useSolanaSignTransactionMessageWithSigners()` in Nuxt) between planning and sending. It never submits a transaction itself.

```ts
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { address, createNoopSigner, getTransactionEncoder } from "@vue-solana/vue/kit";

const { sign } = useSignTransactionMessageWithSigners();
const coSigner = createNoopSigner(address("Vote111111111111111111111111111111111111111"));

// `plannedMessage` comes from usePlanTransaction() or your own message builder.
const partiallySigned = await sign(plannedMessage, [coSigner]);
// coSigner's slot stays null; the bytes can still be handed to the co-signer.
const partialWireBytes = getTransactionEncoder().encode(partiallySigned);
```

Signing runs in two phases: modifying signers run first (non-wallet modifiers in order, then the connected wallet via `resolveWalletTransactionSigner()` — a Kit `TransactionModifyingSigner` — last if its address is still required, keeping wallet `messageBytes` rewrites paired with their signature), and partial signers then sign the final message bytes concurrently. Per required address, an already-attached signer wins, then `extraSigners`, then the connected wallet, then `client.payer` / `client.identity`; a missing fee payer falls back to the first client signer, wallet signer, or pool signer. `createNoopSigner()` covers its required slot with `null` (an unsigned non-noop slot rejects with `INVALID_INPUT`, and extra signature-dictionary keys are stripped so slots never shift), so the partially signed bytes are ready for the external co-signer. Sending-only signers are ignored; a selected wallet that is disconnected or cannot `signTransaction()` is only consulted when an uncovered required signature needs it; and when no wallet is selected (`wallet` is `null`), `extraSigners` and client signers alone can sign.

Send `partialWireBytes` to your co-signer service, decode the returned wire bytes with `getTransactionDecoder()`, merge its signature into `partiallySigned.signatures`, assert completeness with `assertIsFullySignedTransaction()`, and submit explicitly through your own RPC client:

```ts
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import {
  assertIsFullySignedTransaction,
  getBase64EncodedWireTransaction,
  getTransactionDecoder,
} from "@vue-solana/vue/kit";

const { client } = useSolanaClient();
const coSignedTx = getTransactionDecoder().decode(coSignedWireBytes);
const fullySignedTransaction = Object.freeze({
  ...partiallySigned,
  signatures: Object.freeze({
    ...partiallySigned.signatures,
    [coSigner.address]: coSignedTx.signatures[coSigner.address],
  }),
});

assertIsFullySignedTransaction(fullySignedTransaction);
const signature = await client.rpc
  .sendTransaction(getBase64EncodedWireTransaction(fullySignedTransaction), { encoding: "base64" })
  .send();
```

A newer `sign()` call aborts the previous `AbortSignal` and supersedes state updates; `reset()` aborts in-flight signing and resets `signedTransaction`, `status` (`"idle"`), and `error`; scope disposal aborts in-flight signing and clears `signedTransaction` without writing `status` or `error`; and `sign(message, extraSigners, { abortSignal })` cancels a single call. A cancelled call never writes `error` or sets `"error"` status and always rejects with its abort reason (`signal.reason`, an `AbortError` by default — never `WALLET_FAILURE`), even if a wallet prompt settles later. Errors use these codes: `INVALID_INPUT` for malformed input, invalid `extraSigners`, no fee payer and no fallback signer, account switches, a partial signer omitting its own signature, invalid modifier results, unexpected non-wallet signer failures (user-rejection errors still map to `USER_REJECTED`), or uncovered signers while an unrelated wallet is selected; `NO_WALLET_SELECTED` for uncovered signatures with no wallet selected; `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` when an uncovered required signature needs the selected wallet and it is disconnected or lacks `signTransaction()`; and `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` from the wallet bridge.

## Explorer Links

Explorer links should match the cluster your app is using.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

For devnet, links should look like `https://explorer.solana.com/tx/SIGNATURE?cluster=devnet`. Both `mainnet` and the legacy `mainnet-beta` alias intentionally omit the cluster query.

## Generic Transaction State

Use `useTransaction()` when your async transaction-like operation does not fit the built-in sign/send helper.

```ts
import { useTransaction } from "@vue-solana/vue/useTransaction";

const { status, error, execute } = useTransaction(async () => {
  return await submitCustomFlow();
});
```

`useTransaction()` centralizes loading, success, error, and timeout state for custom flows.

## Nuxt Auto-Imports

Nuxt exposes:

- `useSolanaSignAndSendTransaction()`
- `useSolanaSignTransactionMessageWithSigners()`
- `useSolanaSendTransaction()`
- `useSolanaSendTransactions()`
- `useSolanaTransactionConfirmation()`
- `useSolanaSignatureStatus()`

```vue
<script setup lang="ts">
const { signature, status, error, execute } = useSolanaSignAndSendTransaction();

async function submit(transaction: Uint8Array) {
  await execute(transaction, { confirm: true });
}
</script>
```

Call transaction methods from user actions on the client. Do not trigger wallet signing during SSR. Nuxt module options intentionally omit `payer` and `payerSecretKey`; configure a `payer` in a client-only Vue plugin with `clientPlugin: false` instead of placing a secret in public runtime config.

Use `useSolanaTransactionConfirmation({ commitment: "confirmed" })` and call `confirm(signature)` when you need to confirm a signature returned by another flow. Use `useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 })` when you want to keep checking status after a timeout or redirect.

## Error Handling

Transaction helpers normalize failures into `SolanaError`. When you already have a failed transaction's data, join it into one explainable object with [Diagnosing a failed transaction](/guides/errors).

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "NO_WALLET_SELECTED":
      case "WALLET_NOT_CONNECTED":
        // Ask the user to connect a wallet.
        break;
      case "WALLET_FEATURE_UNSUPPORTED":
        // Hide or disable unsupported transaction actions.
        break;
      case "USER_REJECTED":
        // The user declined the wallet prompt.
        break;
      case "TRANSACTION_TIMEOUT":
        // Check signature status before retrying.
        break;
      case "RPC_FAILURE":
        // RPC send or confirmation failed.
        console.error(error.cause);
        break;
    }
  }
}
```

## Safety Checklist

- Keep client-sent signing keys on a trusted server or in an explicitly ephemeral demo signer; never expose funded secrets through Nuxt public runtime config.
- Show users what they are about to sign before opening a wallet prompt.
- Never sign or send transactions without explicit user action.
- Never request or handle private keys.
- Check wallet capabilities before showing signing actions.
- Treat RPC and wallet errors as untrusted data; map them to safe UI messages.
- After a timeout, check signature status before retrying to avoid duplicate submissions.
- Preserve the submitted signature in the UI even when confirmation fails or times out.
- Link to the correct Solana Explorer cluster so users do not mistake devnet and mainnet transactions.

## UI Recipes

Vue Solana documents copyable UI patterns instead of shipping a component library. Start with the [wallets guide](/guides/wallets) and the [transactions guide](/guides/transactions). The current recipes are:

- Connect button: the connect action in the wallets guide, disabled until a wallet is selected and while it is connecting or already connected.
- Wallet list: the discovery results from `useWallets()` in the wallets guide.
- Account chip: the connected `publicKey` from `useWallet()` in the wallets guide.
- Transaction status badge: `status`, `signature`, and `confirmation` from `useSignAndSendTransaction()` in the transactions guide.
- Read-only activity list: `items`, `hasMore`, and `loadMore()` from `useTransactionHistory()` in the transactions guide.

Copy and adapt these snippets into your own components. To request a new recipe or extend one, open a [UI recipe request](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Search existing issues first; repeated requests are how we decide whether a separate UI plan is warranted.
