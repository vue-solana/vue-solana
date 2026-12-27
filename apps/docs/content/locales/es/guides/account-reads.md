---
title: "Lecturas de cuentas"
description: Lee balances, datos de cuenta, cuentas de programa y estado de firmas de forma segura desde Vue o Nuxt.
ogSection: Guías
surroundOrder: 9
---

Vue Solana incluye composables para rutas comunes de lectura en Solana: balances, información de cuenta, cuentas de programa y estado de firmas.

Usa esta guía cuando tu app necesite leer estado de la cadena sin firmar una transacción.

## Parsear direcciones

El código agnóstico al framework puede normalizar una dirección Solana con `parseAddress()`.

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()` acepta un `Address`, string de dirección, objeto tipo ref, getter, `null` o `undefined`. Las direcciones string inválidas lanzan `INVALID_ADDRESS`.

## Leer balance en Vue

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

## Leer información de cuenta

Usa `useAccountInfo()` para una sola cuenta.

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

El composable devuelve datos normalizados de la cuenta (`executable`, `lamports`, `owner`, `space` y `data` decodificado en bytes) y limpia estado obsoleto cuando la dirección se vuelve `null` o inválida. Llama a `refresh()` para releer la cuenta bajo demanda.

Pasa `subscribe: true` para mantener la cuenta al día mediante `accountNotifications`. El modo en vivo es opcional (`false` por defecto), requiere un cliente con suscripciones RPC (`wsEndpoint`) y se detiene automáticamente al eliminarse el scope del componente. `refresh()` sigue rechazando en caso de error y resolviendo con `null` para una dirección vacía/inválida.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## Leer cuentas de programa

Usa `useProgramAccounts()` para cuentas propiedad de un program id.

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

> Advertencia: los escaneos de cuentas de programa pueden ser costosos. Usa filtros estrechos, `dataSlice`, filtros `tokenAccountState`/memcmp/data-size y `sortResults: false` cuando el orden no importe. Para lecturas de producción, añade caché, paginación, indexación o infraestructura RPC dedicada.

## Clients de programa generados

Los clientes generados de Kit/Codama ya saben codificar y decodificar sus cuentas, eventos e instrucciones. Vue Solana acepta esos códecs directamente: `ProgramCodec` solo requiere un método `decode(bytes)`, por lo que no hacen falta un analizador de IDL, generación de código ni un registro de programas.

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

`ProgramAccountSnapshot` contiene `address`, `data`, `slot`, `exists` y, cuando están disponibles, `owner` y `lamports`. Las direcciones o códecs no válidos informan `INVALID_INPUT`; un cliente sin el método RPC necesario informa `MISSING_CLIENT_CAPABILITY`; y los fallos de transporte o decodificación informan `RPC_FAILURE`. Las lecturas y suscripciones aceptan `commitment` y `abortSignal`.

En Vue o Nuxt, los composables añaden entradas reactivas, reemplazan el trabajo obsoleto y cierran las suscripciones:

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

`useProgramAccount()` expone `data`, `status`, `error` y `refresh()`; usa `subscribe: false` para una lectura única. `useProgramEvents()` conserva los lotes de eventos más recientes y cierra el flujo cuando cambia su entrada. `useProgramInstruction()` no envía nada hasta llamar a `send()`, informa `pending` y después `confirmed`, y `refresh()` lee el estado de confirmación de la última firma. Un `refresh()` fallido informa `error`; uno posterior correcto lo limpia. Los alias de Nuxt son `useSolanaProgramAccount()`, `useSolanaProgramEvents()` y `useSolanaProgramInstruction()`.

## Portafolio de tokens

`useTokenPortfolio()` agrega las cuentas de tokens SPL clásicas de un propietario, resuelve los decimales del mint cuando la cuenta del mint está disponible y expone `items`, `byMint`, `totals`, `loading`, `error` y `refresh()`. Vuelve a leer cuando cambia el propietario y se invalida con notificaciones de slot cuando el cliente las admite.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

La lista de cuentas proviene de llamadas RPC a `getTokenAccountsByOwner`, no de un índice. Los precios y los metadatos de tokens son responsabilidad de la aplicación. Pasa `{ includeToken2022: true }` para usar en su lugar la lectura independiente de Token-2022.

`portfolio` expone el resultado completo, incluido `unresolvedMints`. `items`, `byMint` y `totals` se derivan solo de la última lectura correcta: una actualización fallida o un propietario modificado los vacía en lugar de mostrar importes obsoletos junto a un `error` reciente. `commitment`, `invalidateOnSlot` y `includeToken2022` aceptan refs o getters, y cambiarlos vuelve a ejecutar la lectura. Como `refresh()` proviene de `useRequest`, se resuelve con `undefined` cuando falla en lugar de rechazar; representa `error` en la interfaz.

Cuando la invalidación por slot está activa, `slotStatus` y `slotError` informan del estado de la suscripción. Las notificaciones de slot que llegan durante una lectura en curso se agrupan en una única lectura posterior. Un propietario `null` desactiva tanto la lectura como la suscripción de slots.

## Leer estado de firma

Usa `useSignatureStatus()` para rastrear una firma de transacción conocida.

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

Usa polling para UI de progreso de corta duración. Evita polling indefinido desde páginas de alto tráfico.

## Autoimports de Nuxt

Nuxt expone los mismos helpers de lectura como composables autoimportados:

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

Los composables de Nuxt pueden llamarse durante SSR y devuelven estado inerte hasta que la hidratación proporciona el contexto real del cliente. Dispara actualizaciones de red desde hooks de ciclo de vida del cliente o acciones de usuario cuando los datos dependen de contexto solo disponible en navegador.

## Inputs nulos e inválidos

Los composables de lectura limpian estado sin llamar a RPC cuando la dirección, program id o firma es `null`.

Las direcciones string inválidas limpian datos obsoletos, establecen `error` y no llaman al método RPC. Ramifica con `error.value.code` para mensajes orientados al usuario; una dirección que no se puede parsear informa `INVALID_ADDRESS`.

## Semántica de refresh y de errores

`useBalance`, `useAccountInfo`, `useProgramAccounts`, `useTokenAccounts` y `useTokenBalance` comparten una única máquina de estados, así que se comportan igual en tres casos fáciles de confundir.

**`refresh()` rechaza; no resuelve cuando hay error.** Resuelve con el nuevo valor si tiene éxito, con `null` si una entrada está vacía, y rechaza con un `SolanaError` normalizado en caso contrario. Un `@click="refresh"` a secas está bien porque Vue se traga el rechazo, pero el código escrito a mano debe gestionarlo:

```ts
// Sin estado de error en una promesa rechazada, esto no hace nada útil.
await refresh();

// Await y reportar.
try {
  await refresh();
} catch (cause) {
  console.error(cause);
}
```

`useRequest()` es la excepción: su `refresh()` resuelve con el resultado del intento en lugar de rechazar.

**Los datos vuelven a su valor vacío cuando una lectura falla.** Un balance cargado previamente no se queda en pantalla junto a un error nuevo, porque un valor obsoleto junto a un error se lee como dato actual cuando no lo es. Ramifica con `error` para decidir qué renderizar:

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">Cargando…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**Resultados de solo lectura en `useTokenBalance`.** Sus `balance` y `decimals` son refs computadas derivadas de una única lectura. Lelos; asignarles no tiene efecto.

## Checklist de coste RPC

- Prefiere lecturas directas de una sola cuenta cuando sea posible.
- Usa filtros para escaneos de cuentas de programa.
- Usa `dataSlice` cuando solo necesites parte de los datos de cuenta.
- Evita escaneos amplios desde landing pages o cada navegación de ruta.
- Evita intervalos de polling agresivos en endpoints RPC públicos.
- Cachea o indexa datos que muchos usuarios pedirán repetidamente.
