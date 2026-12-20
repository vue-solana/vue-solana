---
title: "RPC und Cluster"
description: Konfiguriere Solana-Cluster, RPC-Endpoints, WebSocket-Endpoints und Client-Helfer.
ogSection: Anleitungen
surroundOrder: 7
---

Vue Solana hält die Cluster- und Endpoint-Konfiguration über `@vue-solana/core`, `@vue-solana/vue` und `@vue-solana/nuxt` hinweg gemeinsam.

Nutze diese Anleitung, wenn du einen Cluster auswählen, einen eigenen RPC-Endpoint angeben oder verstehen willst, was die RPC-Composables bereitstellen.

## Cluster-Namen

Unterstützte Cluster-Namen sind:

- `devnet`
- `testnet`
- `mainnet`
- `mainnet-beta` (Legacy-Alias für `mainnet`)
- `localnet`

Verwende `mainnet` für das Solana-Mainnet. Dies ist der offizielle Mainnet-Cluster-Name von Solana. Die Legacy-Schreibweise `mainnet-beta` wird weiterhin akzeptiert und leitet auf denselben Endpoint weiter.

`devnet` ist der Standard, weil es der sicherste Cluster für Beispiele und Entwicklung ist.

## Core einrichten

Verwende `@vue-solana/core/rpc`, wenn du eine framework-agnostische Client-Einrichtung willst.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "devnet",
  commitment: "confirmed",
});

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

`createSolanaContext()` gibt den aufgelösten `cluster`, den HTTP-`endpoint`, die geordneten `endpoints`, den WebSocket-`wsEndpoint` und einen Kit-`client` zurück, dessen `rpc` RPC-Anfragen sendet.

## Eigene RPC-Endpoints

Produktions-Apps sollten üblicherweise einen dedizierten RPC-Anbieter statt öffentlicher Cluster-Endpoints verwenden.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://your-rpc.example.com",
  commitment: "confirmed",
});
```

Wenn `wsEndpoint` weggelassen wird, leitet Vue Solana ihn aus dem HTTP-Endpoint ab, indem `https` zu `wss` und `http` zu `ws` umgewandelt wird.

```ts
import { getWebSocketEndpoint } from "@vue-solana/core/clusters";

const wsEndpoint = getWebSocketEndpoint("https://api.devnet.solana.com");
```

## Einrichtung eines gehosteten RPC

Der integrierte devnet-Endpoint reicht für den ersten Lesevorgang aus. Für ein Beispiel, das du behalten möchtest, oder für eine App mit WebSocket-Subscriptions erstelle bei einem Anbieter wie [Chainstack](https://chainstack.com/pricing/) oder [Alchemy](https://www.alchemy.com/pricing) einen kostenlosen Endpoint mit eigenem Schlüssel. Die [Cluster-Konzepte](/de/concepts/clusters#gehostete-rpc-anbieter) vergleichen die kostenlosen Tarife und ihre Vor- und Nachteile.

Übergib die HTTP-URL des Anbieters als `endpoint`:

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint` ist optional. Vue Solana wandelt `https` automatisch in `wss` um, die WebSocket-URL wird also aus der obigen HTTP-URL abgeleitet. Übergib `wsEndpoint` nur explizit, wenn der Anbieter einen anderen Host oder Port verwendet.

Bei Nuxt bewahre einen nur für den Server gedachten Schlüssel in der privaten Runtime-Konfiguration auf und lies ihn mit `useServerSolanaClient()` aus, wie unter [Serverseitiges RPC während der SSR](/de/guides/rpc-and-clusters#server-side-rpc-during-ssr) beschrieben. Setze niemals einen rohen Schlüssel in `runtimeConfig.public.solana`; die öffentliche Konfiguration wird in den Browser gebündelt. In einer reinen Client-App ist die Endpoint-Zeichenfolge grundsätzlich sichtbar. Nutze daher die Domain-/IP-Allowlist des Anbieters und halte den Schlüssel außerhalb der Versionsverwaltung.

Kostenlose Tarife sind für Lernen und geringen Traffic gedacht. Prüfe die unterstützten Methoden des Anbieters, bevor du dich auf `useProgramAccounts()`, `useTokenAccounts()` oder historische Abfragen verlässt: Dieselbe Methode kann auf devnet verfügbar und auf mainnet eingeschränkt sein oder einen Archiv-Tarif erfordern.

## Wiederholung und Failover

Öffentliche und geteilte RPC-Anbieter antworten mit `429`, wenn ein Schlüssel sein Ratenlimit überschreitet, und ein einzelner Endpoint kann vorübergehend ausfallen. Konfiguriere `endpoints` und `transport`, um ratenbegrenzte Lesevorgänge zu wiederholen und auf geordnete HTTP-Endpoints auszuweichen.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250, maxBackoffMs: 2_000 },
    failover: { strategy: "ordered" },
  },
});
```

Die Standardeinstellungen bleiben genau wie zuvor: ein Endpoint, ein Versuch, keine Wiederholung. Wiederholungen und Failover laufen nur, wenn `transport` oder `endpoints` sie anfordern. Der aufgelöste `endpoint` wird immer zuerst versucht, `endpoints` fügt Fallbacks in Reihenfolge hinzu, und doppelte URLs werden entfernt.

- `retry.maxAttempts`: Gesamtzahl der Versuche über alle Endpoints. Standard ist `max(3, endpoints.length)`, wenn `retry` konfiguriert ist.
- `retry.backoffMs` / `retry.maxBackoffMs`: Basis und Obergrenze des exponentiellen Backoffs, standardmäßig mit Jitter. Ein `Retry-After`-Header des Anbieters hat Vorrang vor der berechneten Verzögerung.
- `retry.retryOn`: ersetzt die Standardklassifizierung. Standardmäßig wiederholt der Transport HTTP `408`, `429`, `5xx`, JSON-RPC-Ratenlimitfehler des Anbieters und häufige vorübergehende Netzwerkfehler. `sendTransaction`, `sendRawTransaction` und `requestAirdrop` werden von der Standardrichtlinie nie erneut abgespielt.
- `failover.strategy`: `ordered` durchläuft die Liste einmal und bleibt dann beim letzten Endpoint; `round-robin` rotiert. Failover ohne `retry`-Block macht einen Versuch pro Endpoint.
- `retry.onRetry` / `failover.onFailover`: optionale Logging-Hooks. Sie erhalten Versuchsnummern, Endpoint-Indizes und Statuscodes, niemals Endpoint-URLs.

Abgebrochene Anfragen werden nie wiederholt und wechseln nie den Endpoint: Eine `AbortSignal`-Ablehnung erscheint als derselbe `AbortError` wie zuvor. Ist das Versuchsbudget erschöpft, wirft der Transport `RpcTransportError` mit Code `RPC_FAILURE`; dessen `details`-Feld meldet `attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex` und den letzten `statusCode`, ohne Endpoint-URLs offenzulegen. Nicht wiederholbare Fehler werden unverändert weitergereicht, sodass ein Validierungsfehler des Anbieters nicht als Netzwerkfehler maskiert wird.

Failover ist nur HTTP. `wsEndpoint` behält seinen einzelnen Wert, und `rpcSubscriptions` wechseln nie den Endpoint, sodass Subscriptions nicht hinter deinem Rücken erneut abgespielt oder neu abonniert werden. In Nuxt können `endpoints` und die deklarativen `transport`-Einstellungen über die öffentliche Runtime-Config transportiert werden; die Funktions-Hooks (`retryOn`, `onRetry`, `onFailover`) werden verworfen, weil Runtime-Config serialisierbar sein muss. Endpoint-URLs können Anbieter-API-Keys enthalten, daher gehören geheimnistragende URLs in die private `runtimeConfig.solanaServer`, und für Server-Lesevorgänge solltest du `useServerSolanaClient()` verwenden. Installiere das Plugin nur dann selbst mit `solana.clientPlugin: false`, wenn du die Funktions-Hooks brauchst: Das überspringt lediglich das Plugin des Moduls, und ein im Browser-Plugin konfigurierter Endpoint ist weiterhin für jeden Besucher sichtbar — gib ihm also niemals eine geheimnistragende URL.

## Vue einrichten

Installiere das Vue-Plugin einmal kurz nach dem Start der App.

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

createApp(App)
  .use(
    createSolanaPlugin({
      cluster: "devnet",
      commitment: "confirmed",
    }),
  )
  .mount("#app");
```

Lies dann den RPC-Zustand in Komponenten mit `useRpc()`.

```vue
<script setup lang="ts">
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, status, latestBlockhash, error, checkConnection } = useRpc();
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Status: {{ status }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <p v-if="error">Unable to reach RPC.</p>
    <button type="button" @click="checkConnection">Check RPC</button>
  </section>
</template>
```

## Nuxt einrichten

Konfiguriere das Modul in `nuxt.config.ts`.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    commitment: "confirmed",
  },
});
```

Nuxt speichert die Moduloptionen in der öffentlichen Runtime-Config, die Optionen müssen also JSON-serialisierbar sein. Das Nuxt-Modul lässt `payer` und `payerSecretKey` absichtlich weg; platziere niemals ein rohes Secret in der öffentlichen Runtime-Config. Installiere einen ephemeren `payer` in einem client-only Plugin mit `clientPlugin: false`.

Direkte Core- und Vue-Clients können `payer` oder `payerSecretKey` an `createSolanaClient()` / `createSolanaPlugin()` übergeben. Der Standard-Client verwendet den offiziellen `solanaRpc()`-Stack für clientseitig gesendete Transaktionen, und `solanaRpc()` installiert den Transaktions-Planer sowie die Executors für Plan-Signierung und Plan-Versand selbst.

Verwende das automatisch importierte Composable `useSolanaRpc()` in Nuxt-Seiten und -Komponenten.

```vue
<script setup lang="ts">
const { cluster, endpoint, status, checkConnection } = useSolanaRpc();
</script>
```

Das Browser-Runtime-Plugin von Nuxt ist clientseitig, aber ein Server-Plugin installiert während der SSR einen anfragenbezogenen Kontext mit dem konfigurierten Cluster und den konfigurierten Endpoints, sodass `useSolanaRpc()` den konfigurierten Cluster statt eines fest codierten `devnet` rendert. Der Wallet-Zustand bleibt bis zur Hydration inaktiv; halte Wallet-Arbeit in Client-Lifecycle-Hooks oder Nutzeraktionen.

<a id="server-side-rpc-during-ssr"></a>

## Serverseitiges RPC während der SSR

Eine Nuxt-Seite kann Solana-Daten auf dem Server rendern und sie mit `useAsyncData()` an die Komponente übergeben. Automatisch importierte Composables sind während der SSR sicher aufrufbar, bleiben aber inaktiv: Vor der Hydration beginnen keine RPC-Lesevorgänge, Abonnements, Wallet-Prompts oder Sends. Alles, was im initialen HTML erscheinen muss, gehört in eine Nitro-Route.

### Private Konfiguration

Halte die RPC-URL und eventuelle API-Keys in der **privaten** Runtime-Config unter `solanaServer`. Die Server-Helfer akzeptieren nur Leseoptionen (`cluster`, `endpoint`, `endpoints`, `transport`, `commitment`), entfernen `wallet`, `payer` und `payerSecretKey` zur Laufzeit und geben einen schreibgeschützten Client ohne WebSocket-Abonnements zurück. Dadurch bleibt Kits Node-`ws`-Kanal aus dem Nitro-Bundle, und du brauchst `vite.ssr.external: ["ws"]` nicht. Die gleichen `transport`-Einstellungen für Wiederholung/Failover gelten serverseitig, wo geheimnistragende Endpoint-URLs sicher sind, weil sie den Browser nie erreichen. Lege Geheimnisse niemals in `runtimeConfig.public.solana` ab, das in den Browser gebündelt wird.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "mainnet",
  },
  runtimeConfig: {
    solanaServer: {
      // Private: this value is never bundled into the browser.
      endpoint: process.env.SOLANA_RPC_URL,
      commitment: "confirmed",
    },
  },
});
```

### Direkter Server-Client

`createServerSolanaClient()` erzeugt einen unabhängigen, schreibgeschützten Client, wenn eine Route explizite Optionen oder eine eigene Lebensdauer braucht. `useServerSolanaClient()` liest für den üblichen Fall die private Config der aktuellen Anfrage. Beide liefern nur die HTTP-`rpc`-Oberfläche: Es gibt kein `rpcSubscriptions`, kein `airdrop`, keinen Planner und keine Send-Fähigkeit, und es wird kein WebSocket geöffnet. Verwende `client.rpc.*` und die Lese-Helfer unten; für Abonnements, Signieren und Senden sind die Browser-Composables zuständig.

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Nitro-Server-Route

Gib nur die Felder zurück, die die Seite braucht, und wandle `bigint`-Werte wie Slotnummern und Guthaben in Zeichenfolgen um.

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

Rufe es dann während der SSR mit `useAsyncData()` ab:

```vue
<script setup lang="ts">
const { data, refresh } = await useAsyncData("solana-slot", () =>
  $fetch<{ slot: string }>("/api/slot"),
);
</script>

<template>
  <p>Slot: {{ data?.slot ?? "Loading..." }}</p>
  <button type="button" @click="refresh()">Refresh</button>
</template>
```

Das Ergebnis wird in die Nuxt-Payload aufgenommen, sodass die Hydration es nicht erneut abruft.

### Muster für schreibgeschützte Composables

Die Vue-Composables rufen während des Server-Renderings keine Daten ab und abonnieren nichts. Nutze ihre Core-Entsprechungen in einer Nitro-Route und gib das serialisierte Ergebnis über `useAsyncData()` weiter:

Diese Routen importieren Helfer aus `@vue-solana/core`-Subpfaden. Füge `@vue-solana/core` als direkte Abhängigkeit hinzu (`pnpm add @vue-solana/core`); bei der strengen `node_modules`-Struktur von pnpm werden transitive Pakete nicht für App-Code freigegeben.

- `useRequest()` / `useTrackedData()` — `client.rpc.*` direkt in der Route aufrufen.
- `useTokenPortfolio()` — `getTokenPortfolio(client, owner)` aus `@vue-solana/core/token-portfolio`.
- `useProgramAccount()` — `fetchProgramAccount(client, input)` aus `@vue-solana/core/program-client` mit einem einmaligen Lesevorgang; während der SSR kein Abonnement starten.
- `useComputeBudget()` — `resolveFeePolicy(message, policy, { client })` aus `@vue-solana/core/fee-policy`; es schätzt, signiert und sendet jedoch nie.
- `useTransactionDiagnostics()` — `buildDiagnosticReport({ ... })` aus `@vue-solana/core/diagnostics`; es verknüpft bereits abgerufene Daten.

```ts
// Inside a Nitro route; wire the serialized result into useAsyncData().
import { buildDiagnosticReport } from "@vue-solana/core/diagnostics";
import { resolveFeePolicy } from "@vue-solana/core/fee-policy";
import { fetchProgramAccount } from "@vue-solana/core/program-client";
import { getTokenPortfolio } from "@vue-solana/core/token-portfolio";
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

const client = useServerSolanaClient();
const slot = await client.rpc.getSlot().send(); // useRequest / useTrackedData
const portfolio = await getTokenPortfolio(client, owner); // useTokenPortfolio
const account = await fetchProgramAccount(client, input); // useProgramAccount
const budget = await resolveFeePolicy(message, policy, { client }); // useComputeBudget
const report = buildDiagnosticReport({ signature, historyItem }); // useTransactionDiagnostics
```

### SSR-Lebenszyklusregeln

Der Aufruf der Composables während der SSR ist sicher; der Zustand bleibt bis zur Hydration inaktiv/deaktiviert.
`useProgramInstruction()` benötigt beim Setup nur `sendTransaction`. Die `payer`-Prüfung und das eigentliche `send()` sind clientseitig; rufe `send()` nicht während der SSR auf.
Starte Abonnements erst nach der Hydration. Wenn Stream-Daten das HTML füllen müssen, nutze stattdessen einen einmaligen Lesevorgang in der Nitro-Route.
Wallet-Erkennung, Signierung und Prompts bleiben in Client-Komponenten. Verschiebe niemals `wallet`, `payer` oder `payerSecretKey` in die öffentliche Runtime-Config.

## Endpoint-Helfer

Verwende `@vue-solana/core/clusters`, wenn du die eingebauten Endpoint-Werte brauchst, ohne einen Client zu erstellen.

```ts
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
} from "@vue-solana/core/clusters";

const endpoint = getClusterEndpoint(DEFAULT_CLUSTER);
const wsEndpoint = getClusterWebSocketEndpoint("devnet");
```

## Hinweise für die Produktion

- Bevorzuge für Produktions-Traffic einen dedizierten RPC-Anbieter.
- Vermeide breite oder häufige Scans auf öffentlichen RPC-Endpoints.
- Verwende WebSocket-Subscriptions bewusst; räume sie immer auf, wenn du sie nicht mehr brauchst.
- Behandle RPC-Antworten als nicht vertrauenswürdige Eingaben und gehe mit fehlenden, veralteten oder fehlgeschlagenen Daten um.
