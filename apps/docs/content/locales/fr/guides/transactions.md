---
title: "Transactions"
description: Signez, envoyez, confirmez et gérez l'état des transactions avec Vue Solana.
ogSection: Guides
surroundOrder: 10
---

Vue Solana fournit des helpers tenant compte du wallet pour soumettre des transactions, ainsi que des composables pour un état de transaction réactif.

Ce guide couvre la frontière de Vue Solana : vérification des capacités du wallet, signature, envoi, confirmation et erreurs. Construisez les messages de transaction avec les helpers Kit réexportés depuis `@vue-solana/vue/kit` (`@vue-solana/nuxt/kit` dans une application Nuxt) et les helpers d'instruction du client de votre programme. Vous n'avez jamais besoin d'installer `@solana/kit` vous-même.

## Helper d'envoi core

Utilisez `signAndSendTransaction()` de `@vue-solana/core/transaction` lorsque vous disposez déjà d'un client Kit, d'un wallet et des octets bruts de transaction au format wire.

```ts
import { signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction, {
  skipPreflight: false,
});
```

Le helper renvoie la chaîne de signature RPC.

Pour les wallets Android Mobile Wallet Adapter, Vue Solana privilégie `signTransaction` suivi d'une soumission RPC côté application via `client.rpc.sendTransaction(...).send()` lorsque c'est disponible, afin que l'application maîtrise la soumission et puisse renvoyer de manière fiable la signature RPC après le passage de relais au wallet.

## Simuler une transaction

Utilisez `simulateTransaction()` de `@vue-solana/core/transaction` pour prévisualiser une transaction brute au format wire avant de la soumettre. Le helper renvoie `err`, `logs`, `fee`, les changements de solde en lamports et de tokens, les adresses chargées, les données de retour et les unités consommées, sous forme normalisée. Un `err` non nul est une simulation échouée renvoyée comme donnée ; seules une entrée invalide ou une erreur RPC/de transport provoquent un rejet. La simulation ne soumet jamais la transaction et ne garantit pas son inclusion future.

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

`useSimulateTransaction()` expose le même résultat dans `data`, avec les valeurs de `status` `idle`, `simulating`, `simulated` et `error`. Il suit le motif partagé d'état d'action et ne nécessite pas de `payer`. Dans Nuxt, appelez `useSolanaSimulateTransaction()` sans import.

## Politique des frais et du budget de calcul

Utilisez `resolveFeePolicy()` de `@vue-solana/core/fee-policy` pour choisir une limite d'unités de calcul et un prix à partir d'un message de transaction Kit. La fonction renvoie un nouveau message avec les instructions de budget de calcul appliquées et un rapport qui explique ce budget. Transmettez un résultat de simulation si vous en avez déjà un ; sinon, la fonction peut utiliser le `rpc.simulateTransaction` d'un client pour obtenir une estimation des limites de ressources de Kit.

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

Les modes prédéfinis sont `economy`, `standard` et `priority`. `computeUnitBufferPercent` ajoute une marge au-dessus des unités observées, `maxMicroLamportsPerComputeUnit` plafonne le prix par unité de calcul et `maxLamports` plafonne les frais totaux estimés en réduisant les frais de priorité. Ces plafonds locaux sont appliqués par cette fonction ; ils ne constituent pas une garantie du réseau. Des frais de base supérieurs à `maxLamports` ne peuvent pas être supprimés par un plafond, et les champs `capped` et `cappedBy` du rapport expliquent ce qui a été appliqué. Toutes les valeurs de frais et d'unités sont des estimations, et non des promesses au moment de l'envoi.

`useComputeBudget()` expose `budget`, `message`, `status`, `error`, `loading`, `apply()`, `refresh()` et `reset()`. La fonction remplace le travail en cours lorsque les sources réactives changent ou lorsque la portée est détruite. Dans Nuxt, appelez `useSolanaComputeBudget()` sans import. Aucune des deux couches ne signe ni n'envoie le message.

## Politique d'envoi

Utilise `resolveSendPolicy()` depuis `@vue-solana/core/fee-policy` quand un message est prêt à être envoyé et que tu as besoin d'une décision indicative : appliquer la politique de frais, signaler la fraîcheur du blockhash et enregistrer le niveau de confirmation que ton application doit attendre. La fonction renvoie un nouveau message, le budget de frais (ou `null` si `fee` est ignoré), l'état de durée de vie, l'intention de confirmation et des notes.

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

`lifetime.status` vaut `fresh`, `stale` ou `unknown`. Passe `currentBlockHeight` pour vérifier la fraîcheur ; sans cette valeur, l'état est `unknown`. Définis `fee: null` pour ignorer l'ajustement des frais tout en conservant les indications de durée de vie et de confirmation. La fonction ne signe, n'envoie, ne renvoie ni n'interroge jamais la confirmation. L'exécuteur de Kit peut remplacer le blockhash pendant l'envoi, et `confirmation` est une indication pour `useTransactionConfirmation()`, pas une promesse d'envoi.

`useSendPolicy()` expose `message`, `budget`, `lifetime`, `confirmation`, `notes`, `status`, `error`, `loading`, `apply()`, `refresh()` et `reset()`. Elle remplace le travail en cours quand les sources réactives changent ou quand le scope est détruit et reste inerte en SSR. Dans Nuxt, appelle `useSolanaSendPolicy()` sans import.

## Historique des transactions

Utilisez `getTransactionHistory()` de `@vue-solana/core/transaction-history` pour lister ce qui s'est passé pour une adresse sans récupérer les transactions analysées. Chaque élément contient les métadonnées de signature : `signature`, `slot`, `blockTime` facultatif, `err`, `memo` facultatif et `confirmationStatus` facultatif. Un `err` non nul est une transaction échouée renvoyée comme donnée. Une page complète définit `hasMore` et expose `nextBefore` ; transmettez-le comme `before` pour charger les transactions plus anciennes.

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

`useTransactionHistory()` surveille une adresse ref ou getter, remplace les requêtes obsolètes et annule les requêtes en cours à la fin du scope. Ses valeurs `status` sont `idle`, `loading`, `loaded` et `error`. Dans Nuxt, appelez `useSolanaTransactionHistory()` sans import.

## Confirmer une signature

Utilisez `confirmTransactionSignature()` lorsque vous devez attendre qu'une signature soumise atteigne un niveau de commitment.

```ts
import { confirmTransactionSignature } from "@vue-solana/core/transaction";

const confirmation = await confirmTransactionSignature(client, signature, {
  commitment: "confirmed",
  timeoutMs: 60_000,
});

console.log(confirmation.signature, confirmation.commitment);
```

La confirmation utilise par défaut le commitment `confirmed` et un délai d'expiration de 60 secondes. Elle interroge périodiquement `client.rpc.getSignatureStatuses([signature]).send()`, la transaction doit donc déjà avoir été soumise.

Pour les clients navigateur disposant de subscriptions WebSocket, activez la confirmation en direct avec `useTransactionConfirmation({ subscribe: true })` ou `confirmTransactionSignatureLive()` depuis `@vue-solana/core/transaction-confirmation-live`. Elle écoute `rpcSubscriptions.signatureNotifications()` et la fait concourir avec une vérification initiale de `getSignatureStatuses()` au lieu d'interroger périodiquement ; le composable interrompt les attentes en cours à la destruction du scope du composant :

```ts
const confirmation = useTransactionConfirmation({ subscribe: true, commitment: "confirmed" });

await confirmation.confirm(signature);
```

La confirmation en direct nécessite `rpcSubscriptions.signatureNotifications` sur le client. Les clients SSR en lecture seule échouent immédiatement avec `MISSING_CLIENT_CAPABILITY` et une indication pour définir `subscribe: false` afin d'utiliser l'interrogation HTTP.

## Transactions envoyées par le client

`createSolanaClient()` compose par défaut la stack de transactions officielle de `@solana/kit-plugin-rpc` : `solanaRpc()` puis `rpcAirdrop()`. `solanaRpc()` installe lui-même le planner de transactions ainsi que les exécuteurs de signature et d'envoi de plans. L'ancien expéditeur de repli personnalisé n'est plus utilisé.

Utilisez `useSendTransaction()` ou `useSendTransactions()` lorsque le client doit planifier, signer, soumettre et confirmer sans popup de wallet. L'exécuteur officiel récupère un blockhash récent, gère les limites de ressources et la simulation preflight, signe avec les signers du client, soumet via RPC et attend le commitment `confirmed`. Le composable ne passe `status` à `sent` qu'une fois cette opération d'envoi et de confirmation terminée. Un résultat unique expose `data.context.signature` ; un résultat par lot contient l'arbre de résultats du plan.

Configurez un client core ou Vue direct avec `payer` ou `payerSecretKey` ; le chemin d'envoi par le client exige un `payer`. `payerSecretKey` est une paire de clés Ed25519 de 64 octets encodée en base64 et ne convient qu'à un développement de confiance ou à des flux côté serveur. Ne placez jamais un secret brut ou `payerSecretKey` dans la configuration runtime publique de Nuxt, et n'exposez jamais une clé de signature approvisionnée au navigateur d'un utilisateur final.

Le flux wallet est distinct : `useSignAndSendTransaction()` peut renvoyer après la soumission RPC par défaut, ou attendre un commitment choisi avec `confirm: true`. Conservez ce comportement lorsqu'un utilisateur connecté doit approuver une transaction dans son wallet.

## Construire un vrai transfert sur devnet

Cet exemple crée un petit transfert système sur devnet. Il construit un message de transaction Kit v0 et le sérialise en octets wire que Vue Solana transmet au wallet pour signature.

Les applications de navigateur qui créent ou sérialisent des transactions doivent initialiser une fois le polyfill Buffer du package Vue avant l'exécution du code de transaction :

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

`createTransferTransaction` renvoie les octets bruts de transaction au format wire (`Uint8Array`), c'est ce qu'acceptent `SolanaWallet.signTransaction` et `useSignAndSendTransaction()`.

Utilisez des SOL de devnet pendant les tests. Commencez par une valeur minuscule comme `1_000` lamports (`0.000001` SOL). N'utilisez jamais un wallet contenant de vrais fonds pour valider un tutoriel ou un flux d'exemple.

## Flux de signature et d'envoi en Vue

Utilisez `useSignAndSendTransaction()` lorsqu'un composant Vue a besoin d'un statut réactif, des erreurs et d'une confirmation facultative.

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

`status` distingue la soumission de la confirmation. Une `signature` renvoyée signifie que la transaction a été soumise au RPC. `confirmation` signifie que la signature soumise a atteint le commitment demandé. Si la confirmation expire après la soumission, continuez d'afficher la signature et vérifiez son statut avant de réessayer.

### Entrées et retours des requêtes wallet

Les flux de signature par wallet acceptent en entrée des octets wire bruts `Uint8Array` conformes au schéma de transaction Solana. Construisez-les avec les helpers Kit de `@vue-solana/vue/kit` (ou décodez-les depuis une réponse RPC base64/base58) ; les chaînes base64, les objets de transaction et les listes d'instructions ne sont pas acceptés ici.

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` prend les octets bruts du message à signer. Chaque requête d'envoi par wallet accepte également les `SendTransactionOptions` de Kit :

| Option                | Description                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `skipPreflight`       | Ignore la simulation preflight avant l'envoi.                                                                         |
| `maxRetries`          | Nombre de tentatives du nœud RPC (`bigint`).                                                                          |
| `minContextSlot`      | Slot auquel tout blockhash ou nonce de la transaction est connu comme existant ; un envoi antérieur peut être rejeté. |
| `preflightCommitment` | Commitment utilisé pour la simulation preflight.                                                                      |

Formes des valeurs de retour :

- `useSignMessage().execute(bytes)` se résout en `{ signedMessage, signature }`, tous deux des `Uint8Array`.
- `useSignTransactions().execute(transactions)` se résout en `Uint8Array[]` signés (également exposés sous `signedTransactions`) ; passez un tableau d'un seul élément pour une transaction.
- `useSignAndSendTransaction().execute(transaction)` se résout en la chaîne `signature` soumise ; avec `confirm: true`, elle remplit aussi `confirmation`.
- `useSignAndSendTransactions().execute(transactions)` se résout en un `string[]` de signatures (également exposé sous `signatures`).

Un wallet peut modifier le message ou la transaction avant de signer — par exemple pour ajouter sa propre instruction ou changer le payeur des frais — et le Wallet Standard l'autorise explicitement. Relisez le `signedMessage` renvoyé ou les octets de transaction signés au lieu de supposer qu'ils correspondent octet pour octet à votre entrée.

## Signature de message à signataires multiples

Lorsqu'un message nécessite des signatures de plusieurs sources — par exemple le wallet connecté plus un cosignataire côté serveur ou un signataire supplémentaire d'un programme — utilisez `useSignTransactionMessageWithSigners()` (`useSolanaSignTransactionMessageWithSigners()` dans Nuxt) entre la planification et l'envoi. Il ne soumet lui-même jamais de transaction.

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

La signature s'exécute en deux phases : les signataires modificateurs s'exécutent d'abord (les modificateurs non liés au wallet dans l'ordre, puis le wallet connecté via `resolveWalletTransactionSigner()` — un `TransactionModifyingSigner` Kit — en dernier si son adresse reste requise, en gardant les réécritures de `messageBytes` du wallet avec leur signature), et les signataires partiels signent ensuite en parallèle les octets finaux du message. Pour chaque adresse requise, un signataire déjà attaché est prioritaire, puis `extraSigners`, puis le wallet connecté, puis `client.payer` / `client.identity` ; en l'absence de payeur de frais, le premier signataire du client, du wallet ou du pool est utilisé. `createNoopSigner()` couvre son emplacement requis avec `null` (un emplacement sans substitut laissé non signé rejette avec `INVALID_INPUT`, et les clés supplémentaires du dictionnaire de signatures sont retirées pour que les emplacements ne se décalent jamais), de sorte que les octets partiellement signés sont prêts pour le cosignataire externe. Les signataires d'envoi uniquement sont ignorés ; un wallet sélectionné qui est déconnecté ou ne peut pas `signTransaction()` n'est consulté que si une signature requise non couverte en a besoin ; et lorsqu'aucun wallet n'est sélectionné (`wallet` vaut `null`), `extraSigners` et les signataires du client peuvent signer seuls.

Envoyez `partialWireBytes` à votre service de cosignature, décodez les octets renvoyés avec `getTransactionDecoder()`, fusionnez sa signature dans `partiallySigned.signatures`, vérifiez l'exhaustivité avec `assertIsFullySignedTransaction()` et soumettez explicitement via votre propre client RPC :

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

Un appel plus récent à `sign()` interrompt le `AbortSignal` précédent et remplace ses mises à jour d'état ; `reset()` interrompt la signature en cours et réinitialise `signedTransaction`, `status` (`"idle"`) et `error` ; la destruction du scope interrompt la signature en cours et vide `signedTransaction` sans écrire `status` ni `error` ; et `sign(message, extraSigners, { abortSignal })` annule un appel donné. Un appel annulé n'écrit jamais `error` ni le statut `"error"` et rejette toujours avec sa raison d'annulation (`signal.reason`, un `AbortError` par défaut — jamais `WALLET_FAILURE`), même si une fenêtre du wallet se termine plus tard. Les erreurs utilisent ces codes : `INVALID_INPUT` pour une entrée invalide, des `extraSigners` invalides, ni payeur de frais ni signataire de secours, un changement de compte, un signataire partiel omettant sa signature, des résultats de modificateur invalides, des échecs inattendus de signataires non liés au wallet (les erreurs de rejet utilisateur correspondent toujours à `USER_REJECTED`), ou des signataires non couverts alors qu'un autre wallet est sélectionné ; `NO_WALLET_SELECTED` pour des signatures non couvertes sans wallet sélectionné ; `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` lorsqu'une signature requise non couverte nécessite le wallet sélectionné et qu'il est déconnecté ou dépourvu de `signTransaction()` ; et `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` depuis le pont du wallet.

## Liens vers l'Explorer

Les liens vers l'Explorer doivent correspondre au cluster utilisé par votre application.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

Pour devnet, les liens doivent ressembler à `https://explorer.solana.com/tx/SIGNATURE?cluster=devnet`. `mainnet` et l'alias hérité `mainnet-beta` omettent tous deux volontairement le paramètre de cluster.

## État de transaction générique

Utilisez `useTransaction()` lorsque votre opération asynchrone de type transaction ne correspond pas au helper de signature/envoi intégré.

```ts
import { useTransaction } from "@vue-solana/vue/useTransaction";

const { status, error, execute } = useTransaction(async () => {
  return await submitCustomFlow();
});
```

`useTransaction()` centralise les états de chargement, de succès, d'erreur et d'expiration pour les flux personnalisés.

## Auto-imports Nuxt

Nuxt expose :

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

Appelez les méthodes de transaction depuis des actions utilisateur côté client. Ne déclenchez pas de signature par wallet pendant le SSR. Les options du module Nuxt omettent volontairement `payer` et `payerSecretKey` ; configurez un `payer` dans un plugin Vue côté client avec `clientPlugin: false` plutôt que de placer un secret dans la configuration runtime publique.

Utilisez `useSolanaTransactionConfirmation({ commitment: "confirmed" })` et appelez `confirm(signature)` lorsque vous devez confirmer une signature renvoyée par un autre flux. Utilisez `useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 })` lorsque vous voulez continuer à vérifier le statut après une expiration ou une redirection.

## Gestion des erreurs

Les helpers de transaction normalisent les échecs en `SolanaError`. Lorsque vous disposez déjà des données d'une transaction échouée, regroupez-les en un objet explicable avec le [diagnostic d'une transaction échouée](/fr/guides/errors).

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

## Liste de vérification de sécurité

- Gardez les clés de signature côté client sur un serveur de confiance ou dans un signer de démo explicitement éphémère ; n'exposez jamais de secrets approvisionnés via la configuration runtime publique de Nuxt.
- Montrez aux utilisateurs ce qu'ils sont sur le point de signer avant d'ouvrir une invite de wallet.
- Ne signez ni n'envoyez jamais de transactions sans action explicite de l'utilisateur.
- Ne demandez ni ne manipulez jamais de clés privées.
- Vérifiez les capacités du wallet avant d'afficher des actions de signature.
- Considérez les erreurs RPC et de wallet comme des données non fiables ; convertissez-les en messages d'interface sûrs.
- Après une expiration, vérifiez le statut de la signature avant de réessayer pour éviter les doubles soumissions.
- Conservez la signature soumise dans l'interface même si la confirmation échoue ou expire.
- Liez le bon cluster de Solana Explorer pour que les utilisateurs ne confondent pas les transactions devnet et mainnet.

## Recettes d’interface

Vue Solana documente des modèles d’interface copiables au lieu de fournir une bibliothèque de composants. Commencez par le [guide des wallets](/fr/guides/wallets) et le [guide des transactions](/fr/guides/transactions). Les recettes actuelles sont :

- Bouton de connexion : l’action de connexion dans le guide des wallets, désactivée tant qu’aucun wallet n’est sélectionné, pendant la connexion et une fois connecté.
- Liste des wallets : les résultats de découverte de `useWallets()` dans le guide des wallets.
- Pastille de compte : le `publicKey` connecté de `useWallet()` dans le guide des wallets.
- Badge d’état de transaction : `status`, `signature` et `confirmation` de `useSignAndSendTransaction()` dans le guide des transactions.
- Liste d’activité en lecture seule : `items`, `hasMore` et `loadMore()` de `useTransactionHistory()` dans le guide des transactions.

Copiez et adaptez ces extraits dans vos propres composants. Pour demander une nouvelle recette ou étendre une recette existante, ouvrez une [demande de recette d’interface](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Cherchez d’abord dans les issues existants ; les demandes répétées servent à décider si un plan d’interface distinct est nécessaire.
