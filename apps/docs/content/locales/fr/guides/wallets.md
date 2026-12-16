---
title: "Wallets"
description: Découvrez les wallets, sélectionnez un wallet actif, connectez, déconnectez et vérifiez les capacités.
ogSection: Guides
surroundOrder: 8
---

Vue Solana expose les wallets d'extension de navigateur, les wallets Android Mobile Wallet Adapter et les liens de wallets de navigateur iOS pris en charge à travers un seul flux de wallet.

Utilisez `useWallets()` pour découvrir et sélectionner un wallet. Utilisez `useWallet()` pour connecter, déconnecter, lire la clé publique active et vérifier les capacités du wallet.

La prise en charge actuelle des wallets repose sur ces bibliothèques :

- Wallets d'extension de navigateur : `@wallet-standard/app`, `@wallet-standard/base`, `@wallet-standard/features` et `@solana/wallet-standard-features`.
- Wallets natives mobiles Android : `@solana-mobile/wallet-standard-mobile`, qui enregistre Solana Mobile Wallet Adapter comme wallet Wallet Standard sur les runtimes Android Chrome mobile web et PWA pris en charge.
- Wallets de navigateur iOS : liens universels propres à chaque wallet pour Phantom, Solflare et Backpack.
- Primitives Solana et helpers de transaction : les types et constructeurs de messages de `@solana/kit`, réexportés intégralement via `@vue-solana/vue/kit`, `@vue-solana/nuxt/kit` et `@vue-solana/core/kit`.

## Sources de wallets

Les sources de wallets actuelles sont :

- Les wallets d'extension de navigateur via Solana Wallet Standard.
- Android Mobile Wallet Adapter via l'enregistrement Wallet Standard sur les clients Android Chrome pris en charge.
- Les liens de wallets de navigateur iOS pour les wallets pris en charge comme Phantom, Solflare et Backpack.

Toutes les sources apparaissent dans la même liste de wallets découverts. Les applications ne doivent pas construire de flux publics séparés pour les wallets de navigateur, Android et iOS, sauf si elles ont besoin de textes d'interface spécifiques à une plateforme.

## Matrice de prise en charge

| Chemin de wallet                         | Statut                                          | Comment il apparaît                                     | Notes                                                                          |
| ---------------------------------------- | ----------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Wallets d'extension de navigateur        | Pris en charge                                  | `platform: "browser"`, `source: "wallet-standard"`      | Utilise l'enregistrement Solana Wallet Standard.                               |
| Wallets natives mobiles Android          | Pris en charge sur Android Chrome et PWA Chrome | `platform: "mobile"`, `source: "mobile-wallet-adapter"` | Enregistré via `@solana-mobile/wallet-standard-mobile`.                        |
| Wallets de navigateur iOS                | Pris en charge pour les liens configurés        | `platform: "mobile"`, `source: "deep-link"`             | Phantom, Solflare et Backpack sont exposés via des liens universels.           |
| Objets wallet manuels/personnalisés      | Pris en charge                                  | Wallet fourni par l'application                         | Doit implémenter l'interface `SolanaWallet`.                                   |
| Wallets d'applications natives de bureau | Pas encore pris en charge                       | Non exposé par défaut                                   | Des métadonnées `protocol-link` réservées existent pour de futurs adaptateurs. |

Ce qui fonctionne aujourd'hui :

- Découvrir des wallets de toutes les sources prises en charge dans une seule liste `wallets`.
- Sélectionner un wallet actif sans le connecter immédiatement.
- Conserver les métadonnées d'identité du wallet sélectionné pour des flux de reconnexion facultatifs.
- Connecter, déconnecter, signer des messages, signer des transactions et signer/envoyer des transactions lorsque le wallet sélectionné prend en charge ces capacités.
- Déconnecter tous les autres wallets découverts lorsqu'un wallet se connecte, afin qu'un seul wallet reste autorisé.
- Afficher une interface pour les capacités non prises en charge à partir de `canSignMessage`, `canSignTransaction`, `canSignAllTransactions` et `canSignAndSendTransaction`.

Ce qui n'est pas encore inclus :

- Une fenêtre modale de wallet ou un package d'interface intégré.
- Des adaptateurs protocol-link pour les wallets d'applications natives de bureau.
- Des invites de wallet côté serveur.
- La gestion des clés privées ou des phrases de récupération.

## Flux de wallet en Vue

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

Sélectionner un wallet ne le connecte pas. Le wallet reste déconnecté jusqu'à ce que `connect()` se résolve avec succès.

Connecter un wallet déconnecte également tous les autres wallets découverts. Un seul wallet reste autorisé pour l'application à la fois, ce qui compte car une extension autorisée plus tôt par l'utilisateur peut continuer à répondre aux demandes de signature — c'est la cause habituelle du mauvais wallet qui demande une confirmation de `signMessage`.

## Flux de wallet en Nuxt

Nuxt auto-importe le même flux de wallet avec `useSolanaWallets()` et `useSolanaWallet()`.

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>
```

Déclenchez les opérations de wallet côté client à partir d'actions utilisateur. Les invites de wallet ne doivent pas s'exécuter pendant le SSR.

## Vérification des capacités

Les wallets peuvent prendre en charge des fonctionnalités différentes. Vérifiez les capacités avant d'afficher les actions.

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

Pour du code indépendant du framework, utilisez les assertions de wallet de `@vue-solana/core/wallet`.

```ts
import { assertWalletCanSign, assertWalletConnected } from "@vue-solana/core/wallet";

assertWalletConnected(wallet);
console.log(wallet.publicKey);

assertWalletCanSign(wallet);
const signed = await wallet.signTransaction(transaction);
```

Les wallets iOS par deep link (liens universels Phantom, Solflare et Backpack) n'exposent pas `signMessage`. Pour ces wallets, `canSignMessage` vaut `false` ; affichez un état indisponible ou désactivé avec une courte explication au lieu d'un bouton générique de signature de message.

## Connexion automatique

`autoConnect` reconnecte uniquement une identité de wallet que l'utilisateur a sélectionnée auparavant et qui est à nouveau découverte sur le client.

Un wallet que l'utilisateur a laissé connecté est restauré après un rechargement de la page, même lorsque `autoConnect` est désactivé. La restauration est une connexion silencieuse (`connect({ silent: true })`) : un wallet qui respecte l'option `silent` du Wallet Standard ne fait que signaler une autorisation déjà accordée, sans afficher de demande ni lancer d'application de wallet. `silent` est une indication, pas une garantie : un wallet qui l'ignore peut afficher sa demande de connexion au chargement de la page. Si le wallet n'autorise plus le site, il reste déconnecté. Un appel explicite à `disconnect()` oublie la session.

Vue Solana stocke uniquement les métadonnées d'identité du wallet sous `localStorage["vue-solana:selected-wallet"]` : `name`, `platform`/`source` lorsqu'ils sont disponibles, ainsi que `connected: true` tant que le wallet est connecté. Il ne stocke jamais de clés privées, de données de session ni de données de transaction.

Appelez `selectWallet(null)` lorsque les utilisateurs effacent explicitement la sélection de wallet. Appelez `setWallet(customWallet)` depuis `useWallet()` uniquement lorsque votre application possède un objet wallet personnalisé ; l'interface normale de l'application doit sélectionner via `useWallets()`.

Si le stockage local n'est pas disponible, la sélection de wallet fonctionne toujours pour la session de page en cours, mais la restauration persistée peut échouer avec une erreur normalisée `STORAGE_FAILURE`.

### Réessayer après une découverte tardive du wallet

Les extensions de navigateur injectent leur fournisseur Wallet Standard à des moments différents, et un wallet verrouillé peut refuser la restauration silencieuse même après avoir été découvert. Vue Solana effectue une seule tentative de connexion automatique au démarrage de l'application ; si elle a lieu avant que l'extension ne réponde, elle est consommée et le wallet reste déconnecté jusqu'à ce qu'une action le retente.

`useWallet()` expose `retryAutoConnect()` pour cette course. Il ne retente qu'une session que la tentative de démarrage aurait restaurée : un wallet que l'utilisateur a laissé connecté ou, avec `autoConnect`, un wallet précédemment sélectionné. Il utilise toujours la sémantique de `connect({ silent: true })` et n'ajoute donc aucune demande supplémentaire.

```vue
<script setup lang="ts">
import { watch } from "vue";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets } = useWallets();
const { retryAutoConnect } = useWallet();

// La liste s'agrandit lorsqu'une extension de navigateur termine son injection.
watch(wallets, () => {
  void retryAutoConnect();
});
</script>
```

Nuxt expose la même action via `useSolanaWallet()`. Les appels répétés sont sûrs : les appels simultanés partagent une tentative, et la fonction résout `false` lorsqu'il n'y a rien à restaurer. Une fois que l'utilisateur s'est déconnecté, qu'une restauration silencieuse est rejetée avec `USER_REJECTED` ou que le wallet signale l'absence d'autorisation préalable, elle s'arrête pour le reste de la session de la page ; sélectionner à nouveau un wallet la réactive. Elle ne rejette jamais et n'écrit jamais d'erreur normalisée dans la ref `error` partagée, elle est donc sûre dans les watchers, les minuteurs et les boucles de nouvelle tentative.

### Retour iOS et restauration silencieuse

Pour les wallets iOS à lien profond, `connect({ silent: true })` ne fait que restaurer : il consomme les paramètres de callback déjà présents dans l'URL courante, puis signale la session stockée dans le stockage partagé. Il ne lance jamais de lien de wallet. Sans callback ni session stockée, il se résout avec le wallet toujours déconnecté ; une nouvelle autorisation de wallet démarre via une action visible qui appelle `connect()` sans `silent`.

Le plugin Vue consomme les paramètres de callback pendant le démarrage et reconstruit la découverte après le stockage de la session, afin que l'onglet de retour affiche le compte restauré. Lorsque le wallet répond dans un autre onglet, cet onglet stocke la session et l'onglet qui a lancé le lien se résout via l'événement `storage` (`waitForIosWalletSession()` dans core) ; sa propre URL ne contient aucun paramètre de callback. Si votre application gère elle-même le callback avec `iosWallet: { autoHandleCallback: false }`, consommez-le tôt et appelez ensuite `refreshWallets()` pour afficher le compte restauré. Un `disconnect()` explicite, ou une restauration silencieuse rejetée avec `USER_REJECTED`, bloque les restaurations silencieuses jusqu'à la nouvelle sélection du wallet.

## Signature de messages pour l'authentification

La signature de messages prouve le contrôle du wallet pour une authentification off-chain. Elle n'autorise pas une transaction on-chain. Utilisez un texte de challenge clair et vérifiez-le sur votre backend.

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

Gardez les nonces à usage unique et de courte durée. N'utilisez pas les messages d'erreur bruts du wallet ou du RPC comme erreurs d'authentification affichées à l'utilisateur.

## Wallets mobiles

L'enregistrement d'Android Mobile Wallet Adapter est activé par défaut dans le plugin Vue et le module Nuxt sur les clients Android Chrome pris en charge.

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

Passez `mobileWallet: false` pour désactiver l'enregistrement d'Android Mobile Wallet Adapter.

Les liens de wallets iOS sont activés par défaut sur les navigateurs iOS. Passez les options `iosWallet` pour personnaliser l'identité de l'application, l'URL de redirection, les chains, le cluster ou le stockage. Passez `iosWallet: false` pour désactiver la découverte des liens de wallets iOS.

Une requête deep link en attente et la session de wallet qui la suit sont écrites dans `localStorage` sous `vue-solana:ios-wallet:*`, car iOS peut livrer la réponse du wallet à un onglet ou un contexte de navigation différent de celui qui a ouvert le lien, et `sessionStorage` est propre à chaque onglet. La session contient une paire de clés de chiffrement dapp éphémère et le jeton de session émis par le wallet, jamais de clé privée. Les autres onglets voient l'écriture via l'événement `storage` et relancent la découverte, si bien qu'une connexion terminée dans un onglet de retour apparaît aussi dans l'onglet qui a ouvert le lien. Passez `storage: "session"` pour conserver cet état dans `sessionStorage` ; le callback doit alors arriver dans le même onglet. Si le callback arrive dans un autre onglet et que le wallet refuse ou annule, l'onglet à l'origine du lancement rejette avec la même `SolanaError` ; si aucun callback n'arrive jamais, il rejette avec `REDIRECT_TIMEOUT` après dix minutes. Un second lancement pour le même wallet remplace la requête précédente et fait échouer ce lancement précédent avec `WALLET_FAILURE`. Les requêtes en attente et les enregistrements d'échec du handoff expirent au bout de dix minutes et sont nettoyés à l'écriture puis au démarrage suivant.

Notes Android :

- L'enregistrement Android MWA est uniquement côté client et ne fait rien pendant le SSR.
- Il est censé fonctionner uniquement dans les navigateurs Android servis via un contexte sécurisé et prenant en charge le bridge mobile wallet adapter.
- Le passage de relais au wallet peut faire quitter le navigateur puis revenir à l'application ; conservez l'état de l'interface pour que les utilisateurs puissent voir la signature soumise après la redirection.
- Vue Solana adapte les wallets MWA vers la même interface `SolanaWallet` que les wallets d'extension.
- Le package mobile wallet gère l'interface de repli pour wallet non installé via son gestionnaire wallet-not-found par défaut.
- Les navigateurs peuvent afficher une invite Local Network Access unique avant que MWA puisse se connecter à une application wallet installée.
- L'identité d'application MWA par défaut est nommée d'après `<meta name="application-name">`, puis `og:site_name`, puis l'hôte, jamais d'après le titre de la page : les wallets lient l'autorisation à l'identité, elle doit donc rester identique sur chaque page et dans chaque langue. Définissez `mobileWallet.appIdentity` pour la fixer explicitement.
- Phantom sur Chrome Android rejette l'autorisation MWA enregistrée à chaque demande de signature, même juste après la connexion. Vue Solana demande alors une nouvelle autorisation pendant la même visite du wallet : Phantom affiche donc un écran d'approbation de l'application avant chaque demande de message ou de transaction. C'est le comportement attendu ; les wallets qui acceptent l'autorisation enregistrée passent directement à la demande.
- Signer et envoyer via MWA sur Android fait signer le wallet puis soumet la transaction par le RPC de votre application, pas par celui du wallet. Phantom ne répond jamais à la requête de signature et d'envoi de MWA, c'est pourquoi la demande de paiement n'apparaissait pas. Les options d'envoi comme `skipPreflight` s'appliquent à votre RPC.
- Pour l'envoi de transactions Android MWA, Vue Solana demande au wallet mobile de signer, puis soumet la transaction signée via la connexion RPC de l'application lorsque le wallet prend en charge `signTransaction`. Cela garde la signature retournée sous le contrôle de l'application et évite un cas limite du passage de relais mobile où le wallet envoie correctement mais la page du navigateur ne reçoit pas la réponse du wallet adapter.

Notes iOS :

| Capacité                          | Comportement actuel                                                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Découverte                        | Les entrées Phantom, Solflare et Backpack peuvent apparaître sur les navigateurs iOS.                                             |
| Connexion                         | Utilise des liens universels propres à chaque wallet et des callbacks de redirection.                                             |
| Gestion de session                | Les applications doivent traiter l'état du callback avant de supposer qu'un wallet est connecté après redirection.                |
| Stockage                          | Les requêtes en attente et les sessions utilisent `localStorage` par défaut ; `storage: "session"` bascule vers `sessionStorage`. |
| Signature de message              | Non exposée par les wallets iOS par deep link ; `canSignMessage` vaut `false`.                                                    |
| Transactions                      | La capacité dépend du lien de wallet et des données de session retournées.                                                        |
| Applications natives Safari macOS | Non implémenté.                                                                                                                   |

Si vous utilisez directement les helpers core iOS, appelez `handleSolanaIosWalletCallback()` tôt au démarrage du client afin que les données de redirection soient validées et déchiffrées avant que l'application ne lise l'état du wallet.

Pour une route de callback personnalisée, inspectez l'URL avec les helpers exportés au lieu de coder en dur les noms de paramètres :

```ts
import {
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
} from "@vue-solana/core/ios-wallet";

const url = new URL(window.location.href);

if (hasIosWalletCallbackParams(url)) {
  // Ne lisez que les paramètres dont votre application a besoin avant de consommer le callback.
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

`IOS_WALLET_REQUEST_ID_PARAM` (`vue_solana_ios_request_id`) est aussi reconnu par `hasIosWalletCallbackParams()` et supprimé par le handler. C'est un identifiant interne de corrélation pour les requêtes en attente, donc la plupart des applications devraient l'ignorer.

Par défaut, Vue Solana gère cela pendant le bootstrap du plugin. Le module Nuxt enregistre le plugin client avec `order: -10`, mais le plugin Vue planifie le travail de bootstrap dans un `setTimeout(...)` ; pendant ce rafraîchissement, il vérifie `hasIosWalletCallbackParams()`, charge le handler de callback iOS en lazy et appelle `handleSolanaIosWalletCallback({ clearUrl: true, storage })`.

Si votre application doit lire les paramètres bruts de callback avant que Vue Solana ne les efface, désactivez la gestion automatique :

```ts
import { createSolanaPlugin } from "@vue-solana/vue";

createSolanaPlugin({
  cluster: "devnet",
  iosWallet: { autoHandleCallback: false },
});
```

Avec `autoHandleCallback: false`, Vue Solana n'inspecte ni n'efface les paramètres de callback et n'importe pas le handler de callback. La découverte normale des wallets continue de fonctionner. Après la lecture de l'URL par votre application, appelez vous-même `handleSolanaIosWalletCallback({ clearUrl: true, storage })` (utilisez le même mode `storage` que dans la configuration du plugin). Dans Nuxt, vous pouvez aussi définir `solana.clientPlugin: false` lorsque l'application a besoin d'un contrôle manuel complet sur l'installation du plugin.

## Interface de wallet manuelle

Les intégrations de wallet personnalisées peuvent fournir un objet `SolanaWallet` directement via le plugin Vue ou `setWallet()`.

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

Les objets wallet manuels ne doivent jamais exposer de clés privées à Vue Solana. Gardez la garde des clés à l'intérieur du provider de wallet.

## Helpers core directs

N'utilisez les helpers core directs que lorsque vous construisez votre propre couche d'intégration de wallets.

```ts
import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
import { getRegisteredSolanaWallets } from "@vue-solana/core/wallet-standard";

registerSolanaMobileWallet();

const wallets = getRegisteredSolanaWallets();
```

Si vous utilisez directement les helpers core iOS, appelez `handleSolanaIosWalletCallback()` avant de vous fier à une connexion de wallet iOS retournée après redirection.

## Notes de sécurité

- Ne demandez jamais de clés privées aux utilisateurs.
- Les requêtes et sessions de wallet iOS contiennent des identifiants (une paire de clés de chiffrement éphémère et un jeton de session émis par le wallet) : traitez les clés de stockage `vue-solana:ios-wallet:*` comme des secrets, ne les copiez jamais dans des logs, des URL ou des requêtes serveur, et appelez `disconnect()` pour les effacer. `storage: "session"` limite leur durée de vie à un seul onglet.
- Considérez les noms, icônes et métadonnées des wallets comme des données d'affichage non fiables.
- Demandez une action explicite de l'utilisateur avant de signer des messages ou des transactions.
- Affichez une interface désactivée ou explicative pour les capacités non prises en charge au lieu de tenter des appels de wallet à l'aveugle.
- Gardez devnet comme valeur par défaut pour les exemples et les tutoriels ; utilisez `mainnet` uniquement lorsque de vrais fonds sont visés.

Références officielles :

- <a href="https://github.com/wallet-standard/wallet-standard" target="_blank" rel="noopener noreferrer">Wallet Standard</a>
- <a href="https://github.com/anza-xyz/wallet-adapter/tree/master/packages/wallets/wallet-standard" target="_blank" rel="noopener noreferrer">Solana Wallet Standard</a>
- [Documentation Solana](https://solana.com/docs)

## Recettes d’interface

Vue Solana documente des modèles d’interface copiables au lieu de fournir une bibliothèque de composants. Commencez par le [guide des wallets](/fr/guides/wallets) et le [guide des transactions](/fr/guides/transactions). Les recettes actuelles sont :

- Bouton de connexion : l’action de connexion dans le guide des wallets, désactivée tant qu’aucun wallet n’est sélectionné, pendant la connexion et une fois connecté.
- Liste des wallets : les résultats de découverte de `useWallets()` dans le guide des wallets.
- Pastille de compte : le `publicKey` connecté de `useWallet()` dans le guide des wallets.
- Badge d’état de transaction : `status`, `signature` et `confirmation` de `useSignAndSendTransaction()` dans le guide des transactions.
- Liste d’activité en lecture seule : `items`, `hasMore` et `loadMore()` de `useTransactionHistory()` dans le guide des transactions.

Copiez et adaptez ces extraits dans vos propres composants. Pour demander une nouvelle recette ou étendre une recette existante, ouvrez une [demande de recette d’interface](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Cherchez d’abord dans les issues existants ; les demandes répétées servent à décider si un plan d’interface distinct est nécessaire.
