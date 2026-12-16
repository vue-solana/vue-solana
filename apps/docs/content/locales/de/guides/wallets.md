---
title: "Wallets"
description: Entdecke Wallets, wähle eine aktive Wallet aus, verbinde und trenne sie und prüfe Fähigkeiten.
ogSection: Anleitungen
surroundOrder: 8
---

Vue Solana stellt Browser-Erweiterungs-Wallets, Android-Mobile-Wallet-Adapter-Wallets und unterstützte iOS-Browser-Wallet-Links über einen einzigen Wallet-Flow bereit.

Verwende `useWallets()`, um eine Wallet zu erkennen und auszuwählen. Verwende `useWallet()`, um zu verbinden, zu trennen, den aktiven öffentlichen Schlüssel zu lesen und die Fähigkeiten der Wallet zu prüfen.

Die aktuelle Wallet-Unterstützung basiert auf diesen Bibliotheken:

- Browser-Erweiterungs-Wallets: `@wallet-standard/app`, `@wallet-standard/base`, `@wallet-standard/features` und `@solana/wallet-standard-features`.
- Native mobile Android-Wallets: `@solana-mobile/wallet-standard-mobile`, das Solana Mobile Wallet Adapter als Wallet-Standard-Wallet in unterstützten Android-Chrome-Mobile-Web- und PWA-Runtimes registriert.
- iOS-Browser-Wallets: wallet-spezifische Universal Links für Phantom, Solflare und Backpack.
- Solana-Primitives und Transaktions-Helfer: `@solana/kit`-Typen und Message-Builder, vollständig re-exportiert über `@vue-solana/vue/kit`, `@vue-solana/nuxt/kit` und `@vue-solana/core/kit`.

## Wallet-Quellen

Die aktuellen Wallet-Quellen sind:

- Browser-Erweiterungs-Wallets über Solana Wallet Standard.
- Android Mobile Wallet Adapter über die Wallet-Standard-Registrierung in unterstützten Android-Chrome-Clients.
- iOS-Browser-Wallet-Links für unterstützte Wallets wie Phantom, Solflare und Backpack.

Alle Quellen erscheinen in derselben Liste erkannter Wallets. Apps sollten keine separaten öffentlichen Flows für Browser-, Android- und iOS-Wallets bauen, außer sie brauchen plattformspezifische UI-Texte.

## Support-Matrix

| Wallet-Pfad                    | Status                                        | Wie es erscheint                                        | Hinweise                                                                    |
| ------------------------------ | --------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------- |
| Browser-Erweiterungs-Wallets   | Unterstützt                                   | `platform: "browser"`, `source: "wallet-standard"`      | Verwendet die Solana-Wallet-Standard-Registrierung.                         |
| Native mobile Android-Wallets  | Unterstützt in Android Chrome und Chrome-PWAs | `platform: "mobile"`, `source: "mobile-wallet-adapter"` | Registriert über `@solana-mobile/wallet-standard-mobile`.                   |
| iOS-Browser-Wallets            | Unterstützt für konfigurierte Wallet-Links    | `platform: "mobile"`, `source: "deep-link"`             | Phantom, Solflare und Backpack werden über Universal Links bereitgestellt.  |
| Manuelle/eigene Wallet-Objekte | Unterstützt                                   | Von der App bereitgestellte Wallet                      | Muss das Interface `SolanaWallet` implementieren.                           |
| Native Desktop-App-Wallets     | Noch nicht unterstützt                        | Standardmäßig nicht bereitgestellt                      | Reservierte `protocol-link`-Metadaten stehen für zukünftige Adapter bereit. |

Was heute funktioniert:

- Wallets aus allen unterstützten Quellen in einer einzigen `wallets`-Liste erkennen.
- Eine aktive Wallet auswählen, ohne sie sofort zu verbinden.
- Identitäts-Metadaten der ausgewählten Wallet für optionale Reconnect-Flows persistieren.
- Verbinden, Trennen, Nachrichten signieren, Transaktionen signieren und Transaktionen signieren/senden, wenn die ausgewählte Wallet diese Fähigkeiten unterstützt.
- Beim Verbinden jeder anderen erkannten Wallet trennen, sodass nur eine Wallet autorisiert bleibt.
- UI für nicht unterstützte Fähigkeiten aus `canSignMessage`, `canSignTransaction`, `canSignAllTransactions` und `canSignAndSendTransaction` rendern.

Was noch nicht enthalten ist:

- Ein eingebautes Wallet-Modal oder UI-Paket.
- Adapter für native Desktop-Protocol-Links.
- Serverseitige Wallet-Prompts.
- Umgang mit privaten Schlüsseln oder Seed-Phrasen.

## Wallet-Flow in Vue

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets, selectedWallet, refreshWallets, selectWallet } = useWallets();
const { publicKey, connected, connecting, connect, disconnect } = useWallet();
</script>

<template>
  <section>
    <button type="button" @click="refreshWallets">Refresh wallets</button>

    <button
      v-for="wallet in wallets"
      :key="`${wallet.source ?? 'unknown'}:${wallet.name}`"
      type="button"
      @click="selectWallet(wallet)"
    >
      {{ wallet.name }}
    </button>

    <p>Selected: {{ selectedWallet?.name ?? "None" }}</p>
    <p>Connected: {{ connected }}</p>
    <p>Public key: {{ publicKey ?? "None" }}</p>

    <button type="button" :disabled="!selectedWallet || connected || connecting" @click="connect">
      Connect
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Eine Wallet auszuwählen verbindet sie nicht. Die Wallet bleibt getrennt, bis `connect()` erfolgreich auflöst.

Das Verbinden einer Wallet trennt außerdem jede andere erkannte Wallet. Es bleibt immer nur eine Wallet für die App autorisiert, was wichtig ist, weil eine früher vom Nutzer autorisierte Erweiterung weiterhin Signierungsanfragen beantworten kann — die übliche Ursache dafür, dass die falsche Wallet eine `signMessage`-Bestätigung anfragt.

## Wallet-Flow in Nuxt

Nuxt importiert denselben Wallet-Flow automatisch mit `useSolanaWallets()` und `useSolanaWallet()`.

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>
```

Löse Wallet-Arbeit auf dem Client aus Nutzeraktionen aus. Wallet-Prompts sollten nicht während der SSR laufen.

## Fähigkeitsprüfungen

Wallets können unterschiedliche Features unterstützen. Prüfe die Fähigkeiten, bevor du Aktionen renderst.

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage, canSignTransaction, connect } = useWallet();
</script>

<template>
  <button type="button" :disabled="connected" @click="connect">Connect</button>
  <button type="button" :disabled="!connected || !canSignMessage">Sign message</button>
  <button type="button" :disabled="!connected || !canSignTransaction">Sign transaction</button>
</template>
```

Für framework-agnostischen Code verwende die Wallet-Assertions aus `@vue-solana/core/wallet`.

```ts
import { assertWalletCanSign, assertWalletConnected } from "@vue-solana/core/wallet";

assertWalletConnected(wallet);
console.log(wallet.publicKey);

assertWalletCanSign(wallet);
const signed = await wallet.signTransaction(transaction);
```

iOS-Deep-Link-Wallets (Phantom-, Solflare- und Backpack-Universal-Links) stellen kein `signMessage` bereit. Für diese Wallets ist `canSignMessage` `false`; zeige statt eines generischen Signieren-Buttons einen deaktivierten oder nicht verfügbaren Zustand mit kurzer Erklärung.

## Auto-Connect

`autoConnect` verbindet nur eine Wallet-Identität erneut, die der Nutzer zuvor ausgewählt hat und die auf dem Client wieder erkannt wird.

Eine Wallet, die der Nutzer verbunden gelassen hat, wird nach einem Neuladen der Seite auch ohne `autoConnect` wiederhergestellt. Die Wiederherstellung ist ein stiller Connect (`connect({ silent: true })`): Eine Wallet, die das Wallet-Standard-Flag `silent` beachtet, meldet nur eine bereits erteilte Autorisierung, ohne Abfrage und ohne eine Wallet-App zu starten. `silent` ist ein Hinweis, keine Garantie: Eine Wallet, die es ignoriert, kann beim Laden der Seite ihre Verbindungsabfrage anzeigen. Autorisiert die Wallet die Seite nicht mehr, bleibt sie getrennt. Ein explizites `disconnect()` vergisst die Sitzung.

Vue Solana speichert unter `localStorage["vue-solana:selected-wallet"]` nur Identitäts-Metadaten der Wallet: `name`, `platform`/`source`, wenn verfügbar, sowie `connected: true`, solange die Wallet verbunden ist. Private Schlüssel, Sitzungsdaten oder Transaktionsdaten werden nie gespeichert.

Rufe `selectWallet(null)` auf, wenn Nutzer die Wallet-Auswahl ausdrücklich zurücksetzen. Rufe `setWallet(customWallet)` aus `useWallet()` nur auf, wenn deine App ein eigenes Wallet-Objekt besitzt; normale App-UI sollte aus `useWallets()` auswählen.

Wenn lokaler Speicher nicht verfügbar ist, funktioniert die Wallet-Auswahl weiterhin für die aktuelle Seitensitzung, aber das Wiederherstellen aus dem Speicher kann mit einem normalisierten `STORAGE_FAILURE`-Fehler fehlschlagen.

### Erneuter Versuch nach verspäteter Wallet-Erkennung

Browser-Erweiterungen injizieren ihren Wallet-Standard-Provider zu unterschiedlichen Zeitpunkten, und eine gesperrte Wallet kann die stille Wiederherstellung auch nach der Erkennung ablehnen. Vue Solana unternimmt beim App-Start genau einen Auto-Connect-Versuch; landet er, bevor die Erweiterung antwortet, ist er verbraucht und die Wallet bleibt getrennt, bis etwas ihn wiederholt.

`useWallet()` stellt dafür `retryAutoConnect()` bereit. Es wiederholt nur eine Sitzung, die der Startversuch wiederhergestellt hätte: eine Wallet, die der Nutzer verbunden gelassen hat, oder mit `autoConnect` eine zuvor ausgewählte. Es nutzt immer die Semantik von `connect({ silent: true })` und fügt daher keine eigene Abfrage hinzu.

```vue
<script setup lang="ts">
import { watch } from "vue";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets } = useWallets();
const { retryAutoConnect } = useWallet();

// Die Liste wächst, wenn eine Browser-Erweiterung das Injizieren abschließt.
watch(wallets, () => {
  void retryAutoConnect();
});
</script>
```

Nuxt stellt dieselbe Aktion über `useSolanaWallet()` bereit. Wiederholte Aufrufe sind sicher: Gleichzeitige Aufrufe teilen sich einen Versuch, und es löst `false` auf, wenn es nichts wiederherzustellen gibt. Sobald der Nutzer sich trennt, eine stille Wiederherstellung mit `USER_REJECTED` abgelehnt wird oder die Wallet keine vorherige Autorisierung meldet, stoppt es für den Rest der Seitensitzung; eine erneute Wallet-Auswahl aktiviert es wieder. Es lehnt nie ab und schreibt nie einen normalisierten Fehler in die gemeinsame `error`-Ref, ist also in Watchern, Timern und Wiederholungsschleifen sicher.

### iOS-Rückkehr-Tabs und stille Wiederherstellung

Für iOS-Deep-Link-Wallets ist `connect({ silent: true })` nur eine Wiederherstellung: Es verarbeitet Callback-Parameter, die bereits in der aktuellen URL stehen, und meldet dann die im gemeinsamen Speicher gespeicherte Sitzung. Es startet niemals einen Wallet-Link. Ohne Callback und ohne gespeicherte Sitzung löst es auf, während die Wallet getrennt bleibt; eine neue Wallet-Autorisierung startet nur eine sichtbare Aktion, die `connect()` ohne `silent` aufruft.

Das Vue-Plugin verarbeitet Callback-Parameter beim Bootstrap und baut die Erkennung neu auf, nachdem die Sitzung gespeichert wurde, damit der zurückkehrende Tab das wiederhergestellte Konto zeigt. Antwortet die Wallet in einem anderen Tab, speichert dieser die Sitzung und der startende Tab wird über das `storage`-Event aufgelöst (im Core `waitForIosWalletSession()`); seine eigene URL enthält keine Callback-Parameter. Wenn deine App den Callback selbst mit `iosWallet: { autoHandleCallback: false }` verarbeitet, lies ihn früh und rufe anschließend `refreshWallets()` auf, damit das wiederhergestellte Konto erscheint. Ein explizites `disconnect()` oder eine mit `USER_REJECTED` abgelehnte stille Wiederherstellung unterbindet weitere stille Wiederherstellungen, bis die Wallet erneut ausgewählt wird.

## Nachrichtensignierung für die Authentifizierung

Die Nachrichtensignierung belegt die Kontrolle über die Wallet für Off-Chain-Authentifizierung. Sie autorisiert keine On-Chain-Transaktion. Verwende klaren Challenge-Text und verifiziere ihn in deinem Backend.

```ts
const { connected, canSignMessage } = useWallet();
const { execute, signature } = useSignMessage();

async function signIn() {
  if (!connected.value || !canSignMessage.value) return;

  const message = new TextEncoder().encode(
    "Sign in to example.com\nNonce: 8f1a2c\nExpires: 2026-07-03T12:00:00Z",
  );

  await execute(message);
  await fetch("/api/verify-wallet", {
    method: "POST",
    body: JSON.stringify({ signature: Array.from(signature.value ?? []) }),
  });
}
```

Halte Nonces einmalig verwendbar und kurzlebig. Verwende keine rohen Wallet- oder RPC-Fehlermeldungen als nutzerseitige Authentifizierungsfehler.

## Mobile Wallets

Die Registrierung des Android Mobile Wallet Adapter ist im Vue-Plugin und im Nuxt-Modul auf unterstützten Android-Chrome-Clients standardmäßig aktiviert.

```ts
createSolanaPlugin({
  cluster: "devnet",
  mobileWallet: {
    appIdentity: {
      name: "My Vue Solana App",
      uri: "https://example.com",
      icon: "favicon.ico",
    },
  },
});
```

Übergib `mobileWallet: false`, um die Registrierung des Android Mobile Wallet Adapter zu deaktivieren.

iOS-Wallet-Links sind in iOS-Browsern standardmäßig aktiviert. Übergib `iosWallet`-Optionen, um App-Identität, Redirect-URL, Chains, Cluster oder Speicher anzupassen. Übergib `iosWallet: false`, um die Erkennung von iOS-Wallet-Links zu deaktivieren.

Eine ausstehende Deep-Link-Anfrage und die daraus folgende Wallet-Sitzung werden unter `vue-solana:ios-wallet:*` in `localStorage` geschrieben, weil iOS die Wallet-Antwort in einem anderen Tab oder Browser-Kontext zustellen kann als dem, der den Link geöffnet hat, und `sessionStorage` pro Tab gilt. Die Sitzung enthält ein flüchtiges Dapp-Verschlüsselungsschlüsselpaar und das von der Wallet ausgestellte Sitzungs-Token, niemals einen privaten Schlüssel. Andere Tabs sehen den Schreibvorgang über das `storage`-Event und bauen die Erkennung neu auf, sodass eine in einem zurückkehrenden Tab abgeschlossene Verbindung auch im Tab erscheint, der den Link geöffnet hat. Übergib `storage: "session"`, um diesen Zustand stattdessen in `sessionStorage` zu halten; der Callback muss dann im selben Tab eintreffen. Wenn der Callback in einem anderen Tab eintrifft und die Wallet ablehnt oder abbricht, lehnt der startende Tab mit demselben `SolanaError` ab; kommt nie ein Callback an, lehnt er nach zehn Minuten mit `REDIRECT_TIMEOUT` ab. Ein zweiter Start für dieselbe Wallet ersetzt die frühere Anfrage und lässt diesen früheren Start mit `WALLET_FAILURE` fehlschlagen. Ausstehende Anfragen und Handoff-Fehlerdatensätze laufen nach zehn Minuten ab und werden beim Schreiben und beim nächsten Start bereinigt.

Hinweise zu Android:

- Die Android-MWA-Registrierung läuft nur auf dem Client und ist während der SSR wirkungslos.
- Es wird erwartet, dass sie nur in Android-Browsern funktioniert, die über einen sicheren Kontext ausgeliefert werden und die Mobile-Wallet-Adapter-Bridge unterstützen.
- Die Übergabe an die Wallet kann den Browser verlassen und zur App zurückkehren; erhalte den UI-Zustand, damit Nutzer die übermittelte Signatur nach dem Redirect sehen.
- Vue Solana adaptiert MWA-Wallets in dasselbe `SolanaWallet`-Interface wie Erweiterungs-Wallets.
- Das Mobile-Wallet-Paket übernimmt die Fallback-UI für nicht installierte Wallets über seinen Standard-Handler für nicht gefundene Wallets.
- Browser können vor der MWA-Verbindung zu einer installierten Wallet-App einen einmaligen Prompt für lokalen Netzwerkzugriff anzeigen.
- Die Standard-App-Identität für MWA wird aus `<meta name="application-name">`, dann `og:site_name`, dann dem Host benannt, nie aus dem Seitentitel: Wallets binden die Autorisierung an die Identität, daher muss sie auf jeder Seite und in jeder Sprache gleich bleiben. Setze `mobileWallet.appIdentity`, um sie explizit festzulegen.
- Phantom unter Android Chrome lehnt die gespeicherte MWA-Autorisierung bei jeder Signaturanfrage ab, selbst direkt nach dem Verbinden. Vue Solana fordert dann im selben Wallet-Besuch eine neue Autorisierung an, sodass Phantom vor jeder Nachrichten- oder Transaktionsanfrage einen Bildschirm „App genehmigen“ zeigt. Das ist erwartetes Verhalten; Wallets, die die gespeicherte Autorisierung akzeptieren, gehen direkt zur Anfrage.
- Signieren und Senden über Android MWA lässt die Wallet signieren und reicht die Transaktion über den RPC deiner App ein, nicht über den der Wallet. Phantom beantwortet die Signieren-und-Senden-Anfrage von MWA nie, daher erschien die Zahlungsanfrage nicht. Sendeoptionen wie `skipPreflight` gelten für deinen RPC.
- Bei Android-MWA-Transaktionsversänden bittet Vue Solana die mobile Wallet zu signieren und übermittelt die signierte Transaktion dann über die RPC-Verbindung der App, wenn die Wallet `signTransaction` unterstützt. So bleibt die zurückgegebene Signatur unter Kontrolle der App, und ein Edge Case der mobilen Übergabe wird vermieden, bei dem die Wallet erfolgreich sendet, die Browserseite aber keine Antwort des Wallet-Adapters erhält.

Hinweise zu iOS:

| Fähigkeit                  | Aktuelles Verhalten                                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Erkennung                  | Phantom-, Solflare- und Backpack-Einträge können in iOS-Browsern erscheinen.                                               |
| Verbindung                 | Verwendet wallet-spezifische Universal Links und Redirect-Callbacks.                                                       |
| Sitzungsverwaltung         | Apps sollten den Callback-Zustand verarbeiten, bevor sie nach einem Redirect von einer verbundenen Wallet ausgehen.        |
| Speicher                   | Ausstehende Anfragen und Sitzungen nutzen standardmäßig `localStorage`; `storage: "session"` wechselt zu `sessionStorage`. |
| Nachrichtensignierung      | Wird von iOS-Deep-Link-Wallets nicht bereitgestellt; `canSignMessage` ist `false`.                                         |
| Transaktionen              | Die Fähigkeit hängt vom Wallet-Link und den zurückgegebenen Sitzungsdaten ab.                                              |
| Native Desktop-Safari-Apps | Nicht implementiert.                                                                                                       |

Wenn du die iOS-Core-Helfer direkt verwendest, rufe `handleSolanaIosWalletCallback()` früh beim Client-Start auf, damit Redirect-Daten validiert und entschlüsselt sind, bevor die App den Wallet-Zustand liest.

Für eine eigene Callback-Route prüfe die URL mit den exportierten Helfern, statt Parameternamen fest zu verdrahten:

```ts
import {
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
} from "@vue-solana/core/ios-wallet";

const url = new URL(window.location.href);

if (hasIosWalletCallbackParams(url)) {
  // Lies nur die Parameter, die deine App braucht, bevor du den Callback verarbeitest.
  const walletParams = Object.fromEntries(
    IOS_WALLET_CALLBACK_PARAM_NAMES.flatMap((name) => {
      const value = url.searchParams.get(name);
      return value ? [[name, value]] : [];
    }),
  );

  console.debug("iOS wallet callback params", walletParams);
  await handleSolanaIosWalletCallback({ clearUrl: true });
}
```

`IOS_WALLET_REQUEST_ID_PARAM` (`vue_solana_ios_request_id`) wird von `hasIosWalletCallbackParams()` ebenfalls erkannt und vom Handler entfernt. Es ist eine interne Korrelations-ID für ausstehende Anfragen, daher sollten die meisten Apps sie ignorieren.

Standardmäßig übernimmt Vue Solana dies während des Plugin-Bootstraps. Das Nuxt-Modul registriert das Client-Plugin mit `order: -10`, aber das Vue-Plugin plant die Bootstrap-Arbeit in einem `setTimeout(...)`; beim Refresh prüft es `hasIosWalletCallbackParams()`, lädt den iOS-Callback-Handler lazy und ruft `handleSolanaIosWalletCallback({ clearUrl: true, storage })` auf.

Wenn deine App rohe Callback-Parameter lesen muss, bevor Vue Solana sie löscht, deaktiviere die automatische Verarbeitung:

```ts
import { createSolanaPlugin } from "@vue-solana/vue";

createSolanaPlugin({
  cluster: "devnet",
  iosWallet: { autoHandleCallback: false },
});
```

Bei `autoHandleCallback: false` prüft oder löscht Vue Solana keine Callback-Parameter und importiert den Callback-Handler nicht. Die normale Wallet-Erkennung läuft weiter. Nachdem deine App die URL gelesen hat, rufe selbst `handleSolanaIosWalletCallback({ clearUrl: true, storage })` auf (verwende denselben `storage`-Modus wie in deiner Plugin-Konfiguration). In Nuxt kannst du außerdem `solana.clientPlugin: false` setzen, wenn die App die Plugin-Installation vollständig manuell steuern muss.

## Manuelles Wallet-Interface

Eigene Wallet-Integrationen können ein `SolanaWallet`-Objekt direkt über das Vue-Plugin oder `setWallet()` bereitstellen.

```ts
import type { SolanaWallet } from "@vue-solana/core/types";

const customWallet: SolanaWallet = {
  publicKey: null,
  connected: false,
  async connect() {
    // Open your wallet UI and assign publicKey after approval.
  },
  async disconnect() {
    // Clear local wallet state.
  },
  async signTransaction(transaction) {
    // Return the signed transaction.
    return transaction;
  },
};
```

Manuelle Wallet-Objekte sollten Vue Solana niemals private Schlüssel offenlegen. Behalte die Schlüsselverwahrung innerhalb des Wallet-Anbieters.

## Direkte Core-Helfer

Verwende die direkten Core-Helfer nur, wenn du deine eigene Wallet-Integrationsschicht baust.

```ts
import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
import { getRegisteredSolanaWallets } from "@vue-solana/core/wallet-standard";

registerSolanaMobileWallet();

const wallets = getRegisteredSolanaWallets();
```

Wenn du die iOS-Core-Helfer direkt verwendest, rufe `handleSolanaIosWalletCallback()` auf, bevor du dich nach einem Redirect auf eine zurückgegebene iOS-Wallet-Verbindung verlässt.

## Sicherheitshinweise

- Fordere niemals private Schlüssel von Nutzern an.
- iOS-Wallet-Anfragen und -Sitzungen enthalten Zugangsdaten (ein flüchtiges Verschlüsselungsschlüsselpaar und ein Wallet-Sitzungs-Token). Behandle die Speicherschlüssel `vue-solana:ios-wallet:*` daher als Geheimnisse: kopiere sie nie in Logs, URLs oder Server-Anfragen, und rufe `disconnect()` auf, um sie zu löschen. `storage: "session"` begrenzt ihre Lebensdauer auf einen Tab.
- Behandle Wallet-Namen, Icons und Metadaten als nicht vertrauenswürdige Anzeigedaten.
- Verlange eine ausdrückliche Nutzeraktion, bevor Nachrichten oder Transaktionen signiert werden.
- Zeige deaktivierte oder erklärende UI für nicht unterstützte Fähigkeiten, statt Wallet-Aufrufe blind zu versuchen.
- Halte devnet als Standard für Beispiele und Tutorials; verwende `mainnet` nur, wenn echte Mittel beabsichtigt sind.

Offizielle Referenzen:

- <a href="https://github.com/wallet-standard/wallet-standard" target="_blank" rel="noopener noreferrer">Wallet Standard</a>
- <a href="https://github.com/anza-xyz/wallet-adapter/tree/master/packages/wallets/wallet-standard" target="_blank" rel="noopener noreferrer">Solana Wallet Standard</a>
- [Solana-Dokumentation](https://solana.com/docs)

## UI-Rezepte

Vue Solana dokumentiert kopierbare UI-Muster statt eine Komponentenbibliothek zu liefern. Beginne mit dem [Wallets-Leitfaden](/de/guides/wallets) und dem [Transaktionsleitfaden](/de/guides/transactions). Die aktuellen Rezepte sind:

- Connect-Schaltfläche: die Connect-Aktion im Wallets-Leitfaden, deaktiviert bis eine Wallet ausgewählt ist sowie während und nach dem Verbinden.
- Wallet-Liste: die Ergebnisse der Wallet-Erkennung von `useWallets()` im Wallets-Leitfaden.
- Konto-Chip: der verbundene `publicKey` aus `useWallet()` im Wallets-Leitfaden.
- Transaktionsstatus-Badge: `status`, `signature` und `confirmation` aus `useSignAndSendTransaction()` im Transaktionsleitfaden.
- Schreibgeschützte Aktivitätsliste: `items`, `hasMore` und `loadMore()` aus `useTransactionHistory()` im Transaktionsleitfaden.

Kopiere und passe diese Snippets in deinen eigenen Komponenten an. Um ein neues Rezept anzufordern oder eines zu erweitern, öffne eine [UI-Rezeptanfrage](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Suche zuerst in den bestehenden Issues; wiederholte Anfragen entscheiden darüber, ob ein separates UI-Plan nötig ist.
