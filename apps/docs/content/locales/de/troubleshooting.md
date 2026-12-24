---
title: Fehlerbehebung
description: Häufige Probleme mit Einrichtung, TypeScript, Wallet, RPC und Nuxt.
ogSection: Support
surroundOrder: 4
---

Nutze diese Anleitung, um die häufigsten Einrichtungsprobleme von Vue Solana in Vue, Nuxt, TypeScript, Wallet-Erkennung, RPC-Aufrufen und Transaktionen zu diagnostizieren. Beginne mit der Fehlermeldung oder dem Verhalten, das zu deiner App passt, und arbeite dann die Prüfungen der Reihe nach durch, bevor du ein Issue öffnest.

## `@solana/web3-compat` kann nicht aufgelöst werden

v2.0.0 hat `@solana/web3-compat` aus allen Vue-Solana-Paketen entfernt, daher bedeutet ein Fehler über eine fehlende Deklaration für dieses Paket fast immer, dass deine App noch aus der gelöschten Legacy-Oberfläche importiert: `@vue-solana/core/web3`, `@vue-solana/vue/web3`, `@vue-solana/nuxt/web3` oder eine direkte Abhängigkeit auf `@solana/web3-compat`.

Aktualisiere diese Importe auf die Kit-Entsprechungen — siehe die [Kit-Migrationsanleitung](/de/guides/migration). Wenn du noch auf einem v1.x-Paket bist: Die v1-Pakete lieferten paketeigene Deklarations-Shims für die dokumentierten Core-Importe, und Apps auf v1 konnten nur dann ein eigenes `@solana/web3-compat`-Shim hinzufügen, wenn sie das Paket direkt importierten. Ein Upgrade auf `@vue-solana/*@^2` macht jedes Shim überflüssig.

## `ERR_PACKAGE_PATH_NOT_EXPORTED` beim `require` eines Pakets

v3 wird ausschließlich als ESM veröffentlicht: Die Export-Bedingung `require` und das Feld `main` auf oberster Ebene wurden entfernt. Ein CommonJS-`require("@vue-solana/core")` schlägt daher mit `No "exports" main defined` fehl, und das Anfordern eines Subpfads schlägt mit `Package subpath './kit' is not defined by "exports"` fehl.

Stelle das importierende Modul auf ESM um. Füge `"type": "module"` zu deiner `package.json` hinzu oder benenne die Datei in `.mjs` um:

```js
import { createSolanaClient } from "@vue-solana/core/kit";
```

Nuxt- und Vite-Apps bündeln bereits ESM und sind nicht betroffen. Wenn du CommonJS nicht verlassen kannst, pinne `@vue-solana/*` auf `^2`, das weiterhin einen `.cjs`-Build ausliefert.

## `Vue Solana plugin is not installed`

Das bedeutet, dass clientseitiger Code versucht hat, den Solana-Client oder Wallet-Aktionen zu nutzen, ohne das Plugin zu installieren. Die aktuellen Composables geben inaktiven, SSR-sicheren Zustand zurück, wenn Nuxt auf dem Server rendert, aber echte RPC- und Wallet-Operationen benötigen weiterhin den Kontext des Client-Plugins.

Für Vue:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

Für Nuxt registriere das Modul:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
});
```

Das Nuxt-Modul hält das Vue-Solana-Plugin im Browser clientseitig und installiert ein separates Server-Plugin für den SSR-Kontext, sodass `useSolanaRpc()` auf dem Server den konfigurierten Cluster rendert. Automatisch importierte Composables können während der SSR aufgerufen werden, aber clientseitiges RPC und Wallet-Arbeit sollten nach der Hydration oder aus Nutzeraktionen laufen. Wenn eine Seite Solana-Daten im initialen HTML braucht, lege die RPC-URL in das private `runtimeConfig.solanaServer`, rufe `useServerSolanaClient()` aus `@vue-solana/nuxt/server` in einer Server-Route auf und übergib das Ergebnis mit `useAsyncData()` an die Seite — siehe den Abschnitt „Serverseitiges RPC während der SSR" in der [Nuxt-Paketdokumentation](/de/packages/nuxt). Lege niemals eine RPC-URL mit Zugangsdaten in `runtimeConfig.public.solana` ab; öffentliche Config wird in den Browser gebündelt.

## `No Solana wallet is configured`

Es wurde keine Wallet ausgewählt oder manuell konfiguriert. Verwende `useWallets()` oder `useSolanaWallets()`, um eine erkannte Wallet auszuwählen, bevor du `connect()` aufrufst oder eine Transaktion sendest.

```ts
const { wallets, selectWallet } = useSolanaWallets();

selectWallet(wallets.value[0]);
```

RPC-Lesevorgänge und Guthabenabfragen funktionieren ohne Wallet.

## Keine Browser-Wallets werden erkannt

Häufige Ursachen:

- Es ist keine Solana-Wallet-Erweiterung installiert.
- Die Wallet-Erweiterung ist für das aktuelle Browser-Profil deaktiviert.
- Die App läuft in SSR oder einer Nicht-Browser-Umgebung.
- Die Wallet implementiert den Wallet Standard nicht.

Installiere eine Wallet wie Phantom, Solflare oder Backpack und rufe dann `refreshWallets()` auf, nachdem die Seite geladen ist.

## Mobile Wallet Adapter wird nicht erkannt

Die Web-Registrierung des Android Mobile Wallet Adapter funktioniert nur in Android-Browsern, die über einen sicheren Kontext (HTTPS) ausgeliefert werden.

Häufige Ursachen:

- Die App läuft auf Desktop, iOS, Firefox Android, Brave Android, Opera Android oder einem anderen nicht unterstützten Browser.
- Es ist keine kompatible Solana-Wallet für Mobilgeräte installiert.
- `mobileWallet: false` wurde an das Vue-Plugin oder das Nuxt-Modul übergeben.
- Die Wallet-Erkennung lief vor der Hydration oder bevor die Seite auf `window` zugreifen konnte.

Öffne die App in Android Chrome, installiere eine kompatible Wallet und rufe dann `refreshWallets()` auf, nachdem die Seite geladen ist.

## Der iOS-Wallet-Link wird nicht abgeschlossen

Die iOS-Wallet-Unterstützung verwendet Universal Links von Phantom, Solflare und Backpack. Die Wallet-App leitet nach der Zustimmung zurück zur URL deiner App.

Häufige Ursachen:

- Die App läuft nicht in einem iOS-Browser.
- Phantom, Solflare oder Backpack ist nicht auf dem Gerät installiert.
- `iosWallet: false` wurde an das Vue-Plugin oder das Nuxt-Modul übergeben.
- Die konfigurierte `redirectUrl` führt nicht zur selben App-Seite zurück, die den Wallet-Zustand aktualisiert.
- Das Wallet-Refresh oder die Callback-Verarbeitung läuft nur während der SSR statt im Client.

Halte die iOS-Wallet-Arbeit clientseitig, stelle sicher, dass die Redirect-URL die App erneut lädt, und rufe `refreshWallets()` auf, nachdem die weitergeleitete Seite geladen ist. Das Vue-Plugin verarbeitet iOS-Callbacks während des Wallet-Refresh; Apps, die Core-Helfer direkt verwenden, sollten `handleSolanaIosWalletCallback()` aufrufen, bevor sie sich auf die adaptierte Wallet-Session verlassen.

## iOS-Wallet ist nach der Rückkehr von der Wallet getrennt

Eine stille Wiederherstellung startet nie einen iOS-Wallet-Link. Sie meldet nur eine bereits im gemeinsamen Speicher gespeicherte Sitzung oder verarbeitet einen bereits in der aktuellen URL vorhandenen Callback. Liest die App Callback-Parameter nach dem Plugin-Bootstrap, wurden sie meist bereits verarbeitet und entfernt.

Prüfe den Ablauf in dieser Reihenfolge:

- Halte die iOS-Wallet-Arbeit clientseitig und stelle sicher, dass die Redirect-URL zu einer Seite zurückführt, die das Plugin installiert oder die Core-Helfer aufruft.
- Vue- und Nuxt-Apps verarbeiten Callback-Parameter beim Bootstrap (nach der Registrierung des Nuxt-Client-Plugins mit `order: -10`) und bauen die Erkennung beim Speichern der Sitzung neu auf. Um rohe Parameter zuerst zu lesen, setze `iosWallet: { autoHandleCallback: false }`, rufe `handleSolanaIosWalletCallback({ clearUrl: true, storage })` mit demselben Speicher-Modus auf und rufe dann `refreshWallets()` auf.
- Apps mit reinen Core-Helfern sollten `handleSolanaIosWalletCallback()` früh aufrufen. Verwende `hasIosWalletCallbackParams()`, wenn die URL zuerst geprüft werden muss.
- Antwortet die Wallet in einem anderen Tab, wartet der startende Tab über das `storage`-Event auf die gemeinsame Sitzung und sieht keine Callback-Parameter in seiner eigenen URL. Beide Tabs müssen denselben `storage`-Modus verwenden; standardmäßig ist es `localStorage`.
- Ein explizites `disconnect()` oder eine mit `USER_REJECTED` abgelehnte stille Wiederherstellung unterbindet stille Wiederherstellungen, bis die Wallet erneut ausgewählt wird.
- Um eine neue Wallet-Autorisierung zu starten, verwende eine sichtbare Aktion, die `connect()` ohne `silent` aufruft. Weder `connect({ silent: true })` noch `retryAutoConnect()` startet eine Wallet.

## `Solana wallet is not connected`

Der Transaktions-Helfer wurde aufgerufen, bevor die Wallet `connected: true` und einen nicht-null `publicKey` gemeldet hat.

Rufe zuerst `connect()` auf oder prüfe `connected.value` vor dem Senden.

## Wallet erscheint nach dem Neuladen während der lokalen Entwicklung als verbunden

Das Auswählen einer erkannten Wallet sollte sie nicht als verbunden markieren. `connected` sollte erst true werden, nachdem `connect()` erfolgreich war, selbst wenn die Browser-Erweiterung zuvor autorisierte Konten bereitstellt.

Wenn lokale Vue- oder Nuxt-Beispiele direkt nach dem Neuladen weiterhin als verbunden erscheinen, baue die Workspace-Pakete neu und starte den Dev-Server vollständig neu, damit Vite/Nuxt veraltete Paketausgaben verwerfen:

```sh
pnpm build:packages
pnpm dev:vue
```

Für Nuxt verwende `pnpm dev:nuxt`, nachdem du die Pakete neu gebaut hast.

## `Solana wallet does not support signTransaction`

Die konfigurierte Wallet stellt weder `signAndSendTransaction` noch `signTransaction` bereit. Verwende eine Wallet, die Transaktionssignierung für den ausgewählten Solana-Cluster unterstützt.

## Wallet-Transaktion hat kein Ergebnis zurückgegeben

Das kann passieren, wenn ein Wallet-Adapter eine Übergabe an das Mobilgerät startet, aber sein Browser-Promise nie auflöst. Vue Solana setzt `loading` zurück und setzt `error`, statt die App in einem sendenden Zustand hängen zu lassen. Die Transaktion kann trotzdem erfolgreich gewesen sein, wenn die Wallet sie gesendet hat, bevor die Antwort verloren ging — prüfe daher die Wallet-Aktivität oder einen Solana-Explorer, bevor du es erneut versuchst.

Android-Mobile-Wallet-Adapter-Wallets bevorzugen Wallet-Signierung plus RPC-Versand aus der App, wenn `signTransaction` verfügbar ist. Dieser Weg vermeidet den häufigen Fall, dass die Wallet erfolgreich sendet, die Browserseite aber nie die vom Adapter zurückgegebene Signatur erhält.

## `Buffer is not defined`

Einige Serialisierungspfade für Solana-Transaktionen erwarten in Browser-Runtimes weiterhin ein Node-kompatibles `Buffer`-Global. Initialisiere in Vue-Browser-Apps das Buffer-Polyfill des Vue-Pakets, bevor du Transaktionen erstellst oder serialisierst. Verwende in Nuxt-Apps `@vue-solana/nuxt/buffer-polyfill`.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

Der Helfer wird von den Framework-Paketen bereitgestellt, daher müssen Apps für die Transaktionsbeispiele von Vue Solana `buffer` nicht direkt installieren oder importieren.

## Modul `buffer` wurde externalisiert

Wenn die Konsole `Module "buffer" has been externalized for browser compatibility` meldet, ersetze direkte App-Importe aus `buffer` durch `installSolanaBufferPolyfill()` aus `@vue-solana/vue/buffer-polyfill` oder `@vue-solana/nuxt/buffer-polyfill` und starte dann den Dev-Server neu. Vite cached möglicherweise die zuvor optimierte Abhängigkeit.

## Nuxt-SSR schlägt bei `ws` fehl

Ältere Server-Clients importierten `@solana/kit` über den vollständigen Client, der RPC-Abonnements aufbaut und Nodes CommonJS-Paket `ws` in das ESM-Server-Bundle zieht. `@vue-solana/nuxt/server` und der SSR-Kontext verwenden jetzt einen abonnementfreien, schreibgeschützten Client. Entferne `vite.ssr.external: ["ws"]` nach dem Upgrade aus `nuxt.config.ts`. Ein Server-Client, den du selbst mit `createSolanaClient()` baust, installiert weiterhin Abonnements und kann die Externalisierung brauchen.

## RPC-Anfragen schlagen mit 429 fehl

Ein `429` (oder eine JSON-RPC-Meldung wie `Too many requests`) bedeutet, dass das Ratenlimit des RPC-Anbieters die Anfrage abgelehnt hat, bevor sie ausgeführt wurde. Prüfe zuerst einen Wiederholungs-/Failover-Transport: Übergib `endpoints` und `transport` an `createSolanaPlugin()`, `createSolanaClient()` oder `createServerSolanaClient()`, damit eine ratenbegrenzte Lesung zurückweicht und den nächsten Endpoint versucht.

```ts
createSolanaPlugin({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250 },
    failover: { strategy: "ordered" },
  },
});
```

Mit der Standardkonfiguration gibt es keine Wiederholung, ein `429` erscheint also als `RPC_FAILURE`. Schreibvorgänge werden standardmäßig nicht erneut abgespielt: `sendTransaction`, `sendRawTransaction` und `requestAirdrop` scheitern sofort, selbst wenn Wiederholungen konfiguriert sind, weil ein zweimaliges Übermitteln einen Double-Spend oder eine doppelte Überweisung verursachen kann. Antwortet derselbe Endpoint weiterhin mit `429`, wechsle zu einem Anbieter mit Schlüssel oder verteile Lesezugriffe über `endpoints`; der [RPC and Clusters guide](/de/guides/rpc-and-clusters#retry-and-failover) listet jede Option und die `RpcTransportError.details`-Felder auf.

## Guthabenabfragen schlagen fehl

Häufige Ursachen:

- Die Adresszeichenfolge ist kein gültiger öffentlicher Solana-Schlüssel.
- Der RPC-Endpoint ist nicht verfügbar oder rate-limitiert.
- Die Wallet-Adresse liegt in einem anderen Cluster als der konfigurierte RPC-Endpoint.

Prüfe den konfigurierten Cluster und Endpoint mit `useRpc()` oder `useSolanaRpc()`.

Wenn der geteilte Endpoint dich drosselt, gibt dir ein kostenloser Endpoint mit eigenem Schlüssel von [Chainstack oder Alchemy](/de/concepts/clusters#gehostete-rpc-anbieter) ein eigenes Kontingent und ein Dashboard. Beginne auf devnet und prüfe die Methodenverfügbarkeit, bevor du zu mainnet wechselst.

## Nuxt-Auto-Imports fehlen

Stelle sicher, dass `@vue-solana/nuxt` in `modules` aufgeführt ist, und starte den Nuxt-Dev-Server nach der Installation des Pakets neu.

Wenn TypeScript die Auto-Imports weiterhin nicht erkennt, generiere die Nuxt-Typen neu:

```sh
npx nuxi prepare
```

## Du brauchst weiterhin Hilfe?

Wenn keine der obigen Abschnitte zu deinem Fehler passt, suche in den [bestehenden Issues](https://github.com/vue-solana/vue-solana/issues) und [öffne ein neues Issue](https://github.com/vue-solana/vue-solana/issues/new) mit Paket und Version, deiner Vue- oder Nuxt-Version, einer minimalen Reproduktion und dem vollständigen Fehlertext. Weitere Kanäle findest du auf der Seite [Kontakt](/de/contact) — für Sicherheitslücken bitte kein öffentliches Issue öffnen.
