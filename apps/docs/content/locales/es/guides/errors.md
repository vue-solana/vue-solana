---
title: "Errores"
description: Maneja errores Solana normalizados desde helpers core y composables Vue/Nuxt.
ogSection: Guías
surroundOrder: 13
---

Vue Solana normaliza fallos comunes de wallet, RPC, dirección, transacción, timeout y storage en `SolanaError`.

Usa valores estables de `error.code` para decisiones de UI. Conserva `error.cause` para depuración y logs.

## Forma del error

```ts
import { SolanaError } from "@vue-solana/core/errors";

const error = new SolanaError("RPC_FAILURE", "Unable to reach RPC");
```

`SolanaError` incluye:

- `code`: código de error estable y legible por máquina.
- `message`: mensaje de desarrollo legible por humanos.
- `cause`: error original opcional desde una wallet, llamada RPC, parser, timeout u operación de storage.
- `feature`: nombre opcional de feature de wallet para errores de capacidad no soportada.

## Códigos de error estables

- `NO_WALLET_SELECTED`: no hay wallet activa seleccionada.
- `WALLET_NOT_CONNECTED`: la wallet activa no está conectada o no tiene clave pública.
- `WALLET_FEATURE_UNSUPPORTED`: la wallet activa no soporta la feature solicitada.
- `WALLET_FAILURE`: falló una operación del lado de la wallet sin un código más específico: conectar/desconectar, auto-conexión de una wallet persistida, registro de la mobile wallet, manejo del callback de iOS, firma de mensajes, inicio de sesión o firma de varias transacciones.
- `USER_REJECTED`: el usuario rechazó una solicitud de wallet.
- `INVALID_SIGNATURE`: una wallet devolvió una firma de mensaje o de inicio de sesión que no coincide con la clave de su cuenta.
- `INVALID_ADDRESS`: un string de dirección no pudo parsearse como dirección de Solana.
- `INVALID_INPUT`: un helper recibió un endpoint, timeout o valor de opción con formato inválido.
- `TRANSACTION_TIMEOUT`: una operación relacionada con transacción agotó el tiempo de espera.
- `TRANSACTION_NOT_FOUND`: una firma nunca apareció en los resultados de estado RPC antes del límite de confirmación.
- `TRANSACTION_FAILED`: una transacción enviada falló antes de alcanzar el commitment solicitado.
- `REDIRECT_TIMEOUT`: una wallet de iOS no redirigió de vuelta a la app a tiempo.
- `DECRYPTION_FAILED`: un callback de wallet de iOS no pudo descifrarse o decodificarse.
- `MISSING_CLIENT_CAPABILITY`: al cliente Kit le falta una capacidad que requiere un composable (por ejemplo `planTransaction`, `sendTransaction` o `payer`). Normalmente es un cliente construido a mano que omitió `createSolanaClient()` o el plugin de Kit correspondiente.
- `RPC_FAILURE`: falló un envío, lectura o confirmación RPC.
- `STORAGE_FAILURE`: el storage del navegador no pudo leerse o escribirse.

Los códigos `WalletStandardError` de Wallet Standard se asignan a `USER_REJECTED`, `WALLET_FEATURE_UNSUPPORTED` o `WALLET_FAILURE`, y el error original se conserva en `cause`; los errores de funciones no compatibles copian `context.featureName` en `feature`, y las instrucciones de decodificación de producción (`Wallet Standard error #...`) se sustituyen por un mensaje legible.

## Manejo de errores en core

Usa `isSolanaError()` al capturar fallos desconocidos.

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    console.log(error.code);
    console.debug(error.cause);
  }
}
```

Usa `normalizeSolanaError()` cuando escribas tu propio helper agnóstico al framework que deba seguir el modelo de errores de Vue Solana.

```ts
import { normalizeSolanaError } from "@vue-solana/core/errors";

async function loadData() {
  try {
    return await client.rpc.getLatestBlockhash().send();
  } catch (cause) {
    throw normalizeSolanaError(cause, "RPC_FAILURE", "Unable to load blockhash");
  }
}
```

`normalizeSolanaError()` mapea formas comunes de rechazo de wallet a `USER_REJECTED`.

## Refs de error en Vue

Los composables de Vue exponen refs `error`.

```vue
<script setup lang="ts">
import { computed, watchEffect } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const { error } = useBalance("PASTE_A_SOLANA_ADDRESS");

const message = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load data from RPC.";
    default:
      return null;
  }
});

watchEffect(() => {
  if (error.value?.cause) {
    console.debug("Original Solana error", error.value.cause);
  }
});
</script>
```

## Refs de error en Nuxt

Los composables autoimportados de Nuxt exponen el mismo modelo de errores.

```vue
<script setup lang="ts">
const { error, execute } = useSolanaSignAndSendTransaction();

const message = computed(() => {
  switch (error.value?.code) {
    case "NO_WALLET_SELECTED":
      return "Choose a wallet first.";
    case "USER_REJECTED":
      return "The wallet request was rejected.";
    case "TRANSACTION_TIMEOUT":
      return "The transaction is taking longer than expected.";
    case "RPC_FAILURE":
      return "The Solana RPC request failed.";
    default:
      return null;
  }
});
</script>
```

## Mensajes orientados al usuario

No muestres detalles crudos de `cause` directamente a usuarios finales salvo que tu app confíe explícitamente en esa fuente. Los mensajes de error de wallets y RPC pueden contener texto específico del proveedor que sea confuso o inseguro para UI.

Mapea códigos de error estables a mensajes cortos específicos de la app.

```ts
function getSolanaErrorMessage(code: string) {
  switch (code) {
    case "USER_REJECTED":
      return "Request canceled.";
    case "WALLET_FEATURE_UNSUPPORTED":
      return "This wallet does not support that action.";
    case "RPC_FAILURE":
      return "Network request failed. Try again.";
    default:
      return "Something went wrong.";
  }
}
```

## Guía de reintentos

- Reintenta `RPC_FAILURE` solo cuando la operación sea segura de repetir.
- Después de `TRANSACTION_TIMEOUT`, revisa el estado de la firma antes de reintentar.
- No reintentes `USER_REJECTED` automáticamente.
- No reintentes `INVALID_ADDRESS`; pide al usuario corregir el input.
- Oculta o deshabilita acciones que producen `WALLET_FEATURE_UNSUPPORTED`.

## Diagnóstico de una transacción fallida

Cuando ya tienes un elemento de historial fallido, un resultado de simulación o un error normalizado, `buildDiagnosticReport()` de `@vue-solana/core/diagnostics` los combina en un único objeto explicable. El constructor es puro y no llama a RPC: no obtiene la transacción, no decodifica instrucciones, no interpreta memorandos, no clasifica transferencias de tokens ni reintenta nada.

```ts
import { buildDiagnosticReport } from "@vue-solana/core/diagnostics";

const report = buildDiagnosticReport({
  historyItem: failedItem,
  simulationResult: preview,
  error,
  feeBudget,
  labels: { [programAddress]: "My program" },
});

console.log(report.summary, report.code, report.suggestions);
```

`report` siempre contiene `summary`, `code`, `outcome`, `signature`, `slot`, `logs`, `balanceChanges`, `unitsConsumed`, `feeBudget`, `programs`, `sources` y `suggestions`. Los códigos `SolanaError` comunes y las claves de error RPC sin procesar producen sugerencias estables; los demás códigos se conservan sin cambios. `programs` proviene de las líneas `Program <address>` de los registros de simulación y solo usa las etiquetas que aporta tu app: la biblioteca no incluye un registro de programas.

En Vue, `useTransactionDiagnostics()` acepta una firma o un elemento de historial reactivo y expone `report`, `status`, `error` y `refresh()`:

```vue
<script setup lang="ts">
import { useTransactionDiagnostics } from "@vue-solana/vue/useTransactionDiagnostics";

const { report, status, error, refresh } = useTransactionDiagnostics(failedItemRef, {
  simulationResult: simulationResultRef,
  error: errorRef,
  feeBudget: budgetRef,
  labels: { [programAddress]: "My program" },
});
await refresh();
</script>
```

En Nuxt, llama a `useSolanaTransactionDiagnostics()` sin importarlo. Las entradas mal formadas se notifican como `INVALID_INPUT`; el constructor nunca accede a la red. Consulta [Transacciones](/es/guides/transactions) para las entradas de historial y simulación.
