---
title: "RPC Y Clusters"
description: Configura clusters de Solana, endpoints RPC, endpoints WebSocket y helpers de cliente.
ogSection: Guías
surroundOrder: 7
---

Vue Solana mantiene la configuración de clusters y endpoints compartida entre `@vue-solana/core`, `@vue-solana/vue` y `@vue-solana/nuxt`.

Usa esta guía cuando necesites elegir un cluster, proporcionar un endpoint RPC personalizado o entender qué exponen los composables RPC.

## Nombres de Clusters

Los nombres de cluster admitidos son:

- `devnet`
- `testnet`
- `mainnet`
- `mainnet-beta` (alias heredado de `mainnet`)
- `localnet`

Usa `mainnet` para la mainnet de Solana. Este es el nombre oficial del mainnet de Solana. La grafía heredada `mainnet-beta` sigue siendo aceptada y redirige al mismo endpoint.

`devnet` es el valor predeterminado porque es el cluster más seguro para ejemplos y desarrollo.

## Configuración Core

Usa `@vue-solana/core/rpc` cuando quieras configuración de cliente agnóstica al framework.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "devnet",
  commitment: "confirmed",
});

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

`createSolanaContext()` devuelve el `cluster` resuelto, el `endpoint` HTTP, los `endpoints` ordenados, el `wsEndpoint` WebSocket y un `client` de Kit cuyo `rpc` envía solicitudes RPC.

## Endpoints RPC Personalizados

Las aplicaciones de producción normalmente deberían usar un proveedor RPC dedicado en lugar de endpoints públicos de cluster.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://your-rpc.example.com",
  commitment: "confirmed",
});
```

Si se omite `wsEndpoint`, Vue Solana lo deriva del endpoint HTTP convirtiendo `https` a `wss` y `http` a `ws`.

```ts
import { getWebSocketEndpoint } from "@vue-solana/core/clusters";

const wsEndpoint = getWebSocketEndpoint("https://api.devnet.solana.com");
```

## Configuración de RPC alojado

El endpoint de devnet integrado basta para una primera lectura. Para un ejemplo que piensas conservar, o para una aplicación que usa suscripciones WebSocket, crea un endpoint gratuito con clave en un proveedor como [Chainstack](https://chainstack.com/pricing/) o [Alchemy](https://www.alchemy.com/pricing). Los [conceptos de clusters](/es/concepts/clusters#proveedores-rpc-alojados) comparan los planes gratuitos y sus ventajas y desventajas.

Pasa la URL HTTP del proveedor como `endpoint`:

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint` es opcional. Vue Solana convierte `https` en `wss` automáticamente, por lo que la URL WebSocket se deriva de la URL HTTP anterior. Pasa `wsEndpoint` explícitamente solo cuando el proveedor use otro host o puerto.

En Nuxt, guarda una clave exclusiva del servidor en la configuración runtime privada y léela con `useServerSolanaClient()`, como se muestra en [RPC del lado del servidor durante SSR](/es/guides/rpc-and-clusters#server-side-rpc-during-ssr). Nunca pongas una clave sin procesar en `runtimeConfig.public.solana`; la configuración pública se incluye en el bundle del navegador. En una aplicación puramente cliente, la cadena del endpoint es visible por diseño, así que usa la lista de dominios/IP permitidos del proveedor y mantén la clave fuera del control de versiones.

Los planes gratuitos sirven para aprender y para poco tráfico. Antes de depender de `useProgramAccounts()`, `useTokenAccounts()` o consultas históricas, comprueba qué métodos admite el proveedor: el mismo método puede estar disponible en devnet y restringido en mainnet, o requerir un plan de archivo.

## Reintentos y failover

Los proveedores RPC públicos y compartidos responden `429` cuando una clave supera su límite de tasa, y un único endpoint puede fallar de forma transitoria. Configura `endpoints` y `transport` para reintentar lecturas limitadas por tasa y hacer failover entre endpoints HTTP ordenados.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250, maxBackoffMs: 2_000 },
    failover: { strategy: "ordered" },
  },
});
```

Los valores por defecto se mantienen exactamente como antes: un endpoint, un intento, sin reintentos. Los reintentos y el failover solo se ejecutan cuando `transport` o `endpoints` los solicitan. El `endpoint` resuelto se intenta siempre primero, `endpoints` añade alternativas en orden y las URL duplicadas se eliminan.

- `retry.maxAttempts`: intentos totales entre todos los endpoints. Por defecto es `max(3, endpoints.length)` cuando se configura `retry`.
- `retry.backoffMs` / `retry.maxBackoffMs`: base y techo del backoff exponencial, con jitter activado por defecto. Una cabecera `Retry-After` del proveedor prevalece sobre el retraso calculado.
- `retry.retryOn`: reemplaza la clasificación por defecto. Por defecto el transporte reintenta HTTP `408`, `429`, `5xx`, errores JSON-RPC de límite de tasa del proveedor y fallos de red transitorios comunes. `sendTransaction`, `sendRawTransaction` y `requestAirdrop` nunca se reenvían con la política por defecto.
- `failover.strategy`: `ordered` recorre la lista una vez y luego se queda en el último endpoint; `round-robin` cicla. El failover sin un bloque `retry` hace un intento por endpoint.
- `retry.onRetry` / `failover.onFailover`: hooks de registro opcionales. Reciben números de intento, índices de endpoint y códigos de estado, nunca URL de endpoints.

Las solicitudes abortadas nunca se reintentan ni cambian de endpoint: el rechazo de un `AbortSignal` se manifiesta como el mismo `AbortError` que antes. Cuando se agota el presupuesto de intentos, el transporte lanza `RpcTransportError` con código `RPC_FAILURE`; su campo `details` informa `attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex` y el `statusCode` final sin exponer URL de endpoints. Los errores no reintentables pasan sin cambios, así que un error de validación del proveedor no se enmascara como fallo de red.

El failover es solo HTTP. `wsEndpoint` conserva su único valor y `rpcSubscriptions` nunca hace failover, de modo que las suscripciones no se reenvían ni resuscriben a tus espaldas. En Nuxt, `endpoints` y la configuración declarativa de `transport` pueden viajar por la configuración runtime pública; los hooks de función (`retryOn`, `onRetry`, `onFailover`) se descartan porque la configuración runtime debe ser serializable. Las URL de endpoints pueden contener claves de API del proveedor, así que guarda las URL con secretos en la configuración privada `runtimeConfig.solanaServer` y usa `useServerSolanaClient()` para lecturas en servidor. Instala el plugin tú mismo con `solana.clientPlugin: false` solo cuando necesites los hooks de función: eso únicamente omite el plugin del módulo, y un endpoint configurado en un plugin de navegador sigue siendo visible para cada visitante, así que nunca le des una URL con secretos.

## Configuración en Vue

Instala el plugin de Vue una vez cerca del arranque de la aplicación.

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

Luego lee el estado RPC desde componentes con `useRpc()`.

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

## Configuración en Nuxt

Configura el módulo en `nuxt.config.ts`.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    commitment: "confirmed",
  },
});
```

Nuxt guarda las opciones del módulo en runtime config público, así que las opciones deben ser serializables como JSON. El módulo Nuxt omite intencionalmente `payer` y `payerSecretKey`; nunca pongas un secreto crudo en la configuración runtime pública. Instala un `payer` efimero en un plugin solo de cliente con `clientPlugin: false`.

Los clientes directos core y Vue pueden pasar `payer` o `payerSecretKey` a `createSolanaClient()` / `createSolanaPlugin()`. El cliente por defecto usa la composición oficial `solanaRpc()`, que instala por si mismo el planner de transacciones y los ejecutores de firma y envio de planes, para las transacciones enviadas por el cliente.

Usa el composable autoimportado `useSolanaRpc()` en páginas y componentes Nuxt.

```vue
<script setup lang="ts">
const { cluster, endpoint, status, checkConnection } = useSolanaRpc();
</script>
```

El plugin runtime de navegador de Nuxt es solo de cliente, pero un plugin de servidor instala un contexto por solicitud durante SSR usando el cluster y los endpoints configurados, así que `useSolanaRpc()` renderiza el cluster configurado en vez de un `devnet` hardcodeado. El estado de wallet es inerte hasta la hidratación; mantén el trabajo de wallet en hooks de ciclo de vida de cliente o acciones de usuario.

<a id="server-side-rpc-during-ssr"></a>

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

Estas rutas importan ayudas desde las subrutas de `@vue-solana/core`. Añade `@vue-solana/core` como dependencia directa (`pnpm add @vue-solana/core`); el diseño estricto de `node_modules` de pnpm no expone paquetes transitivos al código de la app.

- `useRequest()` / `useTrackedData()` — llama directamente a `client.rpc.*` en la ruta.
- `useTokenPortfolio()` — `getTokenPortfolio(client, owner)` de `@vue-solana/core/token-portfolio`.
- `useProgramAccount()` — `fetchProgramAccount(client, input)` de `@vue-solana/core/program-client` con una lectura única; no te suscribas durante SSR.
- `useComputeBudget()` — `resolveFeePolicy(message, policy, { client })` de `@vue-solana/core/fee-policy`; estima, pero nunca firma ni envía.
- `useTransactionDiagnostics()` — `buildDiagnosticReport({ ... })` de `@vue-solana/core/diagnostics`; combina datos que ya obtuviste.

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

### Reglas del ciclo de vida de SSR

Llamar a los composables durante SSR es seguro; el estado permanece inactivo/deshabilitado hasta la hidratación.
`useProgramInstruction()` solo requiere `sendTransaction` durante la configuración. La comprobación de `payer` y el `send()` real son exclusivos del cliente; no llames a `send()` durante SSR.
Inicia las suscripciones después de la hidratación. Si los datos del flujo deben poblar el HTML, haz una lectura única en la ruta Nitro.
El descubrimiento, la firma y los avisos de wallet permanecen en componentes de cliente. Nunca muevas `wallet`, `payer` ni `payerSecretKey` a la configuración pública.

## Helpers de Endpoint

Usa `@vue-solana/core/clusters` cuando necesites los valores de endpoint incorporados sin crear un cliente.

```ts
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
} from "@vue-solana/core/clusters";

const endpoint = getClusterEndpoint(DEFAULT_CLUSTER);
const wsEndpoint = getClusterWebSocketEndpoint("devnet");
```

## Notas de Producción

- Prefiere un proveedor RPC dedicado para tráfico de producción.
- Evita escaneos amplios o frecuentes en endpoints RPC públicos.
- Usa suscripciones WebSocket intencionalmente; límpialas siempre cuando ya no las necesites.
- Trata las respuestas RPC como entrada no confiable y maneja datos ausentes, obsoletos o fallidos.
