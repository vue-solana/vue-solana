---
title: "@vue-solana/nuxt"
description: Solana 앱을 위한 Nuxt 모듈입니다.
ogSection: 패키지
surroundOrder: 18
---

[`@vue-solana/nuxt`](https://www.npmjs.com/package/@vue-solana/nuxt)는 Nuxt 앱에 Vue Solana 플러그인을 설치하고 컴포저블을 자동 import합니다.

## 설치

```sh
npx nuxt module add @vue-solana/nuxt
```

이 명령은 package를 설치하고 `nuxt.config.ts`의 `modules` 배열에 `@vue-solana/nuxt`를 추가합니다.

이 package는 ESM만 배포합니다. Nuxt는 이미 ESM으로 번들링되므로 변경이 필요 없고, CommonJS의 `require("@vue-solana/nuxt")`는 `No "exports" main defined`로 실패하므로 import하는 모듈을 ESM으로 바꾸거나 `.cjs` 빌드를 계속 제공하는 `@vue-solana/nuxt@^2`를 사용하세요. [v2에서 v3로 업그레이드](/ko/guides/migration#v2에서-v3로-업그레이드)를 참고하세요.

트랜잭션을 만들거나 직렬화하는 브라우저 앱은 `@vue-solana/nuxt/buffer-polyfill`에서 Buffer polyfill을 초기화할 수 있습니다. Kit API에는 `@vue-solana/nuxt/kit`을 사용하세요 — `@solana/kit` 전체를 다시 export합니다 — 자동 import되는 `useSolanaClient()`도 사용할 수 있습니다.

## 모듈 설정

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
  },
});
```

커스텀 RPC 엔드포인트, 순서가 지정된 fallback, opt-in 재시도/failover도 설정할 수 있습니다.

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

선언적 재시도/failover field는 public runtime config를 통해 전달됩니다. `retryOn`, `onRetry`, `onFailover` hook은 함수이며 public runtime config는 직렬화 가능해야 하므로 제거됩니다. 필요하면 `clientPlugin: false`로 plugin을 직접 install하세요. endpoint URL에는 API key가 포함될 수 있고 public config는 browser에 번들되므로, secret이 담긴 URL은 비공개 `runtimeConfig.solanaServer`에 보관하세요. [Retry and Failover](/ko/guides/rpc-and-clusters#retry-and-failover)를 참고하세요.

지원되는 클러스터는 `mainnet`(이전 별칭 `mainnet-beta`), `devnet`, `testnet`, `localnet`입니다. Solana mainnet에는 `mainnet`을 사용하세요. 이는 Solana의 공식 mainnet 클러스터 이름입니다.

Nuxt module option은 public runtime config에 저장되므로 JSON 직렬화가 가능해야 합니다. Custom `wallet` adapter object는 의도적으로 Nuxt config에서 제외됩니다. Custom wallet object를 inject해야 한다면 client-only Vue 코드에서 Vue plugin을 직접 사용하세요.

`ModuleOptions`는 `payer`와 `payerSecretKey`도 의도적으로 제외합니다. 두 옵션은 direct `@vue-solana/core`와 `@vue-solana/vue` client에서는 지원되지만, Nuxt module은 둘 다 전달하지 않고 public runtime config에서 제거합니다. raw secret, seed phrase, `payerSecretKey`를 `nuxt.config.ts` 또는 `runtimeConfig.public`에 넣지 마세요. browser에서 visible하기 때문입니다. client-owned signer가 필요하면 client-only plugin에서 `generateKeyPairSigner()`로 ephemeral signer를 만들고 Vue plugin을 install한 뒤 `clientPlugin: false`로 설정해 module이 두 번째 plugin을 install하지 않게 하세요 (두 plugin은 Solana context 두 개, wallet subscription 두 개, connection check 두 개를 만들고 마지막 `provide`만 이깁니다).

이 모듈의 client runtime plugin은 app-wide selected wallet account context도 자동으로 설치하므로 provider를 mount하지 않아도 모든 컴포넌트에서 `useSolanaSelectedWalletAccount()`가 작동합니다. persistence(`stateSync`)나 filtering(`filterWallet`)을 customize하려면 tree에서 더 깊은 곳에 `@vue-solana/vue/useSelectedWalletAccount`의 `SelectedWalletAccountProvider`를 mount하여 기본 context를 덮어쓰세요.

Mobile wallet option은 JSON 직렬화 가능한 app identity와 redirect 설정만 포함한다면 `nuxt.config.ts`에 안전하게 설정할 수 있습니다.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    mobileWallet: {
      appIdentity: {
        name: "My Nuxt Solana App",
        uri: "https://example.com",
        icon: "favicon.ico",
      },
    },
    iosWallet: {
      appIdentity: {
        name: "My Nuxt Solana App",
      },
      redirectUrl: "https://example.com",
    },
  },
});
```

각 mobile wallet source를 비활성화하려면 `mobileWallet: false` 또는 `iosWallet: false`를 전달하세요. Vue Solana가 지우기 전에 raw iOS callback parameter를 읽어야 하면 `iosWallet: { autoHandleCallback: false }`를 설정하고, 앱이 URL을 읽은 뒤 `handleSolanaIosWalletCallback()`을 호출하세요. 이 모듈은 Vite가 브라우저 트랜잭션 및 wallet 코드를 올바르게 bundle할 수 있도록 일반적인 Solana, Wallet Adapter, mobile wallet dependency도 pre-optimize합니다.

## 자동 Import 컴포저블

이 모듈은 root Vue package barrel이 아니라 direct `@vue-solana/vue/*` subpath에서 다음 컴포저블을 자동 import합니다. 이렇게 하면 한 페이지가 하나의 컴포저블만 사용해도 Nuxt SSR bundle이 관련 없는 Solana runtime code를 가져오지 않아도 됩니다.

- `useSolana()`: 주입된 전체 Solana context를 반환합니다.
- `useSolanaClient()`: Kit `{ client, rpc }`를 context에서 반환합니다. 새 코드에 권장됩니다.
- `useSolanaRpc()`: cluster, endpoint, RPC status, latest blockhash, 주입된 Kit `client`, `checkConnection()`을 반환합니다.
- `useSolanaConnection()`: 주입된 Kit `client`를 반환합니다(`useSolanaClient()` 사용을 권장하며 deprecated입니다).
- `useSolanaAccountInfo(address, options?)`: account info를 읽고 account 변경을 subscribe할 수 있습니다.
- `useSolanaWallet()`: selected wallet state, connection state, capabilities, wallet actions를 반환합니다. 지연된 silent restore를 위한 `retryAutoConnect()`도 포함합니다.
- `useSolanaWallets()`: discovered wallets와 wallet selection/refresh actions를 반환합니다.
- `useSolanaBalance(address, commitment?)`: public key 또는 address의 lamport balance를 읽습니다.
- `useSolanaTokenAccounts(owner, options?)`: 기본적으로 Token과 Token-2022 program 모두를 쿼리하여 owner의 모든 SPL token account를 로드합니다.
- `useSolanaTokenBalance(mint, owner)`: associated token account를 통해 mint/owner 쌍의 SPL token balance와 decimals를 로드합니다.
- `useSolanaTokenPortfolio(owner, options?)`: mint별로 그룹화된 읽기 전용 반응형 token portfolio를 읽으며, slot 기반 invalidation과 opt-in Token-2022 지원을 제공합니다.
- `useSolanaProgramAccounts(programId, options?)`: filters와 data slicing으로 program-owned accounts를 읽습니다.
- `useSolanaTransactionConfirmation(options?)`: 기존 transaction signature를 confirm합니다.
- `useSolanaSignatureStatus(signature, options?)`: signature status를 읽거나 polling하거나 subscribe합니다.
- `useSolanaSimulateTransaction()`: 제출하지 않고 raw wire transaction byte를 시뮬레이션하고 정규화된 error, logs, balance 변경, loaded addresses를 노출합니다.
- `useSolanaComputeBudget(messageSource, policySource?, options?)`: simulation 결과나 RPC 추정으로 로컬 제한 컴퓨트 예산을 해결하며 서명하거나 전송하지 않습니다.
- `useSolanaSendPolicy(messageSource, policySource?, options?)`: 수수료 예산, blockhash 유효성, confirmation 의도를 포함한 권고용 전송 정책을 계산합니다. 서명, 전송, 재전송, confirmation 폴링은 수행하지 않습니다.
- `useSolanaTransactionHistory(addressSource, options?)`: 트랜잭션 본문을 가져오지 않고 주소의 페이지 단위 signature 메타데이터를 나열합니다.
- `useSolanaTransactionDiagnostics(source, options?)`: 반응형 history, simulation, error, fee budget 입력을 RPC 호출 없는 순수 진단 report로 합칩니다.
- `useSolanaSignMessage()`: 오프체인 인증 또는 소유권 challenge message에 서명합니다.
- `useSolanaWalletAccountMessageSigner()`: wallet account용 Kit `MessageModifyingSigner`를 반환합니다.
- `useSolanaWalletAccountTransactionSigner()`: wallet account용 Kit `TransactionModifyingSigner`를 반환합니다.
- `useSolanaWalletAccountTransactionSendingSigner()`: wallet을 통해 서명하고 전송하는 Kit `TransactionSendingSigner`를 반환합니다.
- `useSolanaSignAndSendTransaction()`: transaction에 서명하고 전송하며 선택적으로 confirm합니다.
- `useSolanaAction(handler)`: abort-on-redispatch를 지원하는 generic async action state machine입니다.
- `useSolanaRequest(source, options?)`: source가 바뀌면 다시 실행되는 one-shot request이며 stale-while-revalidate를 지원합니다.
- `useSolanaSubscription(source, options?)`: RPC subscription 및 기타 reactive stream source의 live data입니다.
- `useSolanaTrackedData(source, options?)`: one-shot fetch로 seed되고 slot으로 deduplicate되는 RPC subscription입니다.
- `useSolanaSignIn()`: wallet의 Sign In With Solana(SIWS) 기능을 트리거합니다.
- `useSolanaPay()`: Solana Pay 전송 요청 URL을 만들고 파싱하며 reference별 확인 상태를 추적합니다.
- `useSolanaPayConfirmation()`: Solana Pay reference의 결제 상태를 주기적으로 조회합니다.
- `useSolanaQrCode()`: Solana Pay URL을 SVG QR 코드로 렌더링합니다.
- `useSolanaQrScanner()`: 카메라와 `BarcodeDetector`로 Solana Pay QR 코드를 스캔합니다.

mount 간 cache keying을 위해 SWR adapter와 그 cache helper는 감싸는 composable과 함께 auto-import됩니다: `useSolanaRequestSwr()`, `useSolanaSubscriptionSwr()`, `useSolanaTrackedDataSwr()`, `clearSwrCache()`, `deleteSwrKey()`. 이들은 `@vue-solana/vue/swr` export의 alias입니다.

```ts
const balance = useSolanaRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

Vue package subpath에서 명시적으로 import할 수도 있습니다.

```ts
import { useRequestSwr } from "@vue-solana/vue/swr";
```

request, subscription, tracked-data, SWR-cache composable의 전체 semantics는 [Data Fetching Composables](/packages/vue#data-fetching-composables)를 참고하세요.

- `useSolanaSelectedWalletAccount()`: runtime plugin이 설치한 app-wide selected wallet account context를 읽습니다.
- `useSolanaSignTransactions()`: 여러 transaction을 한 번의 wallet request로 서명합니다.
- `useSolanaSignTransactionMessageWithSigners()`: `extraSigners`, 연결된 wallet(`resolveWalletTransactionSigner`), `client.payer` / `client.identity`를 조합해 Kit transaction message에 서명합니다. 서명만 하며 전송하지 않습니다.
- `useSolanaSignAndSendTransactions()`: 여러 transaction을 한 번의 wallet request로 서명하고 전송합니다.
- `useSolanaPayer()` / `useSolanaIdentity()`: reactive Kit client signer입니다(signer plugin 필요).
- `useSolanaPlanTransaction()` / `useSolanaPlanTransactions()`: instruction input에서 transaction message를 plan합니다.
- `useSolanaSendTransaction()` / `useSolanaSendTransactions()`: default client의 official planner와 executor를 사용해 plan, sign, submit 후 `confirmed`를 기다리며 wallet popup이 없습니다. client-only Vue plugin에서 `payer`를 설정하세요. connected wallet이 각 트랜잭션을 승인해야 할 때는 `useSolanaSignAndSendTransaction(s)`를 사용하세요.

이들은 Vue composable의 Nuxt alias입니다.

- `useSolanaClientCapability()`: 설치된 Kit client에 필요한 capability가 없으면 즉시 실패합니다.
- `tryUseSolana()`: 주입된 Solana context에 안전하게 접근하는 non-throwing accessor입니다.
- `clearSwrCache()`: 모듈 수준 SWR cache를 비웁니다([Data Fetching Composables](/packages/vue#data-fetching-composables) 참고).
- `deleteSwrKey()`: adapter prefix를 포함한 전체 key로 캐시된 SWR 항목 하나를 제거합니다([Data Fetching Composables](/packages/vue#data-fetching-composables) 참고).

module이 만드는 default client는 `commitment`가 설정되지 않았을 때 official `solanaRpc()`와 `rpcAirdrop()` plugin을 compose하며(`commitment`가 설정되면 RPC 레이어에 전달되도록 같은 스택을 명시적으로 빌드합니다), `solanaRpc()`가 transaction planner와 plan-signing/plan-sending executor를 직접 설치합니다. 기존 custom fallback sender는 사용하지 않습니다. `useSolanaSendTransaction()`과 `useSolanaSendTransactions()`는 official client-sending capability를 사용하지만, `ModuleOptions`에서 `payer`와 `payerSecretKey`를 제외하므로 module이 payer를 설정하지는 않습니다. `sent` 상태는 official executor가 `confirmed` commitment에서 send-and-confirm을 완료한 뒤에 도달합니다.

Vue package는 caller가 `@vue-solana/vue/useRpc`에서 명시적으로 import하므로 `useRpc()` 같은 짧은 이름을 사용합니다.

Nuxt module은 auto-imported composable이 앱 전체 Nuxt namespace를 공유하고 앱 코드나 다른 module과 충돌하지 않아야 하므로 `useSolanaRpc()` 같은 prefixed name을 노출합니다.

`useSolana()`는 이미 namespaced이며 Vue와 Nuxt 모두에서 canonical context accessor 역할을 하므로 예외입니다.

Nuxt 앱 안에서는 explicit import 없이 auto-import가 작동하도록 `useSolana*` 이름을 사용하세요.

Raw transaction bytes와 browser Buffer helper는 auto-import가 아니라 explicit import입니다.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/nuxt/buffer-polyfill";
```

Kit API는 auto-import와 explicit import 모두로 사용할 수 있습니다.

```ts
import { address, lamports } from "@vue-solana/nuxt/kit";

const { client, rpc } = useSolanaClient();
const slot = await rpc.getSlot().send(); // bigint
const owner = address("PASTE_A_SOLANA_ADDRESS");
```

더 낮은 수준의 core 사용에만 direct `@vue-solana/core/*` import를 사용하세요.

Direct package subpath:

- `@vue-solana/nuxt/buffer-polyfill`
- `@vue-solana/nuxt/core`
- `@vue-solana/nuxt/kit`
- `@vue-solana/nuxt/server`

runtime plugin의 브라우저 부분은 client-only입니다. 별도의 server plugin이 SSR 중에 설정된 cluster와 endpoint로 요청별 context를 설치하므로 `useSolanaRpc()`는 하드코딩된 `devnet` 대신 설정된 cluster를 렌더링합니다. wallet state는 hydration이 실제 client context를 제공할 때까지 inert 상태로 유지됩니다. wallet 작업은 client lifecycle hook이나 사용자 액션에서 트리거하세요. 초기 HTML에 있어야 하는 데이터는 아래의 SSR 중 서버 측 RPC 섹션을 참고하세요.

Android Mobile Wallet Adapter 등록도 client에서만 실행됩니다. Android Chrome과 Chrome PWA에서는 `Mobile Wallet Adapter`가 browser extension wallet과 같은 `useSolanaWallets()` 목록에 나타날 수 있습니다. iOS browser에서는 Phantom, Solflare, Backpack이 wallet-specific universal link를 통해 같은 목록에 나타날 수 있습니다. Desktop native app wallet adapter는 계획되어 있지만 아직 구현되지 않았습니다.

## SSR 중 서버 측 RPC

Nuxt 페이지는 서버에서 Solana 데이터를 렌더링하고 `useAsyncData()`로 컴포넌트에 전달할 수 있습니다. 자동 import 컴포저블은 SSR 중에 호출해도 안전하지만 비활성 상태를 유지합니다. 하이드레이션 전에는 RPC 읽기, 구독, 지갑 프롬프트, 전송이 시작되지 않습니다. 초기 HTML에 있어야 하는 데이터는 Nitro 서버 라우트에 두세요.

### 비공개 설정

RPC URL과 API 키는 `solanaServer` 아래의 **비공개** runtime config에 보관하세요. 서버 유틸리티는 읽기 옵션(`cluster`, `endpoint`, `endpoints`, `transport`, `commitment`)만 받고 `wallet`, `payer`, `payerSecretKey`는 런타임에 제거하며, WebSocket 구독이 없는 읽기 전용 클라이언트를 반환합니다. 이렇게 하면 Kit의 Node `ws` 채널이 Nitro 번들에 들어가지 않으므로 `vite.ssr.external: ["ws"]`가 필요하지 않습니다. 동일한 `transport` 재시도/failover 설정이 server side에도 적용되며, secret이 담긴 endpoint URL은 browser에 도달하지 않으므로 server에서는 안전합니다. 시크릿은 브라우저에 번들되는 `runtimeConfig.public.solana`에 절대 넣지 마세요.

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

### 직접 서버 클라이언트

라우트에 명시적인 옵션이나 자체 수명 주기가 필요하면 `createServerSolanaClient()`로 독립된 읽기 전용 클라이언트를 만드세요. 일반적인 경우에는 `useServerSolanaClient()`가 현재 요청의 비공개 설정을 읽습니다. 둘 다 HTTP `rpc` 표면만 반환합니다. `rpcSubscriptions`, `airdrop`, planner, 전송 기능이 없고 WebSocket도 열지 않습니다. `client.rpc.*`와 아래의 읽기 헬퍼를 사용하고, 구독·서명·전송에는 브라우저 컴포저블을 사용하세요.

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Nitro 서버 라우트

페이지에 필요한 필드만 반환하고 슬롯 번호나 잔액 같은 `bigint` 값은 문자열로 변환하세요.

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

그다음 `useAsyncData()`로 SSR 중에 가져옵니다:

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

결과는 Nuxt payload에 저장되므로 하이드레이션 시 다시 가져오지 않습니다.

### 읽기 전용 컴포저블 패턴

Vue 컴포저블은 서버 렌더링 중에 데이터를 가져오거나 구독하지 않습니다. Nitro 라우트에서 core 대응 함수를 사용한 뒤 직렬화한 결과를 `useAsyncData()`로 전달하세요:

아래의 작은 DOM 비의존 헬퍼는 `@vue-solana/nuxt/core`에서 가져오세요 (`@vue-solana/core` 의존성이 필요 없습니다). 나머지는 `@vue-solana/core` 하위 경로에서 가져오고 `@vue-solana/core`를 직접 의존성으로 추가하세요 (`pnpm add @vue-solana/core`). pnpm의 엄격한 `node_modules` 구조에서는 전이 패키지가 앱 코드에 노출되지 않습니다.

- `useRequest()` / `useTrackedData()` — 라우트에서 `client.rpc.*`를 직접 호출합니다.
- `useTokenPortfolio()` — `@vue-solana/core/token-portfolio`의 `getTokenPortfolio(client, owner)`.
- `useProgramAccount()` — `@vue-solana/core/program-client`의 `fetchProgramAccount(client, input)`로 한 번만 읽습니다. SSR 중에는 구독하지 마세요.
- `useComputeBudget()` — `@vue-solana/core/fee-policy`의 `resolveFeePolicy(message, policy, { client })`입니다. 추정만 하고 서명이나 전송은 하지 않습니다.
- `useTransactionDiagnostics()` — `@vue-solana/core/diagnostics`의 `buildDiagnosticReport({ ... })`입니다. 이미 가져온 데이터를 결합합니다.
- 클러스터/확인/에러 헬퍼 — `@vue-solana/nuxt/core`의 `getClusterEndpoint`, `getClusterWebSocketEndpoint`, `getWebSocketEndpoint`, `confirmTransactionSignature`, `createSolanaError`, `isSolanaError`, `normalizeSolanaError`.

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

### SSR 수명 주기 규칙

SSR 중에 컴포저블을 호출하는 것은 안전하며 하이드레이션까지 상태는 idle/disabled로 유지됩니다.
`useProgramInstruction()`은 setup 시점에 `sendTransaction`만 필요로 합니다. `payer` 확인과 실제 `send()`는 클라이언트 전용이므로 SSR 중에 `send()`를 호출하지 마세요.
구독은 하이드레이션 후에 시작하세요. 스트림 데이터로 HTML을 채워야 한다면 Nitro 라우트에서 한 번만 읽으세요.
지갑 검색, 서명, 프롬프트는 클라이언트 컴포넌트에 남기세요. `wallet`, `payer`, `payerSecretKey`를 공개 설정으로 옮기지 마세요.

## 관련 가이드

- [RPC와 클러스터](/ko/guides/rpc-and-clusters): Nuxt module을 설정하고 RPC 상태를 읽습니다.
- [지갑](/ko/guides/wallets): client flow에서 `useSolanaWallets()`와 `useSolanaWallet()`을 안전하게 사용합니다.
- [계정 읽기](/ko/guides/account-reads): balance, account data, program accounts, signature status를 읽습니다.
- [트랜잭션](/ko/guides/transactions): Nuxt에서 transaction을 sign, send, confirm하고 status를 처리합니다.
- [메시지 서명](/ko/guides/message-signing): 오프체인 메시지에 대한 wallet signature를 요청합니다.
- [Solana Pay](/ko/guides/solana-pay): auto-import된 Solana Pay 컴포저블로 결제와 QR 코드를 처리합니다.
- [E2E 테스트](/ko/guides/e2e-testing): Playwright test에서 RPC, RPC subscription, wallet을 mock합니다.
- [오류](/ko/guides/errors): auto-imported composable error를 안전한 UI 메시지로 매핑합니다.

## RPC 상태 읽기

```vue
<script setup lang="ts">
const { cluster, endpoint, status, error, latestBlockhash, checkConnection } = useSolanaRpc();

const rpcErrorMessage = computed(() => {
  if (!error.value) return null;
  return error.value.code === "RPC_FAILURE"
    ? "Unable to reach the configured Solana RPC endpoint."
    : "Unable to check the Solana connection.";
});
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Status: {{ status }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <p v-if="rpcErrorMessage">{{ rpcErrorMessage }}</p>
    <button type="button" @click="checkConnection">Check RPC</button>
  </section>
</template>
```

## 잔액 읽기

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useSolanaBalance(address);

const balanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load the balance from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="balanceErrorMessage">{{ balanceErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

## Token Account 읽기

```vue
<script setup lang="ts">
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { tokenAccounts, loading, error, refresh } = useSolanaTokenAccounts(owner);

const tokenErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load token accounts from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Token accounts: {{ tokenAccounts.length }}</p>
    <ul>
      <li v-for="(account, i) in tokenAccounts" :key="i">
        {{ account.mint }} — {{ account.amount }}
      </li>
    </ul>
    <p v-if="loading">Loading...</p>
    <p v-if="tokenErrorMessage">{{ tokenErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useSolanaTokenAccounts()`는 owner가 null이면 RPC를 호출하지 않고 state를 clear합니다. 옵션에 `programId`를 전달하면 단일 token program으로 결과를 제한할 수 있습니다.

## Token Balance 읽기

```vue
<script setup lang="ts">
const mint = ref("PASTE_A_MINT_ADDRESS");
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, decimals, loading, error, refresh } = useSolanaTokenBalance(mint, owner);

const tokenBalanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter valid mint and owner addresses.";
    case "RPC_FAILURE":
      return "Unable to load token balance from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p v-if="balance !== null">Balance: {{ balance }} ({{ decimals }} decimals)</p>
    <p v-else>No token account found.</p>
    <p v-if="loading">Loading...</p>
    <p v-if="tokenBalanceErrorMessage">{{ tokenBalanceErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useSolanaTokenBalance()`는 associated token account가 없으면 error로 처리하지 않고 null balance와 decimals를 반환합니다. `balance`과 `decimals`은 한 번의 읽기에서 파생된 읽기 전용 computed ref이므로 읽기만 하고 대입하지 마세요.

## 읽기 컴포저블의 의미

`useSolanaBalance()`, `useSolanaAccountInfo()`, `useSolanaProgramAccounts()`, `useSolanaTokenAccounts()`, `useSolanaTokenBalance()`는 Vue 컴포저블과 동일하게 하나의 상태 머신을 공유합니다:

- **실패하면 `refresh()`는 resolve하지 않고 reject합니다.** 입력이 비어 있으면 `null`로 resolve합니다. `try`/`catch` 없는 `await refresh()`는 던집니다. `@click`에 바로 연결하는 것은 괜찮지만(Vue가 rejection을 삼킵니다) 직접 작성한 호출부는 처리해야 합니다. `useSolanaRequest()`만 예외로 시도 결과로 resolve합니다.
- **읽기가 실패하면 데이터가 빈 값으로 되돌아갑니다.** 마지막으로 성공한 balance가 새 `error` 옆에 남아 있지 않습니다. 무엇을 렌더링할지는 `error`로 분기하세요.

파싱할 수 없는 주소는 `error`에 `INVALID_ADDRESS`를 보고하고 RPC에 도달하지 않습니다. [계정 읽기](/guides/account-reads#refresh와-에러-의미)를 참고하세요.

## 오류 처리

Nuxt auto-imported composable은 `@vue-solana/vue`와 같은 정규화된 `SolanaError | null` ref를 노출합니다. UI 분기에는 stable `error.value.code` 값을 사용하고, 원래 wallet, RPC, parsing, timeout, storage failure를 logging하려면 `error.value.cause`를 보관하세요.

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

## Account Data 읽기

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

Public RPC node에서 `useSolanaProgramAccounts()`는 신중하게 사용하세요. 좁은 filter를 선호하고, partial read에는 `dataSlice`를 사용하며, broad scan polling을 피하세요.

## 지갑 상태

```vue
<script setup lang="ts">
const { wallets, selectedWallet, refreshWallets, selectWallet } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>

<template>
  <section>
    <button type="button" @click="refreshWallets">Refresh Wallets</button>

    <button
      v-for="wallet in wallets"
      :key="wallet.name"
      type="button"
      @click="selectWallet(wallet)"
    >
      {{ wallet.name }}
    </button>

    <p>Selected: {{ selectedWallet?.name ?? "None" }}</p>
    <p>Connected: {{ connected }}</p>
    <p>Public key: {{ publicKey }}</p>
    <button type="button" :disabled="!selectedWallet || connected" @click="connect">Connect</button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Browser extension wallet은 Solana Wallet Standard를 통해 발견됩니다. Android Mobile Wallet Adapter wallet은 지원되는 Android Chrome client에서 `@solana-mobile/wallet-standard-mobile`을 통해 등록되고 같은 wallet list에 노출됩니다. iOS Phantom, Solflare, Backpack entry는 iOS browser에서 wallet-specific universal link를 통해 노출됩니다. `refreshWallets()`는 발견된 wallet list만 업데이트하고, `selectWallet()`은 active wallet만 설정합니다. Page refresh 후 extension이 이전에 승인된 account를 노출하더라도 `connect()`가 성공하기 전까지 `connected`는 false입니다.

## 메시지 서명

```vue
<script setup lang="ts">
const { connected, canSignMessage } = useSolanaWallet();
const { signature, status, error, execute } = useSolanaSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Sign in to example.com"));
}
</script>
```

메시지 서명은 지갑 소유권 또는 인증 challenge를 위한 것입니다. 트랜잭션 서명이 아니며 온체인 상태 변경을 승인하지 않습니다. 메시지 서명을 노출하지 않는 지갑은 `canSignMessage`를 false로 보고하고 `execute()`는 unsupported-wallet error로 거부됩니다.

## 트랜잭션 서명, 전송, Confirm

연결된 wallet이 transaction에 서명하고 제출해야 할 때 client-side 사용자 액션에서 `useSolanaSignAndSendTransaction()`을 사용하세요. UI가 signature submission에서 멈추지 않고 confirmation을 기다려야 한다면 `confirm: true`를 전달하세요.

```vue
<script setup lang="ts">
import type { SolanaTransaction } from "@vue-solana/nuxt/kit";

const { connected, canSignTransaction } = useSolanaWallet();
const { signature, confirmation, status, loading, error, execute } =
  useSolanaSignAndSendTransaction();

const canSubmit = computed(() => connected.value && canSignTransaction.value && !loading.value);

async function submitTransaction(transaction: SolanaTransaction) {
  // Build the transaction message with @vue-solana/nuxt/kit and serialize it to wire bytes first.
  await execute(transaction, {
    confirm: true,
    confirmation: { commitment: "confirmed", timeoutMs: 120_000 },
  });
}
</script>

<template>
  <section>
    <button type="button" :disabled="!canSubmit" @click="submitTransaction">
      Send transaction
    </button>
    <p>Status: {{ status }}</p>
    <p v-if="signature">Submitted: {{ signature }}</p>
    <p v-if="confirmation">Confirmed at {{ confirmation.commitment }}</p>
    <p v-if="error">Unable to complete the transaction.</p>
  </section>
</template>
```

Status는 RPC 제출 후 `sending`에서 `sent`로 이동합니다. Confirmation이 활성화되면 `confirming`을 거쳐 `confirmed` 또는 `finalized` 같은 도달한 commitment에서 끝납니다. 제출 후 confirmation timeout이 발생해도 `signature`는 유지되므로 앱은 explorer link를 표시하거나 retry 전에 signature status를 polling할 수 있습니다.

client-sent transaction은 다릅니다. `useSolanaSendTransaction()`과 `useSolanaSendTransactions()`는 official RPC plan-sending executor를 사용합니다. executor는 `execute()`가 resolve되기 전에 `confirmed`를 기다리므로 `sent`는 client send-and-confirm이 완료됐다는 뜻입니다. wallet popup은 없으며 client-only Vue plugin에 `payer`를 설치하세요. Nuxt public runtime config에 raw `payerSecretKey`를 설정하려고 하지 마세요.

Wallet prompt는 hydration 이후 사용자 interaction으로 트리거되어야 합니다. SSR, server route, page load 시 자동으로 `execute()`를 호출하지 마세요.

## 기존 Signature Confirm

이미 signature가 있고 reactive confirmation state가 필요할 때는 `useSolanaTransactionConfirmation()`을 사용하세요.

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
    <button type="button" @click="confirmCurrentSignature">Confirm signature</button>
    <p>Status: {{ status }}</p>
    <p v-if="confirmation">Reached {{ confirmation.commitment }}</p>
    <p v-if="error">Unable to confirm the signature.</p>
  </section>
</template>
```

## Signature Status 추적

제출된 signature에 대해 지속적인 status check가 필요하면 `useSolanaSignatureStatus()`를 사용하세요. Timeout 이후에도 transaction이 land할 수 있으므로 이 기능이 유용합니다.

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

Explorer link에는 설정된 cluster를 사용하세요. Devnet link에는 `?cluster=devnet`을 포함하고, `mainnet`과 이전 별칭 `mainnet-beta` link에는 cluster query를 포함하지 않아야 합니다.

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

## 예제 앱

완전한 실행 가능한 Nuxt 흐름은 [Nuxt 예제](/ko/examples/nuxt)를 참고하세요.
