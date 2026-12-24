---
title: Solución de problemas
description: Problemas comunes de setup, TypeScript, wallet, RPC y Nuxt.
ogSection: Soporte
surroundOrder: 4
---

Usa esta guía para diagnosticar los problemas más comunes de setup de Vue Solana en Vue, Nuxt, TypeScript, descubrimiento de wallets, llamadas RPC y transacciones. Empieza con el mensaje de error o comportamiento que coincida con tu app, luego sigue las comprobaciones en orden antes de abrir un issue.

## `@solana/web3-compat` Cannot Be Resolved

v2.0.0 elimino `@solana/web3-compat` de todos los paquetes de Vue Solana, así que un error de declaración faltante contra ese paquete casi siempre significa que tu app todavía importa desde la superficie legacy eliminada: `@vue-solana/core/web3`, `@vue-solana/vue/web3`, `@vue-solana/nuxt/web3`, o una dependencia directa de `@solana/web3-compat`.

Actualiza esas importaciones a los equivalentes de Kit — consulta la [guía de migración a Kit](/guides/migration). Si aún estás en un paquete v1.x, los paquetes v1 incluían shims de declaraciones propios del paquete para las importaciones documentadas de core, y las apps en v1 podían agregar su propio shim de `@solana/web3-compat` solo cuando importaban el paquete directamente. Actualizar a `@vue-solana/*@^2` elimina la necesidad de cualquier shim.

## `ERR_PACKAGE_PATH_NOT_EXPORTED` al usar `require` con un paquete

v3 se publica únicamente como ESM: se eliminaron la condición de exportación `require` y el campo `main` de primer nivel. Por eso un `require("@vue-solana/core")` de CommonJS falla con `No "exports" main defined`, y exigir un subpath falla con `Package subpath './kit' is not defined by "exports"`.

Convierte en ESM el módulo que hace la importación. Añade `"type": "module"` a tu `package.json`, o renombra el archivo a `.mjs`:

```js
import { createSolanaClient } from "@vue-solana/core/kit";
```

Las aplicaciones de Nuxt y Vite ya empaquetan ESM y no se ven afectadas. Si no puedes dejar CommonJS, fija `@vue-solana/*` en `^2`, que todavía incluye una build `.cjs`.

## `Vue Solana plugin is not installed`

Esto significa que código del lado cliente intento usar la conexión Solana o acciones de wallet sin instalar el plugin. Los composables actuales devuelven estado inerte seguro para SSR cuando Nuxt renderiza en el servidor, pero las operaciones RPC y de wallet reales todavía requieren el contexto del plugin cliente.

Para Vue:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

Para Nuxt, registra el modulo:

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
});
```

El módulo Nuxt mantiene el plugin Vue Solana solo en cliente en el navegador e instala un plugin de servidor separado para el contexto SSR, así que `useSolanaRpc()` renderiza el cluster configurado en el servidor. Los composables autoimportados se pueden llamar durante SSR, pero el trabajo RPC de cliente y de wallet debería ejecutarse después de la hidratación o desde acciones del usuario. Si una página necesita datos de Solana en el HTML inicial, pon la URL RPC en la configuración privada `runtimeConfig.solanaServer`, llama a `useServerSolanaClient()` de `@vue-solana/nuxt/server` en una ruta de servidor y pasa el resultado a la página con `useAsyncData()` — consulta la sección RPC del lado del servidor durante SSR en la [documentación del paquete Nuxt](/packages/nuxt). Nunca pongas una URL RPC con credenciales en `runtimeConfig.public.solana`; la configuración pública se empaqueta en el navegador.

## `No Solana wallet is configured`

No se ha seleccionado ni configurado manualmente ninguna wallet. Usa `useWallets()` o `useSolanaWallets()` para seleccionar una wallet descubierta antes de llamar `connect()` o enviar una transacción.

```ts
const { wallets, selectWallet } = useSolanaWallets();

selectWallet(wallets.value[0]);
```

Las lecturas RPC y lecturas de balance funcionan sin wallet.

## No se detectan wallets de navegador

Causas comunes:

- No hay ninguna extensión de wallet Solana instalada.
- La extensión de wallet está deshabilitada para el perfil actual del navegador.
- La app se está ejecutando en SSR o en un entorno que no es navegador.
- La wallet no implementa Wallet Standard.

Instala una wallet como Phantom, Solflare o Backpack, luego llama `refreshWallets()` después de que cargue la página.

## Mobile Wallet Adapter no se detecta

El registro web de Android Mobile Wallet Adapter funciona solo en navegadores Android servidos en un contexto seguro (HTTPS).

Causas comunes:

- La app se está ejecutando en desktop, iOS, Firefox Android, Brave Android, Opera Android u otro navegador no compatible.
- No hay una wallet movil Solana compatible instalada.
- Se paso `mobileWallet: false` al plugin Vue o al modulo Nuxt.
- El descubrimiento de wallets se ejecuto antes de la hidratación o antes de que la página pudiera acceder a `window`.

Abre la app en Android Chrome, instala una wallet compatible y luego llama `refreshWallets()` después de que cargue la página.

## El enlace de wallet iOS no completa

El soporte de wallets iOS usa enlaces universales de Phantom, Solflare y Backpack. La app de wallet redirige de vuelta a la URL de tu app después de la aprobación.

Causas comunes:

- La app no se está ejecutando en un navegador iOS.
- Phantom, Solflare o Backpack no está instalado en el dispositivo.
- Se paso `iosWallet: false` al plugin Vue o al modulo Nuxt.
- El `redirectUrl` configurado no vuelve a la misma página de la app que refresca el estado de wallet.
- El refresh de wallet o el manejo de callback solo se ejecuta durante SSR en vez de en el cliente.

Manten el trabajo de wallet iOS del lado cliente, asegurate de que la URL de redirección cargue la app otra vez y llama `refreshWallets()` después de que cargue la página redirigida. El plugin Vue maneja callbacks iOS durante el refresh de wallet; las apps que usen helpers core directamente deberian llamar `handleSolanaIosWalletCallback()` antes de depender de la sesión de wallet adaptada.

## La wallet iOS sigue desconectada después de volver de la wallet

Una restauración silenciosa nunca inicia un enlace de wallet iOS. Solo informa de una sesión ya almacenada en el almacenamiento compartido, o consume un callback ya presente en la URL actual. Si la app lee los parámetros de callback después del bootstrap del plugin, lo habitual es que ya se hayan consumido y borrado.

Comprueba el flujo en este orden:

- Mantén el trabajo con wallets iOS en el cliente y haz que la URL de redirección vuelva a una página que instale el plugin o llame a los helpers de core.
- Las apps de Vue y Nuxt consumen los parámetros de callback durante el bootstrap (después del registro del plugin de cliente de Nuxt con `order: -10`) y reconstruyen el descubrimiento cuando se almacena la sesión. Para leer primero los parámetros sin procesar, configura `iosWallet: { autoHandleCallback: false }`, llama a `handleSolanaIosWalletCallback({ clearUrl: true, storage })` con el mismo modo de almacenamiento y después llama a `refreshWallets()`.
- Las apps que solo usan helpers de core deben llamar a `handleSolanaIosWalletCallback()` pronto. Usa `hasIosWalletCallbackParams()` si hay que inspeccionar primero la URL.
- Cuando la wallet responde en otra pestaña, la pestaña que inició el enlace espera la sesión compartida mediante el evento `storage` y no ve parámetros de callback en su propia URL. Ambas pestañas deben usar el mismo modo `storage`; el valor predeterminado es `localStorage`.
- Un `disconnect()` explícito, o una restauración silenciosa rechazada con `USER_REJECTED`, impide las restauraciones silenciosas hasta que se vuelva a seleccionar la wallet.
- Para iniciar una nueva autorización de wallet, usa una acción visible que llame a `connect()` sin `silent`. Ni `connect({ silent: true })` ni `retryAutoConnect()` inician una wallet.

## `Solana wallet is not connected`

El helper de transacción se llamo antes de que la wallet reportara `connected: true` y una `publicKey` no nula.

Llama `connect()` primero, o comprueba `connected.value` antes de enviar.

## La wallet aparece conectada después de recargar durante desarrollo local

Seleccionar una wallet descubierta no deberia marcarla como conectada. `connected` deberia volverse true solo después de que `connect()` tenga éxito, incluso si la extensión de navegador expone cuentas autorizadas previamente.

Si los ejemplos locales de Vue o Nuxt todavía aparecen conectados inmediatamente después de recargar, reconstruye los paquetes del workspace y reinicia completamente el servidor dev para que Vite/Nuxt descarten salida de paquete obsoleta:

```sh
pnpm build:packages
pnpm dev:vue
```

Para Nuxt, usa `pnpm dev:nuxt` después de reconstruir los paquetes.

## `Solana wallet does not support signTransaction`

La wallet configurada no expone `signAndSendTransaction` ni `signTransaction`. Usa una wallet que soporte firma de transacciones para la cadena Solana seleccionada.

## La transacción de wallet no devolvio un resultado

Esto puede pasar cuando un adaptador de wallet inicia una transferencia movil pero nunca resuelve su promesa del navegador. Vue Solana limpia `loading` y define `error` en vez de dejar la app bloqueada en estado de envio. La transacción aún puede haber tenido éxito si la wallet la envio antes de que se perdiera la respuesta, así que revisa la actividad de la wallet o un explorer de Solana antes de reintentar.

Las wallets Android Mobile Wallet Adapter prefieren firma de wallet más envío RPC desde la app cuando `signTransaction` está disponible. Esa ruta evita el caso común en que la wallet envía correctamente pero la página del navegador nunca recibe la firma devuelta por el adaptador.

## `Buffer is not defined`

Algunas rutas de serialización de transacciones de Solana todavía esperan un global `Buffer` compatible con Node en runtimes de navegador. En apps Vue de navegador, inicializa el polyfill Buffer del paquete Vue antes de crear o serializar transacciones. Usa `@vue-solana/nuxt/buffer-polyfill` en apps Nuxt.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

El helper lo proporcionan los paquetes de framework, así que las apps no necesitan instalar ni importar `buffer` directamente para los ejemplos de transacciones Vue Solana.

## El modulo `buffer` fue externalizado

Si la consola dice `Module "buffer" has been externalized for browser compatibility`, reemplaza importaciones directas de la app desde `buffer` con `installSolanaBufferPolyfill()` desde `@vue-solana/vue/buffer-polyfill` o `@vue-solana/nuxt/buffer-polyfill`, luego reinicia el servidor dev. Vite puede guardar en cache la dependencia optimizada previamente.

## La SSR de Nuxt falla por `ws`

Los clientes de servidor anteriores importaban `@solana/kit` mediante el cliente completo, que crea suscripciones RPC y arrastra el paquete CommonJS `ws` de Node al bundle ESM del servidor. `@vue-solana/nuxt/server` y el contexto SSR ahora usan un cliente de solo lectura sin suscripciones, así que elimina `vite.ssr.external: ["ws"]` de `nuxt.config.ts` después de actualizar. Un cliente de servidor que construyas tú mismo con `createSolanaClient()` sigue instalando suscripciones y puede necesitar la externalización.

## Las solicitudes RPC fallan con 429

Un `429` (o un mensaje JSON-RPC como `Too many requests`) significa que el límite de tasa del proveedor RPC rechazó la solicitud antes de ejecutarla. Comprueba primero un transporte de reintento/failover: pasa `endpoints` y `transport` a `createSolanaPlugin()`, `createSolanaClient()` o `createServerSolanaClient()` para que una lectura limitada por tasa espere y pruebe el siguiente endpoint.

```ts
createSolanaPlugin({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250 },
    failover: { strategy: "ordered" },
  },
});
```

Con la configuración por defecto no hay reintento, así que un `429` aparece como `RPC_FAILURE`. Las escrituras no se reenvían por defecto: `sendTransaction`, `sendRawTransaction` y `requestAirdrop` fallan rápido incluso cuando hay reintentos configurados, porque enviarlos dos veces puede provocar un doble gasto o duplicar una transferencia. Si el mismo endpoint sigue respondiendo `429`, cambia a un proveedor con clave o reparte las lecturas entre `endpoints`; la [RPC and Clusters guide](/guides/rpc-and-clusters#retry-and-failover) enumera todas las opciones y los campos de `RpcTransportError.details`.

## Fallan las lecturas de balance

Causas comunes:

- La cadena de dirección no es una public key valida de Solana.
- El endpoint RPC no está disponible o tiene rate limit.
- La dirección de wallet está en un cluster diferente al endpoint RPC configurado.

Comprueba el cluster y endpoint configurados con `useRpc()` o `useSolanaRpc()`.

Si el endpoint compartido te está limitando, un endpoint gratuito con clave de [Chainstack o Alchemy](/es/concepts/clusters#proveedores-rpc-alojados) da a tu aplicación su propia cuota y un panel. Empieza en devnet y comprueba la disponibilidad de métodos antes de pasar a mainnet.

## Faltan los auto-imports de Nuxt

Asegurate de que `@vue-solana/nuxt` este listado en `modules` y reinicia el servidor dev de Nuxt después de instalar el paquete.

Si TypeScript todavía no reconoce los auto-imports, regenera los tipos de Nuxt:

```sh
npx nuxi prepare
```

## ¿Sigues necesitando ayuda?

Si ninguna de las secciones anteriores coincide con tu error, busca en los [issues existentes](https://github.com/vue-solana/vue-solana/issues) y [abre uno nuevo](https://github.com/vue-solana/vue-solana/issues/new) indicando el paquete y su versión, tu versión de Vue o Nuxt, una reproducción mínima y el texto completo del error. Consulta la página de [Contacto](/es/contact) para otros canales; no abras issues públicos para vulnerabilidades de seguridad.
