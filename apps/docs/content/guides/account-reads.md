---
title: "Account Reads"
description: Read balances, account data, program accounts, and signature status safely from Vue or Nuxt.
ogSection: Guides
surroundOrder: 9
---

Vue Solana includes composables for common Solana read paths: balances, account info, program accounts, and signature status.

Use this guide when your app needs to read chain state without signing a transaction.

## Parse Addresses

Framework-agnostic code can normalize a Solana address with `parseAddress()`.

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()` accepts an `Address`, address string, ref-like object, getter, `null`, or `undefined`. Invalid address strings throw `INVALID_ADDRESS`.

## Read Balance in Vue

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);

const errorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load the balance.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance ?? "Unknown" }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="errorMessage">{{ errorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

## Read Account Info

Use `useAccountInfo()` for a single account.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useAccountInfo } from "@vue-solana/vue/useAccountInfo";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
});
</script>
```

The composable returns normalized account data (`executable`, `lamports`, `owner`, `space`, and decoded `data` bytes) and clears stale state when the address becomes `null` or invalid. Call `refresh()` to re-read the account on demand.

Pass `subscribe: true` to keep the account live via `accountNotifications`. Live mode is opt-in (`false` by default), requires a client with RPC subscriptions (`wsEndpoint`), and stops automatically when the component scope is disposed. `refresh()` still rejects on failure and resolves with `null` for an empty/invalid address.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## Read Program Accounts

Use `useProgramAccounts()` for accounts owned by a program id.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useProgramAccounts } from "@vue-solana/vue/useProgramAccounts";

const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");

const { accounts, loading, error, refresh } = useProgramAccounts(programId, {
  commitment: "confirmed",
  filters: [{ dataSize: 165 }, "tokenAccountState"],
  dataSlice: { offset: 0, length: 32 },
  sortResults: false,
});
</script>
```

> Warning: Program account scans can be expensive. Use narrow filters, `dataSlice`, `tokenAccountState`/memcmp/data-size filters, and `sortResults: false` when order does not matter. For production reads, add caching, pagination, indexing, or dedicated RPC infrastructure.

## Generated Program Clients

Generated Kit/Codama clients already know how to encode and decode their accounts, events, and instructions. Vue Solana accepts those codecs directly: `ProgramCodec` only requires a `decode(bytes)` method, so no IDL parser, codegen, or program registry is involved.

```ts
import { address } from "@vue-solana/core/kit";
import {
  fetchProgramAccount,
  subscribeProgramAccount,
  subscribeProgramEvents,
} from "@vue-solana/core/program-client";
import { getCounterDecoder, getCounterEventDecoder } from "./generated";

const programId = address("PASTE_A_PROGRAM_ID");
const counterAddress = address("PASTE_A_PROGRAM_ACCOUNT_ADDRESS");
const accountInput = { address: counterAddress, codec: getCounterDecoder(), programId };

const snapshot = await fetchProgramAccount(client, accountInput, { commitment: "confirmed" });
const stopAccount = await subscribeProgramAccount(client, accountInput, (next) => {
  console.log(next.slot, next.data);
});
const stopEvents = await subscribeProgramEvents(
  client,
  { programId, codec: getCounterEventDecoder() },
  ({ events, signature }) => console.log(signature, events),
);
```

`ProgramAccountSnapshot` contains `address`, `data`, `slot`, `exists`, and, when available, `owner` and `lamports`. Bad addresses or codecs report `INVALID_INPUT`, a client without the required RPC method reports `MISSING_CLIENT_CAPABILITY`, and transport or decode failures report `RPC_FAILURE`. Reads and subscriptions accept `commitment` and `abortSignal`.

In Vue or Nuxt, the composables add reactive inputs, supersede stale work, and tear down subscriptions:

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useProgramAccount } from "@vue-solana/vue/useProgramAccount";
import { useProgramEvents } from "@vue-solana/vue/useProgramEvents";
import { useProgramInstruction } from "@vue-solana/vue/useProgramInstruction";

const accountInput = ref({ address: counterAddress, codec: getCounterDecoder(), programId });
const account = useProgramAccount(accountInput);
const events = useProgramEvents(() => ({ programId, codec: getCounterEventDecoder() }));
const increment = useProgramInstruction({
  args: { amount: 1n },
  create: (args) => program.instructions.increment(args),
});

async function submit() {
  const { signature } = await increment.send();
  await increment.refresh();
  console.log(signature, increment.confirmation.value);
}
</script>
```

`useProgramAccount()` exposes `data`, `status`, `error`, and `refresh()`; set `subscribe: false` for a one-shot fetch. `useProgramEvents()` keeps the newest event batches and closes the stream when its input changes. `useProgramInstruction()` never submits until `send()` is called, reports `pending` then `confirmed`, and `refresh()` reads the last signature's confirmation status. A failed `refresh()` reports `error`; a later successful `refresh()` clears it. The Nuxt aliases are `useSolanaProgramAccount()`, `useSolanaProgramEvents()`, and `useSolanaProgramInstruction()`.

## Token Portfolio

`useTokenPortfolio()` aggregates an owner's classic SPL token accounts, resolves mint decimals when the mint account is available, and exposes `items`, `byMint`, `totals`, `loading`, `error`, and `refresh()`. It re-reads when the owner changes and invalidates from slot notifications when the client supports them.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

The account list comes from RPC `getTokenAccountsByOwner` calls, not from an index. Prices and token metadata are the app's job. Pass `{ includeToken2022: true }` to opt into the separate Token-2022 read instead.

`portfolio` exposes the full result, including `unresolvedMints`. `items`, `byMint`, and `totals` are derived only from the latest successful read: a failed refresh or a changed owner clears them instead of showing stale balances next to a fresh `error`. `commitment`, `invalidateOnSlot`, and `includeToken2022` accept refs or getters, and changing them re-runs the read. Because `refresh()` comes from `useRequest`, it resolves with `undefined` on failure rather than rejecting; render `error` instead of relying on a thrown value.

When slot invalidation is active, `slotStatus` and `slotError` report the subscription state. Slot notifications that arrive during an in-flight read are coalesced into one follow-up read. A `null` owner disables both the read and the slot subscription.

## Read Signature Status

Use `useSignatureStatus()` to track a known transaction signature.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useSignatureStatus } from "@vue-solana/vue/useSignatureStatus";

const signature = ref("PASTE_A_TRANSACTION_SIGNATURE");
const { status, error, refresh, stopPolling } = useSignatureStatus(signature, {
  pollIntervalMs: 2_000,
});
</script>
```

Use polling for short-lived progress UI. Avoid indefinite polling from high-traffic pages.

## Nuxt Auto-Imports

Nuxt exposes the same read helpers as auto-imported composables:

- `useSolanaBalance()`
- `useSolanaAccountInfo()`
- `useSolanaProgramAccounts()`
- `useSolanaTokenPortfolio()`
- `useSolanaSignatureStatus()`

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useSolanaBalance(address);
</script>
```

Nuxt composables can be called during SSR and return inert state until hydration provides the real client context. Trigger network refreshes from client lifecycle hooks or user actions when the data depends on browser-only context.

## Null and Invalid Inputs

Read composables clear state without calling RPC when the address, program id, or signature is `null`.

Invalid address strings clear stale data, set `error`, and do not call the RPC method. Branch on `error.value.code` for user-facing messages; an unparseable address reports `INVALID_ADDRESS`.

## Refresh And Error Semantics

`useBalance`, `useAccountInfo`, `useProgramAccounts`, `useTokenAccounts`, and `useTokenBalance` share one state machine, so they behave the same way in three cases that are easy to get wrong.

**`refresh()` rejects; it does not resolve on failure.** It resolves with the new value on success, with `null` when an input is empty, and rejects with a normalized `SolanaError` otherwise. A bare `@click="refresh"` is fine because Vue swallows the rejection, but hand-written code must handle it:

```ts
// No error state on a rejected promise, so this silently does nothing useful.
await refresh();

// Await it and report.
try {
  await refresh();
} catch (cause) {
  console.error(cause);
}
```

`useRequest()` is the exception: its `refresh()` resolves with the attempt result rather than rejecting.

**Data drops back to its empty value when a read fails.** A previously loaded balance does not stay on screen next to a fresh error — it reads as current data when it is not. Branch on `error` to decide what to render:

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">Loading…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**Read-only results in `useTokenBalance`.** Its `balance` and `decimals` are computed refs derived from one read. Read them; assigning to them has no effect.

## RPC Cost Checklist

- Prefer direct single-account reads when possible.
- Use filters for program account scans.
- Use `dataSlice` when you only need part of account data.
- Avoid broad scans from landing pages or every route navigation.
- Avoid aggressive polling intervals on public RPC endpoints.
- Cache or index data that many users will request repeatedly.
