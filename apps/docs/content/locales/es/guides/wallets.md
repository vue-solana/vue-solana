---
title: "Wallets"
description: Descubre wallets, selecciona una wallet activa, conecta, desconecta y comprueba capacidades.
ogSection: Guides
surroundOrder: 8
---

Vue Solana expone wallets de extensión de navegador, wallets Android Mobile Wallet Adapter y enlaces de wallets de navegador iOS admitidas mediante un único flujo de wallet.

Usa `useWallets()` para descubrir y seleccionar una wallet. Usa `useWallet()` para conectar, desconectar, leer la dirección activa y comprobar capacidades de la wallet.

El soporte actual de wallets se basa en estas librerías:

- Wallets de extensión de navegador: `@wallet-standard/app`, `@wallet-standard/base`, `@wallet-standard/features` y `@solana/wallet-standard-features`.
- Wallets nativas móviles Android: `@solana-mobile/wallet-standard-mobile`, que registra Solana Mobile Wallet Adapter como Wallet Standard en runtimes compatibles de Android Chrome mobile web y PWA.
- Wallets de navegador iOS: enlaces universales específicos de wallet para Phantom, Solflare y Backpack.
- Primitivas de Solana y helpers de transacción: tipos y constructores de mensajes de `@solana/kit`, reexportados por completo a través de `@vue-solana/vue/kit`, `@vue-solana/nuxt/kit` y `@vue-solana/core/kit`.

## Fuentes De Wallet

Las fuentes actuales de wallet son:

- Wallets de extensión de navegador mediante Solana Wallet Standard.
- Android Mobile Wallet Adapter mediante registro Wallet Standard en clientes Android Chrome compatibles.
- Enlaces de wallets de navegador iOS para wallets admitidas como Phantom, Solflare y Backpack.

Todas las fuentes aparecen en la misma lista de wallets descubiertas. Las apps no deberían construir flujos públicos separados para wallets de navegador, Android e iOS salvo que necesiten texto de UI específico de plataforma.

## Matriz De Soporte

| Ruta de wallet                  | Estado                                   | Como aparece                                            | Notas                                                                 |
| ------------------------------- | ---------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------- |
| Wallets de extensión navegador  | Admitido                                 | `platform: "browser"`, `source: "wallet-standard"`      | Usa registro Solana Wallet Standard.                                  |
| Wallets nativas móviles Android | Admitido en Android Chrome y Chrome PWAs | `platform: "mobile"`, `source: "mobile-wallet-adapter"` | Registrado mediante `@solana-mobile/wallet-standard-mobile`.          |
| Wallets de navegador iOS        | Admitido para enlaces configurados       | `platform: "mobile"`, `source: "deep-link"`             | Phantom, Solflare y Backpack se exponen mediante enlaces universales. |
| Objetos wallet manuales/custom  | Admitido                                 | Wallet proporcionada por la app                         | Debe implementar la interfaz `SolanaWallet`.                          |
| Wallets desktop nativas         | No soportado aún                         | No expuesto por defecto                                 | Metadata `protocol-link` reservada para adaptadores futuros.          |

Lo que funciona hoy:

- Descubrir wallets de todas las fuentes admitidas en una sola lista `wallets`.
- Seleccionar una wallet activa sin conectarla inmediatamente.
- Persistir metadata de identidad de la wallet seleccionada para flujos de reconexión opcionales.
- Conectar, desconectar, firmar mensajes, firmar transacciones y firmar/enviar transacciones cuando la wallet seleccionada admite esas capacidades.
- Desconectar todas las demás wallets descubiertas al conectar una, para que solo una wallet quede autorizada.
- Renderizar UI de capacidades no admitidas desde `canSignMessage`, `canSignTransaction`, `canSignAllTransactions` y `canSignAndSendTransaction`.

Lo que no está incluido aún:

- Un modal de wallet o paquete de UI integrado.
- Adaptadores de enlaces de protocolo para wallets desktop nativas.
- Prompts de wallet del lado del servidor.
- Manejo de claves privadas o frases semilla.

## Flujo De Wallet En Vue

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

Seleccionar una wallet no la conecta. La wallet permanece desconectada hasta que `connect()` se resuelve correctamente.

Conectar una wallet también desconecta todas las demás wallets descubiertas. Solo una wallet queda autorizada para la app a la vez, lo cual importa porque una extensión autorizada antes puede seguir respondiendo a solicitudes de firma: es la causa habitual de que la wallet equivocada pida confirmar un `signMessage`.

## Flujo De Wallet En Nuxt

Nuxt autoimporta el mismo flujo de wallet con `useSolanaWallets()` y `useSolanaWallet()`.

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>
```

Dispara trabajo de wallet en el cliente desde acciones del usuario. Los prompts de wallet no deben ejecutarse durante SSR.

## Comprobaciones De Capacidades

Las wallets pueden admitir distintas funciones. Comprueba capacidades antes de renderizar acciones.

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

Para código independiente del framework, usa las aserciones de wallet de `@vue-solana/core/wallet`.

```ts
import { assertWalletCanSign, assertWalletConnected } from "@vue-solana/core/wallet";

assertWalletConnected(wallet);
console.log(wallet.publicKey);

assertWalletCanSign(wallet);
const signed = await wallet.signTransaction(transaction);
```

Las wallets iOS por deep link (enlaces universales de Phantom, Solflare y Backpack) no exponen `signMessage`. Para esas wallets, `canSignMessage` es `false`; muestra un estado deshabilitado o no disponible con una breve explicación en lugar de un botón genérico de firmar mensaje.

## Auto Connect

`autoConnect` reconecta solo una identidad de wallet que el usuario seleccionó previamente y que se descubre de nuevo en el cliente.

Una wallet que el usuario dejó conectada se restaura tras recargar la página aunque `autoConnect` esté desactivado. La restauración es una conexión silenciosa (`connect({ silent: true })`): una wallet que respeta el indicador `silent` de Wallet Standard solo informa una autorización que ya concedió, sin mostrar un aviso ni abrir una app de wallet. `silent` es una sugerencia, no una garantía, así que una wallet que lo ignora puede mostrar su aviso de conexión al cargar la página. Si la wallet ya no autoriza el sitio, queda desconectada. Un `disconnect()` explícito olvida la sesión.

Vue Solana almacena solo metadata de identidad de wallet en `localStorage["vue-solana:selected-wallet"]`: `name`, `platform`/`source` cuando están disponibles, y `connected: true` mientras la wallet está conectada. Nunca almacena claves privadas, datos de sesión ni datos de transacción.

Llama `selectWallet(null)` cuando los usuarios limpien explícitamente la selección de wallet. Llama `setWallet(customWallet)` desde `useWallet()` solo cuando tu app posee un objeto wallet personalizado; la UI normal de la app debe seleccionar desde `useWallets()`.

Si local storage no está disponible, la selección de wallet sigue funcionando para la sesión actual de la página, pero la restauración persistida puede fallar con un error normalizado `STORAGE_FAILURE`.

### Reintentar tras un descubrimiento tardío de la wallet

Las extensiones de navegador inyectan su proveedor Wallet Standard en momentos distintos, y una wallet bloqueada puede rechazar la restauración silenciosa incluso después de ser descubierta. Vue Solana hace un único intento de conexión automática durante el arranque de la app; si ese intento ocurre antes de que la extensión responda, se consume y la wallet permanece desconectada hasta que algo lo reintente.

`useWallet()` expone `retryAutoConnect()` para esa carrera. Solo reintenta una sesión que el intento de arranque habría restaurado: una wallet que el usuario dejó conectada o, con `autoConnect`, una seleccionada previamente. Siempre usa la semántica de `connect({ silent: true })`, así que no añade un aviso propio.

```vue
<script setup lang="ts">
import { watch } from "vue";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets } = useWallets();
const { retryAutoConnect } = useWallet();

// La lista crece cuando una extensión de navegador termina de inyectarse.
watch(wallets, () => {
  void retryAutoConnect();
});
</script>
```

Nuxt expone la misma acción desde `useSolanaWallet()`. Es seguro llamarla repetidamente: las llamadas concurrentes comparten un intento y resuelve `false` cuando no hay nada que restaurar. Cuando el usuario se desconecta, una restauración silenciosa se rechaza con `USER_REJECTED` o la wallet informa que no hay autorización previa, se detiene durante el resto de la sesión de la página; volver a seleccionar una wallet lo habilita de nuevo. Nunca rechaza ni escribe un error normalizado en la ref compartida `error`, así que es segura dentro de watchers, timers y bucles de reintento.

### Pestañas de retorno de iOS y restauración silenciosa

Para las wallets de deep link de iOS, `connect({ silent: true })` solo restaura: consume los parámetros de callback ya presentes en la URL actual y luego informa de la sesión almacenada en el almacenamiento compartido. Nunca inicia un enlace de wallet. Sin callback ni sesión almacenada, se resuelve con la wallet aún desconectada; una nueva autorización de wallet la inicia una acción visible que llama a `connect()` sin `silent`.

El plugin de Vue consume los parámetros de callback durante el bootstrap y reconstruye el descubrimiento después de almacenar la sesión, para que la pestaña de retorno muestre la cuenta restaurada. Cuando la wallet responde en otra pestaña, esa pestaña almacena la sesión y la pestaña que inició el enlace se resuelve mediante el evento `storage` (`waitForIosWalletSession()` en core); su propia URL no tiene parámetros de callback. Si tu app gestiona el callback por su cuenta con `iosWallet: { autoHandleCallback: false }`, consúmelo pronto y llama a `refreshWallets()` después para que aparezca la cuenta restaurada. Un `disconnect()` explícito, o una restauración silenciosa rechazada con `USER_REJECTED`, impide nuevas restauraciones silenciosas hasta que se vuelva a seleccionar la wallet.

## Firma De Mensajes Para Auth

La firma de mensajes prueba el control de una wallet para autenticación off-chain. No autoriza una transacción on-chain. Usa texto de desafío claro y verifica en tu backend.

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

Mantén los nonces de un solo uso y corta vida. No uses errores crudos de wallet o RPC como errores de autenticación visibles al usuario.

## Wallets Móviles

El registro Android Mobile Wallet Adapter está habilitado por defecto en el plugin Vue y el módulo Nuxt en clientes Android Chrome compatibles.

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

Pasa `mobileWallet: false` para deshabilitar el registro de Android Mobile Wallet Adapter.

Los enlaces de wallets iOS están habilitados por defecto en navegadores iOS. Pasa opciones `iosWallet` para personalizar identidad de app, URL de redirección, chains, cluster o almacenamiento. Pasa `iosWallet: false` para deshabilitar el descubrimiento de enlaces de wallets iOS.

Una solicitud pendiente de deep link y la sesión de wallet que la sigue se escriben en `localStorage` bajo `vue-solana:ios-wallet:*`, porque iOS puede entregar la respuesta del wallet a una pestaña o contexto de navegación distinto del que abrió el enlace, y `sessionStorage` es por pestaña. La sesión contiene un par de claves de cifrado dapp efímero y el token de sesión emitido por el wallet, nunca una clave privada. Otras pestañas ven la escritura mediante el evento `storage` y renuevan el descubrimiento, así que una conexión completada en una pestaña de retorno también aparece en la pestaña que abrió el enlace. Pasa `storage: "session"` para mantener ese estado en `sessionStorage`; el callback debe llegar entonces a la misma pestaña. Si el callback llega en otra pestaña y la wallet rechaza o cancela, la pestaña que inició el flujo rechaza con el mismo `SolanaError`; si nunca llega un callback, rechaza con `REDIRECT_TIMEOUT` tras diez minutos. Un segundo lanzamiento para la misma wallet reemplaza la solicitud anterior y hace fallar ese lanzamiento anterior con `WALLET_FAILURE`. Las solicitudes pendientes y los registros de fallo del handoff caducan a los diez minutos y se limpian al escribir y en el siguiente arranque.

Notas de Android:

- El registro Android MWA es solo de cliente y no hace nada durante SSR.
- Se espera que funcione solo en navegadores Android servidos en un contexto seguro (HTTPS) que admitan el bridge mobile wallet adapter.
- El traspaso a la wallet puede salir del navegador y volver a la app; conserva estado de UI para que los usuarios puedan ver la firma enviada después de la redirección.
- Vue Solana adapta wallets MWA a la misma interfaz `SolanaWallet` que las wallets de extensión.
- El paquete mobile wallet maneja UI de fallback para wallet no instalada mediante su handler predeterminado wallet-not-found.
- Los navegadores pueden mostrar un prompt de Local Network Access una sola vez antes de que MWA pueda conectar con una app wallet instalada.
- La identidad de app predeterminada de MWA toma su nombre de `<meta name="application-name">`, luego de `og:site_name` y luego del host, nunca del título de la página: las wallets vinculan la autorización a la identidad, así que debe ser la misma en cada página e idioma. Define `mobileWallet.appIdentity` para fijarla explícitamente.
- Phantom en Chrome para Android rechaza la autorización MWA guardada en cada solicitud de firma, incluso justo después de conectar. Vue Solana pide entonces una autorización nueva en la misma visita a la wallet, así que Phantom muestra una pantalla para aprobar la app antes de cada solicitud de mensaje o transacción. Es el comportamiento esperado; las wallets que aceptan la autorización guardada van directamente a la solicitud.
- Firmar y enviar con MWA en Android hace que la wallet firme y que la transacción se envíe por el RPC de tu app, no por el de la wallet. Phantom nunca responde a la solicitud de firmar y enviar de MWA, por eso no aparecía la solicitud de pago. Las opciones de envío como `skipPreflight` se aplican a tu RPC.
- Para envíos de transacciones Android MWA, Vue Solana pide a la wallet móvil que firme y luego envía la transacción firmada a través de la conexión RPC de la app cuando la wallet admite `signTransaction`. Esto mantiene la firma devuelta bajo control de la app y evita un caso límite de traspaso móvil donde la wallet envía correctamente pero la página del navegador no recibe la respuesta del wallet adapter.

Notas de iOS:

| Capacidad                  | Comportamiento actual                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Descubrimiento             | Entradas de Phantom, Solflare y Backpack pueden aparecer en navegadores iOS.                                               |
| Conexión                   | Usa enlaces universales específicos de wallet y callbacks de redirección.                                                  |
| Manejo de sesión           | Las apps deben manejar estado de callback antes de asumir conexión tras la redirección.                                    |
| Almacenamiento             | Las solicitudes pendientes y las sesiones usan `localStorage` por defecto; `storage: "session"` opta por `sessionStorage`. |
| Firma de mensajes          | No la exponen las wallets iOS por deep link; `canSignMessage` es `false`.                                                  |
| Transacciones              | La capacidad depende del enlace de wallet y los datos de sesión devueltos.                                                 |
| Apps nativas en Safari Mac | No implementado.                                                                                                           |

Si usas helpers core de iOS directamente, llama `handleSolanaIosWalletCallback()` temprano en el arranque del cliente para validar y descifrar datos de redirección antes de que la app lea estado de wallet.

Para una ruta de callback propia, inspecciona la URL con los helpers exportados en lugar de hardcodear nombres de parámetros:

```ts
import {
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
} from "@vue-solana/core/ios-wallet";

const url = new URL(window.location.href);

if (hasIosWalletCallbackParams(url)) {
  // Lee solo los parámetros que tu app necesita antes de consumir el callback.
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

`IOS_WALLET_REQUEST_ID_PARAM` (`vue_solana_ios_request_id`) también es reconocido por `hasIosWalletCallbackParams()` y el handler lo elimina. Es un id interno de correlación para solicitudes pendientes, así que la mayoría de apps deberían ignorarlo.

Por defecto, Vue Solana gestiona esto durante el arranque del plugin. El módulo de Nuxt registra el plugin cliente con `order: -10`, pero el plugin de Vue programa el trabajo de arranque en un `setTimeout(...)`; durante ese refresco comprueba `hasIosWalletCallbackParams()`, carga el handler de callback de iOS de forma diferida y llama a `handleSolanaIosWalletCallback({ clearUrl: true, storage })`.

Si tu app debe leer los parámetros de callback en bruto antes de que Vue Solana los limpie, desactiva el manejo automático:

```ts
import { createSolanaPlugin } from "@vue-solana/vue";

createSolanaPlugin({
  cluster: "devnet",
  iosWallet: { autoHandleCallback: false },
});
```

Con `autoHandleCallback: false`, Vue Solana no inspecciona ni limpia los parámetros de callback y no importa el handler de callback. El descubrimiento normal de wallets sigue funcionando. Después de que tu app lea la URL, llama tú mismo a `handleSolanaIosWalletCallback({ clearUrl: true, storage })` (usa el mismo modo `storage` que en la configuración del plugin). En Nuxt, también puedes definir `solana.clientPlugin: false` cuando la app necesite control manual total sobre la instalación del plugin.

## Interfaz Manual De Wallet

Las integraciones de wallet personalizadas pueden proporcionar un objeto `SolanaWallet` directamente mediante el plugin Vue o `setWallet()`.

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

Los objetos wallet manuales nunca deben exponer claves privadas a Vue Solana. Mantén la custodia de claves dentro del proveedor de wallet.

## Helpers Core Directos

Usa helpers core directos solo cuando estés construyendo tu propia capa de integración de wallets.

```ts
import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
import { getRegisteredSolanaWallets } from "@vue-solana/core/wallet-standard";

registerSolanaMobileWallet();

const wallets = getRegisteredSolanaWallets();
```

Si usas helpers core de iOS directamente, llama `handleSolanaIosWalletCallback()` antes de depender de una conexión de wallet iOS devuelta tras redirección.

## Notas De Seguridad

- Nunca solicites claves privadas a los usuarios.
- Las solicitudes y sesiones de wallets iOS contienen credenciales (un par de claves de cifrado efímero y un token de sesión del wallet), así que trata las claves de almacenamiento `vue-solana:ios-wallet:*` como secretos: nunca las copies en logs, URLs ni peticiones al servidor, y llama `disconnect()` para borrarlas. `storage: "session"` limita su vida a una sola pestaña.
- Trata nombres, iconos y metadata de wallets como datos de visualización no confiables.
- Pide una acción explícita del usuario antes de firmar mensajes o transacciones.
- Muestra UI deshabilitada o explicativa para capacidades no admitidas en lugar de intentar llamadas de wallet a ciegas.
- Mantén devnet como predeterminado para ejemplos y tutoriales; usa `mainnet` solo cuando se pretendan fondos reales.

Referencias oficiales:

- <a href="https://github.com/wallet-standard/wallet-standard" target="_blank" rel="noopener noreferrer">Wallet Standard</a>
- <a href="https://github.com/anza-xyz/wallet-adapter/tree/master/packages/wallets/wallet-standard" target="_blank" rel="noopener noreferrer">Solana Wallet Standard</a>
- [Documentación De Solana](https://solana.com/docs)

## Recetas de UI

Vue Solana documenta patrones de UI copiables en lugar de entregar una biblioteca de componentes. Empieza por la [guía de wallets](/es/guides/wallets) y la [guía de transacciones](/es/guides/transactions). Las recetas actuales son:

- Botón de conexión: la acción de conexión en la guía de wallets, deshabilitada hasta que se seleccione una wallet y mientras está conectando o ya conectada.
- Lista de wallets: los resultados de descubrimiento de `useWallets()` en la guía de wallets.
- Chip de cuenta: el `publicKey` conectado de `useWallet()` en la guía de wallets.
- Insignia de estado de transacción: `status`, `signature` y `confirmation` de `useSignAndSendTransaction()` en la guía de transacciones.
- Lista de actividad de solo lectura: `items`, `hasMore` y `loadMore()` de `useTransactionHistory()` en la guía de transacciones.

Copia y adapta estos fragmentos en tus propios componentes. Para solicitar una receta nueva o ampliar una existente, abre una [solicitud de receta de UI](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Busca primero en los issues existentes; las solicitudes repetidas son la señal para decidir si hace falta un plan de UI independiente.
