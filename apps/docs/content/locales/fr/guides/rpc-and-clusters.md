---
title: "RPC et clusters"
description: Configurez les clusters Solana, les endpoints RPC, les endpoints WebSocket et les helpers de client.
ogSection: Guides
surroundOrder: 7
---

Vue Solana partage la configuration des clusters et des endpoints entre `@vue-solana/core`, `@vue-solana/vue` et `@vue-solana/nuxt`.

Utilisez ce guide lorsque vous devez choisir un cluster, fournir un endpoint RPC personnalisé ou comprendre ce qu'exposent les composables RPC.

## Noms de clusters

Les noms de clusters pris en charge sont :

- `devnet`
- `testnet`
- `mainnet`
- `mainnet-beta` (alias historique de `mainnet`)
- `localnet`

Utilisez `mainnet` pour le mainnet Solana. C'est le nom officiel du cluster mainnet de Solana. L'ancienne graphie `mainnet-beta` est toujours acceptée et redirige vers le même endpoint.

`devnet` est la valeur par défaut car c'est le cluster le plus sûr pour les exemples et le développement.

## Configuration du core

Utilisez `@vue-solana/core/rpc` lorsque vous voulez une configuration de client indépendante du framework.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "devnet",
  commitment: "confirmed",
});

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

`createSolanaContext()` renvoie le `cluster` résolu, l'`endpoint` HTTP, le `wsEndpoint` WebSocket et un `client` Kit dont le `rpc` envoie les requêtes RPC.

## Endpoints RPC personnalisés

Les apps de production devraient généralement utiliser un provider RPC dédié plutôt que les endpoints publics des clusters.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://your-rpc.example.com",
  commitment: "confirmed",
});
```

Si `wsEndpoint` est omis, Vue Solana le dérive de l'endpoint HTTP en convertissant `https` en `wss` et `http` en `ws`.

```ts
import { getWebSocketEndpoint } from "@vue-solana/core/clusters";

const wsEndpoint = getWebSocketEndpoint("https://api.devnet.solana.com");
```

## Configuration d'un RPC hébergé

L'endpoint devnet intégré suffit pour une première lecture. Pour un exemple que vous comptez conserver, ou pour une application qui utilise des souscriptions WebSocket, créez un endpoint gratuit avec clé chez un fournisseur comme [Chainstack](https://chainstack.com/pricing/) ou [Alchemy](https://www.alchemy.com/pricing). Les [concepts des clusters](/fr/concepts/clusters#fournisseurs-rpc-hébergés) comparent les forfaits gratuits et leurs compromis.

Passez l'URL HTTP du fournisseur comme `endpoint` :

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint` est facultatif. Vue Solana convertit automatiquement `https` en `wss` : l'URL WebSocket est donc dérivée de l'URL HTTP ci-dessus. Ne passez `wsEndpoint` explicitement que si le fournisseur utilise un autre hôte ou port.

Dans Nuxt, conservez une clé réservée au serveur dans la configuration runtime privée et lisez-la avec `useServerSolanaClient()`, comme indiqué dans [RPC côté serveur pendant le SSR](/fr/guides/rpc-and-clusters#rpc-côté-serveur-pendant-le-ssr). Ne mettez jamais une clé brute dans `runtimeConfig.public.solana` : la configuration publique est incluse dans le bundle du navigateur. Dans une application purement cliente, la chaîne de l'endpoint est visible par construction ; utilisez la liste de domaines/IP autorisés du fournisseur et gardez la clé hors du contrôle de version.

Les forfaits gratuits sont prévus pour l'apprentissage et un faible trafic. Avant de dépendre de `useProgramAccounts()`, `useTokenAccounts()` ou de lectures historiques, vérifiez les méthodes prises en charge par le fournisseur : la même méthode peut être disponible sur devnet et restreinte sur mainnet, ou nécessiter un forfait archive.

## Configuration de Vue

Installez le plugin Vue une seule fois au démarrage de l'app.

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

Lisez ensuite l'état RPC depuis les composants avec `useRpc()`.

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

## Configuration de Nuxt

Configurez le module dans `nuxt.config.ts`.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    commitment: "confirmed",
  },
});
```

Nuxt stocke les options du module dans la configuration runtime publique, donc les options doivent être sérialisables en JSON. Le module Nuxt omet volontairement `payer` et `payerSecretKey` ; ne placez jamais un secret brut dans la configuration runtime publique. Installez un `payer` éphémère dans un plugin côté client avec `clientPlugin: false`.

Les clients core et Vue directs peuvent passer `payer` ou `payerSecretKey` à `createSolanaClient()` / `createSolanaPlugin()`. Le client par défaut utilise la stack officielle `solanaRpc()` pour les transactions envoyées par le client, et `solanaRpc()` installe lui-même le planificateur de transaction ainsi que les exécuteurs de signature et d'envoi de plan.

Utilisez le composable auto-importé `useSolanaRpc()` dans les pages et composants Nuxt.

```vue
<script setup lang="ts">
const { cluster, endpoint, status, checkConnection } = useSolanaRpc();
</script>
```

Le plugin runtime navigateur de Nuxt est côté client uniquement, mais un plugin serveur installe pendant le SSR un contexte lié à la requête avec le cluster et les endpoints configurés, afin que `useSolanaRpc()` affiche le cluster configuré au lieu d'un `devnet` codé en dur. L'état du wallet reste inerte jusqu'à l'hydratation ; conservez le travail lié au wallet dans les hooks de cycle de vie client ou les actions utilisateur.

## RPC côté serveur pendant le SSR

Une page Nuxt peut afficher des données Solana côté serveur et les transmettre au composant avec `useAsyncData()`. Les composables importés automatiquement peuvent être appelés pendant le SSR, mais ils restent inertes : aucun appel RPC, abonnement, invite de wallet ni envoi ne démarre avant l'hydratation. Tout ce qui doit figurer dans le HTML initial appartient à une route Nitro.

### Configuration privée

Conservez l'URL RPC et toute clé d'API dans la configuration d'exécution **privée** sous `solanaServer`. Les utilitaires serveur n'acceptent que les options de lecture (`cluster`, `endpoint`, `commitment`), suppriment `wallet`, `payer` et `payerSecretKey` à l'exécution et renvoient un client en lecture seule sans abonnements WebSocket. Le canal `ws` de Node de Kit reste ainsi hors du bundle Nitro, et vous n'avez pas besoin de `vite.ssr.external: ["ws"]`. Ne placez jamais de secrets dans `runtimeConfig.public.solana`, qui est inclus dans le navigateur.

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

### Client serveur direct

`createServerSolanaClient()` crée un client indépendant en lecture seule lorsqu'une route a besoin d'options explicites ou de son propre cycle de vie. `useServerSolanaClient()` lit la configuration privée de la requête actuelle dans le cas courant. Les deux n'exposent que la surface HTTP `rpc` : pas de `rpcSubscriptions`, d'`airdrop`, de planner ni de capacité d'envoi, et aucun WebSocket n'est ouvert. Utilisez `client.rpc.*` et les utilitaires de lecture ci-dessous ; pour les abonnements, la signature et l'envoi, utilisez les composables du navigateur.

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Route Nitro

Ne renvoyez que les champs nécessaires à la page et convertissez les valeurs `bigint`, comme les numéros de slot et les soldes, en chaînes.

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

Récupérez ensuite le résultat pendant le SSR avec `useAsyncData()` :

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

Le résultat est stocké dans la charge utile Nuxt : l'hydratation ne le récupère pas à nouveau.

### Modèles de composables en lecture seule

Les composables Vue ne récupèrent rien et ne s'abonnent à rien pendant le rendu serveur. Utilisez leurs équivalents core dans une route Nitro, puis transmettez le résultat sérialisé via `useAsyncData()` :

Ces routes importent des helpers depuis les sous-chemins `@vue-solana/core`. Ajoutez `@vue-solana/core` comme dépendance directe (`pnpm add @vue-solana/core`) ; la structure stricte de `node_modules` de pnpm n'expose pas les paquets transitifs au code de l'application.

- `useRequest()` / `useTrackedData()` — appelez directement `client.rpc.*` dans la route.
- `useTokenPortfolio()` — `getTokenPortfolio(client, owner)` depuis `@vue-solana/core/token-portfolio`.
- `useProgramAccount()` — `fetchProgramAccount(client, input)` depuis `@vue-solana/core/program-client` avec une lecture unique ; ne vous abonnez pas pendant le SSR.
- `useComputeBudget()` — `resolveFeePolicy(message, policy, { client })` depuis `@vue-solana/core/fee-policy` ; il estime, mais ne signe ni n'envoie.
- `useTransactionDiagnostics()` — `buildDiagnosticReport({ ... })` depuis `@vue-solana/core/diagnostics` ; il joint les données déjà récupérées.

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

### Règles du cycle de vie SSR

Appeler les composables pendant le SSR est sûr ; l'état reste inactif/désactivé jusqu'à l'hydratation.
`useProgramInstruction()` ne nécessite que `sendTransaction` à la configuration. La vérification de `payer` et le `send()` réel sont côté client ; n'appelez pas `send()` pendant le SSR.
Démarrez les abonnements après l'hydratation. Si des données de flux doivent alimenter le HTML, effectuez plutôt une lecture unique dans la route Nitro.
La détection, la signature et les invites de wallet restent dans les composants client. Ne déplacez jamais `wallet`, `payer` ou `payerSecretKey` dans la configuration publique.

## Helpers d'endpoint

Utilisez `@vue-solana/core/clusters` lorsque vous avez besoin des valeurs d'endpoint intégrées sans créer de client.

```ts
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
} from "@vue-solana/core/clusters";

const endpoint = getClusterEndpoint(DEFAULT_CLUSTER);
const wsEndpoint = getClusterWebSocketEndpoint("devnet");
```

## Notes de production

- Préférez un provider RPC dédié pour le trafic de production.
- Évitez les scans larges ou fréquents sur les endpoints RPC publics.
- Utilisez les abonnements WebSocket à bon escient ; nettoyez-les toujours lorsque vous n'en avez plus besoin.
- Traitez les réponses RPC comme des entrées non fiables et gérez les données manquantes, obsolètes ou en échec.
