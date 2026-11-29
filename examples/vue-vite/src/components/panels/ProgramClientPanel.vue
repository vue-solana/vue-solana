<script setup lang="ts">
import { computed, ref } from "vue";
import { address, type ReadonlyUint8Array } from "@vue-solana/vue/kit";
import { useProgramAccount } from "@vue-solana/vue/useProgramAccount";
import { useProgramEvents } from "@vue-solana/vue/useProgramEvents";
import { useProgramInstruction } from "@vue-solana/vue/useProgramInstruction";
import { formatError } from "../../format-error";

const PROGRAM_ID = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const ACCOUNT_ADDRESS = address("11111111111111111111111111111111");

// Stand-ins for generated Kit/Codama decoders: the first byte is enough to
// prove the composables hand raw account/event bytes to a codec.
interface FakeCodec {
  decode: (bytes: ReadonlyUint8Array | Uint8Array) => number;
}
const codec: FakeCodec = { decode: (bytes) => bytes[0] ?? 0 };

const account = useProgramAccount(ref({ address: ACCOUNT_ADDRESS, codec }), { subscribe: false });
const events = useProgramEvents({ programId: PROGRAM_ID, codec }, { maxEvents: 10 });
const instruction = useProgramInstruction({
  args: { amount: 1n },
  // A plain Kit instruction; the generated-client shape is just `{ data }`.
  create: (args) => ({
    programAddress: PROGRAM_ID,
    accounts: [],
    data: new Uint8Array([Number(args.amount)]),
  }),
});

const accountText = computed(() =>
  account.data.value?.exists ? String(account.data.value.data) : "No account data",
);
const eventText = computed(() => events.data.value.map((entry) => String(entry)).join(", ") || "—");
const errorText = computed(() => formatError(account.error.value || events.error.value));
</script>

<template>
  <section class="panel" data-testid="program-client-panel">
    <div class="panel-heading">
      <div>
        <p class="eyebrow">useProgramAccount · useProgramEvents · useProgramInstruction</p>
        <h2>Generated Program Clients</h2>
      </div>
      <span class="status-pill" data-testid="program-account-status">
        {{ account.status.value }}
      </span>
    </div>

    <p>
      Generic codecs stand in for a generated client. The account read and event stream never submit
      a transaction; the instruction button makes submission explicit.
    </p>

    <dl class="data-grid compact-grid">
      <div>
        <dt>Decoded account</dt>
        <dd data-testid="program-account-data">{{ accountText }}</dd>
      </div>
      <div>
        <dt>Slot</dt>
        <dd data-testid="program-account-slot">{{ account.data.value?.slot ?? "—" }}</dd>
      </div>
      <div>
        <dt>Events</dt>
        <dd data-testid="program-events-data">{{ eventText }}</dd>
      </div>
      <div>
        <dt>Event status</dt>
        <dd data-testid="program-events-status">{{ events.status.value }}</dd>
      </div>
    </dl>

    <div class="actions">
      <button type="button" data-testid="program-account-refresh" @click="account.refresh()">
        Refresh account
      </button>
      <button type="button" data-testid="program-instruction-send" @click="instruction.send()">
        Send instruction
      </button>
    </div>

    <p v-if="errorText" class="error" data-testid="program-client-error">{{ errorText }}</p>
  </section>
</template>
