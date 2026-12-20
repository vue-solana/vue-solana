---
title: RPC와 클러스터
description: Solana 클러스터, RPC 엔드포인트, WebSocket 엔드포인트, client helper를 설정합니다.
ogSection: 가이드
surroundOrder: 7
---

Vue Solana는 `@vue-solana/core`, `@vue-solana/vue`, `@vue-solana/nuxt` 전반에서 클러스터와 엔드포인트 설정을 공유합니다.

클러스터를 선택하거나, 커스텀 RPC 엔드포인트를 제공하거나, RPC 컴포저블이 무엇을 노출하는지 이해해야 할 때 이 가이드를 사용하세요.

## 클러스터 이름

지원되는 클러스터 이름은 다음과 같습니다.

- `devnet`
- `testnet`
- `mainnet`
- `mainnet-beta` (`mainnet`의 이전 별칭)
- `localnet`

Solana mainnet에는 `mainnet`을 사용하세요. 이는 Solana의 공식 mainnet 클러스터 이름입니다. 이전 표기법인 `mainnet-beta`는 여전히 허용되며 같은 엔드포인트로 리다이렉트됩니다.

예제와 개발에 가장 안전한 클러스터이므로 `devnet`이 기본값입니다.

## Core 설정

프레임워크에 독립적인 client 설정이 필요하면 `@vue-solana/core/rpc`를 사용하세요.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "devnet",
  commitment: "confirmed",
});

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

`createSolanaContext()`는 resolved `cluster`, HTTP `endpoint`, 순서가 지정된 `endpoints`, WebSocket `wsEndpoint`, 그리고 RPC 요청을 보내는 `rpc`를 가진 Kit `client`를 반환합니다.

## 커스텀 RPC 엔드포인트

프로덕션 앱은 일반적으로 public cluster endpoint 대신 전용 RPC provider를 사용해야 합니다.

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://your-rpc.example.com",
  commitment: "confirmed",
});
```

`wsEndpoint`를 생략하면 Vue Solana는 HTTP 엔드포인트에서 `https`를 `wss`로, `http`를 `ws`로 변환해 WebSocket 엔드포인트를 파생합니다.

```ts
import { getWebSocketEndpoint } from "@vue-solana/core/clusters";

const wsEndpoint = getWebSocketEndpoint("https://api.devnet.solana.com");
```

## 호스팅 RPC 설정

내장 devnet 엔드포인트는 첫 읽기에는 충분합니다. 계속 유지할 예제나 WebSocket subscription을 사용하는 앱이라면 [Chainstack](https://chainstack.com/pricing/) 또는 [Alchemy](https://www.alchemy.com/pricing) 같은 제공자에서 무료 키 기반 엔드포인트를 만드세요. [클러스터 개념](/ko/concepts/clusters#호스팅-rpc-제공자)에서 무료 플랜과 장단점을 비교합니다.

제공자의 HTTP URL을 `endpoint`로 전달하세요.

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint`는 선택 사항입니다. Vue Solana가 `https`를 `wss`로 자동 변환하므로 WebSocket URL은 위 HTTP URL에서 도출됩니다. 제공자가 다른 호스트 또는 포트를 사용할 때만 `wsEndpoint`를 명시하세요.

Nuxt에서는 서버 전용 키를 private runtime config에 보관하고 [SSR 중 서버 측 RPC](/ko/guides/rpc-and-clusters#server-side-rpc-during-ssr)처럼 `useServerSolanaClient()`로 읽으세요. raw 키를 `runtimeConfig.public.solana`에 넣지 마세요. public config는 브라우저 bundle에 포함됩니다. 순수 client 앱에서는 endpoint 문자열이 설계상 사용자에게 보이므로 제공자의 도메인 / IP allowlist를 사용하고 키를 버전 관리 밖에 두세요.

무료 플랜은 학습과 낮은 트래픽을 위한 것입니다. `useProgramAccounts()`, `useTokenAccounts()`, 기록 조회에 의존하기 전에 제공자의 지원 메서드를 확인하세요. 같은 메서드가 devnet에서는 가능하지만 mainnet에서는 제한되거나 archive 플랜이 필요할 수 있습니다.

## 재시도와 failover

공용 및 공유 RPC provider는 key가 rate limit을 초과하면 `429`로 응답하며, 단일 endpoint도 일시적으로 실패할 수 있습니다. `endpoints`와 `transport`를 설정하면 rate limit에 걸린 읽기를 재시도하고 순서가 지정된 HTTP endpoint 사이에서 failover할 수 있습니다.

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

기본값은 이전과 정확히 같습니다. endpoint 하나, 시도 한 번, 재시도 없음입니다. 재시도와 failover는 `transport` 또는 `endpoints`가 요청할 때만 실행됩니다. resolved `endpoint`가 항상 먼저 시도되고, `endpoints`는 순서대로 fallback을 추가하며, 중복 URL은 제거됩니다.

- `retry.maxAttempts`: 모든 endpoint에 걸친 총 시도 횟수입니다. `retry`를 설정하면 기본값은 `max(3, endpoints.length)`입니다.
- `retry.backoffMs` / `retry.maxBackoffMs`: exponential backoff의 기준값과 상한이며 기본적으로 jitter가 켜져 있습니다. provider의 `Retry-After` header가 계산된 지연보다 우선합니다.
- `retry.retryOn`: 기본 분류를 대체합니다. 기본적으로 transport는 HTTP `408`, `429`, `5xx`, provider의 JSON-RPC rate-limit 오류, 일반적인 일시적 network failure를 재시도합니다. `sendTransaction`, `sendRawTransaction`, `requestAirdrop`은 기본 정책에서 절대 재전송되지 않습니다.
- `failover.strategy`: `ordered`는 목록을 한 번만 순회한 뒤 마지막 endpoint에 머뭅니다. `round-robin`은 순환합니다. `retry` block 없는 failover는 endpoint마다 한 번씩 시도합니다.
- `retry.onRetry` / `failover.onFailover`: 선택적 logging hook입니다. attempt 번호, endpoint index, status code를 받으며 endpoint URL은 절대 받지 않습니다.

중단된 요청은 절대 재시도하거나 failover하지 않습니다. `AbortSignal` 거부는 이전과 동일한 `AbortError`로 나타납니다. attempt budget이 소진되면 transport는 code `RPC_FAILURE`의 `RpcTransportError`를 throw합니다. `details` 필드는 endpoint URL을 노출하지 않고 `attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex`, 최종 `statusCode`를 보고합니다. 재시도할 수 없는 오류는 그대로 전달되므로 provider validation 오류가 network failure로 가려지지 않습니다.

Failover는 HTTP 전용입니다. `wsEndpoint`는 단일 값을 유지하고 `rpcSubscriptions`는 절대 failover하지 않으므로 subscription이 몰래 재전송되거나 다시 구독되지 않습니다. Nuxt에서는 `endpoints`와 선언적 `transport` 설정을 public runtime config로 전달할 수 있습니다. 함수 hook(`retryOn`, `onRetry`, `onFailover`)은 runtime config가 직렬화 가능해야 하므로 제거됩니다. endpoint URL에는 provider API key가 포함될 수 있으므로 secret이 담긴 URL은 비공개 `runtimeConfig.solanaServer`에 보관하고 server read에는 `useServerSolanaClient()`를 사용하세요. 함수 hook이 필요할 때만 `solana.clientPlugin: false`로 plugin을 직접 install하세요. 이 설정은 module의 plugin을 건너뛸 뿐이며, browser plugin에 설정한 endpoint는 모든 방문자에게 보이므로 secret이 담긴 URL을 전달해서는 안 됩니다.

## Vue 설정

앱 시작 지점 근처에서 Vue 플러그인을 한 번 설치하세요.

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

그런 다음 컴포넌트에서 `useRpc()`로 RPC 상태를 읽습니다.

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

## Nuxt 설정

`nuxt.config.ts`에서 모듈을 설정합니다.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    commitment: "confirmed",
  },
});
```

Nuxt는 모듈 옵션을 public runtime config에 저장하므로 옵션은 JSON 직렬화가 가능해야 합니다. Nuxt module은 `payer`와 `payerSecretKey`를 의도적으로 제외하므로 public runtime config에 raw secret을 넣지 마세요. ephemeral `payer`는 client-only plugin에서 만들고 `clientPlugin: false`를 설정한 뒤 Vue plugin을 install하세요.

direct core와 Vue client는 `createSolanaClient()` / `createSolanaPlugin()`에 `payer` 또는 `payerSecretKey`를 전달할 수 있습니다. default client는 client-sent transaction에 official `solanaRpc()` 구성을 사용하며, `solanaRpc()`가 transaction planner와 plan-signing/plan-sending executor를 직접 설치합니다.

Nuxt 페이지와 컴포넌트에서는 자동 import되는 `useSolanaRpc()` 컴포저블을 사용하세요.

```vue
<script setup lang="ts">
const { cluster, endpoint, status, checkConnection } = useSolanaRpc();
</script>
```

Nuxt 브라우저 runtime plugin은 client-only이지만, server plugin이 SSR 중에 설정된 cluster와 endpoint를 사용해 요청별 context를 설치하므로 `useSolanaRpc()`는 하드코딩된 `devnet` 대신 설정된 cluster를 렌더링합니다. wallet state는 hydration까지 inert 상태입니다. wallet 작업은 client lifecycle hook이나 사용자 액션에서 처리하세요.

<a id="server-side-rpc-during-ssr"></a>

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

이 서버 라우트는 `@vue-solana/core` 하위 경로에서 헬퍼를 가져옵니다. `@vue-solana/core`를 직접 의존성으로 추가하세요 (`pnpm add @vue-solana/core`). pnpm의 엄격한 `node_modules` 구조에서는 전이 패키지가 앱 코드에 노출되지 않습니다.

- `useRequest()` / `useTrackedData()` — 라우트에서 `client.rpc.*`를 직접 호출합니다.
- `useTokenPortfolio()` — `@vue-solana/core/token-portfolio`의 `getTokenPortfolio(client, owner)`.
- `useProgramAccount()` — `@vue-solana/core/program-client`의 `fetchProgramAccount(client, input)`로 한 번만 읽습니다. SSR 중에는 구독하지 마세요.
- `useComputeBudget()` — `@vue-solana/core/fee-policy`의 `resolveFeePolicy(message, policy, { client })`입니다. 추정만 하고 서명이나 전송은 하지 않습니다.
- `useTransactionDiagnostics()` — `@vue-solana/core/diagnostics`의 `buildDiagnosticReport({ ... })`입니다. 이미 가져온 데이터를 결합합니다.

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

### SSR 수명 주기 규칙

SSR 중에 컴포저블을 호출하는 것은 안전하며 하이드레이션까지 상태는 idle/disabled로 유지됩니다.
`useProgramInstruction()`은 setup 시점에 `sendTransaction`만 필요로 합니다. `payer` 확인과 실제 `send()`는 클라이언트 전용이므로 SSR 중에 `send()`를 호출하지 마세요.
구독은 하이드레이션 후에 시작하세요. 스트림 데이터로 HTML을 채워야 한다면 Nitro 라우트에서 한 번만 읽으세요.
지갑 검색, 서명, 프롬프트는 클라이언트 컴포넌트에 남기세요. `wallet`, `payer`, `payerSecretKey`를 공개 설정으로 옮기지 마세요.

## 엔드포인트 헬퍼

클라이언트를 만들지 않고 built-in 엔드포인트 값을 가져와야 할 때는 `@vue-solana/core/clusters`를 사용하세요.

```ts
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
} from "@vue-solana/core/clusters";

const endpoint = getClusterEndpoint(DEFAULT_CLUSTER);
const wsEndpoint = getClusterWebSocketEndpoint("devnet");
```

## 프로덕션 메모

- 프로덕션 트래픽에는 전용 RPC provider를 선호하세요.
- Public RPC endpoint에서 광범위하거나 빈번한 scan을 피하세요.
- WebSocket subscription은 의도적으로 사용하고 더 이상 필요하지 않을 때 항상 정리하세요.
- RPC 응답을 신뢰할 수 없는 입력으로 취급하고, 누락되거나 오래되었거나 실패한 데이터를 처리하세요.
