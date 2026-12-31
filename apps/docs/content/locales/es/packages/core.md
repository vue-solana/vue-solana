---
title: "@vue-solana/core"
description: Configuración Solana independiente del framework, RPC, tipos de wallet y helpers de transacción.
ogSection: Packages
surroundOrder: 16
---

[`@vue-solana/core`](https://www.npmjs.com/package/@vue-solana/core) contiene primitivas Solana independientes del framework usadas por los paquetes Vue Solana.

Usa este paquete directamente cuando quieras clientes Kit, helpers de endpoint, tipos de wallet compartidos, helpers de registro de Android Mobile Wallet Adapter, helpers de wallet de navegador iOS, lecturas de cuentas de token y helpers de transacción sin instalar el plugin de Vue.

`@vue-solana/core` se basa en el moderno [`@solana/kit`](https://www.npmjs.com/package/@solana/kit). `createSolanaClient()` vive en el subpath `@vue-solana/core/kit`, que reexporta todo `@solana/kit`. La API legacy `@solana/web3-compat` y el subpath `web3` se eliminaron en v2.0.0 — consulta [Kit Migration](/guides/migration) para el mapa completo antes/después.

## Instalar

```sh
pnpm add @vue-solana/core
```

El paquete es solo ESM. Un `require("@vue-solana/core")` de CommonJS falla con `No "exports" main defined`; convierte el módulo importador a ESM, o quédate en `@vue-solana/core@^2`, que todavía incluye una build `.cjs`. Consulta [Actualizar de v2 a v3](/es/guides/migration#actualizar-de-v2-a-v3).

## Inicio rápido

```ts
import { address } from "@vue-solana/core/kit";
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({ cluster: "devnet" });

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

También puedes crear un cliente Kit directamente:

```ts
import { createSolanaClient } from "@vue-solana/core/kit";

const client = createSolanaClient({ cluster: "devnet" });

const slot = await client.rpc.getSlot().send();

console.log(slot); // bigint
```

`createSolanaContext()` devuelve `{ cluster, endpoint, endpoints, wsEndpoint, client }`; el `client` lleva `client.rpc` y `client.rpcSubscriptions`.

La exportación raíz sigue estando soportada. También hay exportaciones directas por subpath para imports más específicos:

```ts
import { createSolanaClient } from "@vue-solana/core/kit";
import { createSolanaContext } from "@vue-solana/core/rpc";
import { parseAddress } from "@vue-solana/core/address";
import { getTokenBalance } from "@vue-solana/core/token-accounts";
import type { SolanaConfig } from "@vue-solana/core/types";
```

Subpaths directos:

- `@vue-solana/core/address`
- `@vue-solana/core/buffer-polyfill`
- `@vue-solana/core/types`
- `@vue-solana/core/clusters`
- `@vue-solana/core/diagnostics`
- `@vue-solana/core/errors`
- `@vue-solana/core/fee-policy`
- `@vue-solana/core/ios-wallet`
- `@vue-solana/core/ios-wallet-discovery`
- `@vue-solana/core/kit`
- `@vue-solana/core/mobile-wallet`
- `@vue-solana/core/mobile-wallet-support`
- `@vue-solana/core/program-client`
- `@vue-solana/core/rpc`
- `@vue-solana/core/timeout`
- `@vue-solana/core/transaction`
- `@vue-solana/core/transaction-history`
- `@vue-solana/core/wallet`
- `@vue-solana/core/wallet-standard`
- `@vue-solana/core/token-accounts`
- `@vue-solana/core/token-portfolio`
- `@vue-solana/core/token-portfolio-2022`

## Guías relacionadas

- [RPC and Clusters](/guides/rpc-and-clusters): configura nombres de cluster, endpoints RPC personalizados, endpoints WebSocket y helpers de cliente.
- [Wallets](/guides/wallets): descubre wallets Wallet Standard, registra fuentes de wallet móvil y comprueba capacidades de wallet.
- [Transactions](/guides/transactions): firma, envía, confirma y maneja timeouts de transacción de forma segura.
- [Solana Pay](/guides/solana-pay): codifica solicitudes de pago, renderiza y escanea códigos QR, y confirma la liquidación por referencia.
- [Errors](/guides/errors): ramifica con códigos `SolanaError` estables y mantén las causas sin procesar fuera de la UI orientada al usuario.

## Configuración

```ts
type SolanaCluster = "mainnet" | "mainnet-beta" | "testnet" | "devnet" | "localnet";

type SolanaRpcFailoverStrategy = "ordered" | "round-robin";

interface SolanaRpcTransportConfig {
  retry?: {
    maxAttempts?: number;
    backoffMs?: number;
    maxBackoffMs?: number;
    jitter?: boolean;
    retryOn?: (error: unknown, context: SolanaRpcRetryContext) => boolean;
    onRetry?: (event: SolanaRpcRetryEvent) => void;
  };
  failover?: {
    strategy?: SolanaRpcFailoverStrategy;
    onFailover?: (event: SolanaRpcFailoverEvent) => void;
  };
}

interface SolanaConfig {
  cluster?: SolanaCluster;
  endpoint?: string;
  endpoints?: string[];
  wsEndpoint?: string;
  transport?: SolanaRpcTransportConfig;
  commitment?: Commitment;
  autoConnect?: boolean;
  payer?: TransactionSigner;
  payerSecretKey?: string;
}
```

Los clusters soportados son `mainnet` (alias heredado `mainnet-beta`), `testnet`, `devnet` y `localnet`. Los helpers de wallet usan identificadores de cadena Wallet Standard como `solana:devnet`, derivados de los clusters por `getSolanaChain()`. Si se omite `endpoint`, el paquete usa el endpoint RPC público de Solana para el cluster seleccionado. Si se omite `wsEndpoint`, se deriva del endpoint RPC.

`autoConnect` usa `false` por defecto. Cuando se activa mediante el plugin de Vue o el módulo Nuxt, Vue Solana reconecta solo una identidad de wallet que el usuario seleccionó antes y que se descubre otra vez en el cliente. Solo guarda metadatos de identidad de wallet en `localStorage["vue-solana:selected-wallet"]`: `name`, y `platform`/`source` cuando están disponibles. Nunca guarda claves privadas, datos de sesión ni datos de transacción, y nunca conecta una wallet instalada arbitraria.

`payer` es un `TransactionSigner` de Kit que se usa como payer de comisiones y signer del cliente para transacciones enviadas por el cliente. `payerSecretKey` es un keypair Ed25519 de 64 bytes codificado en base64, con la secret key primero; el cliente deriva su dirección al crearse e importa la signing key en el primer uso, así que un keypair cuya mitad publica no coincide con su seed se rechaza en la primera firma en vez de al crear el cliente. La dirección viene de la mitad publica sin verificar, así que trata `payer.address` como no confirmado hasta que la primera firma tenga éxito. La firma importa la key con WebCrypto, que los navegadores solo exponen en un contexto seguro (`https`, o `http` en `localhost`); fuera de uno, la primera llamada a `signTransactions()` lanza un error de WebCrypto en vez de un error de key invalida. Ambos son compatibles con clientes core/Vue directos.

`endpoints` añade alternativas HTTP ordenadas después de `endpoint`, y `transport` activa reintentos y failover de endpoints para solicitudes RPC HTTP. Ambos son opt-in: sin ninguno configurado, el cliente mantiene el comportamiento de un solo endpoint y un solo intento de versiones anteriores. Los reintentos nunca reenvían `sendTransaction`, `sendRawTransaction` ni `requestAirdrop` con la política por defecto, las solicitudes abortadas nunca se reintentan, y los intentos agotados lanzan `RpcTransportError` (código `RPC_FAILURE`) con `details` no secretos. El failover es solo HTTP; `wsEndpoint` y `rpcSubscriptions` no cambian. Consulta [RPC and Clusters](/guides/rpc-and-clusters#retry-and-failover) para la lista completa de opciones.

`createSolanaClient()` compone por defecto el stack oficial de `@solana/kit-plugin-rpc`: `solanaRpc()` y `rpcAirdrop()` cuando no hay `commitment` configurado (un `commitment` configurado construye el mismo stack explícitamente para que llegue a la capa RPC). `solanaRpc()` instala por si mismo el planner de transacciones y los ejecutores de firma y envio de planes. El fallback custom anterior no se usa. El cliente expone lecturas y suscripciones RPC, `planTransaction(s)` y `sendTransaction(s)`. El executor oficial agrega un blockhash nuevo, maneja limites de recursos y preflight, firma con los signers disponibles, envia la transacción y espera al commitment `confirmed` antes de resolver el envio. Un envio del cliente requiere un signer `payer`.

Nunca pongas un secreto crudo o `payerSecretKey` en la configuración runtime publica de Nuxt. No envíes una clave de firma con fondos al navegador de un usuario final; usa un servidor o relayer, o un signer efimero sin fondos para demos.

Usa `mainnet` para la mainnet de Solana. Este es el nombre oficial del mainnet de Solana. La grafía heredada `mainnet-beta` sigue siendo aceptada y redirige al mismo endpoint `https://api.mainnet.solana.com`.

## Contexto

```ts
interface SolanaContext {
  cluster: SolanaCluster;
  endpoint: string;
  endpoints: readonly string[];
  wsEndpoint: string;
  client: SolanaClient;
}
```

`client` es un cliente de [`@solana/kit`](https://www.npmjs.com/package/@solana/kit) creado por `createSolanaClient()` y expone `client.rpc`, `client.rpcSubscriptions`, `planTransaction(s)` y `sendTransaction(s)`.

## Interfaz de wallet

```ts
interface SolanaWallet {
  publicKey: Address | null;
  connected: boolean;
  connecting?: boolean;
  disconnecting?: boolean;
  platform?: SolanaWalletInfo["platform"];
  source?: SolanaWalletInfo["source"];
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage?: (message: Uint8Array) => Promise<SolanaSignMessageResult>;
  signTransaction?: (transaction: SolanaTransaction) => Promise<SolanaTransaction>;
  signAllTransactions?: (transactions: SolanaTransaction[]) => Promise<SolanaTransaction[]>;
  signAndSendTransaction?: (
    transaction: SolanaTransaction,
    options?: SendTransactionOptions,
  ) => Promise<{ signature: Signature }>;
}
```

Las wallets de navegador descubiertas mediante Solana Wallet Standard y los enlaces soportados de wallets de navegador iOS se adaptan a esta interfaz. También puedes proporcionar un objeto personalizado que implemente `SolanaWallet`. Una wallet descubierta permanece desconectada hasta que `connect()` se resuelve correctamente, incluso si la extensión del navegador expone cuentas autorizadas previamente.

`publicKey` es el `Address` de Kit codificado en base58 (un string) de la cuenta conectada. `SolanaTransaction` es `Uint8Array` — bytes de transacción en la red (wire) que la wallet firma tal cual; el byte inicial distingue las transacciones legacy de las versioned.

Android Mobile Wallet Adapter se registra mediante `@solana-mobile/wallet-standard-mobile` y luego se adapta con el mismo adaptador Wallet Standard.

## Metadatos de wallet

```ts
interface SolanaWalletInfo {
  name: string;
  icon: string;
  chains: readonly string[];
  platform?: "browser" | "mobile" | "desktop";
  source?: "wallet-standard" | "mobile-wallet-adapter" | "deep-link" | "protocol-link";
  appUrl?: string;
  installUrl?: string;
  callbackUrl?: string;
  capabilities?: {
    connect?: boolean;
    disconnect?: boolean;
    signMessage?: boolean;
    signTransaction?: boolean;
    signAllTransactions?: boolean;
    signAndSendTransaction?: boolean;
  };
  accounts: readonly SolanaWalletAccountInfo[];
  wallet: unknown;
}
```

Valores de metadatos actuales:

- Las wallets de extensión de navegador usan `platform: "browser"` y `source: "wallet-standard"`.
- Android Mobile Wallet Adapter usa `platform: "mobile"` y `source: "mobile-wallet-adapter"`.
- Las wallets de navegador iOS usan `platform: "mobile"` y `source: "deep-link"`.
- `protocol-link` está reservado para posibles adaptadores futuros de wallet nativa de escritorio.

## Helpers de Wallet Standard

```ts
type SolanaChain = "solana:mainnet" | "solana:testnet" | "solana:devnet" | "solana:localnet";
```

`SolanaChain` es el identificador de cadena Wallet Standard usado por el descubrimiento de wallets, el registro de wallets móviles, los enlaces de wallet iOS y las opciones de firma del adaptador de wallet. Usa `getSolanaChain(cluster)` cuando necesites derivarlo desde un cluster Solana configurado.

- `getSolanaChain(cluster)`: asigna `mainnet-beta` o `mainnet`, `devnet`, `testnet` o `localnet` a un ID de cadena Solana Wallet Standard.
- `isSolanaStandardWallet(wallet)`: comprueba si una wallet Wallet Standard soporta Solana.
- `getRegisteredSolanaWallets()`: devuelve wallets Solana Wallet Standard descubiertas en entornos de navegador, incluido Android Mobile Wallet Adapter después de registrarlo en clientes soportados.
- `subscribeSolanaWallets(listener)`: se suscribe a eventos de registro/anulación de registro de Wallet Standard.
- `adaptSolanaStandardWallet(walletInfo, options?)`: adapta una wallet Wallet Standard descubierta a `SolanaWallet`.
- `disconnectSolanaStandardWallet(walletInfo)`: desconecta una wallet Wallet Standard descubierta mediante su propia característica `standard:disconnect` sin adaptarla, de modo que una wallet que la app nunca selecciona no recibe ninguna suscripción `change`. Devuelve `false` cuando la wallet no expone ninguna característica de desconexión y rechaza con el error de la propia wallet.

## Helpers de wallet móvil

- `registerSolanaMobileWallet(options?)`: registra Android Mobile Wallet Adapter mediante Wallet Standard en clientes Android Chrome soportados.
- `isSolanaMobileWalletSupported()`: devuelve si el runtime actual soporta registro web Android MWA.
- `getDefaultMobileWalletAppIdentity()`: deriva una identidad de app Mobile Wallet Adapter por defecto desde el documento actual.
- `getSolanaIosWallets(options?)`: devuelve entradas de wallet de navegador iOS para Phantom, Solflare y Backpack en navegadores iOS.
- `adaptSolanaIosWallet(walletInfo, options?)`: adapta una entrada de wallet iOS con deep link a `SolanaWallet`.
- `handleSolanaIosWalletCallback(options?)`: valida y descifra callbacks de redirección de wallet iOS.
- `hasIosWalletCallbackParams(url)`: devuelve `true` cuando una URL contiene cualquier parámetro de consulta de callback de wallet iOS reconocido por Vue Solana. Úsalo antes de leer o gestionar una ruta de callback propia.
- `IOS_WALLET_CALLBACK_PARAM_NAMES`: lista de solo lectura con los nombres públicos de parámetros de callback (`data`, `nonce`, `errorCode`, `errorMessage` y los parámetros de clave pública de cifrado del wallet).
- `IOS_WALLET_REQUEST_ID_PARAM`: el parámetro interno de correlación `vue_solana_ios_request_id`. Es avanzado/interno; las apps normalmente no necesitan leerlo.
- `IOS_WALLET_ALL_CALLBACK_PARAM_NAMES`: la lista completa de solo lectura usada para detección y limpieza, incluido el parámetro interno de request id.
- `waitForRedirect(options?)`: resuelve la espera de una redirección de wallet iOS. Deliberadamente nunca se resuelve dentro de la página (la redirección recarga la página y el arranque gestiona el callback); rechaza con `REDIRECT_TIMEOUT` tras `timeoutMs` (10 minutos por defecto) o con el motivo de la señal cuando `signal` se aborta, para que un flujo de deep link propio pueda restablecer el estado `connecting` en lugar de quedarse colgado.
- `waitForIosWalletSession(walletId, options?)`: se resuelve cuando una sesión para ese wallet aparece en el almacenamiento compartido, incluso si la escribió otra pestaña. El `connect()` del adaptador lo usa, así que una respuesta del wallet que llega a otro contexto de navegación completa igualmente la conexión. Rechaza con `timeoutMs` o el aborto de `signal` igual que `waitForRedirect()`. Pasa `storage: "session"` a `getSolanaIosWallets()`, `adaptSolanaIosWallet()` y `handleSolanaIosWalletCallback()` para mantener solicitudes pendientes y sesiones en `sessionStorage` en lugar del `localStorage` predeterminado.
- `subscribeIosWalletStorageChanges(onChange, storageMode?)`: informa escrituras de sesión y borrados completos del almacenamiento desde otra pestaña (`walletId` o `null`). Ignora claves de solicitudes pendientes y de fallo. El plugin de Vue lo usa para refrescar el descubrimiento de wallets tras un handoff entre pestañas.
- `isSolanaIosBrowserWalletSupported()`: devuelve si el runtime actual debería exponer enlaces de wallet de navegador iOS.

Estos helpers son seguros para SSR. El registro de Android devuelve sin registrar cuando `window` no está disponible, cuando la página no está en un contexto seguro o cuando el navegador no es Android. El descubrimiento de wallets iOS devuelve una lista vacía cuando el navegador no es un runtime de navegador iOS.

## Helpers

La exportación raíz `@vue-solana/core` reexporta los helpers públicos siguientes. Usa subpaths directos cuando quieras imports más específicos o límites de módulo más claros.

| Import path                             | Qué contiene                                                                                               | Úsalo cuando                                                                                                                       |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `@vue-solana/core/address`              | `parseAddress()` y tipos de entrada de dirección.                                                          | Aceptas una dirección Solana como string, objeto tipo ref o getter y necesitas un `Address` validado y normalizado.                |
| `@vue-solana/core/clusters`             | Helpers de cluster y endpoint por defecto.                                                                 | Necesitas el endpoint RPC o WebSocket integrado del paquete para `mainnet`, `mainnet-beta`, `testnet`, `devnet` o `localnet`.      |
| `@vue-solana/core/diagnostics`          | `buildDiagnosticReport()` y su alias `createTransactionDiagnostics()`.                                     | Necesitas un resumen puro y sin RPC de una transacción fallida con historial, simulación, error y presupuesto de comisiones.       |
| `@vue-solana/core/errors`               | `SolanaError`, fábricas de error y guards de error.                                                        | Necesitas códigos de error estables para fallos de wallet, RPC, dirección, transacción, timeout o storage orientados al usuario.   |
| `@vue-solana/core/fee-policy`           | `resolveFeePolicy()` y tipos explicables de presupuesto de cómputo.                                        | Necesitas estimaciones limitadas localmente de unidades de cómputo y comisiones de prioridad sin firmar ni enviar una transacción. |
| `@vue-solana/core/fee-policy` (send)    | `resolveSendPolicy()` para decisiones orientativas de comisión, vida útil y confirmación.                  | Necesitas una política de envío antes de llamar a `useSendTransaction()` o `confirmTransactionSignature()`.                        |
| `@vue-solana/core/ios-wallet`           | Descubrimiento de wallets de navegador iOS, adaptadores deep-link y callbacks.                             | Estás conectando enlaces de wallet iOS sin el flujo unificado de wallets del plugin de Vue.                                        |
| `@vue-solana/core/ios-wallet-discovery` | Descubrimiento iOS sin cripto, adaptador y ayudas de navegador para el arranque del plugin.                | Necesitas la lista o el adaptador de wallets iOS sin cargar `tweetnacl` ni el código de callbacks o deep links.                    |
| `@vue-solana/core/kit`                  | `createSolanaClient()`, `createReadOnlySolanaClient()` y toda la superficie de `@solana/kit`.              | Quieres la API Kit moderna sin instalar `@solana/kit` en tu propio `package.json`.                                                 |
| `@vue-solana/core/mobile-wallet`        | Helpers de registro de Android Mobile Wallet Adapter.                                                      | Necesitas registrar Android MWA antes de leer wallets Wallet Standard.                                                             |
| `@vue-solana/core/rpc`                  | `createSolanaContext()`.                                                                                   | Quieres un cliente Kit configurado y endpoints de cluster resueltos sin instalar el plugin de Vue.                                 |
| `@vue-solana/core/timeout`              | Helpers de timeout de Promise que producen errores de timeout Solana.                                      | Necesitas comportamiento de timeout coherente con los helpers de confirmación de transacción.                                      |
| `@vue-solana/core/transaction`          | Helpers de simulación, envío y confirmación de transacciones.                                              | Necesitas previsualizar una transacción, usar una ruta de envío consciente de wallet o confirmar una firma existente.              |
| `@vue-solana/core/transaction-history`  | Metadatos de firmas sin cuerpos de transacciones (`getTransactionHistory()`).                              | Necesitas una lista paginada de actividad o un cursor `before` para páginas anteriores.                                            |
| `@vue-solana/core/token-accounts`       | Lecturas de cuenta SPL Token sin estado (`getTokenAccountsByOwner`, `getTokenAccount`, `getTokenBalance`). | Necesitas lecturas de cuenta de token o balance mediante la API `jsonParsed` del RPC Kit.                                          |
| `@vue-solana/core/token-portfolio`      | `getTokenPortfolio()` y tipos normalizados de portafolio para cuentas SPL clásicas.                        | Necesitas una lista de cuentas de solo lectura agrupada por mint, con decimales, importes UI y totales.                            |
| `@vue-solana/core/token-portfolio-2022` | `getTokenPortfolio2022()` para lecturas opcionales de portafolio Token-2022.                               | Tu app tiene cuentas Token-2022 y quiere leerlas desde un punto de entrada independiente.                                          |
| `@vue-solana/core/types`                | Tipos TypeScript compartidos.                                                                              | Necesitas `SolanaConfig`, `SolanaContext`, `SolanaWallet`, metadatos de wallet o tipos de opciones de transacción.                 |
| `@vue-solana/core/wallet`               | Aserciones de estado de wallet y errores de capacidad de wallet.                                           | Necesitas validar que una wallet seleccionada está conectada o soporta firma antes de llamar métodos de wallet.                    |
| `@vue-solana/core/wallet-standard`      | Mapeo de cadenas Wallet Standard, descubrimiento, suscripciones y helpers de adaptador.                    | Estás creando tu propia capa de descubrimiento de wallets sobre Solana Wallet Standard.                                            |

### Clusters y RPC

- `DEFAULT_CLUSTER`: cluster por defecto, actualmente `devnet`.
- `getClusterEndpoint(cluster?)`: devuelve el endpoint HTTP RPC para un cluster.
- `getClusterWebSocketEndpoint(cluster?)`: devuelve el endpoint WebSocket para un cluster.
- `getWebSocketEndpoint(endpoint)`: convierte URLs RPC `http`/`https` a URLs `ws`/`wss`.
- `resolveSolanaEndpoints(config?)`: devuelve `{ cluster, endpoint, endpoints, wsEndpoint }` con los mismos valores por defecto y reglas de derivación que la creación del cliente. `endpoints` es la lista HTTP ordenada completa, con el primario primero y sin duplicados.
- `createReadOnlySolanaClient(config?)`: crea un cliente sin suscripciones con solo `rpc`. Úsalo en código Node/Nitro para que el canal WebSocket de Kit y su dependencia `ws` puedan eliminarse del bundle del servidor.
- `createSolanaClient(config?)`: crea un cliente de `@solana/kit` cuyo `rpc` está conectado a los endpoints resueltos y a las suscripciones WebSocket, con el planner y el executor de envio de transacciones oficiales instalados por defecto. `transport` añade reintento/failover opt-in para solicitudes RPC HTTP; el transporte de suscripciones WebSocket nunca cambia.
- `createSolanaContext(config?)`: crea `{ cluster, endpoint, endpoints, wsEndpoint, client }` para configuración de app independiente del framework.

```ts
import { createSolanaClient } from "@vue-solana/core/kit";

const client = createSolanaClient({ cluster: "devnet" });

const slot = await client.rpc.getSlot().send();
```

El equivalente con `createSolanaContext`:

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({ cluster: "devnet" });

const slot = await solana.client.rpc.getSlot().send();
```

### Kit

El subpath `@vue-solana/core/kit` reexporta todo `@solana/kit` — la superficie pública completa, valores y tipos — así que nunca instalas `@solana/kit` en tu propio `package.json`:

```ts
import { address, lamports } from "@vue-solana/core/kit";
import type { Address, Commitment, Lamports, Signature, SolanaRpcApi } from "@vue-solana/core/kit";
```

- `createSolanaClient(config?)`: construye un cliente Kit para el `SolanaConfig` dado. Reutiliza la resolución de endpoint de `clusters.ts`, conecta `rpcSubscriptionsUrl` desde el endpoint WebSocket resuelto e instala por defecto el planner y el executor oficiales de envio de transacciones RPC.
- `client.rpc` expone la API completa de lectura de Solana (`getSlot`, `getBalance`, `getBlockHeight`, `getSignatureStatuses` y más) como funciones RPC llamadas con `.send()`.
- `address(value)`: valida y devuelve un `Address` (marca de string base58) — el reemplazo de Kit para `new PublicKey(...)`.
- `lamports(value: bigint)`: devuelve un valor `Lamports` — el reemplazo de Kit para números de lamports sin procesar.
- Types: `Address`, `Commitment`, `Lamports`, `Rpc`, `Signature`, `SolanaRpcApi`, `SolanaClient`. El subpath reexporta todos los tipos que exporta `@solana/kit`, no solo estos.
- Cuatro nombres existen tanto en Kit como en esta librería. Se resuelven a la versión **de esta librería** desde la raíz del paquete (`@vue-solana/core`) y a la versión **de Kit** desde el subpath `/kit`: `SolanaError`, `SolanaErrorCode`, `isSolanaError` y `TransactionStatus`. Importa `isSolanaError` desde `@vue-solana/core/kit` cuando inspecciones un error lanzado por el propio Kit, porque la guarda de la raíz no coincide con la clase de error de Kit.

Los resultados numéricos de RPC son `bigint`, y los datos de cuenta son `Uint8Array` en vez de `Buffer`. Consulta [Kit Migration](/guides/migration) para más detalles.

### Acciones

`createSolanaActionStore()` envuelve cualquier función asíncrona que reciba un `AbortSignal` nuevo por llamada en una máquina de estados de acciones con abort-on-redispatch. El composable de Vue `useAction()` se construye sobre este store; `isSolanaActionAborted()` detecta llamadas canceladas o superadas.

```ts
import { createSolanaActionStore, isSolanaActionAborted } from "@vue-solana/core/action";

const { dispatch, getState, subscribe, reset, withSignal } = createSolanaActionStore(
  (signal, address: Address) => client.rpc.getBalance(address).send(),
);

await dispatch(address);
```

- Cada `dispatch` cancela la llamada en curso anterior con un `AbortSignal` nuevo; las llamadas superadas se rechazan con un error de cancelación y nunca corrompen el estado.
- `getState()` / `subscribe(listener)`: instantánea y flujo de `SolanaActionState` (`status`, `data` y `error`).
- `withSignal(signal, ...args)`: compone una fuente de cancelación indicada por quien llama para un único `dispatch` (tiempos de espera por intento, interruptores compartidos).
- `isSolanaActionAborted(error)`: comprueba si un rechazo provino de una llamada cancelada o superada.

### Direcciones

- `parseAddress(value)`: analiza un string de dirección, valor tipo ref o getter, y devuelve `null` para entrada nullish. Lanza `INVALID_ADDRESS` para un string base58 inválido. Acepta valores `Address` sin cambios.

```ts
import { parseAddress } from "@vue-solana/core/address";

const address = parseAddress("11111111111111111111111111111111");
const balance = address ? await client.rpc.getBalance(address).send() : null;
```

### Wallets

- `isWalletConnected(wallet)`: comprueba si una wallet está conectada y tiene una clave pública.
- `assertWalletConnected(wallet)`: lanza `WALLET_NOT_CONNECTED` si la wallet no está conectada.
- `assertWalletCanSign(wallet)`: lanza si la wallet está desconectada o no soporta `signTransaction`.
- `assertWalletCanSignMessage(wallet)`: lanza si la wallet está desconectada o no soporta `signMessage`.
- `resolveWalletTransactionSigner(wallet)`: conecta un `SolanaWallet` conectado como un `TransactionModifyingSigner` (`modifyAndSignTransactions`) de Kit para `wallet.publicKey` usando `wallet.signTransaction()`. Devuelve los `messageBytes` decodificados de la wallet junto con su firma (el `lifetimeConstraint` se conserva si no cambia y se recalcula si se reescribe), verifica la firma contra `messageBytes` (`INVALID_SIGNATURE` si no coincide) y nunca envía una transacción. Ejecuta firmantes modificadores como este antes que los firmantes parciales para que todos los cofirmantes firmen los bytes finales de la wallet.

```ts
import { assertWalletCanSign } from "@vue-solana/core/wallet";

assertWalletCanSign(wallet);
const signedTransaction = await wallet.signTransaction(transaction);
```

### Transacciones

- `signAndSendTransaction(client, wallet, transaction, options?)`: firma y envía bytes de transacción en la red (wire) usando una wallet configurada y devuelve la firma RPC. Se delega en las wallets que exponen `signAndSendTransaction`; en caso contrario, la transacción se firma con `wallet.signTransaction` y se envía mediante `client.rpc.sendTransaction(...).send()`. Las wallets Android Mobile Wallet Adapter prefieren firma más envío RPC del lado de la app para que la app controle el envío y devuelva de forma fiable la firma RPC después del traspaso a la wallet.
- `simulateTransaction(client, transaction, options?)`: simula bytes de transacción en la red (wire) sin enviarlos. Devuelve valores normalizados de `err`, `logs`, `fee`, cambios de balance en lamports y tokens, direcciones cargadas, datos de retorno, el blockhash de reemplazo y las unidades consumidas. Un `err` no nulo es una simulación fallida devuelta como dato, no un error lanzado. Acepta `commitment`, `minContextSlot`, `innerInstructionsEncoding`, `sigVerify`, `replaceRecentBlockhash` y `abortSignal`; `sigVerify` y `replaceRecentBlockhash` son mutuamente excluyentes y lanzan `INVALID_INPUT` si se combinan. Los bytes mal formados también lanzan `INVALID_INPUT`, mientras que los fallos de transporte lanzan `RPC_FAILURE`.
- `getTransactionHistory(client, address, options?)` de `@vue-solana/core/transaction-history`: enumera metadatos de firmas de una dirección sin obtener cuerpos de transacciones. Devuelve `items` de más reciente a más antiguo con `signature`, `slot`, `blockTime` opcional, `err`, `memo` opcional y `confirmationStatus` opcional, además de `hasMore` y un cursor `nextBefore` para páginas anteriores. Acepta `before`, `until`, `limit` (1–1000, valor predeterminado 50), `commitment` (`processed` no está permitido) y `abortSignal`. Los límites no válidos lanzan `INVALID_INPUT`, las direcciones ausentes o no válidas `INVALID_ADDRESS` y los fallos de transporte `RPC_FAILURE`.
- `confirmTransactionSignature(client, signature, options?)`: espera a que una firma enviada alcance un commitment solicitado. Usa por defecto commitment `confirmed`, timeout de 60 segundos, intervalo de sondeo de 1500 ms y sondeo de `client.rpc.getSignatureStatuses([signature]).send()`. Acepta `pollIntervalMs` (debe ser mayor que `0`), `abortSignal` y `searchTransactionHistory`. Una transacción fallida lanza `TRANSACTION_FAILED`, una firma que nunca aparece lanza `TRANSACTION_NOT_FOUND` y una espera agotada lanza `TRANSACTION_TIMEOUT`. Pasa `searchTransactionHistory: true` cuando la firma pueda haber salido de la caché de estados recientes — sin ella, una firma antigua nunca aparece en los resultados y termina en `TRANSACTION_NOT_FOUND` tras el timeout.

El flujo de envio del cliente es separado de este helper consciente de wallet. El cliente expone `sendTransaction()` y `sendTransactions()` mediante el `rpcTransactionPlanSendingExecutor()` oficial instalado por `createSolanaClient()`; los composables de Vue envuelven esos metodos. Planifican, firman, envian y esperan `confirmed`; el estado `sent` se establece solo cuando termina la operación de envio y confirmación. El resultado simple expone la firma en `data.context.signature`, y el resultado batch contiene el arbol completo del plan. El sender oficial no muestra popup de wallet.

```ts
import { confirmTransactionSignature, signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction);
await confirmTransactionSignature(client, signature, { commitment: "confirmed" });
```

### SPL Token

Las lecturas de token usan la API `jsonParsed` del RPC Kit — sin dependencia de `@solana/spl-token`.

- `getTokenAccountsByOwner(client, owner, options?)`: devuelve todas las cuentas SPL Token y Token-2022 de un propietario como `TokenAccountInfo[]` (`{ address, mint, owner, amount: bigint, decimals, state, isNative }`). Pasa `programId` para limitar a un solo programa.
- `getTokenAccount(client, address, commitment?)`: devuelve una sola cuenta de token analizada (`TokenAccountInfo | null`). Devuelve `null` cuando la cuenta no existe o no es una cuenta de token.
- `getTokenBalance(client, mint, owner, commitment?)`: lee la cuenta de token del propietario para el mint dado y devuelve `{ amount, decimals }`. Devuelve `null` cuando no existe una cuenta de token.
- `getTokenPortfolio(client, owner, options?)` de `@vue-solana/core/token-portfolio`: agrega las cuentas SPL clásicas en `{ accounts, byMint, totals, unresolvedMints }`, resuelve los decimales del mint cuando están disponibles y usa los decimales de la cuenta analizada en caso contrario. Acepta `commitment`, `abortSignal` y `programId` (por defecto, el programa SPL Token clásico). Las cuentas Token-2022 se leen por separado con `getTokenPortfolio2022()` de `@vue-solana/core/token-portfolio-2022`.

```ts
import { getTokenBalance } from "@vue-solana/core/token-accounts";

const balance = await getTokenBalance(client, mint, owner);
if (balance) {
  console.log(`${balance.amount} (${balance.decimals} decimals)`);
}
```

### Solana Pay

Los helpers de Solana Pay están implementados directamente sobre `@solana/kit`; no se necesita ningún paquete adicional de Solana Pay ni `gill`.

- `encodeURL(fields)` / `encodeTransferRequestURL(fields)` / `encodeTransactionRequestURL(fields)`: construyen URLs `solana:` de solicitud de transferencia o de transacción. `amount` es un `bigint` en lamports y se codifica como una cadena decimal de SOL.
- `parseURL(value)`: valida y parsea una solicitud de transferencia en campos tipados `recipient`, `amount`, `splToken`, `reference`, `label`, `message` y `memo`. Lanza `ParseURLError` para un protocolo, destinatario, mint de token, referencia, importe o URL mal formada no válidos.
- `createQR(url, size?, background?, color?)`: renderiza un código QR como cadena SVG. `createQRDataURL()` y `createQRCanvas()` ofrecen destinos de render alternativos. El codificador `qrcode` se carga de forma diferida, así que los consumidores que solo usan URLs no lo incluyen en el bundle.
- `createRecipient(address)`, `createSPLToken(address)`, `isValidSolanaAddress(value)`: helpers de validación de direcciones.
- `createSolanaPayReference()` y `verifySolanaPayPayment()` están en `@vue-solana/core/solana-pay-confirmation`; `getSolanaPayPaymentStatus()` está en `@vue-solana/core/solana-pay-status`.

```ts
import { createQR, encodeURL, parseURL } from "@vue-solana/core/solana-pay";
import { address } from "@vue-solana/core/kit";

const url = encodeURL({
  recipient: address("PASTE_A_SOLANA_ADDRESS"),
  amount: 100_000_000n,
  label: "Example store",
});

const parsed = parseURL(url.toString());
const svg = await createQR(url);
```

Los valores de referencia son cadenas `Address` de Kit. Parsea la salida del escáner con `parseURL()` y muestra al usuario el destinatario, el importe, el token, la etiqueta y el mensaje antes de firmar nada.

### Errores y timeouts

- `SolanaError`: clase de error normalizada con un `code` estable y una `cause` original opcional.
- `RpcTransportError`: subclase lanzada cuando un transporte de reintento/failover agota su presupuesto de intentos. Su `code` es `RPC_FAILURE`, `cause` es el error subyacente final, y `details` contiene `attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex` y el `statusCode` final sin URL de endpoints.
- `createSolanaError(code, message, options?)`: crea un error Solana normalizado.
- `isSolanaError(error)`: estrecha errores desconocidos a `SolanaError`.
- `normalizeSolanaError(cause, fallbackCode, fallbackMessage?, options?)`: convierte fallos desconocidos en `SolanaError` y mapea rechazos comunes de wallet a `USER_REJECTED`.
- `withTimeout(promise, timeoutMs, createError?, options?)`: compite una promise contra un error de timeout proporcionado por el llamador. Rechaza `INVALID_INPUT` para timeouts `NaN`/negativos; `{ signal }` aborta la espera con la razón del signal, y `{ code, message }` fija el error de timeout por defecto.
- `withSolanaTimeout(promise, timeoutMs, message)`: compite una promise contra un error `TRANSACTION_TIMEOUT`.

## Modelo de error

Vue Solana normaliza fallos comunes de wallet, RPC, dirección, transacción y storage en `SolanaError`. Las apps deberían ramificar con el valor estable `error.code` en vez de analizar mensajes de adaptadores o RPC.

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "USER_REJECTED":
        // El usuario rechazó un prompt de wallet.
        break;
      case "TRANSACTION_TIMEOUT":
        // La operación agotó el tiempo; comprueba el estado de la firma antes de reintentar.
        break;
      case "TRANSACTION_NOT_FOUND":
        // La firma nunca llegó; es seguro reintentar.
        break;
      case "TRANSACTION_FAILED":
        // La transacción falló on-chain; ver error.cause.
        break;
      case "RPC_FAILURE":
        // RPC o confirmación falló. Un transporte de reintento/failover adjunta
        // detalles de intentos no secretos mediante RpcTransportError.
        console.error(error.cause);
        break;
    }
  }
}
```

Los códigos de error estables son:

- `NO_WALLET_SELECTED`
- `WALLET_NOT_CONNECTED`
- `WALLET_FEATURE_UNSUPPORTED`
- `WALLET_FAILURE`
- `USER_REJECTED`
- `INVALID_SIGNATURE`
- `INVALID_ADDRESS`
- `INVALID_INPUT`
- `TRANSACTION_TIMEOUT`
- `TRANSACTION_NOT_FOUND`
- `TRANSACTION_FAILED`
- `REDIRECT_TIMEOUT`
- `DECRYPTION_FAILED`
- `MISSING_CLIENT_CAPABILITY`
- `RPC_FAILURE`
- `STORAGE_FAILURE`

`SolanaError.cause` conserva el error original del adaptador de wallet, RPC, análisis o storage para depuración. No muestres detalles sin procesar de `cause` a usuarios finales a menos que la app confíe explícitamente en esa fuente.

## Buffer Polyfill

El código de navegador que serializa transacciones Solana puede necesitar un global `Buffer` compatible con Node. Inicialízalo antes del código de transacción con `installSolanaBufferPolyfill()` desde `@vue-solana/core/buffer-polyfill`. El único shim de tipos que queda dentro del paquete cubre el subpath `buffer/` de navegador del que importa este polyfill.

Los tres paquetes están marcados con `"sideEffects": false`, así que un bundler puede descartar cualquier import cuyos bindings no se usen. Importa el polyfill como named import y llámalo, como en el ejemplo de arriba. Un import de efecto secundario como `import "@vue-solana/core/buffer-polyfill"` no instala nada, porque ese subpath solo exporta la función.
