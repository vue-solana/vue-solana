---
title: Feuille de route
description: Fonctionnalités et améliorations prévues pour Vue Solana.
ogSection: Feuille de route
surroundOrder: 22
---

Les packages sont stables pour une utilisation en production avec les lectures RPC, la découverte et la connexion des wallets, la lecture des soldes, les transactions, la lecture de comptes, la signature de messages, la gestion normalisée des erreurs, Sign In With Solana, la signature et l'envoi de transactions par lot, la planification de transactions, les adaptateurs de cache SWR, les helpers de token SPL, la politique de frais et de budget de calcul, les diagnostics de transaction, les portefeuilles de tokens et les adaptateurs réactifs pour clients de programme. Cette feuille de route décrit la suite, classée par impact plutôt que rattachée à une version spécifique.

## Audit actuel et prochaines étapes

La liste de l'audit du 18 novembre 2026 a été livrée via le plan de la file de fonctionnalités dans les versions 4.6.0 à 4.10.0 : la politique de frais et de budget de calcul en 4.6.0, la jonction des diagnostics de transaction en 4.7.0, les lectures de token et de portefeuille en 4.8.0, la réactivité des clients de programme en 4.9.0, et la finition bundle et SSR en 4.10.0. La phase 6 a clos la question du package d'UI pour ce cycle. Ne travaillez sur les éléments restants ci-dessous qu'une fois qu'un plan dédié existe :

| Priorité  | Élément                                                                                                                                    | État                                                                                                                     | Prochaine étape                                                                                                                                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shipped   | Politique de frais/budget de calcul                                                                                                        | Livrée en 4.6.0 via `resolveFeePolicy()`, `useComputeBudget()`, `useFeePolicy()` et `useSolanaComputeBudget()`           | Politique au-dessus des setters de budget de calcul de Kit, avec des plafonds de dépense locaux ; elle ne signe ni n'envoie jamais. Voir [Transactions](/fr/guides/transactions).                                                                                                                                  |
| Shipped   | Jonction des diagnostics de transaction                                                                                                    | Livrée en 4.7.0 via `@vue-solana/core/diagnostics`, `useTransactionDiagnostics()` et `useSolanaTransactionDiagnostics()` | Jonction pure et sans RPC de l'historique, de la simulation, des erreurs, du budget de frais et des libellés fournis par l'application. Voir [Erreurs](/fr/guides/errors).                                                                                                                                         |
| Shipped   | Lectures de token/portefeuille                                                                                                             | Livrées en 4.8.0 via `getTokenPortfolio()`, `useTokenPortfolio()` et `useSolanaTokenPortfolio()`                         | SPL classique d'abord ; Token-2022 reste derrière le sous-chemin optionnel. Voir [Lecture des comptes](/fr/guides/account-reads).                                                                                                                                                                                  |
| Shipped   | Réactivité des clients de programme                                                                                                        | Livrée en 4.9.0 via `useProgramAccount()`, `useProgramEvents()` et `useProgramInstruction()`                             | Adaptateurs réactifs autour des clients générés par Codama ; pas de génération de code ni de registre. Voir [Lecture des comptes](/fr/guides/account-reads).                                                                                                                                                       |
| Shipped   | Finition bundle et SSR                                                                                                                     | Livrée en 4.10.0                                                                                                         | La découverte iOS sans cryptographie a réduit l'import anticipé du plugin d'environ 20 % ; les patterns de lecture SSR sont documentés et les garde-fous de taille restent verts. Voir [RPC et clusters](/fr/guides/rpc-and-clusters).                                                                             |
| Shipped   | Helpers de simulation de transaction                                                                                                       | Livrés en 4.3.0 via `simulateTransaction()`, `useSimulateTransaction()` et `useSolanaSimulateTransaction()`              | Enregistrement archivé dans [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md).                                                                                                                                         |
| Shipped   | Utilitaires RPC côté serveur pour Nuxt                                                                                                     | Livrés dans la 4.4.0 via `@vue-solana/nuxt/server` (`createServerSolanaClient()`, `useServerSolanaClient()`).            | Voir la section « RPC côté serveur pendant le SSR » dans la documentation du package Nuxt.                                                                                                                                                                                                                         |
| Shipped   | Historique des transactions                                                                                                                | Livré dans la 4.5.0 via `getTransactionHistory()`, `useTransactionHistory()` et `useSolanaTransactionHistory()`.         | Enregistrement archivé dans [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md).                                                                                                                                                   |
| Decided   | Package de composants d'UI                                                                                                                 | Clos pour ce cycle ; aucun package `@vue-solana/ui`                                                                      | Conservez les recettes copiables et recueillez les demandes via le [formulaire de recettes UI](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Voir l'[enregistrement de la décision](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md). |
| Plus tard | Documentation versionnée, providers de wallet iOS supplémentaires, helpers Anchor, wallets natifs de bureau, indexation avancée de comptes | Manquants ou reportés ; engagements importants sur l'API ou l'architecture                                               | Conserver ici jusqu'à ce que chacun dispose d'un plan dédié.                                                                                                                                                                                                                                                       |

Deux anciens éléments sont déjà couverts : les abonnements en temps réel sont implémentés via `useSubscription()`, `useTrackedData()` et les adaptateurs SWR. L'élément coché « wallets natifs de bureau » dans `plans/deferred/native-wallet-plan.md` consigne une décision reportée, et non une implémentation. Les adaptateurs SWR restent sans dépendance ; un adaptateur TanStack Query n'est pas prévu tant que des applications ne dupliquent pas le même câblage de cache et de rafraîchissement.

## Transactions

### Helpers de simulation de transaction

Livrés : `simulateTransaction()` dans core, `useSimulateTransaction()` dans Vue et `useSolanaSimulateTransaction()` dans Nuxt simulent les transactions avant leur soumission afin que les applications puissent prévisualiser les frais, les changements de comptes et les échecs probables sans dépenser de SOL.

### Politique de frais et de budget de calcul

Livrée en 4.6.0 : `resolveFeePolicy()` dans core, `useComputeBudget()` et `useFeePolicy()` dans Vue, et `useSolanaComputeBudget()` dans Nuxt choisissent et plafonnent un budget au-dessus des setters de budget de calcul de Kit. Les valeurs sont des estimations et non des garanties, les plafonds de dépense sont appliqués localement, et le helper ne signe ni n'envoie jamais. Voir [Transactions](/fr/guides/transactions).

### Jonction des diagnostics de transaction

Livrée en 4.7.0 : `buildDiagnosticReport()` et `createTransactionDiagnostics()` dans core, `useTransactionDiagnostics()` dans Vue et `useSolanaTransactionDiagnostics()` dans Nuxt réunissent l'historique, la simulation, les erreurs normalisées, le budget de frais et les libellés de programme fournis par l'application dans un seul rapport. Le constructeur est pur et sans RPC ; il ne décode pas les instructions, n'interprète pas les memos et ne réessaie pas. Voir [Erreurs](/fr/guides/errors).

## Lecture des comptes

### Portefeuille de tokens

Livré en 4.8.0 : `getTokenPortfolio()` agrège les comptes de tokens SPL classiques par mint avec les décimales résolues, les montants pour l'UI et les totaux, et `useTokenPortfolio()` avec `useSolanaTokenPortfolio()` expose la lecture réactive. Token-2022 reste derrière le sous-chemin optionnel `@vue-solana/core/token-portfolio-2022`, et les prix ou métadonnées restent à la charge de l'application. Voir [Lecture des comptes](/fr/guides/account-reads).

### Clients de programme générés

Livrés en 4.9.0 : `useProgramAccount()`, `useProgramEvents()` et `useProgramInstruction()` enveloppent les clients générés par Codama avec des lectures décodées réactives, des événements en direct et un `send()` explicite. Il n'y a pas d'analyse IDL, de génération de code, de registre de programmes ni d'envoi automatique. Voir [Lecture des comptes](/fr/guides/account-reads).

## Bundle et SSR

Livré en 4.10.0 : la découverte de wallet iOS est passée à l'entrée sans cryptographie `@vue-solana/core/ios-wallet-discovery` et le code chiffré des liens profonds et des callbacks se charge à la demande, ce qui réduit l'import anticipé de `createSolanaPlugin` d'environ 20 %. Les composables de lecture restent inertes pendant la SSR, les patterns de lecture côté serveur sont documentés, et `wallet`, `payer` et `payerSecretKey` n'entrent jamais dans la configuration publique d'exécution. Voir [RPC et clusters](/fr/guides/rpc-and-clusters).

## Intégrations à l'écosystème

### Prise en charge des wallets natifs de bureau

Prise en charge des wallets natifs de bureau via des liens de protocole, à travers les flux de wallet unifiés.

### Providers de wallet iOS supplémentaires

Prise en charge de davantage de wallets de navigateur iOS, au-delà des liens universels actuels de Phantom, Solflare et Backpack.

### Provider Anchor et helpers de programme

Un provider Anchor et des helpers pour les comptes et les instructions des programmes Anchor.

### Fenêtre modale de wallet ou package d'UI

Clos pour ce cycle : conservez les recettes copiables des guides wallet et transactions comme réponse par défaut, et recueillez les demandes via le [formulaire de recettes UI](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Si le déclencheur de demande et de responsabilité se présente un jour, le premier package serait un `@vue-solana/ui@0.x` optionnel, sans styles et piloté par slots ; voir l'[enregistrement de la décision UI](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md).

### Utilitaires RPC côté serveur pour Nuxt

Livré dans la 4.4.0 : `createServerSolanaClient()` et `useServerSolanaClient()` de `@vue-solana/nuxt/server` lisent les données Solana depuis des routes serveur Nitro sans exposer de secret.

### Documentation versionnée

Documentation versionnée : une build de documentation legacy archivée sous `/v1/` avec un menu déroulant `v1 | latest` et des redirections des anciennes URLs, pour les utilisateurs qui n'ont pas encore migré vers la voie Kit.

## Résilience et patterns avancés

### Basculement de provider RPC

Réessai HTTP et basculement d'endpoint opt-in : `endpoints` ajoute des replis ordonnés après `endpoint`, et `transport` configure un réessai/backoff borné avec la stratégie `ordered` ou `round-robin`. Le comportement par défaut mono-endpoint et mono-tentative reste inchangé, les mutations ne sont jamais rejouées avec la politique par défaut, et les abonnements WebSocket conservent leur unique `wsEndpoint`. Voir [RPC et clusters](/fr/guides/rpc-and-clusters#retry-and-failover).

### Indexation avancée de comptes

Patterns avancés d'indexation et de mise en cache des comptes de programme.
