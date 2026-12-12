---
title: Roadmap
description: Funcionalidades y mejoras planificadas para Vue Solana.
ogSection: Roadmap
surroundOrder: 22
---

Los paquetes son estables para producción con lecturas RPC, descubrimiento y conexión de wallets, consulta de balance, transacciones, lecturas de cuentas, firma de mensajes, manejo de errores normalizado, Sign In With Solana, firma y envío de transacciones en lote, planificación de transacciones, adaptadores de caché SWR, helpers de tokens SPL, política de comisiones y presupuesto de compute, diagnósticos de transacciones, carteras de tokens y adaptadores reactivos para clients de programa. Esta hoja de ruta describe lo que viene a continuación, ordenado por impacto y sin vincularse a una versión concreta.

## Auditoría actual y próximos pasos

La lista de la auditoría del 18 de noviembre de 2026 se publicó mediante el plan de la cola de funciones en 4.6.0–4.10.0: la política de comisiones y presupuesto de compute en 4.6.0, la unión de diagnósticos de transacciones en 4.7.0, las lecturas de token y cartera en 4.8.0, la reactividad de clients de programa en 4.9.0 y el pulido de bundle y SSR en 4.10.0. La fase 6 cerró la cuestión del paquete de UI para este ciclo. Trabaja en los elementos restantes de abajo solo cuando exista un plan dedicado:

| Prioridad | Elemento                                                                                                                    | Estado                                                                                                                          | Próximo paso                                                                                                                                                                                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shipped   | Política de comisiones/presupuesto de compute                                                                               | Publicada en 4.6.0 mediante `resolveFeePolicy()`, `useComputeBudget()`, `useFeePolicy()` y `useSolanaComputeBudget()`           | Política sobre los setters de presupuesto de compute de Kit con límites de gasto locales; nunca firma ni envía. Consulta [Transacciones](/es/guides/transactions).                                                                                                                                             |
| Shipped   | Unión de diagnósticos de transacciones                                                                                      | Publicada en 4.7.0 mediante `@vue-solana/core/diagnostics`, `useTransactionDiagnostics()` y `useSolanaTransactionDiagnostics()` | Unión pura y sin RPC de historial, simulación, errores, presupuesto de comisiones y etiquetas aportadas por la app. Consulta [Errores](/es/guides/errors).                                                                                                                                                     |
| Shipped   | Lecturas de token/cartera                                                                                                   | Publicadas en 4.8.0 mediante `getTokenPortfolio()`, `useTokenPortfolio()` y `useSolanaTokenPortfolio()`                         | Primero SPL clásico; Token-2022 sigue detrás de la subruta opcional. Consulta [Lecturas de cuentas](/es/guides/account-reads).                                                                                                                                                                                 |
| Shipped   | Reactividad de clients de programa                                                                                          | Publicada en 4.9.0 mediante `useProgramAccount()`, `useProgramEvents()` y `useProgramInstruction()`                             | Adaptadores reactivos alrededor de clients generados por Codama; sin generación de código ni registro. Consulta [Lecturas de cuentas](/es/guides/account-reads).                                                                                                                                               |
| Shipped   | Pulido de bundle y SSR                                                                                                      | Publicado en 4.10.0                                                                                                             | El descubrimiento de iOS sin criptografía redujo la importación anticipada del plugin cerca de un 20 %; los patrones de lectura SSR están documentados y las guardas de tamaño siguen en verde. Consulta [RPC y clústeres](/es/guides/rpc-and-clusters).                                                       |
| Shipped   | Helpers de simulación de transacciones                                                                                      | Publicados en 4.3.0 mediante `simulateTransaction()`, `useSimulateTransaction()` y `useSolanaSimulateTransaction()`             | Registro archivado en [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md).                                                                                                                                           |
| Shipped   | Utilidades RPC de servidor en Nuxt                                                                                          | Implementadas en 4.4.0 mediante `@vue-solana/nuxt/server` (`createServerSolanaClient()`, `useServerSolanaClient()`).            | Consulta la sección «RPC del lado del servidor durante SSR» en la documentación del paquete Nuxt.                                                                                                                                                                                                              |
| Shipped   | Historial de transacciones                                                                                                  | Publicado en 4.5.0 mediante `getTransactionHistory()`, `useTransactionHistory()` y `useSolanaTransactionHistory()`.             | Registro archivado en [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md).                                                                                                                                                     |
| Decided   | Paquete de componentes de UI                                                                                                | Cerrado para este ciclo; sin paquete `@vue-solana/ui`                                                                           | Mantén las recetas copiables y recoge solicitudes mediante el [formulario de recetas de UI](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Consulta el [registro de la decisión](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md). |
| Más tarde | Documentación versionada, más wallets iOS, helpers de Anchor, wallets nativas de escritorio, indexación avanzada de cuentas | Faltan o están pospuestas; requieren un compromiso amplio de API o arquitectura                                                 | Mantenerlos aquí hasta que cada uno tenga un plan propio.                                                                                                                                                                                                                                                      |

Dos elementos antiguos ya están cubiertos: las suscripciones en tiempo real están implementadas mediante `useSubscription()`, `useTrackedData()` y los adaptadores SWR. El elemento marcado como completado «wallets nativas de escritorio» en `plans/deferred/native-wallet-plan.md` registra una decisión pospuesta, no una implementación. Los adaptadores SWR siguen sin dependencias; un adaptador de TanStack Query no está planificado a menos que las apps empiecen a duplicar el mismo cableado de caché y refresco.

## Transacciones

### Helpers de simulación de transacciones

Publicado: `simulateTransaction()` en core, `useSimulateTransaction()` en Vue y `useSolanaSimulateTransaction()` en Nuxt simulan transacciones antes de enviarlas para que las apps puedan previsualizar comisiones, cambios de cuentas y posibles fallos sin gastar SOL.

### Política de comisiones y presupuesto de compute

Publicada en 4.6.0: `resolveFeePolicy()` en core, `useComputeBudget()` y `useFeePolicy()` en Vue, y `useSolanaComputeBudget()` en Nuxt eligen y limitan un presupuesto sobre los setters de presupuesto de compute de Kit. Los valores son estimaciones, no garantías, los límites de gasto se aplican localmente y el helper nunca firma ni envía. Consulta [Transacciones](/es/guides/transactions).

### Unión de diagnósticos de transacciones

Publicada en 4.7.0: `buildDiagnosticReport()` y `createTransactionDiagnostics()` en core, `useTransactionDiagnostics()` en Vue y `useSolanaTransactionDiagnostics()` en Nuxt unen historial, simulación, errores normalizados, presupuesto de comisiones y etiquetas de programa aportadas por la app en un solo informe. El constructor es puro y sin RPC; no decodifica instrucciones, no interpreta memos ni reintenta. Consulta [Errores](/es/guides/errors).

## Lecturas de cuentas

### Cartera de tokens

Publicada en 4.8.0: `getTokenPortfolio()` agrega cuentas de tokens SPL clásicas por mint con decimales resueltos, cantidades para la UI y totales, y `useTokenPortfolio()` con `useSolanaTokenPortfolio()` expone la lectura reactiva. Token-2022 sigue detrás de la subruta opcional `@vue-solana/core/token-portfolio-2022`, y los precios o metadatos siguen siendo responsabilidad de la app. Consulta [Lecturas de cuentas](/es/guides/account-reads).

### Clients de programa generados

Publicados en 4.9.0: `useProgramAccount()`, `useProgramEvents()` y `useProgramInstruction()` envuelven clients generados por Codama con lecturas decodificadas reactivas, eventos en vivo y un `send()` explícito. No hay análisis de IDL, generación de código, registro de programas ni envío automático. Consulta [Lecturas de cuentas](/es/guides/account-reads).

## Bundle y SSR

Publicado en 4.10.0: el descubrimiento de wallets iOS pasó a la entrada sin criptografía `@vue-solana/core/ios-wallet-discovery` y el código cifrado de enlaces profundos y callbacks se carga bajo demanda, reduciendo la importación anticipada de `createSolanaPlugin` cerca de un 20 %. Los composables de lectura permanecen inertes durante la SSR, los patrones de lectura del lado del servidor están documentados y `wallet`, `payer` y `payerSecretKey` nunca entran en la configuración pública de runtime. Consulta [RPC y clústeres](/es/guides/rpc-and-clusters).

## Integraciones con el ecosistema

### Soporte de wallets nativas de escritorio

Soporte de wallets nativas de escritorio mediante enlaces de protocolo a través de los flujos de wallet unificados.

### Más proveedores de wallets iOS

Soporte para más wallets de navegadores iOS además de los enlaces universales actuales de Phantom, Solflare y Backpack.

### Provider de Anchor y helpers de programas

Un provider de Anchor y helpers para cuentas e instrucciones de programas de Anchor.

### Modal de wallet o paquete de UI

Cerrado para este ciclo: mantén las recetas copiables en las guías de wallets y transacciones como respuesta por defecto, y recoge solicitudes mediante el [formulario de recetas de UI](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). Si algún día se activa el disparador de demanda y propiedad, el primer paquete sería un `@vue-solana/ui@0.x` opcional, sin estilos y basado en slots; consulta el [registro de la decisión de UI](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md).

### Utilidades RPC de servidor en Nuxt

Implementado en 4.4.0: `createServerSolanaClient()` y `useServerSolanaClient()` de `@vue-solana/nuxt/server` leen datos de Solana desde rutas de servidor Nitro sin exponer secretos.

### Documentación versionada

Documentación versionada: una build de docs antigua archivada bajo `/v1/` con un desplegable `v1 | latest` y redirecciones de URLs antiguas, para usuarios que aún no han migrado a la ruta Kit.

## Resiliencia y patrones avanzados

### Conmutación por error del proveedor RPC

Reintento HTTP opt-in y failover de endpoints: `endpoints` añade alternativas ordenadas después de `endpoint`, y `transport` configura reintento/backoff acotados con estrategia `ordered` o `round-robin`. El comportamiento por defecto de un solo endpoint y un solo intento no cambia, las mutaciones nunca se reenvían con la política por defecto, y las suscripciones WebSocket conservan su único `wsEndpoint`. Consulta [RPC y clústeres](/es/guides/rpc-and-clusters#retry-and-failover).

### Indexación avanzada de cuentas

Patrones avanzados de indexación y caché de cuentas de programas.
