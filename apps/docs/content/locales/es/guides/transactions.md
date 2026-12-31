---
title: "Transacciones"
description: Firma, envía, confirma y maneja estado de transacciones con Vue Solana.
ogSection: Guides
surroundOrder: 10
---

Vue Solana proporciona helpers conscientes de wallets para enviar transacciones y composables para estado reactivo de transacciones.

Esta guía cubre el límite de Vue Solana: comprobaciones de capacidades de wallet, firma, envío, confirmación y errores. Construye mensajes de transacción con los helpers de Kit reexportados desde `@vue-solana/vue/kit` (`@vue-solana/nuxt/kit` en una app Nuxt) y los helpers de instrucciones de tu cliente de programa.

## Helper Core De Envío

Usa `signAndSendTransaction()` desde `@vue-solana/core/transaction` cuando ya tienes un cliente Kit, wallet y bytes de transacción en la red (wire).

```ts
import { signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction, {
  skipPreflight: false,
});
```

El helper devuelve la firma RPC como string.

Para wallets Android Mobile Wallet Adapter, Vue Solana prefiere `signTransaction` más envío del lado de la app a través de `client.rpc.sendTransaction(...).send()` cuando está disponible, para que la app sea dueña del envío y pueda devolver de forma fiable la firma RPC después del traspaso a la wallet.

## Simular una transacción

Usa `simulateTransaction()` desde `@vue-solana/core/transaction` para previsualizar una transacción en la red (wire) antes de enviarla. El helper devuelve valores normalizados de `err`, `logs`, `fee`, cambios de balance en lamports y tokens, direcciones cargadas, datos de retorno y unidades consumidas. Un `err` no nulo es una simulación fallida devuelta como dato; solo una entrada inválida o un fallo RPC/de transporte rechaza. La simulación nunca envía la transacción y no garantiza su inclusión futura.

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

`useSimulateTransaction()` expone el mismo resultado como `data`, con valores de `status` `idle`, `simulating`, `simulated` y `error`. Sigue el patrón compartido de estado de acción y no requiere un `payer`. En Nuxt, llama a `useSolanaSimulateTransaction()` sin importarlo.

## Política de tarifas y presupuesto de cómputo

Usa `resolveFeePolicy()` de `@vue-solana/core/fee-policy` para elegir un límite de unidades de cómputo y un precio a partir de un mensaje de transacción de Kit. La función devuelve un mensaje nuevo con las instrucciones de presupuesto de cómputo aplicadas y un informe que explica el presupuesto. Pasa un resultado de simulación si ya tienes uno; de lo contrario, la función puede usar el `rpc.simulateTransaction` de un cliente para obtener una estimación de los límites de recursos de Kit.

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

Los modos predefinidos son `economy`, `standard` y `priority`. `computeUnitBufferPercent` añade margen sobre las unidades observadas, `maxMicroLamportsPerComputeUnit` limita el precio por unidad de cómputo y `maxLamports` limita la tarifa total estimada al reducir la tarifa de prioridad. Estos límites locales los aplica esta función; no son una garantía de la red. Una tarifa base superior a `maxLamports` no se puede eliminar con un límite, y los campos `capped` y `cappedBy` del informe explican qué se aplicó. Todos los valores de tarifas y unidades son estimaciones, no promesas sobre el momento del envío.

`useComputeBudget()` expone `budget`, `message`, `status`, `error`, `loading`, `apply()`, `refresh()` y `reset()`. La función sustituye el trabajo en curso cuando cambian las fuentes reactivas o se dispone el ámbito. En Nuxt, llama a `useSolanaComputeBudget()` sin importarlo. Ninguna de las dos capas firma ni envía el mensaje.

## Política de envío

Usa `resolveSendPolicy()` de `@vue-solana/core/fee-policy` cuando un mensaje esté listo para enviarse y necesites una decisión orientativa: aplicar la política de comisiones, informar la vigencia del blockhash y registrar el nivel de confirmación que tu app debe esperar. Devuelve un mensaje nuevo, el presupuesto de comisiones (o `null` si se omite `fee`), el estado de vida útil, la intención de confirmación y notas.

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

`lifetime.status` es `fresh`, `stale` o `unknown`. Pasa `currentBlockHeight` para comprobar la vigencia; sin él el estado es `unknown`. Define `fee: null` para omitir el ajuste de comisiones y seguir recibiendo orientación de vida útil y confirmación. La función nunca firma, envía, reintenta ni hace polling de confirmación. El executor de Kit puede reemplazar el blockhash durante el envío, y `confirmation` es una guía para `useTransactionConfirmation()`, no una promesa de envío.

`useSendPolicy()` expone `message`, `budget`, `lifetime`, `confirmation`, `notes`, `status`, `error`, `loading`, `apply()`, `refresh()` y `reset()`. Sustituye el trabajo en curso cuando cambian las fuentes reactivas o se desecha el scope y permanece inerte en SSR. En Nuxt, llama a `useSolanaSendPolicy()` sin importación.

## Historial de transacciones

Usa `getTransactionHistory()` de `@vue-solana/core/transaction-history` para enumerar lo que ocurrió con una dirección sin obtener transacciones analizadas. Cada elemento son metadatos de firma: `signature`, `slot`, `blockTime` opcional, `err`, `memo` opcional y `confirmationStatus` opcional. Un `err` no nulo es una transacción fallida devuelta como dato. Una página completa establece `hasMore` y expone `nextBefore`; pásalo como `before` para cargar transacciones anteriores.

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

`useTransactionHistory()` observa una dirección ref o getter, invalida las solicitudes obsoletas y aborta las solicitudes en curso al destruir el scope. Sus valores de `status` son `idle`, `loading`, `loaded` y `error`. En Nuxt, llama a `useSolanaTransactionHistory()` sin importarlo.

## Confirmar Una Firma

Usa `confirmTransactionSignature()` cuando necesites esperar hasta que una firma enviada alcance un nivel de commitment.

```ts
import { confirmTransactionSignature } from "@vue-solana/core/transaction";

const confirmation = await confirmTransactionSignature(client, signature, {
  commitment: "confirmed",
  timeoutMs: 60_000,
});

console.log(confirmation.signature, confirmation.commitment);
```

La confirmación usa `confirmed` y un timeout de 60 segundos por defecto. Hace polling de `client.rpc.getSignatureStatuses([signature]).send()`, por lo que la transacción ya debe haber sido enviada.

Para clientes de navegador con suscripciones WebSocket, activa la confirmación en vivo con `useTransactionConfirmation({ subscribe: true })` o `confirmTransactionSignatureLive()` de `@vue-solana/core/transaction-confirmation-live`. Escucha `rpcSubscriptions.signatureNotifications()` y la compite con una comprobación inicial de `getSignatureStatuses()` en lugar de hacer polling; el composable aborta las esperas en curso cuando se resuelve el scope del componente:

```ts
const confirmation = useTransactionConfirmation({ subscribe: true, commitment: "confirmed" });

await confirmation.confirm(signature);
```

La confirmación en vivo requiere `rpcSubscriptions.signatureNotifications` en el cliente. Los clientes SSR de solo lectura fallan de inmediato con `MISSING_CLIENT_CAPABILITY` y una pista para usar `subscribe: false` y hacer polling por HTTP.

## Transacciones Enviadas Por El Cliente

`createSolanaClient()` compone por defecto el stack oficial de transacciones de `@solana/kit-plugin-rpc`: `solanaRpc()` y `rpcAirdrop()`. `solanaRpc()` instala por si mismo el planner de transacciones y los ejecutores de firma y envio de planes. El fallback custom anterior no se usa.

Usa `useSendTransaction()` o `useSendTransactions()` cuando el cliente debe planificar, firmar, enviar y confirmar sin popup de wallet. El executor oficial obtiene un blockhash nuevo, maneja limites de recursos y preflight, firma con los signers del cliente, envia por RPC y espera `confirmed`. El composable establece `status` en `sent` solo cuando termina la operación de envio y confirmación. El resultado simple expone `data.context.signature`; el resultado batch contiene el arbol del plan.

Configura un cliente core/Vue directo con `payer` o `payerSecretKey`; el envio del cliente requiere un `payer`. `payerSecretKey` es un keypair Ed25519 de 64 bytes codificado en base64 y solo es apropiado para desarrollo confiable o flows del servidor. Nunca pongas un secreto crudo o `payerSecretKey` en la configuración runtime publica de Nuxt, y nunca expongas una keypair con fondos al navegador de un usuario final.

El flujo de wallet es separado: `useSignAndSendTransaction()` puede devolver después del envio RPC por defecto, o esperar un commitment seleccionado con `confirm: true`. Mantén ese comportamiento cuando un usuario conectado debe aprobar una transacción en su wallet.

## Construir Una Transferencia Real En Devnet

Este ejemplo crea una pequeña transferencia de sistema en devnet. Construye un mensaje de transacción Kit v0 y lo serializa a bytes de la red que Vue Solana pasa a la wallet para firma.

Las apps de navegador que crean o serializan transacciones deben inicializar una vez el polyfill de Buffer del paquete Vue antes de ejecutar código de transacciones:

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

`createTransferTransaction` devuelve bytes de transacción en la red (wire) (`Uint8Array`), que es lo que `SolanaWallet.signTransaction` y `useSignAndSendTransaction()` aceptan.

Usa SOL de devnet mientras pruebas. Empieza con un valor pequeño como `1_000` lamports (`0.000001` SOL). Nunca uses una wallet con fondos reales al validar un tutorial o flujo de ejemplo.

## Flujo De Firma Y Envío En Vue

Usa `useSignAndSendTransaction()` cuando un componente Vue necesite estado reactivo, errores y confirmación opcional.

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

`status` distingue el envío de la confirmación. Una `signature` devuelta significa que la transacción fue enviada al RPC. `confirmation` significa que la firma enviada alcanzó el commitment solicitado. Si la confirmación expira después del envío, sigue mostrando la firma y comprueba su estado antes de reintentar.

### Entradas y resultados de las peticiones de wallet

Los flujos de firma de wallet aceptan la transacción de entrada como bytes de cable `Uint8Array` sin procesar que cumplen el esquema de transacción de Solana. Construyelos con los helpers de Kit de `@vue-solana/vue/kit` (o decodificalos desde una respuesta RPC en base64/base58); las cadenas base64, los objetos de transacción y las listas de instrucciones no se aceptan aquí.

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` toma los bytes del mensaje sin procesar que se van a firmar. Toda petición de envio de wallet también acepta las `SendTransactionOptions` de Kit:

| Opción                | Descripción                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `skipPreflight`       | Omite la simulación de preflight antes de enviar.                                                                           |
| `maxRetries`          | Número de reintentos del nodo RPC (`bigint`).                                                                               |
| `minContextSlot`      | Slot en el que se sabe que existe cualquier blockhash o nonce de la transacción; enviar antes de ese slot puede rechazarse. |
| `preflightCommitment` | Commitment usado para la simulación de preflight.                                                                           |

Formas de retorno:

- `useSignMessage().execute(bytes)` resuelve a `{ signedMessage, signature }`, ambos `Uint8Array`.
- `useSignTransactions().execute(transactions)` resuelve al `Uint8Array[]` firmado (también expuesto como `signedTransactions`); pasa un array de un solo elemento para una transacción.
- `useSignAndSendTransaction().execute(transaction)` resuelve a la cadena `signature` enviada; con `confirm: true` también rellena `confirmation`.
- `useSignAndSendTransactions().execute(transactions)` resuelve a un `string[]` de firmas (también expuesto como `signatures`).

Una wallet puede modificar el mensaje o la transacción antes de firmar (por ejemplo, para anadir su propia instrucción o cambiar el pagador de la comisión) y el Wallet Standard lo permite explicitamente. Vuelve a leer el `signedMessage` o los bytes de la transacción firmada devueltos en lugar de asumir que coinciden byte a byte con tu entrada.

## Firma de mensajes con múltiples firmantes

Cuando un mensaje necesita firmas de más de una fuente — por ejemplo la wallet conectada más un cofirmante en el servidor o un firmante extra de un programa — usa `useSignTransactionMessageWithSigners()` (`useSolanaSignTransactionMessageWithSigners()` en Nuxt) entre la planificación y el envío. Nunca envía una transacción por sí mismo.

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

La firma se ejecuta en dos fases: los firmantes modificadores se ejecutan primero (los modificadores ajenos a la wallet en orden, luego la wallet conectada a través de `resolveWalletTransactionSigner()` —un `TransactionModifyingSigner` de Kit— al final si su dirección sigue siendo requerida, conservando los cambios en `messageBytes` de la wallet junto con su firma), y después los firmantes parciales firman en paralelo los bytes finales del mensaje. Por cada dirección requerida, gana un firmante ya adjunto, luego `extraSigners`, luego la wallet conectada, luego `client.payer` / `client.identity`; si falta el pagador de comisiones, se usa el primer firmante del cliente, de la wallet o del pool. `createNoopSigner()` cubre su ranura requerida con `null` (una ranura no marcador sin firmar rechaza con `INVALID_INPUT`, y las claves extra del diccionario de firmas se eliminan para que las ranuras nunca se desplacen), así que los bytes parcialmente firmados están listos para el cofirmante externo. Los firmantes de solo envío se ignoran; una wallet seleccionada desconectada o que no puede `signTransaction()` solo se consulta cuando una firma requerida sin cubrir la necesita; y cuando no hay wallet seleccionada (`wallet` es `null`), `extraSigners` y los firmantes del cliente pueden firmar solos.

Envía `partialWireBytes` a tu servicio cofirmante, decodifica los bytes devueltos con `getTransactionDecoder()`, fusiona su firma en `partiallySigned.signatures`, comprueba la integridad con `assertIsFullySignedTransaction()` y envía explícitamente a través de tu propio cliente RPC:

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

Una llamada más reciente a `sign()` aborta el `AbortSignal` anterior y reemplaza sus actualizaciones de estado; `reset()` aborta la firma en curso y restablece `signedTransaction`, `status` (`"idle"`) y `error`; la disposición del scope aborta la firma en curso y limpia `signedTransaction` sin escribir `status` ni `error`; y `sign(message, extraSigners, { abortSignal })` cancela una llamada concreta. Una llamada cancelada nunca escribe `error` ni establece el estado `"error"` y siempre rechaza con su razón de aborto (`signal.reason`, un `AbortError` por defecto — nunca `WALLET_FAILURE`), incluso si el diálogo de la wallet termina más tarde. Los errores usan estos códigos: `INVALID_INPUT` para entrada inválida, `extraSigners` inválidos, sin pagador de comisiones ni firmante alternativo, cambios de cuenta, un firmante parcial que omite su firma, resultados inválidos de modificadores, fallos inesperados de firmantes ajenos a la wallet (los errores de rechazo del usuario siguen mapeando a `USER_REJECTED`), o firmantes sin cubrir habiendo otra wallet seleccionada; `NO_WALLET_SELECTED` para firmas sin cubrir sin wallet seleccionada; `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` cuando una firma requerida sin cubrir necesita la wallet seleccionada y está desconectada o le falta `signTransaction()`; y `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` del puente de la wallet.

## Enlaces De Explorer

Los enlaces de Explorer deben coincidir con el cluster que usa tu app.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

Para devnet, los enlaces deben verse como `https://explorer.solana.com/tx/SIGNATURE?cluster=devnet`. Tanto `mainnet` como el alias heredado `mainnet-beta` omiten intencionalmente el query de cluster.

## Estado Genérico De Transacción

Usa `useTransaction()` cuando tu operación asíncrona similar a una transacción no encaje en el helper integrado de firma/envío.

```ts
import { useTransaction } from "@vue-solana/vue/useTransaction";

const { status, error, execute } = useTransaction(async () => {
  return await submitCustomFlow();
});
```

`useTransaction()` centraliza estados de carga, éxito, error y timeout para flujos personalizados.

## Autoimportaciones De Nuxt

Nuxt expone:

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

Llama métodos de transacción desde acciones del usuario en el cliente. No dispares firma de wallet durante SSR. Las opciones del modulo Nuxt omiten `payer` y `payerSecretKey`; configura un `payer` en un plugin Vue solo de cliente con `clientPlugin: false` en vez de poner un secreto en la configuración runtime publica.

Usa `useSolanaTransactionConfirmation({ commitment: "confirmed" })` y llama `confirm(signature)` cuando necesites confirmar una firma devuelta por otro flujo. Usa `useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 })` cuando quieras seguir comprobando el estado después de un timeout o redirección.

## Manejo De Errores

Los helpers de transacción normalizan fallos como `SolanaError`. Cuando ya tengas los datos de una transacción fallida, combínalos en un objeto explicable con el [diagnóstico de una transacción fallida](/es/guides/errors).

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "NO_WALLET_SELECTED":
      case "WALLET_NOT_CONNECTED":
        // Pide al usuario que conecte una wallet.
        break;
      case "WALLET_FEATURE_UNSUPPORTED":
        // Oculta o deshabilita acciones de transacción no admitidas.
        break;
      case "USER_REJECTED":
        // El usuario rechazó el prompt de la wallet.
        break;
      case "TRANSACTION_TIMEOUT":
        // Comprueba el estado de la firma antes de reintentar.
        break;
      case "RPC_FAILURE":
        // Falló el envío RPC o la confirmación.
        console.error(error.cause);
        break;
    }
  }
}
```

## Lista De Seguridad

- Mantén las claves de firma de transacciones del cliente en un servidor confiable o en un signer efimero de demo explicito; nunca expongas secretos con fondos mediante la configuración runtime publica de Nuxt.
- Muestra a los usuarios lo que están a punto de firmar antes de abrir un prompt de wallet.
- Nunca firmes ni envíes transacciones sin una acción explícita del usuario.
- Nunca solicites ni manejes claves privadas.
- Comprueba las capacidades de la wallet antes de mostrar acciones de firma.
- Trata los errores RPC y de wallet como datos no confiables; mapea los a mensajes seguros de UI.
- Después de un timeout, comprueba el estado de la firma antes de reintentar para evitar envíos duplicados.
- Conserva la firma enviada en la UI aunque la confirmación falle o expire.
- Enlaza al cluster correcto de Solana Explorer para que los usuarios no confundan transacciones de devnet y mainnet.

## Recetas de UI

Vue Solana documenta patrones de UI copiables en lugar de entregar una biblioteca de componentes. Empieza por la [guía de wallets](/es/guides/wallets) y la [guía de transacciones](/es/guides/transactions). Las recetas actuales son:

- Botón de conexión: la acción de conexión en la guía de wallets, deshabilitada hasta que se seleccione una wallet y mientras está conectando o ya conectada.
- Lista de wallets: los resultados de descubrimiento de `useWallets()` en la guía de wallets.
- Chip de cuenta: el `publicKey` conectado de `useWallet()` en la guía de wallets.
- Insignia de estado de transacción: `status`, `signature` y `confirmation` de `useSignAndSendTransaction()` en la guía de transacciones.
- Lista de actividad de solo lectura: `items`, `hasMore` y `loadMore()` de `useTransactionHistory()` en la guía de transacciones.

Copia y adapta estos fragmentos en tus propios componentes. Para solicitar una receta nueva o ampliar una existente, abre una [solicitud de receta de UI](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Busca primero en los issues existentes; las solicitudes repetidas son la señal para decidir si hace falta un plan de UI independiente.
