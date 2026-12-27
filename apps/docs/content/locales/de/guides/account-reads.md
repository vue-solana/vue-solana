---
title: "Kontolesevorgänge"
description: Lies Guthaben, Kontodaten, Programm-Konten und Signaturstatus sicher aus Vue oder Nuxt.
ogSection: Anleitungen
surroundOrder: 9
---

Vue Solana enthält Composables für die gängigen Solana-Lesepfade: Guthaben, Konto-Informationen, Programm-Konten und Signaturstatus.

Nutze diese Anleitung, wenn deine App Chain-Zustand lesen muss, ohne eine Transaktion zu signieren.

## Adressen parsen

Framework-agnostischer Code kann eine Solana-Adresse mit `parseAddress()` normalisieren.

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()` akzeptiert ein `Address`, einen Adress-String, ein Ref-ähnliches Objekt, einen Getter, `null` oder `undefined`. Ungültige Adress-Strings werfen `INVALID_ADDRESS`.

## Guthaben in Vue lesen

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

## Konto-Informationen lesen

Verwende `useAccountInfo()` für ein einzelnes Konto.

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

Das Composable gibt normalisierte Kontodaten zurück (`executable`, `lamports`, `owner`, `space` und dekodierte `data`-Bytes) und löscht veralteten Zustand, wenn die Adresse `null` oder ungültig wird. Rufe `refresh()` auf, um das Konto bei Bedarf erneut zu lesen.

Pass `subscribe: true`, um das Konto über `accountNotifications` live zu halten. Der Live-Modus ist optional (Standard `false`), erfordert einen Client mit RPC-Subscriptions (`wsEndpoint`) und stoppt automatisch beim Abbau des Komponenten-Scopes. `refresh()` lehnt bei Fehlern weiterhin ab und gibt bei leerer/ungültiger Adresse `null` zurück.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## Programm-Konten lesen

Verwende `useProgramAccounts()` für Konten, die einer Programm-ID gehören.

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

> Warnung: Scans über Programm-Konten können teuer sein. Verwende enge Filter, `dataSlice`, `tokenAccountState`/memcmp/data-size-Filter und `sortResults: false`, wenn die Reihenfolge keine Rolle spielt. Für Produktionslesevorgänge nutze zusätzlich Caching, Paginierung, Indexing oder dedizierte RPC-Infrastruktur.

## Generierte Programm-Clients

Generierte Kit/Codama-Clients wissen bereits, wie sie ihre Konten, Events und Instructions kodieren und dekodieren. Vue Solana akzeptiert diese Codecs direkt: `ProgramCodec` benötigt lediglich eine `decode(bytes)`-Methode, daher sind kein IDL-Parser, kein Codegen und keine Programm-Registry nötig.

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

`ProgramAccountSnapshot` enthält `address`, `data`, `slot`, `exists` und, sofern vorhanden, `owner` und `lamports`. Ungültige Adressen oder Codecs liefern `INVALID_INPUT`, ein Client ohne die erforderliche RPC-Methode liefert `MISSING_CLIENT_CAPABILITY`, und Transport- oder Dekodierungsfehler liefern `RPC_FAILURE`. Lesevorgänge und Abos unterstützen `commitment` und `abortSignal`.

In Vue oder Nuxt ergänzen die Composables reaktive Eingaben, ersetzen veraltete Aufrufe und beenden Abos:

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

`useProgramAccount()` stellt `data`, `status`, `error` und `refresh()` bereit; mit `subscribe: false` erhält man einen einmaligen Lesevorgang. `useProgramEvents()` behält die neuesten Event-Batches und schließt den Stream bei Eingabeänderungen. `useProgramInstruction()` sendet erst bei `send()`, meldet `pending` und dann `confirmed`, und `refresh()` liest den Bestätigungsstatus der letzten Signatur. Ein fehlgeschlagenes `refresh()` meldet `error`; ein späteres erfolgreiches `refresh()` löscht ihn. Die Nuxt-Aliase sind `useSolanaProgramAccount()`, `useSolanaProgramEvents()` und `useSolanaProgramInstruction()`.

## Token-Portfolio

`useTokenPortfolio()` aggregiert die klassischen SPL-Token-Konten eines Owners, löst Mint-Dezimalstellen auf, sofern das Mint-Konto verfügbar ist, und stellt `items`, `byMint`, `totals`, `loading`, `error` und `refresh()` bereit. Es liest erneut, wenn sich der Owner ändert, und invalidiert bei Slot-Benachrichtigungen, sofern der Client sie unterstützt.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

Die Kontoliste stammt aus RPC-Aufrufen von `getTokenAccountsByOwner`, nicht aus einem Index. Preise und Token-Metadaten sind Aufgabe der App. Übergib `{ includeToken2022: true }`, um stattdessen den separaten Token-2022-Lesevorgang zu aktivieren.

`portfolio` enthält das vollständige Ergebnis einschließlich `unresolvedMints`. `items`, `byMint` und `totals` stammen nur aus dem letzten erfolgreichen Lesevorgang: Ein fehlgeschlagener Refresh oder ein geänderter Owner löscht sie, statt veraltete Beträge neben einem neuen `error` anzuzeigen. `commitment`, `invalidateOnSlot` und `includeToken2022` akzeptieren Refs oder Getter; eine Änderung startet einen neuen Lesevorgang. Da `refresh()` von `useRequest` stammt, wird es bei Fehlern mit `undefined` aufgelöst statt abgelehnt; rendere `error` entsprechend.

Bei aktiver Slot-Invalidierung melden `slotStatus` und `slotError` den Status des Abonnements. Slot-Benachrichtigungen während eines laufenden Lesevorgangs werden zu einer einzelnen Folgeabfrage zusammengefasst. Ein `null`-Owner deaktiviert sowohl den Lesevorgang als auch das Slot-Abonnement.

## Signaturstatus lesen

Verwende `useSignatureStatus()`, um eine bekannte Transaktionssignatur zu verfolgen.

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

Verwende Polling für kurzlebige Fortschrittsanzeigen. Vermeide endloses Polling von Seiten mit hohem Traffic.

## Nuxt-Auto-Imports

Nuxt stellt dieselben Lese-Helfer als automatisch importierte Composables bereit:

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

Nuxt-Composables können während der SSR aufgerufen werden und geben inaktiven Zustand zurück, bis die Hydration den echten Client-Kontext bereitstellt. Löse Netzwerk-Refreshes aus Client-Lifecycle-Hooks oder Nutzeraktionen aus, wenn die Daten von browser-exklusivem Kontext abhängen.

## Null- und ungültige Eingaben

Lese-Composables löschen den Zustand, ohne RPC aufzurufen, wenn Adresse, Programm-ID oder Signatur `null` ist.

Ungültige Adress-Strings löschen veraltete Daten, setzen `error` und rufen die RPC-Methode nicht auf. Verzweige nach `error.value.code` für nutzerseitige Meldungen; eine nicht parsbare Adresse meldet `INVALID_ADDRESS`.

## Refresh- und Fehlersemantik

`useBalance`, `useAccountInfo`, `useProgramAccounts`, `useTokenAccounts` und `useTokenBalance` teilen sich eine Zustandsmaschine und verhalten sich daher in drei Fällen gleich, in denen man leicht Fehler macht.

**`refresh()` lehnt ab; bei einem Fehler löst es nicht auf.** Bei Erfolg löst es mit dem neuen Wert auf, bei einer leeren Eingabe mit `null`, andernfalls lehnt es mit einem normalisierten `SolanaError` ab. Ein einfaches `@click="refresh"` ist in Ordnung, weil Vue die Ablehnung schluckt, aber handgeschriebener Code muss sie behandeln:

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

`useRequest()` ist die Ausnahme: Sein `refresh()` löst mit dem Ergebnis des Versuchs auf, statt abzulehnen.

**Daten fallen auf ihren leeren Wert zurück, wenn ein Lesevorgang fehlschlägt.** Ein zuvor geladenes Guthaben bleibt nicht neben einem frischen Fehler auf dem Bildschirm stehen — es wirkt wie aktuelle Daten, obwohl es keine sind. Verzweige nach `error`, um zu entscheiden, was gerendert wird:

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">Loading…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**Schreibgeschützte Ergebnisse in `useTokenBalance`.** Seine `balance` und `decimals` sind Computed-Refs, die aus einem Lesevorgang abgeleitet werden. Lies sie; Zuweisungen an sie haben keine Wirkung.

## Checkliste für RPC-Kosten

- Bevorzuge nach Möglichkeit direkte Lesevorgänge für einzelne Konten.
- Verwende Filter für Scans über Programm-Konten.
- Verwende `dataSlice`, wenn du nur einen Teil der Kontodaten brauchst.
- Vermeide breite Scans von Landing-Pages oder bei jeder Routennavigation.
- Vermeide aggressive Polling-Intervalle auf öffentlichen RPC-Endpoints.
- Cache oder indexiere Daten, die viele Nutzer wiederholt anfordern.
