---
title: "@vue-solana/nuxt"
description: Módulo Nuxt para aplicaciones Solana.
ogSection: Packages
surroundOrder: 18
---

[`@vue-solana/nuxt`](https://www.npmjs.com/package/@vue-solana/nuxt) instala el plugin Vue Solana en apps Nuxt y autoimporta composables.

## Instalar

```sh
npx nuxt module add @vue-solana/nuxt
```

Esto instala el paquete y agrega `@vue-solana/nuxt` al array `modules` en `nuxt.config.ts`.

El paquete es solo ESM. Nuxt ya empaqueta ESM y no necesita cambios; un `require("@vue-solana/nuxt")` de CommonJS falla con `No "exports" main defined`, así que convierte el módulo importador a ESM, o quédate en `@vue-solana/nuxt@^2`, que todavía incluye una build `.cjs`. Consulta [Actualizar de v2 a v3](/es/guides/migration#actualizar-de-v2-a-v3).

Las apps de navegador que crean o serializan transacciones pueden inicializar el polyfill de Buffer desde `@vue-solana/nuxt/buffer-polyfill`. Usa `@vue-solana/nuxt/kit` para la API Kit — reexporta todo `@solana/kit` — o el composable autoimportado `useSolanaClient()`.

## Configuración del módulo

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

También puedes configurar un endpoint RPC personalizado, alternativas ordenadas y reintento/failover opt-in:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    endpoints: ["https://fallback-rpc.example.com"],
    commitment: "confirmed",
    transport: {
      retry: { maxAttempts: 4, backoffMs: 250 },
      failover: { strategy: "ordered" },
    },
  },
});
```

Los campos declarativos de reintento/failover se reenvían a través de la configuración runtime pública. Los hooks `retryOn`, `onRetry` y `onFailover` son funciones y se eliminan, porque la configuración runtime pública debe ser serializable; instala el plugin tú mismo con `clientPlugin: false` cuando los necesites. Las URL de endpoints pueden contener claves de API y la configuración pública se incluye en el navegador, así que guarda las URL con secretos en la configuración privada `runtimeConfig.solanaServer`. Consulta [Retry and Failover](/guides/rpc-and-clusters#retry-and-failover).

Los clusters soportados son `mainnet` (alias heredado `mainnet-beta`), `devnet`, `testnet` y `localnet`. Usa `mainnet` para la mainnet de Solana; este es el nombre oficial del mainnet de Solana.

Las opciones del módulo Nuxt se guardan en la configuración runtime pública, así que deben ser serializables a JSON. Los objetos adaptadores `wallet` personalizados se excluyen intencionalmente de la configuración Nuxt; usa el plugin de Vue directamente en código Vue solo de cliente si necesitas inyectar un objeto wallet personalizado.

`ModuleOptions` también omite intencionalmente `payer` y `payerSecretKey`. Ambos siguen soportados por clientes directos de `@vue-solana/core` y `@vue-solana/vue`, pero el módulo Nuxt no reenvía ninguno y los elimina de la configuración runtime pública. Nunca pongas un secreto crudo, una seed phrase o `payerSecretKey` en `nuxt.config.ts` o `runtimeConfig.public`: esos valores son visibles para el navegador. Para un signer propio del cliente, genera un signer efimero en un plugin solo de cliente con `generateKeyPairSigner()`, instala el plugin de Vue ahi y pon `clientPlugin: false` para que el modulo no instale un segundo plugin (dos plugins crean dos contextos, dos suscripciones a wallets y dos comprobaciones de conexión, y solo gana el último `provide`).

El plugin runtime de cliente del módulo también instala automáticamente el contexto de cuenta de wallet seleccionada de toda la app, así que `useSolanaSelectedWalletAccount()` funciona en cada componente sin montar un provider. Para personalizar la persistencia (`stateSync`) o el filtrado (`filterWallet`), monta `SelectedWalletAccountProvider` desde `@vue-solana/vue/useSelectedWalletAccount` más abajo en el árbol para anular el contexto por defecto.

Las opciones de wallet móvil son seguras de configurar en `nuxt.config.ts` cuando solo contienen identidad de app y configuración de redirección serializables a JSON:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    mobileWallet: {
      appIdentity: {
        name: "Mi app Nuxt Solana",
        uri: "https://example.com",
        icon: "favicon.ico",
      },
    },
    iosWallet: {
      appIdentity: {
        name: "Mi app Nuxt Solana",
      },
      redirectUrl: "https://example.com",
    },
  },
});
```

Pasa `mobileWallet: false` o `iosWallet: false` para desactivar cualquiera de las fuentes de wallet móvil. Para leer parámetros de callback iOS en bruto antes de que Vue Solana los limpie, define `iosWallet: { autoHandleCallback: false }` y llama a `handleSolanaIosWalletCallback()` después de que tu app lea la URL. El módulo también preoptimiza dependencias comunes de Solana, Wallet Adapter y wallet móvil para que Vite pueda empaquetar correctamente código de transacciones y wallets de navegador.

## Composables autoimportados

El módulo autoimporta estos composables desde subpaths directos `@vue-solana/vue/*` en vez del barrel raíz del paquete Vue. Esto evita que los bundles SSR de Nuxt incluyan código runtime Solana no relacionado solo porque una página usa un composable.

- `useSolana()`: devuelve el contexto Solana inyectado completo.
- `useSolanaClient()`: devuelve el `{ client, rpc }` de Kit desde el contexto. Recomendado para código nuevo.
- `useSolanaRpc()`: devuelve cluster, endpoint, estado RPC, último blockhash, el `client` de Kit inyectado y `checkConnection()`.
- `useSolanaConnection()`: devuelve el `client` de Kit inyectado (deprecado en favor de `useSolanaClient()`).
- `useSolanaAccountInfo(address, options?)`: lee info de cuenta y puede suscribirse a cambios de cuenta.
- `useSolanaWallet()`: devuelve estado de wallet seleccionada, estado de conexión, capacidades y acciones de wallet, incluida `retryAutoConnect()` para una restauración silenciosa diferida.
- `useSolanaWallets()`: devuelve wallets descubiertas y acciones de selección/actualización de wallet.
- `useSolanaBalance(address, commitment?)`: lee el balance en lamports para una clave pública o dirección.
- `useSolanaTokenAccounts(owner, options?)`: carga todas las cuentas de token SPL para un propietario, consultando ambos programas Token y Token-2022 por defecto.
- `useSolanaTokenBalance(mint, owner)`: carga el balance y decimales del token SPL para un par mint/propietario vía la cuenta de token asociada.
- `useSolanaTokenPortfolio(owner, options?)`: carga un portafolio de tokens reactivo y de solo lectura agrupado por mint, con invalidación opcional por slot y soporte opcional para Token-2022.
- `useSolanaProgramAccounts(programId, options?)`: lee cuentas propiedad de programa con filtros y recorte de datos.
- `useSolanaTransactionConfirmation(options?)`: confirma una firma de transacción existente.
- `useSolanaSignatureStatus(signature, options?)`: lee, sondea o se suscribe a estado de firma.
- `useSolanaSimulateTransaction()`: simula bytes de transacción en la red (wire) sin enviarlos y expone errores, logs, cambios de balance y direcciones cargadas normalizados.
- `useSolanaComputeBudget(messageSource, policySource?, options?)`: resuelve y limita localmente un presupuesto de cómputo a partir de la simulación o de una estimación RPC, sin firmar ni enviar.
- `useSolanaSendPolicy(messageSource, policySource?, options?)`: resuelve una política de envío orientativa (presupuesto de comisiones, vigencia del blockhash, intención de confirmación) sin firmar, enviar, reenviar ni consultar confirmaciones.
- `useSolanaTransactionHistory(addressSource, options?)`: enumera metadatos de firmas paginados de una dirección sin obtener cuerpos de transacciones.
- `useSolanaTransactionDiagnostics(source, options?)`: combina entradas reactivas de historial, simulación, error y presupuesto de tarifas en un informe de diagnóstico puro sin llamadas RPC.
- `useSolanaSignMessage()`: firma mensajes de autenticación o desafío de propiedad fuera de cadena.
- `useSolanaWalletAccountMessageSigner()`: devuelve un Kit `MessageModifyingSigner` para una cuenta de wallet.
- `useSolanaWalletAccountTransactionSigner()`: devuelve un Kit `TransactionModifyingSigner` para una cuenta de wallet.
- `useSolanaWalletAccountTransactionSendingSigner()`: devuelve un Kit `TransactionSendingSigner` que firma y envía a través de la wallet.
- `useSolanaSignAndSendTransaction()`: firma, envía y opcionalmente confirma transacciones.
- `useSolanaAction(handler)`: máquina de estado de acción async genérica con abort-on-redispatch.
- `useSolanaRequest(source, options?)`: request de una sola vez que se vuelve a disparar cuando cambia su source, con stale-while-revalidate.
- `useSolanaSubscription(source, options?)`: datos en vivo de suscripciones RPC y otras fuentes de stream reactivas.
- `useSolanaTrackedData(source, options?)`: suscripción RPC sembrada por un fetch de una sola vez, deduplicada por slot.
- `useSolanaSignIn()`: dispara la función Sign In With Solana (SIWS) de una wallet.
- `useSolanaPay()`: construye y parsea URLs de solicitud de transferencia de Solana Pay y sigue el estado de confirmación por referencia.
- `useSolanaPayConfirmation()`: consulta periódicamente el estado del pago para una referencia de Solana Pay.
- `useSolanaQrCode()`: renderiza una URL de Solana Pay como código QR SVG.
- `useSolanaQrScanner()`: escanea códigos QR de Solana Pay con la cámara y `BarcodeDetector`.

Para cache keying entre montajes, los adaptadores SWR y sus helpers de caché se autoimportan junto a los composables que envuelven: `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`, `clearSwrCache()` y `deleteSwrKey()`. Son alias de los exports de `@vue-solana/vue/swr`:

```ts
const balance = useSolanaRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

También puedes importarlos explícitamente desde el subpath del paquete Vue:

```ts
import { useRequestSwr } from "@vue-solana/vue/swr";
```

Consulta [Data Fetching Composables](/packages/vue#data-fetching-composables) para la semántica completa de los composables de request, subscription, tracked-data y SWR-cache.

- `useSolanaSelectedWalletAccount()`: lee el contexto de cuenta de wallet seleccionada de toda la app instalado por el plugin runtime.
- `useSolanaSignTransactions()`: firma múltiples transacciones en una sola solicitud de wallet.
- `useSolanaSignTransactionMessageWithSigners()`: combina `extraSigners`, la wallet conectada (`resolveWalletTransactionSigner`) y `client.payer` / `client.identity` para firmar un mensaje de transacción Kit; solo firma y nunca envía.
- `useSolanaSignAndSendTransactions()`: firma y envía múltiples transacciones en una sola solicitud de wallet.
- `useSolanaPayer()` / `useSolanaIdentity()`: firmantes reactivos del cliente Kit (requiere un plugin signer).
- `useSolanaPlanTransaction()` / `useSolanaPlanTransactions()`: planifica mensajes de transacción desde inputs de instrucciones.
- `useSolanaSendTransaction()` / `useSolanaSendTransactions()`: usa el planner y el executor oficial instalados por el cliente por defecto; planifica, firma, envia y espera `confirmed` sin popup de wallet. Configura un `payer` en un plugin Vue solo de cliente; usa `useSolanaSignAndSendTransaction(s)` cuando la wallet conectada deba aprobar cada transacción.

Estos son aliases Nuxt para los composables de Vue.

- `useSolanaClientCapability()`: falla rápido cuando al cliente Kit instalado le falta una capacidad requerida.
- `tryUseSolana()`: accessor seguro que no lanza excepciones del contexto Solana inyectado.
- `clearSwrCache()`: vacía la caché SWR de nivel de módulo (ver [Data Fetching Composables](/packages/vue#data-fetching-composables)).
- `deleteSwrKey()`: desaloja una entrada SWR cacheada por su clave completa, incluido el prefijo del adaptador (ver [Data Fetching Composables](/packages/vue#data-fetching-composables)).

El cliente por defecto creado por el módulo compone los plugins oficiales `solanaRpc()` y `rpcAirdrop()` cuando no hay `commitment` configurado (un `commitment` configurado construye el mismo stack explícitamente para que llegue a la capa RPC); `solanaRpc()` instala por si mismo el planner de transacciones y los ejecutores de firma y envio de planes. El fallback custom anterior no se usa. `useSolanaSendTransaction()` y `useSolanaSendTransactions()` exponen la capacidad de envio oficial, pero el módulo no configura un payer porque `payer` y `payerSecretKey` se omiten de `ModuleOptions`. Su estado `sent` se alcanza cuando el executor oficial completa la operación de envio y confirmación en `confirmed`.

El paquete Vue usa nombres cortos como `useRpc()` porque los llamadores los importan explícitamente desde `@vue-solana/vue/useRpc`.

El módulo Nuxt expone nombres prefijados como `useSolanaRpc()` porque los composables autoimportados comparten el namespace Nuxt de toda la app y deberían evitar colisiones con código de la app u otros módulos.

`useSolana()` es la excepción porque ya tiene namespace y actúa como el accessor canónico de contexto tanto en Vue como en Nuxt.

Usa los nombres `useSolana*` dentro de apps Nuxt para que los autoimports funcionen sin imports explícitos.

Los bytes de transacción en la red (wire) y el helper Buffer de navegador son imports explícitos, no autoimports:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/nuxt/buffer-polyfill";
```

La API Kit está disponible tanto como autoimport como import explícito:

```ts
import { address, lamports } from "@vue-solana/nuxt/kit";

const { client, rpc } = useSolanaClient();
const slot = await rpc.getSlot().send(); // bigint
const owner = address("PASTE_A_SOLANA_ADDRESS");
```

Usa imports directos `@vue-solana/core/*` solo para uso core de menor nivel.

Subpaths directos del paquete:

- `@vue-solana/nuxt/buffer-polyfill`
- `@vue-solana/nuxt/core`
- `@vue-solana/nuxt/kit`
- `@vue-solana/nuxt/server`

La parte de navegador del plugin runtime es solo de cliente. Un plugin de servidor separado instala un contexto por solicitud durante SSR con el cluster y los endpoints configurados, así que `useSolanaRpc()` renderiza el cluster configurado en vez de un `devnet` hardcodeado. El estado de wallet permanece inerte hasta que la hidratación proporciona el contexto real de cliente. Dispara trabajo de wallet desde hooks de ciclo de vida de cliente o acciones de usuario; consulta RPC del lado del servidor durante SSR más abajo para los datos que deben estar presentes en el HTML inicial.

El registro de Android Mobile Wallet Adapter también se ejecuta solo en el cliente. En Android Chrome y PWA de Chrome, `Mobile Wallet Adapter` puede aparecer en la misma lista `useSolanaWallets()` que las wallets de extensión de navegador. En navegadores iOS, Phantom, Solflare y Backpack pueden aparecer en la misma lista mediante enlaces universales específicos de wallet. Los adaptadores de wallet de app nativa de escritorio están planeados pero aún no implementados.

## RPC del lado del servidor durante SSR

Una página de Nuxt puede renderizar datos de Solana en el servidor y entregarlos al componente con `useAsyncData()`. Los composables importados automáticamente se pueden llamar durante SSR, pero permanecen inactivos: antes de la hidratación no comienzan lecturas RPC, suscripciones, avisos de wallet ni envíos. Todo lo que debe aparecer en el HTML inicial pertenece a una ruta Nitro.

### Configuración privada

Guarda la URL de RPC y cualquier clave de API en la configuración de ejecución **privada** bajo `solanaServer`. Las utilidades del servidor aceptan solo opciones de lectura (`cluster`, `endpoint`, `endpoints`, `transport`, `commitment`), eliminan `wallet`, `payer` y `payerSecretKey` en tiempo de ejecución y devuelven un cliente de solo lectura sin suscripciones WebSocket. Así el canal `ws` de Node de Kit no entra en el bundle de Nitro y no necesitas `vite.ssr.external: ["ws"]`. La misma configuración `transport` de reintento/failover se aplica en el servidor, donde las URL de endpoints con secretos son seguras porque nunca llegan al navegador. Nunca coloques secretos en `runtimeConfig.public.solana`, que se incluye en el navegador.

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

### Cliente de servidor directo

`createServerSolanaClient()` crea un cliente independiente y de solo lectura cuando una ruta necesita opciones explícitas o su propio ciclo de vida. `useServerSolanaClient()` lee la configuración privada de la solicitud actual para el caso habitual. Ambos devuelven solo la superficie HTTP `rpc`: no hay `rpcSubscriptions`, `airdrop`, planner ni capacidad de envío, y no se abre ningún WebSocket. Usa `client.rpc.*` y las utilidades de lectura de abajo; para suscripciones, firma y envío, usa los composables del navegador.

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Ruta Nitro

Devuelve solo los campos que necesita la página y convierte a cadenas los valores `bigint`, como números de slot y saldos.

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

Luego obtén el resultado durante SSR con `useAsyncData()`:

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

El resultado se guarda en la carga útil de Nuxt, así que la hidratación no lo vuelve a obtener.

### Patrones de composables de solo lectura

Los composables de Vue no obtienen datos ni se suscriben durante el renderizado en servidor. Usa sus equivalentes del core en una ruta Nitro y pasa el resultado serializado mediante `useAsyncData()`:

Para los pequeños ayudantes sin DOM de abajo, importa desde `@vue-solana/nuxt/core` (no necesitas la dependencia `@vue-solana/core`). Para el resto, importa desde las subrutas de `@vue-solana/core` y añade `@vue-solana/core` como dependencia directa (`pnpm add @vue-solana/core`); el diseño estricto de `node_modules` de pnpm no expone paquetes transitivos al código de la app.

- `useRequest()` / `useTrackedData()` — llama directamente a `client.rpc.*` en la ruta.
- `useTokenPortfolio()` — `getTokenPortfolio(client, owner)` de `@vue-solana/core/token-portfolio`.
- `useProgramAccount()` — `fetchProgramAccount(client, input)` de `@vue-solana/core/program-client` con una lectura única; no te suscribas durante SSR.
- `useComputeBudget()` — `resolveFeePolicy(message, policy, { client })` de `@vue-solana/core/fee-policy`; estima, pero nunca firma ni envía.
- `useTransactionDiagnostics()` — `buildDiagnosticReport({ ... })` de `@vue-solana/core/diagnostics`; combina datos que ya obtuviste.
- Ayudantes de clúster/confirmación/errores — `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, `normalizeSolanaError` desde `@vue-solana/nuxt/core`.

```ts
// Inside a Nitro route; wire the serialized result into useAsyncData().
import { buildDiagnosticReport } from "@vue-solana/core/diagnostics";
import { resolveFeePolicy } from "@vue-solana/core/fee-policy";
import { fetchProgramAccount } from "@vue-solana/core/program-client";
import { getTokenPortfolio } from "@vue-solana/core/token-portfolio";
import { confirmTransactionSignature, getClusterEndpoint } from "@vue-solana/nuxt/core";
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

const client = useServerSolanaClient();
const slot = await client.rpc.getSlot().send(); // useRequest / useTrackedData
const portfolio = await getTokenPortfolio(client, owner); // useTokenPortfolio
const account = await fetchProgramAccount(client, input); // useProgramAccount
const budget = await resolveFeePolicy(message, policy, { client }); // useComputeBudget
const report = buildDiagnosticReport({ signature, historyItem }); // useTransactionDiagnostics
const endpoint = getClusterEndpoint("devnet");
const confirmation = await confirmTransactionSignature(client, signature);
```

### Reglas del ciclo de vida de SSR

Llamar a los composables durante SSR es seguro; el estado permanece inactivo/deshabilitado hasta la hidratación.
`useProgramInstruction()` solo requiere `sendTransaction` durante la configuración. La comprobación de `payer` y el `send()` real son exclusivos del cliente; no llames a `send()` durante SSR.
Inicia las suscripciones después de la hidratación. Si los datos del flujo deben poblar el HTML, haz una lectura única en la ruta Nitro.
El descubrimiento, la firma y los avisos de wallet permanecen en componentes de cliente. Nunca muevas `wallet`, `payer` ni `payerSecretKey` a la configuración pública.

## Guías relacionadas

- [RPC and Clusters](/guides/rpc-and-clusters): configura el módulo Nuxt y lee estado RPC.
- [Wallets](/guides/wallets): usa `useSolanaWallets()` y `useSolanaWallet()` de forma segura en flujos de cliente.
- [Account Reads](/guides/account-reads): lee balances, datos de cuenta, cuentas de programa y estado de firma.
- [Transactions](/guides/transactions): firma, envía, confirma y maneja estado de transacción desde Nuxt.
- [Message Signing](/guides/message-signing): solicita firmas de wallet para mensajes fuera de cadena.
- [Solana Pay](/guides/solana-pay): usa los composables de Solana Pay auto-importados para pagos y códigos QR.
- [E2E Testing](/guides/e2e-testing): mockea RPC, suscripciones RPC y wallets en tests de Playwright.
- [Errors](/guides/errors): mapea errores de composables autoimportados a mensajes de UI seguros.

## Leer estado RPC

```vue
<script setup lang="ts">
const { cluster, endpoint, status, error, latestBlockhash, checkConnection } = useSolanaRpc();

const rpcErrorMessage = computed(() => {
  if (!error.value) return null;
  return error.value.code === "RPC_FAILURE"
    ? "No se puede alcanzar el endpoint RPC de Solana configurado."
    : "No se puede comprobar la conexión de Solana.";
});
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Estado: {{ status }}</p>
    <p>Último blockhash: {{ latestBlockhash }}</p>
    <p v-if="rpcErrorMessage">{{ rpcErrorMessage }}</p>
    <button type="button" @click="checkConnection">Comprobar RPC</button>
  </section>
</template>
```

## Leer balance

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useSolanaBalance(address);

const balanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Introduce una dirección Solana válida.";
    case "RPC_FAILURE":
      return "No se puede cargar el balance desde RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance }}</p>
    <p v-if="loading">Cargando...</p>
    <p v-if="balanceErrorMessage">{{ balanceErrorMessage }}</p>
    <button type="button" @click="refresh">Actualizar</button>
  </section>
</template>
```

## Leer cuentas de token

```vue
<script setup lang="ts">
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { tokenAccounts, loading, error, refresh } = useSolanaTokenAccounts(owner);

const tokenErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Introduce una dirección Solana válida.";
    case "RPC_FAILURE":
      return "No se pueden cargar las cuentas de token desde RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Cuentas de token: {{ tokenAccounts.length }}</p>
    <ul>
      <li v-for="(account, i) in tokenAccounts" :key="i">
        {{ account.mint }} — {{ account.amount }}
      </li>
    </ul>
    <p v-if="loading">Cargando...</p>
    <p v-if="tokenErrorMessage">{{ tokenErrorMessage }}</p>
    <button type="button" @click="refresh">Actualizar</button>
  </section>
</template>
```

`useSolanaTokenAccounts()` limpia el estado sin llamar a RPC cuando el propietario es null. Pasa `programId` en las opciones para limitar los resultados a un solo programa de token.

## Leer balance de token

```vue
<script setup lang="ts">
const mint = ref("PASTE_A_MINT_ADDRESS");
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, decimals, loading, error, refresh } = useSolanaTokenBalance(mint, owner);

const tokenBalanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Introduce direcciones de mint y propietario válidas.";
    case "RPC_FAILURE":
      return "No se puede cargar el balance del token desde RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p v-if="balance !== null">Balance: {{ balance }} ({{ decimals }} decimales)</p>
    <p v-else>No se encontró cuenta de token.</p>
    <p v-if="loading">Cargando...</p>
    <p v-if="tokenBalanceErrorMessage">{{ tokenBalanceErrorMessage }}</p>
    <button type="button" @click="refresh">Actualizar</button>
  </section>
</template>
```

`useSolanaTokenBalance()` devuelve balance y decimales null cuando la cuenta de token asociada no existe, sin tratarlo como un error. Sus `balance` y `decimals` son computed refs de solo lectura derivados de una única lectura: líelos, no les asignes.

## Semántica de los composables de lectura

`useSolanaBalance()`, `useSolanaAccountInfo()`, `useSolanaProgramAccounts()`, `useSolanaTokenAccounts()` y `useSolanaTokenBalance()` comparten una máquina de estados, idéntica a la de los composables de Vue:

- **`refresh()` rechaza en lugar de resolver cuando falla**, y resuelve con `null` cuando una entrada está vacía. Un `await refresh()` sin `try`/`catch` lanza. Enlazarlo directamente a `@click` está bien —Vue se traga el rechazo— pero los llamadores escritos a mano deben gestionarlo. `useSolanaRequest()` es la excepción y sigue resolviendo con el resultado del intento.
- **Los datos vuelven a su valor vacío cuando una lectura falla.** El último balance correcto no permanece junto a un `error` nuevo. Ramifica con `error` para elegir qué renderizar.

Una dirección que no se puede parsear informa `INVALID_ADDRESS` en `error` y nunca llega al RPC. Ver [Leer cuentas](/guides/account-reads#semántica-de-refresh-y-de-errores).

## Manejo de errores

Los composables autoimportados de Nuxt exponen las mismas refs normalizadas `SolanaError | null` que `@vue-solana/vue`. Usa valores estables `error.value.code` para ramas de UI y conserva `error.value.cause` para registrar fallos originales de wallet, RPC, análisis, timeout o storage.

```vue
<script setup lang="ts">
const { error, execute } = useSolanaSignAndSendTransaction();

const message = computed(() => {
  switch (error.value?.code) {
    case "NO_WALLET_SELECTED":
      return "Elige una wallet primero.";
    case "USER_REJECTED":
      return "La solicitud de wallet fue rechazada.";
    case "TRANSACTION_TIMEOUT":
      return "La transacción está tardando más de lo esperado.";
    case "RPC_FAILURE":
      return "La solicitud RPC de Solana falló.";
    default:
      return null;
  }
});
</script>
```

## Leer datos de cuenta

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");
const signature = ref("PASTE_A_TRANSACTION_SIGNATURE");

const account = useSolanaAccountInfo(address, { commitment: "confirmed" });
const programAccounts = useSolanaProgramAccounts(programId, {
  dataSlice: { offset: 0, length: 32 },
  filters: [{ dataSize: 165 }],
});
const signatureStatus = useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 });
</script>
```

Usa `useSolanaProgramAccounts()` con cuidado en nodos RPC públicos. Prefiere filtros estrechos, usa `dataSlice` para lecturas parciales y evita sondear escaneos amplios.

## Estado de wallet

```vue
<script setup lang="ts">
const { wallets, selectedWallet, refreshWallets, selectWallet } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>

<template>
  <section>
    <button type="button" @click="refreshWallets">Actualizar wallets</button>

    <button
      v-for="wallet in wallets"
      :key="wallet.name"
      type="button"
      @click="selectWallet(wallet)"
    >
      {{ wallet.name }}
    </button>

    <p>Seleccionada: {{ selectedWallet?.name ?? "Ninguna" }}</p>
    <p>Conectada: {{ connected }}</p>
    <p>Dirección: {{ publicKey }}</p>
    <button type="button" :disabled="!selectedWallet || connected" @click="connect">
      Conectar
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Desconectar</button>
  </section>
</template>
```

Las wallets de extensión de navegador se descubren mediante Solana Wallet Standard. Las wallets Android Mobile Wallet Adapter se registran mediante `@solana-mobile/wallet-standard-mobile` en clientes Android Chrome soportados y se exponen mediante la misma lista de wallets. Las entradas iOS Phantom, Solflare y Backpack se exponen mediante enlaces universales específicos de wallet en navegadores iOS. `refreshWallets()` solo actualiza la lista de wallets descubiertas, y `selectWallet()` solo configura la wallet activa. `connected` permanece false hasta que `connect()` tiene éxito, incluso si la extensión expone cuentas autorizadas previamente después de refrescar la página.

## Firma de mensajes

```vue
<script setup lang="ts">
const { connected, canSignMessage } = useSolanaWallet();
const { signature, status, error, execute } = useSolanaSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Iniciar sesión en example.com"));
}
</script>
```

La firma de mensajes es para desafíos de propiedad de wallet o autenticación. No es firma de transacciones y no autoriza cambios de estado on-chain. Las wallets que no exponen firma de mensajes reportan `canSignMessage` como false y `execute()` rechaza con un error de wallet no soportada.

## Firmar, enviar y confirmar una transacción

Usa `useSolanaSignAndSendTransaction()` desde una acción de usuario del lado del cliente cuando la wallet conectada debe firmar y enviar una transacción. Pasa `confirm: true` cuando la UI debe esperar confirmación en vez de detenerse después del envío de la firma.

```vue
<script setup lang="ts">
import type { SolanaTransaction } from "@vue-solana/nuxt/kit";

const { connected, canSignTransaction } = useSolanaWallet();
const { signature, confirmation, status, loading, error, execute } =
  useSolanaSignAndSendTransaction();

const canSubmit = computed(() => connected.value && canSignTransaction.value && !loading.value);

async function submitTransaction(transaction: SolanaTransaction) {
  // Construye el mensaje de la transacción con @vue-solana/nuxt/kit y serialízalo a bytes de la red (wire) primero.
  await execute(transaction, {
    confirm: true,
    confirmation: { commitment: "confirmed", timeoutMs: 120_000 },
  });
}
</script>

<template>
  <section>
    <button type="button" :disabled="!canSubmit" @click="submitTransaction">
      Enviar transacción
    </button>
    <p>Estado: {{ status }}</p>
    <p v-if="signature">Enviada: {{ signature }}</p>
    <p v-if="confirmation">Confirmada en {{ confirmation.commitment }}</p>
    <p v-if="error">No se puede completar la transacción.</p>
  </section>
</template>
```

El estado pasa de `sending` a `sent` después del envío RPC. Cuando la confirmación está activada, luego pasa por `confirming` y termina en el commitment alcanzado, como `confirmed` o `finalized`. Si la confirmación agota el tiempo después del envío, `signature` sigue disponible para que la app pueda mostrar un enlace de explorador o sondear el estado de firma antes de reintentar.

Las transacciones enviadas por el cliente son diferentes: `useSolanaSendTransaction()` y `useSolanaSendTransactions()` usan el executor oficial de planes RPC. El executor espera `confirmed` antes de que `execute()` resuelva, así que su estado `sent` significa que la operación de envio y confirmación del cliente termino. No muestran popup de wallet; instala un `payer` en un plugin Vue solo de cliente. No intentes configurar un `payerSecretKey` crudo en la configuración runtime publica de Nuxt.

Los prompts de wallet deben activarse mediante interacción del usuario después de la hidratación. No llames a `execute()` durante SSR, en rutas de servidor ni automáticamente al cargar la página.

## Confirmar una firma existente

Usa `useSolanaTransactionConfirmation()` cuando ya tienes una firma y quieres estado de confirmación reactivo.

```vue
<script setup lang="ts">
const signature = ref("PASTE_TRANSACTION_SIGNATURE");
const { confirmation, status, error, confirm } = useSolanaTransactionConfirmation({
  commitment: "confirmed",
  timeoutMs: 60_000,
});

async function confirmCurrentSignature() {
  await confirm(signature.value);
}
</script>

<template>
  <section>
    <button type="button" @click="confirmCurrentSignature">Confirmar firma</button>
    <p>Estado: {{ status }}</p>
    <p v-if="confirmation">Alcanzó {{ confirmation.commitment }}</p>
    <p v-if="error">No se puede confirmar la firma.</p>
  </section>
</template>
```

## Seguir estado de firma

Usa `useSolanaSignatureStatus()` cuando necesitas comprobaciones continuas de estado para una firma enviada. Esto es útil después de un timeout porque una transacción podría aterrizar aún después de que la UI dejó de esperar.

```vue
<script setup lang="ts">
const signature = ref("PASTE_TRANSACTION_SIGNATURE");
const { status, loading, error, refresh, stopPolling } = useSolanaSignatureStatus(signature, {
  pollIntervalMs: 2_000,
});

onBeforeUnmount(() => {
  stopPolling();
});
</script>
```

Para enlaces de explorador, usa el cluster configurado. Los enlaces de devnet deberían incluir `?cluster=devnet`; tanto `mainnet` como el alias heredado `mainnet-beta` no deberían incluir query de cluster.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

## App de ejemplo

Para un flujo Nuxt completo y ejecutable, consulta el [Nuxt example](/examples/nuxt).
