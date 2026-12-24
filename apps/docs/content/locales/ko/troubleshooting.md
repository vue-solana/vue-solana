---
title: 문제 해결
description: 일반적인 설정, TypeScript, 지갑, RPC, Nuxt 문제입니다.
ogSection: 지원
surroundOrder: 4
---

이 가이드는 Vue, Nuxt, TypeScript, 지갑 검색, RPC 호출, 트랜잭션에서 흔히 발생하는 Vue Solana 설정 문제를 진단하는 데 사용합니다. 앱과 일치하는 오류 메시지나 동작에서 시작한 뒤 issue를 열기 전에 순서대로 확인하세요.

## `@solana/web3-compat`를 resolve할 수 없음

v2.0.0은 모든 Vue Solana package에서 `@solana/web3-compat`를 제거했으므로, 해당 package에 대한 declaration 누락 오류는 거의 항상 앱이 삭제된 legacy surface에서 import하고 있다는 뜻입니다: `@vue-solana/core/web3`, `@vue-solana/vue/web3`, `@vue-solana/nuxt/web3`, 또는 직접 `@solana/web3-compat` dependency.

이 import들을 Kit에 맞는 형태로 업데이트하세요 - [Kit Migration 가이드](/ko/guides/migration)를 참고하세요. 여전히 v1.x package를 사용 중이라면, v1 package는 문서화된 core import에 package-owned declaration shim을 배포했으며, v1 앱은 package를 직접 import할 때만 자체 `@solana/web3-compat` shim을 추가할 수 있었습니다. `@vue-solana/*@^2`로 업그레이드하면 더 이상 어떤 shim도 필요 없습니다.

## `require` 시 발생하는 `ERR_PACKAGE_PATH_NOT_EXPORTED`

v3는 ESM만 배포합니다. `require` export 조건과 최상위 `main` 필드가 제거되었기 때문에 CommonJS에서 `require("@vue-solana/core")`를 호출하면 `No "exports" main defined`로 실패하고, subpath를 require하면 `Package subpath './kit' is not defined by "exports"`로 실패합니다.

import하는 모듈을 ESM으로 바꾸세요. `package.json`에 `"type": "module"`을 추가하거나 파일 확장자를 `.mjs`로 변경하면 됩니다:

```js
import { createSolanaClient } from "@vue-solana/core/kit";
```

Nuxt와 Vite 앱은 이미 ESM으로 번들링되므로 영향을 받지 않습니다. CommonJS를 벗어날 수 없다면, `.cjs` 빌드를 계속 제공하는 `@vue-solana/*@^2`로 고정하세요.

## `Vue Solana plugin is not installed`

클라이언트 코드가 플러그인을 설치하지 않은 상태에서 Solana client 또는 wallet action을 사용하려 했다는 뜻입니다. 현재 컴포저블은 Nuxt가 서버에서 렌더링할 때 inert SSR-safe 상태를 반환하지만, 실제 RPC와 지갑 작업에는 여전히 client plugin context가 필요합니다.

Vue:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

Nuxt에서는 모듈을 등록하세요.

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
});
```

Nuxt module은 Vue Solana 플러그인을 브라우저에서 client-only로 유지하고 SSR context용 별도 server plugin을 설치하므로 `useSolanaRpc()`가 서버에서 설정된 cluster를 렌더링합니다. 자동 import된 컴포저블은 SSR 중에도 호출할 수 있지만, client RPC와 wallet 작업은 hydration 이후 또는 사용자 액션에서 실행해야 합니다. 페이지에 초기 HTML용 Solana 데이터가 필요하면 RPC URL을 private `runtimeConfig.solanaServer`에 넣고, server route에서 `@vue-solana/nuxt/server`의 `useServerSolanaClient()`를 호출한 뒤 `useAsyncData()`로 결과를 페이지에 전달하세요 — [Nuxt package 문서](/packages/nuxt)의 SSR 중 서버 측 RPC 섹션을 참고하세요. 자격 증명이 포함된 RPC URL은 `runtimeConfig.public.solana`에 절대 넣지 마세요. public config는 브라우저에 번들됩니다.

## `No Solana wallet is configured`

선택되었거나 수동으로 설정된 지갑이 없습니다. `connect()` 또는 트랜잭션 전송 전에 `useWallets()` 또는 `useSolanaWallets()`로 검색된 지갑을 선택하세요.

```ts
const { wallets, selectWallet } = useSolanaWallets();

selectWallet(wallets.value[0]);
```

RPC 읽기와 잔액 읽기는 지갑 없이 동작합니다.

## 브라우저 지갑이 감지되지 않음

일반적인 원인:

- Solana 지갑 확장이 설치되어 있지 않습니다.
- 현재 브라우저 profile에서 지갑 확장이 비활성화되어 있습니다.
- 앱이 SSR 또는 non-browser 환경에서 실행 중입니다.
- 지갑이 Wallet Standard를 구현하지 않습니다.

Phantom, Solflare, Backpack 같은 지갑을 설치한 뒤 페이지 load 후 `refreshWallets()`를 호출하세요.

## Mobile Wallet Adapter가 감지되지 않음

Android Mobile Wallet Adapter web registration은 secure context(HTTPS)로 제공되는 Android browser에서만 동작합니다.

일반적인 원인:

- 앱이 desktop, iOS, Firefox Android, Brave Android, Opera Android 또는 다른 unsupported browser에서 실행 중입니다.
- 호환되는 Solana mobile wallet이 설치되어 있지 않습니다.
- Vue 플러그인 또는 Nuxt 모듈에 `mobileWallet: false`가 전달되었습니다.
- 지갑 검색이 hydration 전 또는 페이지가 `window`에 접근하기 전에 실행되었습니다.

Android Chrome에서 앱을 열고 호환 지갑을 설치한 뒤 페이지 load 후 `refreshWallets()`를 호출하세요.

## iOS 지갑 링크가 완료되지 않음

iOS 지갑 지원은 Phantom, Solflare, Backpack universal link를 사용합니다. 지갑 앱은 승인 후 앱 URL로 redirect합니다.

일반적인 원인:

- 앱이 iOS 브라우저에서 실행 중이 아닙니다.
- 기기에 Phantom, Solflare, Backpack이 설치되어 있지 않습니다.
- Vue 플러그인 또는 Nuxt 모듈에 `iosWallet: false`가 전달되었습니다.
- 설정된 `redirectUrl`이 지갑 상태를 refresh하는 같은 앱 페이지로 돌아오지 않습니다.
- 지갑 refresh 또는 callback 처리가 클라이언트가 아니라 SSR 중에만 실행됩니다.

iOS 지갑 작업은 client-side로 유지하고, redirect URL이 앱을 다시 로드하는지 확인하며, redirected page load 후 `refreshWallets()`를 호출하세요. Vue 플러그인은 지갑 refresh 중 iOS callback을 처리합니다. core 헬퍼를 직접 사용하는 앱은 adapt된 wallet session에 의존하기 전에 `handleSolanaIosWalletCallback()`을 호출해야 합니다.

## 지갑에서 돌아온 후 iOS 지갑이 연결되지 않음

silent restore는 iOS 지갑 링크를 실행하지 않습니다. shared storage에 이미 저장된 session을 보고하거나 현재 URL에 있는 callback을 소비할 뿐입니다. 앱이 plugin bootstrap 이후에 callback parameter를 읽으면 대개 이미 소비되고 삭제된 뒤입니다.

다음 순서로 확인하세요.

- iOS 지갑 작업은 client에서 수행하고 redirect URL이 plugin을 설치하거나 core helper를 호출하는 page로 돌아오게 하세요.
- Vue 및 Nuxt 앱은 bootstrap 때 callback parameter를 소비하고(Nuxt client plugin의 `order: -10` 등록 이후) session이 저장되면 discovery를 다시 빌드합니다. raw parameter를 먼저 읽으려면 `iosWallet: { autoHandleCallback: false }`를 설정하고 동일한 storage 모드로 `handleSolanaIosWalletCallback({ clearUrl: true, storage })`를 호출한 뒤 `refreshWallets()`를 호출하세요.
- core helper만 사용하는 앱은 `handleSolanaIosWalletCallback()`를 일찍 호출해야 합니다. URL을 먼저 확인해야 한다면 `hasIosWalletCallbackParams()`를 사용하세요.
- 지갑이 다른 탭에서 응답하면 링크를 연 탭은 `storage` 이벤트로 shared session을 기다리며 자신의 URL에는 callback parameter가 없습니다. 두 탭 모두 같은 `storage` 모드를 사용해야 하며 기본값은 `localStorage`입니다.
- 명시적인 `disconnect()` 또는 `USER_REJECTED`로 거부된 silent restore는 wallet을 다시 선택할 때까지 silent restore를 억제합니다.
- 새로운 wallet 승인을 시작하려면 `silent` 없이 `connect()`를 호출하는 명시적 action을 사용하세요. `connect({ silent: true })`와 `retryAutoConnect()`는 모두 wallet을 실행하지 않습니다.

## `Solana wallet is not connected`

지갑이 `connected: true`와 non-null `publicKey`를 보고하기 전에 transaction helper가 호출되었습니다.

먼저 `connect()`를 호출하거나 전송 전에 `connected.value`를 확인하세요.

## 로컬 개발 중 새로고침 후 지갑이 연결된 것처럼 보임

검색된 지갑을 선택하는 것만으로 연결된 상태가 되면 안 됩니다. 브라우저 확장이 이전에 승인된 계정을 노출하더라도 `connected`는 `connect()`가 성공한 뒤에만 true가 되어야 합니다.

로컬 Vue 또는 Nuxt 예제가 reload 직후 여전히 연결된 것처럼 보이면 workspace 패키지를 다시 빌드하고 dev server를 완전히 재시작해서 Vite/Nuxt가 stale package output을 버리게 하세요.

```sh
pnpm build:packages
pnpm dev:vue
```

Nuxt는 패키지를 다시 빌드한 뒤 `pnpm dev:nuxt`를 사용하세요.

## `Solana wallet does not support signTransaction`

설정된 지갑이 `signAndSendTransaction` 또는 `signTransaction`을 노출하지 않습니다. 선택한 Solana chain에서 transaction signing을 지원하는 지갑을 사용하세요.

## 지갑 트랜잭션이 결과를 반환하지 않음

wallet adapter가 mobile handoff를 시작했지만 browser promise를 settle하지 못할 때 발생할 수 있습니다. Vue Solana는 앱이 sending 상태에 갇히지 않도록 `loading`을 clear하고 `error`를 설정합니다. 지갑이 response를 잃기 전에 제출했다면 트랜잭션은 성공했을 수 있으므로 재시도하기 전에 지갑 activity 또는 Solana explorer를 확인하세요.

Android Mobile Wallet Adapter 지갑은 `signTransaction`이 가능할 때 지갑 서명과 app-side RPC 제출을 선호합니다. 이 경로는 지갑이 성공적으로 전송했지만 브라우저 페이지가 adapter의 반환 signature를 받지 못하는 일반적인 상황을 피합니다.

## `Buffer is not defined`

일부 Solana transaction serialization path는 브라우저 런타임에서 여전히 Node 호환 `Buffer` global을 기대합니다. 브라우저 Vue 앱에서는 트랜잭션 생성 또는 직렬화 전에 Vue 패키지 Buffer polyfill을 초기화하세요. Nuxt 앱에서는 `@vue-solana/nuxt/buffer-polyfill`을 사용합니다.

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

이 헬퍼는 framework package가 제공하므로 앱은 Vue Solana transaction 예제를 위해 `buffer`를 직접 설치하거나 import할 필요가 없습니다.

## Module `buffer` Has Been Externalized

콘솔에 `Module "buffer" has been externalized for browser compatibility`가 표시되면 앱의 직접 `buffer` import를 `@vue-solana/vue/buffer-polyfill` 또는 `@vue-solana/nuxt/buffer-polyfill`의 `installSolanaBufferPolyfill()`로 교체한 뒤 dev server를 재시작하세요. Vite가 이전 optimized dependency를 캐시했을 수 있습니다.

## `ws` 때문에 Nuxt SSR 실패

이전 서버 클라이언트는 전체 클라이언트를 통해 `@solana/kit`을 import했고, 이는 RPC 구독을 만들며 Node의 CommonJS 패키지 `ws`를 ESM 서버 번들로 끌어들였습니다. `@vue-solana/nuxt/server`와 SSR 컨텍스트는 이제 구독이 없는 읽기 전용 클라이언트를 사용하므로, 업그레이드 후 `nuxt.config.ts`에서 `vite.ssr.external: ["ws"]`를 제거하세요. `createSolanaClient()`로 직접 만든 서버 클라이언트는 여전히 구독을 설치하므로 외부화가 필요할 수 있습니다.

## RPC 요청이 429로 실패함

`429`(또는 `Too many requests` 같은 JSON-RPC 메시지)는 RPC provider의 rate limit이 요청을 실행하기 전에 거부했다는 뜻입니다. 먼저 재시도/failover transport를 확인하세요. `endpoints`와 `transport`를 `createSolanaPlugin()`, `createSolanaClient()`, `createServerSolanaClient()`에 전달하면 rate limit에 걸린 읽기가 대기한 뒤 다음 endpoint를 시도합니다.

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

기본 설정에는 재시도가 없으므로 `429`는 `RPC_FAILURE`로 나타납니다. 쓰기는 기본적으로 재전송되지 않습니다. `sendTransaction`, `sendRawTransaction`, `requestAirdrop`은 재시도가 설정되어 있어도 즉시 실패합니다. 두 번 제출하면 double-spend나 중복 전송이 발생할 수 있기 때문입니다. 같은 endpoint가 계속 `429`로 응답하면 key가 있는 provider로 옮기거나 읽기를 `endpoints` 전체에 분산하세요. [RPC and Clusters guide](/ko/guides/rpc-and-clusters#retry-and-failover)에 모든 option과 `RpcTransportError.details` field가 나열되어 있습니다.

## 잔액 읽기 실패

일반적인 원인:

- 주소 문자열이 유효한 Solana public key가 아닙니다.
- RPC 엔드포인트가 unavailable 또는 rate-limited 상태입니다.
- 지갑 주소가 설정된 RPC 엔드포인트와 다른 클러스터에 있습니다.

`useRpc()` 또는 `useSolanaRpc()`로 설정된 cluster와 endpoint를 확인하세요.

공유 엔드포인트가 요청을 제한한다면 [Chainstack 또는 Alchemy](/ko/concepts/clusters#호스팅-rpc-제공자)의 무료 키 기반 엔드포인트가 앱에 자체 quota와 dashboard를 제공합니다. devnet에서 시작하고 mainnet으로 넘어가기 전에 메서드 지원 여부를 확인하세요.

## Nuxt 자동 import가 없음

`@vue-solana/nuxt`가 `modules`에 들어 있는지 확인하고 패키지 설치 후 Nuxt dev server를 재시작하세요.

TypeScript가 여전히 auto-import를 인식하지 못하면 Nuxt 타입을 다시 생성하세요.

```sh
npx nuxi prepare
```

## 계속 도움이 필요하신가요?

위 섹션 중 어느 것도 오류와 맞지 않으면 [기존 issue](https://github.com/vue-solana/vue-solana/issues)를 검색하고 패키지와 버전, Vue 또는 Nuxt 버전, 최소 재현 코드, 전체 오류 메시지를 포함해 [새 issue를 열어 주세요](https://github.com/vue-solana/vue-solana/issues/new). 다른 채널은 [문의](/ko/contact) 페이지를 참고하세요. 보안 취약점은 공개 issue로 보고하지 마세요.
