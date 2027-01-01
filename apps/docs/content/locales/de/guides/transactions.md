---
title: "Transaktionen"
description: Signiere, sende und bestätige Transaktionen und verwalte ihren Zustand mit Vue Solana.
ogSection: Anleitungen
surroundOrder: 10
---

Vue Solana bietet wallet-bewusste Helfer zum Übermitteln von Transaktionen und Composables für reaktiven Transaktionszustand.

Diese Anleitung deckt die Grenze von Vue Solana ab: Fähigkeitsprüfungen der Wallet, Signierung, Versand, Bestätigung und Fehler. Baue Transaktions-Messages mit den Kit-Helfern, die aus `@vue-solana/vue/kit` (`@vue-solana/nuxt/kit` in einer Nuxt-App) re-exportiert werden, und mit den Instruction-Helfern deines Programm-Clients. Du musst `@solana/kit` nie selbst installieren.

## Core-Sendehelfer

Verwende `signAndSendTransaction()` aus `@vue-solana/core/transaction`, wenn du bereits einen Kit-Client, eine Wallet und rohe Wire-Transaktionsbytes hast.

```ts
import { signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction, {
  skipPreflight: false,
});
```

Der Helfer gibt den RPC-Signatur-String zurück.

Bei Wallets des Android Mobile Wallet Adapter bevorzugt Vue Solana `signTransaction` plus app-seitigen RPC-Versand über `client.rpc.sendTransaction(...).send()`, wenn verfügbar, damit die App den Versand kontrolliert und die RPC-Signatur nach der Wallet-Übergabe zuverlässig zurückgeben kann.

## Eine Transaktion simulieren

Verwende `simulateTransaction()` aus `@vue-solana/core/transaction`, um eine rohe Wire-Transaktion vor dem Absenden zu prüfen. Der Helfer liefert normalisierte `err`-, `logs`-, `fee`-, Lamport- und Token-Guthabenänderungen, geladene Adressen, Rückgabedaten und verbrauchte Units. Ein nicht-null `err` ist eine fehlgeschlagene Simulation, die als Daten zurückgegeben wird; nur ungültige Eingaben oder ein RPC-/Transportfehler werden abgelehnt. Bei der Simulation wird die Transaktion nie übermittelt, und sie ist keine Garantie für eine spätere Aufnahme.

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

`useSimulateTransaction()` liefert dasselbe Ergebnis als `data`, mit den `status`-Werten `idle`, `simulating`, `simulated` und `error`. Es folgt dem gemeinsamen Muster für Aktionszustände und erfordert keinen `payer`. In Nuxt rufe `useSolanaSimulateTransaction()` ohne Import auf.

## Gebühren- und Compute-Budget-Richtlinie

Verwende `resolveFeePolicy()` aus `@vue-solana/core/fee-policy`, um ein Compute-Unit-Limit und einen Preis aus einer Kit-Transaktionsnachricht zu wählen. Die Funktion gibt eine neue Nachricht mit den angewendeten Compute-Budget-Anweisungen sowie einen Bericht zum Budget zurück. Übergib ein Simulationsergebnis, wenn bereits eines vorliegt; andernfalls kann die Funktion einen Client mit `rpc.simulateTransaction` für eine Kit-Ressourcenlimit-Schätzung verwenden.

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

Die Preset-Modi sind `economy`, `standard` und `priority`. `computeUnitBufferPercent` fügt zusätzlichen Spielraum über den beobachteten Units hinzu, `maxMicroLamportsPerComputeUnit` begrenzt den Preis pro Compute Unit und `maxLamports` begrenzt die geschätzte Gesamtgebühr durch Senkung der Prioritätsgebühr. Lokale Limits werden von dieser Funktion erzwungen und sind keine Netzwerkgarantie. Eine Basisgebühr über `maxLamports` kann nicht wegbegrenzt werden; die Felder `capped` und `cappedBy` im Bericht erklären, was angewendet wurde. Alle Gebühren- und Unit-Werte sind Schätzungen, keine Zusagen für den Zeitpunkt des Sendens.

`useComputeBudget()` stellt `budget`, `message`, `status`, `error`, `loading`, `apply()`, `refresh()` und `reset()` bereit. Die Funktion ersetzt laufende Vorgänge, wenn sich reaktive Quellen ändern oder der Scope verworfen wird. In Nuxt rufe `useSolanaComputeBudget()` ohne Import auf. Weder die Core- noch die Vue-Funktion signiert oder sendet die Nachricht.

## Sende-Richtlinie

Verwende `resolveSendPolicy()` aus `@vue-solana/core/fee-policy`, wenn eine Nachricht bereit zum Senden ist und du eine beratende Entscheidung brauchst: Gebührenrichtlinie anwenden, Blockhash-Frische melden und die Confirmation-Stufe festhalten, auf die deine App warten soll. Die Funktion gibt eine neue Nachricht, das Gebührenbudget (oder `null`, wenn `fee` übersprungen wird), den Lifetime-Status, die Confirmation-Absicht und Hinweise zurück.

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

`lifetime.status` ist `fresh`, `stale` oder `unknown`. Übergib `currentBlockHeight` für eine Frischeprüfung; ohne Wert ist der Status `unknown`. Setze `fee: null`, um die Gebührenanpassung zu überspringen und trotzdem Lifetime- und Confirmation-Hinweise zu erhalten. Die Funktion signiert, sendet, wiederholt oder pollt niemals. Der Executor von Kit kann den Blockhash beim Senden ersetzen, und `confirmation` ist ein Hinweis für `useTransactionConfirmation()`, keine Sende-Zusage.

`useSendPolicy()` stellt `message`, `budget`, `lifetime`, `confirmation`, `notes`, `status`, `error`, `loading`, `apply()`, `refresh()` und `reset()` bereit. Die Funktion ersetzt laufende Vorgänge bei Änderungen reaktiver Quellen oder beim Auflösen des Scopes und bleibt im SSR inaktiv. In Nuxt rufe `useSolanaSendPolicy()` ohne Import auf.

## Transaktionsverlauf

Verwende `getTransactionHistory()` aus `@vue-solana/core/transaction-history`, um zu prüfen, was mit einer Adresse passiert ist, ohne analysierte Transaktionen abzurufen. Jedes Element enthält Signaturmetadaten: `signature`, `slot`, optional `blockTime`, `err`, optional `memo` und optional `confirmationStatus`. Ein nicht-null `err` ist eine fehlgeschlagene Transaktion als Daten. Eine volle Seite setzt `hasMore` und legt `nextBefore` offen; übergib ihn als `before`, um ältere Transaktionen zu laden.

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

`useTransactionHistory()` überwacht eine Ref oder Getter-Adresse, verwirft veraltete Anfragen und bricht laufende Anfragen beim Auflösen des Scopes ab. Seine `status`-Werte sind `idle`, `loading`, `loaded` und `error`. In Nuxt rufe `useSolanaTransactionHistory()` ohne Import auf.

## Eine Signatur bestätigen

Verwende `confirmTransactionSignature()`, wenn du warten musst, bis eine übermittelte Signatur eine Commitment-Stufe erreicht.

```ts
import { confirmTransactionSignature } from "@vue-solana/core/transaction";

const confirmation = await confirmTransactionSignature(client, signature, {
  commitment: "confirmed",
  timeoutMs: 60_000,
});

console.log(confirmation.signature, confirmation.commitment);
```

Die Bestätigung verwendet standardmäßig das `confirmed`-Commitment und ein Timeout von 60 Sekunden. Sie pollt `client.rpc.getSignatureStatuses([signature]).send()`, die Transaktion muss also bereits übermittelt worden sein.

Für Browser-Clients mit WebSocket-Subscriptions kannst du die Live-Bestätigung mit `useTransactionConfirmation({ subscribe: true })` oder `confirmTransactionSignatureLive()` aus `@vue-solana/core/transaction-confirmation-live` aktivieren. Sie hört auf `rpcSubscriptions.signatureNotifications()` und konkurriert mit einer initialen `getSignatureStatuses()`-Prüfung statt zu pollen; das Composable bricht laufende Wartezeiten beim Auflösen des Component-Scopes ab:

```ts
const confirmation = useTransactionConfirmation({ subscribe: true, commitment: "confirmed" });

await confirmation.confirm(signature);
```

Die Live-Bestätigung erfordert `rpcSubscriptions.signatureNotifications` auf dem Client. Read-only-SSR-Clients schlagen sofort mit `MISSING_CLIENT_CAPABILITY` fehl und erhalten einen Hinweis, für HTTP-Polling `subscribe: false` zu setzen.

## Vom Client gesendete Transaktionen

`createSolanaClient()` komponiert standardmäßig den offiziellen Transaktions-Stack von `@solana/kit-plugin-rpc`: `solanaRpc()` gefolgt von `rpcAirdrop()`. `solanaRpc()` installiert den Transaktions-Planer sowie die Executors für Plan-Signierung und Plan-Versand selbst. Der alte eigene Fallback-Sender wird nicht verwendet.

Verwende `useSendTransaction()` oder `useSendTransactions()`, wenn der Client ohne Wallet-Popup planen, signieren, übermitteln und bestätigen soll. Der offizielle Executor holt einen frischen Blockhash, behandelt Ressourcenlimits und Preflight-Simulation, signiert mit den Client-Signern, übermittelt über RPC und wartet auf das `confirmed`-Commitment. Das Composable setzt `status` erst auf `sent`, nachdem dieser Sende-und-Bestätigen-Vorgang abgeschlossen ist. Ein einzelnes Ergebnis stellt `data.context.signature` bereit; ein Batch-Ergebnis enthält den Ergebnisbaum des Plans.

Konfiguriere einen direkten Core- oder Vue-Client mit `payer` oder `payerSecretKey`; der clientseitige Sendepfad erfordert einen `payer`. `payerSecretKey` ist ein base64-kodiertes 64-Byte-Ed25519-Schlüsselpaar und nur für vertrauenswürdige Entwicklungs- oder serverseitige Flows geeignet. Platziere niemals ein rohes Secret oder `payerSecretKey` in der öffentlichen Nuxt-Runtime-Config und lege niemals einen mit Guthaben ausgestatteten Signaturschlüssel im Browser eines Endnutzers offen.

Der Wallet-Flow ist davon getrennt: `useSignAndSendTransaction()` kann standardmäßig nach dem RPC-Versand zurückkehren oder mit `confirm: true` auf ein gewähltes Commitment warten. Behalte dieses Verhalten bei, wenn ein verbundener Nutzer eine Transaktion in seiner Wallet bestätigen muss.

## Eine echte Devnet-Überweisung bauen

Dieses Beispiel erstellt eine winzige System-Überweisung auf devnet. Es baut eine Kit-v0-Transaktions-Message und serialisiert sie zu Wire-Bytes, die Vue Solana zum Signieren an die Wallet übergibt.

Browser-Apps, die Transaktionen erstellen oder serialisieren, sollten das Buffer-Polyfill des Vue-Pakets einmal initialisieren, bevor Transaktionscode läuft:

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

`createTransferTransaction` gibt rohe Wire-Transaktionsbytes (`Uint8Array`) zurück, und genau das akzeptieren `SolanaWallet.signTransaction` und `useSignAndSendTransaction()`.

Verwende beim Testen devnet-SOL. Beginne mit einem winzigen Wert wie `1_000` Lamports (`0.000001` SOL). Verwende niemals eine Wallet mit echten Mitteln, während du einen Tutorial- oder Beispiel-Flow validierst.

## Signieren und Senden in Vue

Verwende `useSignAndSendTransaction()`, wenn eine Vue-Komponente reaktiven Status, Fehler und optionale Bestätigung braucht.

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

`status` unterscheidet Übermittlung von Bestätigung. Eine zurückgegebene `signature` bedeutet, dass die Transaktion an RPC übermittelt wurde. `confirmation` bedeutet, dass die übermittelte Signatur das angeforderte Commitment erreicht hat. Wenn die Bestätigung nach der Übermittlung in ein Timeout läuft, zeige die Signatur weiter an und prüfe ihren Status, bevor du es erneut versuchst.

### Eingaben und Rückgaben der Wallet-Anfrage

Wallet-Signierungs-Flows akzeptieren Transaktionseingaben als rohe `Uint8Array`-Wire-Bytes, die dem Solana-Transaktionsschema entsprechen. Baue sie mit den Kit-Helfern aus `@vue-solana/vue/kit` (oder dekodiere sie aus einer base64-/base58-RPC-Antwort); base64-Strings, Transaktionsobjekte und Instruction-Listen werden hier nicht akzeptiert.

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` nimmt die rohen Message-Bytes zum Signieren. Jede Sendeanfrage an die Wallet akzeptiert außerdem die Kit-`SendTransactionOptions`:

| Option                | Beschreibung                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `skipPreflight`       | Überspringt die Preflight-Simulation vor dem Senden.                                                                            |
| `maxRetries`          | Anzahl der Wiederholungen des RPC-Knotens (`bigint`).                                                                           |
| `minContextSlot`      | Slot, an dem ein Blockhash oder eine Nonce in der Transaktion bekanntermaßen existiert; ein Senden davor kann abgelehnt werden. |
| `preflightCommitment` | Commitment, das für die Preflight-Simulation verwendet wird.                                                                    |

Rückgabeformen:

- `useSignMessage().execute(bytes)` löst zu `{ signedMessage, signature }` auf, beide `Uint8Array`.
- `useSignTransactions().execute(transactions)` löst zum signierten `Uint8Array[]` auf (auch als `signedTransactions` verfügbar); übergib für eine Transaktion ein Array mit einem Element.
- `useSignAndSendTransaction().execute(transaction)` löst zum übermittelten `signature`-String auf; mit `confirm: true` füllt es zusätzlich `confirmation`.
- `useSignAndSendTransactions().execute(transactions)` löst zu einem `string[]` von Signaturen auf (auch als `signatures` verfügbar).

Eine Wallet kann die Message oder Transaktion vor dem Signieren verändern — zum Beispiel um eine eigene Instruction hinzuzufügen oder den Gebührenzahler zu ändern — und der Wallet Standard erlaubt das ausdrücklich. Lies die zurückgegebene `signedMessage` oder die signierten Transaktionsbytes erneut, statt anzunehmen, dass sie Byte für Byte deiner Eingabe entsprechen.

## Multi-Signer-Nachrichtensignierung

Wenn eine Nachricht Signaturen aus mehr als einer Quelle braucht — zum Beispiel das verbundene Wallet plus einen Server-Mitunterzeichner oder einen zusätzlichen Programm-Signer — nutze zwischen Planung und Versand `useSignTransactionMessageWithSigners()` (`useSolanaSignTransactionMessageWithSigners()` in Nuxt). Es übermittelt selbst niemals eine Transaktion.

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

Das Signieren läuft in zwei Phasen: Modifizierende Signer laufen zuerst (nicht zum Wallet gehörende Modifizierer der Reihe nach, dann zuletzt das verbundene Wallet über `resolveWalletTransactionSigner()` — einen Kit-`TransactionModifyingSigner` — falls seine Adresse noch benötigt wird, wobei `messageBytes`-Änderungen der Wallet zusammen mit ihrer Signatur erhalten bleiben), und partielle Signer signieren danach parallel die endgültigen Nachrichtenbytes. Pro benötigter Adresse gewinnt ein bereits angehängter Signer, dann `extraSigners`, dann das verbundene Wallet, dann `client.payer` / `client.identity`; fehlt ein Fee-Payer, wird der erste Client-Signer, Wallet-Signer oder Pool-Signer verwendet. `createNoopSigner()` deckt seinen benötigten Slot mit `null` ab (ein nicht durch Platzhalter abgedeckter unsignierter Slot lehnt mit `INVALID_INPUT` ab, und zusätzliche Schlüssel im Signatur-Dictionary werden entfernt, sodass Slots nie verschoben werden), sodass die teilweise signierten Bytes bereit für den externen Mitunterzeichner sind. Reine Send-Signer werden ignoriert; ein ausgewähltes Wallet, das getrennt ist oder kein `signTransaction()` kann, wird nur konsultiert, wenn ein unabgedeckter benötigter Signer es braucht; und ist kein Wallet ausgewählt (`wallet` ist `null`), können `extraSigners` und Client-Signer allein signieren.

Sende `partialWireBytes` an deinen Mitunterzeichner-Dienst, dekodiere die zurückgegebenen Wire-Bytes mit `getTransactionDecoder()`, füge seine Signatur in `partiallySigned.signatures` zusammen, prüfe die Vollständigkeit mit `assertIsFullySignedTransaction()` und sende explizit über deinen eigenen RPC-Client:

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

Ein neuerer `sign()`-Aufruf bricht das vorherige `AbortSignal` ab und verwirft dessen Status-Updates; `reset()` bricht laufendes Signieren ab und setzt `signedTransaction`, `status` (`"idle"`) und `error` zurück; Scope-Dispose bricht laufendes Signieren ab und leert `signedTransaction`, ohne `status` oder `error` zu schreiben; und `sign(message, extraSigners, { abortSignal })` bricht einen einzelnen Aufruf ab. Ein abgebrochener Aufruf schreibt niemals `error` oder den Status `"error"` und lehnt immer mit seinem Abbruchgrund ab (`signal.reason`, standardmäßig ein `AbortError` — niemals `WALLET_FAILURE`), auch wenn ein Wallet-Dialog erst später zurückkehrt. Fehler nutzen diese Codes: `INVALID_INPUT` bei ungültiger Eingabe, ungültigen `extraSigners`, fehlendem Fee-Payer ohne Fallback-Signer, Kontowechseln, einem partiellen Signer ohne eigene Signatur, ungültigen Modifizierer-Ergebnissen, unerwarteten Fehlern nicht zum Wallet gehörender Signer (`USER_REJECTED`-Fehler werden weiterhin zu `USER_REJECTED`), oder unabgedeckten Signern bei einem fremden ausgewählten Wallet; `NO_WALLET_SELECTED` bei unabgedeckten Signaturen ohne ausgewähltes Wallet; `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`, wenn ein unabgedeckter benötigter Signer das ausgewählte Wallet braucht und es getrennt ist oder `signTransaction()` fehlt; und `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` aus der Wallet-Brücke.

## Explorer-Links

Explorer-Links sollten zum Cluster passen, das deine App verwendet.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

Für devnet sollten Links wie `https://explorer.solana.com/tx/SIGNATURE?cluster=devnet` aussehen. Sowohl `mainnet` als auch der Legacy-Alias `mainnet-beta` lassen den Cluster-Query absichtlich weg.

## Generischer Transaktionszustand

Verwende `useTransaction()`, wenn deine asynchrone transaktionsähnliche Operation nicht zum eingebauten Signier- und Sendehelfer passt.

```ts
import { useTransaction } from "@vue-solana/vue/useTransaction";

const { status, error, execute } = useTransaction(async () => {
  return await submitCustomFlow();
});
```

`useTransaction()` zentralisiert Lade-, Erfolgs-, Fehler- und Timeout-Zustand für eigene Flows.

## Nuxt-Auto-Imports

Nuxt stellt bereit:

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

Rufe Transaktionsmethoden aus Nutzeraktionen auf dem Client auf. Löse die Wallet-Signierung nicht während der SSR aus. Die Nuxt-Moduloptionen lassen `payer` und `payerSecretKey` absichtlich weg; konfiguriere stattdessen einen `payer` in einem client-only Vue-Plugin mit `clientPlugin: false`, anstatt ein Secret in der öffentlichen Runtime-Config abzulegen.

Verwende `useSolanaTransactionConfirmation({ commitment: "confirmed" })` und rufe `confirm(signature)` auf, wenn du eine Signatur bestätigen musst, die aus einem anderen Flow zurückkommt. Verwende `useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 })`, wenn du den Status nach einem Timeout oder Redirect weiter prüfen willst.

## Fehlerbehandlung

Transaktions-Helfer normalisieren Fehler zu `SolanaError`. Wenn du die Daten einer fehlgeschlagenen Transaktion bereits hast, fasse sie mit [Diagnose einer fehlgeschlagenen Transaktion](/de/guides/errors) in einem erklärbaren Objekt zusammen.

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

## Sicherheits-Checkliste

- Halte clientseitige Signaturschlüssel auf einem vertrauenswürdigen Server oder in einem ausdrücklich ephemeren Demo-Signer; lege niemals Secrets mit Guthaben über die öffentliche Nuxt-Runtime-Config offen.
- Zeige Nutzern, was sie gleich signieren, bevor du einen Wallet-Prompt öffnest.
- Signiere oder sende niemals Transaktionen ohne ausdrückliche Nutzeraktion.
- Fordere niemals private Schlüssel an und verarbeite sie nicht.
- Prüfe die Wallet-Fähigkeiten, bevor du Signierungsaktionen anzeigst.
- Behandle RPC- und Wallet-Fehler als nicht vertrauenswürdige Daten; mappe sie auf sichere UI-Meldungen.
- Prüfe nach einem Timeout den Signaturstatus, bevor du es erneut versuchst, um doppelte Übermittlungen zu vermeiden.
- Behalte die übermittelte Signatur in der UI, auch wenn die Bestätigung fehlschlägt oder in ein Timeout läuft.
- Verlinke das korrekte Solana-Explorer-Cluster, damit Nutzer devnet- und mainnet-Transaktionen nicht verwechseln.

## UI-Rezepte

Vue Solana dokumentiert kopierbare UI-Muster statt eine Komponentenbibliothek zu liefern. Beginne mit dem [Wallets-Leitfaden](/de/guides/wallets) und dem [Transaktionsleitfaden](/de/guides/transactions). Die aktuellen Rezepte sind:

- Connect-Schaltfläche: die Connect-Aktion im Wallets-Leitfaden, deaktiviert bis eine Wallet ausgewählt ist sowie während und nach dem Verbinden.
- Wallet-Liste: die Ergebnisse der Wallet-Erkennung von `useWallets()` im Wallets-Leitfaden.
- Konto-Chip: der verbundene `publicKey` aus `useWallet()` im Wallets-Leitfaden.
- Transaktionsstatus-Badge: `status`, `signature` und `confirmation` aus `useSignAndSendTransaction()` im Transaktionsleitfaden.
- Schreibgeschützte Aktivitätsliste: `items`, `hasMore` und `loadMore()` aus `useTransactionHistory()` im Transaktionsleitfaden.

Kopiere und passe diese Snippets in deinen eigenen Komponenten an. Um ein neues Rezept anzufordern oder eines zu erweitern, öffne eine [UI-Rezeptanfrage](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Suche zuerst in den bestehenden Issues; wiederholte Anfragen entscheiden darüber, ob ein separates UI-Plan nötig ist.
