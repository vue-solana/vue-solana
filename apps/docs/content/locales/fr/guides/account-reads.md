---
title: "Lecture de comptes"
description: Lisez les soldes, les données de compte, les comptes de programme et le statut de signature en toute sécurité depuis Vue ou Nuxt.
ogSection: Guides
surroundOrder: 9
---

Vue Solana inclut des composables pour les chemins de lecture Solana courants : soldes, informations de compte, comptes de programme et statut de signature.

Utilisez ce guide lorsque votre app doit lire l'état de la chaîne sans signer de transaction.

## Analyser les adresses

Le code indépendant du framework peut normaliser une adresse Solana avec `parseAddress()`.

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()` accepte un `Address`, une chaîne d'adresse, un objet de type ref, un getter, `null` ou `undefined`. Les chaînes d'adresse invalides lèvent `INVALID_ADDRESS`.

## Lire le solde en Vue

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

## Lire les informations de compte

Utilisez `useAccountInfo()` pour un seul compte.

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

Le composable renvoie des données de compte normalisées (`executable`, `lamports`, `owner`, `space` et les octets `data` décodés) et efface l'état obsolète lorsque l'adresse devient `null` ou invalide. Appelez `refresh()` pour relire le compte à la demande.

Passez `subscribe: true` pour garder le compte à jour via `accountNotifications`. Le mode en direct est optionnel (`false` par défaut), nécessite un client avec abonnements RPC (`wsEndpoint`) et s’arrête automatiquement à la destruction du scope du composant. `refresh()` rejette toujours en cas d’erreur et renvoie `null` pour une adresse vide/invalide.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## Lire les comptes de programme

Utilisez `useProgramAccounts()` pour les comptes détenus par l'identifiant d'un programme.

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

> Avertissement : les scans de comptes de programme peuvent être coûteux. Utilisez des filtres étroits, `dataSlice`, des filtres `tokenAccountState`/memcmp/data-size et `sortResults: false` lorsque l'ordre n'a pas d'importance. Pour les lectures de production, ajoutez la mise en cache, la pagination, l'indexation ou une infrastructure RPC dédiée.

## Clients de programme générés

Les clients générés Kit/Codama savent déjà encoder et décoder leurs comptes, événements et instructions. Vue Solana accepte ces codecs directement : `ProgramCodec` ne requiert qu'une méthode `decode(bytes)`, aucun analyseur d'IDL, génération de code ou registre de programmes n'est nécessaire.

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

`ProgramAccountSnapshot` contient `address`, `data`, `slot`, `exists` et, lorsqu'ils sont disponibles, `owner` et `lamports`. Une adresse ou un codec invalide produit `INVALID_INPUT`, un client sans la méthode RPC requise produit `MISSING_CLIENT_CAPABILITY`, et les erreurs de transport ou de décodage produisent `RPC_FAILURE`. Les lectures et les abonnements acceptent `commitment` et `abortSignal`.

Dans Vue ou Nuxt, les composables ajoutent des entrées réactives, remplacent les travaux périmés et ferment les abonnements :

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

`useProgramAccount()` expose `data`, `status`, `error` et `refresh()` ; définissez `subscribe: false` pour une lecture unique. `useProgramEvents()` conserve les lots d'événements les plus récents et ferme le flux quand son entrée change. `useProgramInstruction()` n'envoie rien avant l'appel à `send()`, indique `pending` puis `confirmed`, et `refresh()` lit le statut de confirmation de la dernière signature. Un `refresh()` en échec passe à `error` ; un `refresh()` réussi ensuite l'efface. Les alias Nuxt sont `useSolanaProgramAccount()`, `useSolanaProgramEvents()` et `useSolanaProgramInstruction()`.

## Portefeuille de tokens

`useTokenPortfolio()` agrège les comptes de tokens SPL classiques d'un propriétaire, résout les décimales du mint lorsque le compte du mint est disponible et expose `items`, `byMint`, `totals`, `loading`, `error` et `refresh()`. Il relit les données quand le propriétaire change et invalide le résultat lors des notifications de slot lorsque le client les prend en charge.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

La liste des comptes provient des appels RPC à `getTokenAccountsByOwner`, et non d'un index. Les prix et les métadonnées des tokens relèvent de l'application. Passez `{ includeToken2022: true }` pour utiliser à la place la lecture distincte de Token-2022.

`portfolio` expose le résultat complet, y compris `unresolvedMints`. `items`, `byMint` et `totals` proviennent uniquement de la dernière lecture réussie : un rafraîchissement en échec ou un propriétaire modifié les vide au lieu d'afficher des montants périmés à côté d'un nouvel `error`. `commitment`, `invalidateOnSlot` et `includeToken2022` acceptent des refs ou des getters ; leur modification relance la lecture. Comme `refresh()` vient de `useRequest`, il se résout avec `undefined` en cas d'échec au lieu de rejeter ; affichez `error` dans l'interface.

Lorsque l'invalidation par slot est active, `slotStatus` et `slotError` indiquent l'état de l'abonnement. Les notifications de slot reçues pendant une lecture en cours sont regroupées en une seule lecture suivante. Un propriétaire `null` désactive la lecture et l'abonnement aux slots.

## Lire le statut de signature

Utilisez `useSignatureStatus()` pour suivre une signature de transaction connue.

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

Utilisez le polling pour une interface de progression de courte durée. Évitez le polling indéfini depuis des pages à fort trafic.

## Auto-imports Nuxt

Nuxt expose les mêmes helpers de lecture sous forme de composables auto-importés :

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

Les composables Nuxt peuvent être appelés pendant le SSR et renvoient un état inerte jusqu'à ce que l'hydratation fournisse le vrai contexte client. Déclenchez les rafraîchissements réseau depuis des hooks de cycle de vie client ou des actions utilisateur lorsque les données dépendent d'un contexte navigateur uniquement.

## Entrées nulles et invalides

Les composables de lecture effacent leur état sans appeler le RPC lorsque l'adresse, l'identifiant de programme ou la signature vaut `null`.

Les chaînes d'adresse invalides effacent les données obsolètes, définissent `error` et n'appellent pas la méthode RPC. Branchez-vous sur `error.value.code` pour les messages destinés aux utilisateurs ; une adresse non analysable signale `INVALID_ADDRESS`.

## Sémantique de rafraîchissement et d'erreur

`useBalance`, `useAccountInfo`, `useProgramAccounts`, `useTokenAccounts` et `useTokenBalance` partagent une même machine à états, donc ils se comportent de la même façon dans trois cas faciles à manquer.

**`refresh()` rejette ; il ne résout pas en cas d'échec.** Il résout avec la nouvelle valeur en cas de succès, avec `null` lorsqu'une entrée est vide, et rejette avec un `SolanaError` normalisé sinon. Un simple `@click="refresh"` convient car Vue absorbe le rejet, mais le code écrit à la main doit le gérer :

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

`useRequest()` fait exception : son `refresh()` résout avec le résultat de la tentative au lieu de rejeter.

**Les données reviennent à leur valeur vide lorsqu'une lecture échoue.** Un solde précédemment chargé ne reste pas à l'écran à côté d'une nouvelle erreur — il se lit comme une donnée actuelle alors qu'il ne l'est pas. Branchez-vous sur `error` pour décider quoi afficher :

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">Loading…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**Résultats en lecture seule dans `useTokenBalance`.** Ses `balance` et `decimals` sont des refs calculés dérivés d'une seule lecture. Lisez-les ; leur affecter une valeur n'a aucun effet.

## Liste de contrôle des coûts RPC

- Préférez les lectures directes d'un seul compte lorsque c'est possible.
- Utilisez des filtres pour les scans de comptes de programme.
- Utilisez `dataSlice` lorsque vous n'avez besoin que d'une partie des données de compte.
- Évitez les scans larges depuis les pages d'accueil ou à chaque navigation de route.
- Évitez les intervalles de polling agressifs sur les endpoints RPC publics.
- Mettez en cache ou indexez les données que de nombreux utilisateurs demanderont de façon répétée.
