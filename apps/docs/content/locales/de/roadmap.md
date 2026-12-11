---
title: Roadmap
description: Geplante Funktionen und Verbesserungen für Vue Solana.
ogSection: Roadmap
surroundOrder: 22
---

Die Pakete sind stabil für den Produktiveinsatz mit RPC-Lesevorgängen, Wallet-Erkennung und -Verbindung, Guthabenabfragen, Transaktionen, Kontolesevorgängen, Nachrichtensignierung, normalisierter Fehlerbehandlung, Sign In With Solana, Batch-Signierung und -Versand von Transaktionen, Transaktionsplanung, SWR-Cache-Adaptern, SPL-Token-Helfern, Gebühren- und Compute-Budget-Richtlinien, Transaktionsdiagnosen, Token-Portfolios und reaktiven Programmclient-Adaptern. Diese Roadmap beschreibt, was als Nächstes kommt, geordnet nach Wirkung statt an ein bestimmtes Release gebunden.

## Aktueller Audit-Status und nächste Schritte

Die Liste aus dem Audit vom 18. November 2026 wurde über den Feature-Queue-Plan in 4.6.0–4.10.0 veröffentlicht: die Gebühren- und Compute-Budget-Richtlinie in 4.6.0, die Zusammenführung der Transaktionsdiagnosen in 4.7.0, Token- und Portfolio-Lesevorgänge in 4.8.0, die Reaktivität für Programmclients in 4.9.0 sowie Bundle- und SSR-Politur in 4.10.0. Phase 6 hat die Frage nach einem UI-Paket für diesen Zyklus geschlossen. Arbeite an den verbleibenden Punkten unten erst, wenn ein eigener Plan vorliegt:

| Priorität | Punkt                                                                                                      | Status                                                                                                                         | Nächster Schritt                                                                                                                                                                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shipped   | Gebühren-/Compute-Budget-Richtlinie                                                                        | In 4.6.0 umgesetzt durch `resolveFeePolicy()`, `useComputeBudget()`, `useFeePolicy()` und `useSolanaComputeBudget()`           | Richtlinie über den Compute-Budget-Settern von Kit mit lokalen Ausgabenobergrenzen; es wird weder signiert noch gesendet. Siehe [Transaktionen](/de/guides/transactions).                                                                                                                                  |
| Shipped   | Zusammenführung von Transaktionsdiagnosen                                                                  | In 4.7.0 umgesetzt durch `@vue-solana/core/diagnostics`, `useTransactionDiagnostics()` und `useSolanaTransactionDiagnostics()` | Reine, RPC-freie Zusammenführung von Verlauf, Simulation, Fehlern, Gebührenbudget und vom App-Code gelieferten Labels. Siehe [Fehler](/de/guides/errors).                                                                                                                                                  |
| Shipped   | Token-/Portfolio-Lesevorgänge                                                                              | In 4.8.0 umgesetzt durch `getTokenPortfolio()`, `useTokenPortfolio()` und `useSolanaTokenPortfolio()`                          | Zuerst klassische SPL-Token; Token-2022 bleibt hinter dem Opt-in-Subpfad. Siehe [Konten lesen](/de/guides/account-reads).                                                                                                                                                                                  |
| Shipped   | Reaktivität für Programmclients                                                                            | In 4.9.0 umgesetzt durch `useProgramAccount()`, `useProgramEvents()` und `useProgramInstruction()`                             | Reaktive Adapter rund um Codama-generierte Clients; kein Codegen und keine Registry. Siehe [Konten lesen](/de/guides/account-reads).                                                                                                                                                                       |
| Shipped   | Bundle- und SSR-Politur                                                                                    | In 4.10.0 umgesetzt                                                                                                            | Die krypto-freie iOS-Erkennung reduzierte den Eager-Import des Plugins um rund 20 %; SSR-Lesemuster sind dokumentiert und die Größen-Guards bleiben grün. Siehe [RPC und Cluster](/de/guides/rpc-and-clusters).                                                                                            |
| Shipped   | Helfer für die Transaktionssimulation                                                                      | In 4.3.0 umgesetzt durch `simulateTransaction()`, `useSimulateTransaction()` und `useSolanaSimulateTransaction()`              | Eintrag in [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md) archiviert.                                                                                                                                       |
| Shipped   | Nuxt-Server-RPC-Utilities                                                                                  | In 4.4.0 umgesetzt durch `@vue-solana/nuxt/server` (`createServerSolanaClient()`, `useServerSolanaClient()`).                  | Siehe den Abschnitt „Serverseitiges RPC während der SSR“ in der Nuxt-Paketdokumentation.                                                                                                                                                                                                                   |
| Shipped   | Transaktionsverlauf                                                                                        | In 4.5.0 umgesetzt durch `getTransactionHistory()`, `useTransactionHistory()` und `useSolanaTransactionHistory()`.             | Eintrag in [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md) archiviert.                                                                                                                                                 |
| Decided   | UI-Komponentenpaket                                                                                        | Für diesen Zyklus geschlossen; kein `@vue-solana/ui`-Paket                                                                     | Die kopierbaren Rezepte beibehalten und Anfragen über das [Formular für UI-Rezepte](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml) sammeln. Siehe den [Entscheidungsnachweis](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md). |
| Später    | Versionierte Docs, weitere iOS-Wallets, Anchor-Helper, native Desktop-Wallets, erweiterte Kontoindizierung | Fehlt oder verschoben; umfangreiche API- oder Architekturarbeit                                                                | Hier behalten, bis jeweils ein eigener Plan vorliegt.                                                                                                                                                                                                                                                      |

Zwei ältere Punkte sind bereits abgedeckt: Echtzeit-Subscriptions sind über `useSubscription()`, `useTrackedData()` und die SWR-Adapter implementiert. Der abgehakte Punkt „native Desktop-Wallets“ in `plans/deferred/native-wallet-plan.md` hält eine verschobene Entscheidung fest, keine Umsetzung. Die SWR-Adapter bleiben abhängigkeitsfrei; ein TanStack-Query-Adapter ist erst geplant, wenn Apps beginnen, dieselbe Cache- und Refresh-Verdrahtung zu duplizieren.

## Transaktionen

### Helfer für die Transaktionssimulation

Umgesetzt: `simulateTransaction()` in Core, `useSimulateTransaction()` in Vue und `useSolanaSimulateTransaction()` in Nuxt simulieren Transaktionen vor dem Absenden, damit Apps Gebühren, Kontenänderungen und wahrscheinliche Fehler prüfen können, ohne SOL auszugeben.

### Gebühren- und Compute-Budget-Richtlinie

In 4.6.0 umgesetzt: `resolveFeePolicy()` in Core, `useComputeBudget()` und `useFeePolicy()` in Vue sowie `useSolanaComputeBudget()` in Nuxt wählen und begrenzen ein Budget über den Compute-Budget-Settern von Kit. Die Werte sind Schätzungen und keine Garantien, Ausgabenobergrenzen werden lokal durchgesetzt, und der Helfer signiert oder sendet nie. Siehe [Transaktionen](/de/guides/transactions).

### Zusammenführung von Transaktionsdiagnosen

In 4.7.0 umgesetzt: `buildDiagnosticReport()` und `createTransactionDiagnostics()` in Core, `useTransactionDiagnostics()` in Vue und `useSolanaTransactionDiagnostics()` in Nuxt führen Verlauf, Simulation, normalisierte Fehler, Gebührenbudget und vom App-Code gelieferte Programm-Labels in einem Bericht zusammen. Der Builder ist rein und RPC-frei; er dekodiert keine Instruktionen, interpretiert keine Memos und wiederholt nichts. Siehe [Fehler](/de/guides/errors).

## Konten lesen

### Token-Portfolio

In 4.8.0 umgesetzt: `getTokenPortfolio()` aggregiert klassische SPL-Token-Konten nach Mint mit aufgelösten Dezimalstellen, UI-Beträgen und Summen, und `useTokenPortfolio()` mit `useSolanaTokenPortfolio()` stellt die reaktive Lesefunktion bereit. Token-2022 bleibt hinter dem Opt-in-Subpfad `@vue-solana/core/token-portfolio-2022`, und Preise oder Metadaten bleiben Aufgabe der App. Siehe [Konten lesen](/de/guides/account-reads).

### Generierte Programmclients

In 4.9.0 umgesetzt: `useProgramAccount()`, `useProgramEvents()` und `useProgramInstruction()` umschließen Codama-generierte Clients mit reaktiven dekodierten Lesevorgängen, Live-Events und einem expliziten `send()`. Es gibt kein IDL-Parsing, kein Codegen, keine Programm-Registry und keine automatische Übermittlung. Siehe [Konten lesen](/de/guides/account-reads).

## Bundle und SSR

In 4.10.0 umgesetzt: Die iOS-Wallet-Erkennung wechselte auf den krypto-freien Einstieg `@vue-solana/core/ios-wallet-discovery`, und der verschlüsselte Deep-Link- und Callback-Code lädt bei Bedarf, wodurch der Eager-Import von `createSolanaPlugin` um rund 20 % sank. Die Lese-Composables bleiben während der SSR inaktiv, serverseitige Lesemuster sind dokumentiert, und `wallet`, `payer` und `payerSecretKey` gelangen nie in die öffentliche Runtime-Konfiguration. Siehe [RPC und Cluster](/de/guides/rpc-and-clusters).

## Ökosystem-Integrationen

### Native Desktop-Wallets

Unterstützung nativer Desktop-Wallets über Protokoll-Links durch die einheitlichen Wallet-Flows.

### Weitere iOS-Wallet-Anbieter

Unterstützung weiterer iOS-Browser-Wallets über die aktuellen Universal Links von Phantom, Solflare und Backpack hinaus.

### Anchor-Provider und Programm-Helfer

Ein Anchor-Provider und Helfer für Anchor-Programm-Konten und -Instruktionen.

### Wallet-Modal oder UI-Paket

Für diesen Zyklus geschlossen: Die kopierbaren Rezepte in den Wallet- und Transaktions-Guides bleiben die Standardantwort, und Anfragen werden über das [Formular für UI-Rezepte](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml) gesammelt. Sollte der Bedarfs- und Verantwortungs-Trigger je auslösen, wäre das erste Paket ein opt-in, ungestyltes, slot-getriebenes `@vue-solana/ui@0.x`; siehe den [Entscheidungsnachweis zur UI](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md).

### Nuxt-Server-RPC-Utilities

In 4.4.0 umgesetzt: `createServerSolanaClient()` und `useServerSolanaClient()` aus `@vue-solana/nuxt/server` lesen Solana-Daten aus Nitro-Server-Routen, ohne Geheimnisse offenzulegen.

### Versionierte Docs

Versionierte Docs: ein archivierter Legacy-Docs-Build unter `/v1/` mit einem `v1 | latest`-Dropdown und Weiterleitungen alter URLs für Nutzer, die noch nicht auf den Kit-Pfad migriert sind.

## Resilienz und fortgeschrittene Muster

### RPC-Provider-Failover

Opt-in HTTP-Wiederholung und Endpoint-Failover: `endpoints` fügt nach `endpoint` geordnete Fallbacks hinzu, und `transport` konfiguriert begrenzte Wiederholung/Backoff mit der Strategie `ordered` oder `round-robin`. Das Standardverhalten mit einem Endpoint und einem Versuch bleibt unverändert, Mutationen werden unter der Standardrichtlinie nie erneut abgespielt, und WebSocket-Subscriptions behalten ihren einzelnen `wsEndpoint`. Siehe [RPC und Cluster](/de/guides/rpc-and-clusters#retry-and-failover).

### Fortgeschrittene Kontoindizierung

Fortgeschrittene Muster zur Indizierung von Programm-Konten und Caching.
