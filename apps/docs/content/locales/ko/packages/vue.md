---
title: "@vue-solana/vue"
description: Solana 앱을 위한 Vue 플러그인과 컴포저블입니다.
ogSection: 패키지
surroundOrder: 17
---

[`@vue-solana/vue`](https://www.npmjs.com/package/@vue-solana/vue)는 Solana RPC 접근, 잔액 읽기, 지갑 상태, 트랜잭션 helper 상태를 위한 Vue 플러그인과 컴포저블을 제공합니다.

## 설치

```sh
pnpm add @vue-solana/vue
```

이 package는 ESM만 배포합니다. Vite 앱은 이미 ESM으로 번들링되므로 변경이 필요 없고, CommonJS의 `require("@vue-solana/vue")`는 `No "exports" main defined`로 실패하므로 import하는 모듈을 ESM으로 바꾸거나 `.cjs` 빌드를 계속 제공하는 `@vue-solana/vue@^2`를 사용하세요. [v2에서 v3로 업그레이드](/ko/guides/migration#v2에서-v3로-업그레이드)를 참고하세요.

트랜잭션을 만들거나 직렬화하는 브라우저 앱은 `@vue-solana/vue/buffer-polyfill`에서 Buffer polyfill을 초기화할 수 있습니다.

## 플러그인 설정

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

createApp(App)
  .use(
    createSolanaPlugin({
      cluster: "devnet",
      mobileWallet: {
        appIdentity: {
          name: "My Vue Solana App",
          uri: "https://example.com",
          icon: "favicon.ico",
        },
      },
    }),
  )
  .mount("#app");
```

Android Mobile Wallet Adapter 등록은 지원되는 Android Chrome 클라이언트에서 기본으로 활성화됩니다. MWA app identity를 조정하려면 `mobileWallet` 옵션을 전달하고, Android mobile wallet 등록을 비활성화하려면 `mobileWallet: false`를 전달하세요.

iOS browser wallet link는 iOS 브라우저에서 Phantom, Solflare, Backpack에 대해 기본으로 활성화됩니다. App identity, redirect URL, chains, cluster, storage, `autoHandleCallback`을 조정하려면 `iosWallet` 옵션을 전달하고, iOS wallet link discovery를 비활성화하려면 `iosWallet: false`를 전달하세요. 기본적으로 plugin은 bootstrap refresh 중 callback URL을 확인하고, iOS handler를 lazy-load한 뒤 callback parameter를 지운 후 처리합니다. 앱이 raw parameter를 먼저 읽어야 하면 `iosWallet: { autoHandleCallback: false }`를 설정하세요.

커스텀 RPC 엔드포인트도 전달할 수 있습니다.

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    commitment: "confirmed",
  }),
);
```

지원 cluster는 `mainnet`(이전 별칭 `mainnet-beta`), `devnet`, `testnet`, `localnet`입니다. Solana mainnet에는 `mainnet`을 사용하세요. 이는 Solana의 공식 mainnet 클러스터 이름입니다.

### Plugin 옵션

| 옵션             | Type                           | Default            | Description                                                                                                                              |
| ---------------- | ------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `cluster`        | Solana cluster                 | `devnet`           | `endpoint`를 생략할 때 사용할 cluster입니다. `mainnet-beta`는 `mainnet`의 이전 별칭으로 허용됩니다.                                      |
| `endpoint`       | `string`                       | Cluster endpoint   | HTTP RPC endpoint입니다.                                                                                                                 |
| `wsEndpoint`     | `string`                       | Derived endpoint   | WebSocket RPC endpoint입니다.                                                                                                            |
| `endpoints`      | `string[]`                     | `[]`               | `endpoint` 다음에 순서대로 시도하는 HTTP RPC fallback입니다. failover는 HTTP에만 적용됩니다.                                             |
| `transport`      | `SolanaRpcTransportConfig`     | Disabled           | HTTP retry/failover opt-in 설정입니다. 생략하면 기본 단일 시도 동작을 유지합니다.                                                        |
| `commitment`     | Commitment                     | Kit default        | RPC call의 default commitment입니다.                                                                                                     |
| `autoConnect`    | `boolean`                      | `false`            | 이전에 선택한 discovered wallet만 reconnect합니다.                                                                                       |
| `payer`          | `TransactionSigner`            | None               | client-sent transaction의 fee payer와 signer입니다.                                                                                      |
| `payerSecretKey` | `string`                       | None               | secret key가 먼저 오는 base64 64-byte Ed25519 keypair. client 생성 시 address 파생, 첫 사용 시 signing key import.                       |
| `wallet`         | `SolanaWallet`                 | Disabled           | Custom wallet adapter입니다.                                                                                                             |
| `mobileWallet`   | `MobileWalletOptions \| false` | Enabled on Android | Android Mobile Wallet Adapter 옵션입니다.                                                                                                |
| `iosWallet`      | `iOSWalletOptions \| false`    | Enabled on iOS     | iOS wallet universal-link 옵션입니다. Vue Solana가 callback parameter를 지우기 전에 확인하려면 `autoHandleCallback: false`를 설정하세요. |

`payer`와 `payerSecretKey`는 direct Vue/core client에서 지원됩니다. client-sent transaction에는 `payer`가 필요합니다. `payerSecretKey`는 client 생성 시 검증되지 않은 public half에서 address를 파생하므로 첫 서명이 성공할 때까지 `payer.address`를 미확정으로 취급하세요. 또한 맞지 않는 keypair는 client 생성이 아니라 첫 서명 시점에 거부됩니다. 서명은 WebCrypto로 key를 import하며, 브라우저는 secure context(`https`, 또는 `localhost`의 `http`)에서만 WebCrypto를 노출합니다. Nuxt public runtime config에 raw secret이나 `payerSecretKey`를 넣지 말고, funded signing key를 end-user browser에 보내지 마세요.

`createSolanaPlugin()`의 default client는 `commitment`가 설정되지 않았을 때 official `solanaRpc()`와 `rpcAirdrop()` 구성을 사용하고(`commitment`가 설정되면 RPC 레이어에 전달되도록 같은 스택을 명시적으로 빌드합니다), `solanaRpc()`가 transaction planner와 plan-signing/plan-sending executor를 직접 설치합니다. 기존 custom fallback sender는 사용하지 않습니다. official executor는 `execute()`가 resolve되고 `status`가 `sent`가 되기 전에 `confirmed` commitment을 기다립니다.

### Client와 Plugin 수명 주기

`createSolanaPlugin()`는 `install()` 동안 Kit client를 한 번 빌드합니다. Plugin을 module scope에서 만들고 instance를 재사용하세요:

```ts
// solana.ts
import { createSolanaPlugin } from "@vue-solana/vue";

export const solana = createSolanaPlugin({ cluster: "devnet" });
```

`createSolanaPlugin()`를 다시 호출하면 새 client와 context가 만들어지고 기존 wallet 선택과 RPC 상태는 버려집니다. 설정이 reactive하다면 — 예를 들어 cluster 전환 — 값이 실제로 바뀔 때만 새 plugin(과 client)이 만들어지도록 설정에 memoize하세요. 매 render마다 만들지 마세요:

```ts
import { computed, ref } from "vue";

const cluster = ref<SolanaCluster>("devnet");
const plugin = computed(() => createSolanaPlugin({ cluster: cluster.value }));
```

App을 teardown할 때 plugin을 정리하세요. `createSolanaPlugin()`은 Wallet Standard discovery 구독과 지연된 bootstrap을 시작하며, `dispose()`가 둘 다 중단해 app이 사라진 뒤에도 남지 않게 합니다:

```ts
export const solana = createSolanaPlugin({ cluster: "devnet" });
const app = createApp(App).use(solana);

app.unmount();
solana.dispose();
```

여러 번 호출해도 되고 `use()` 전에 호출해도 안전합니다. Nuxt app은 코드가 필요 없습니다. 모듈의 runtime plugin이 `vueApp.onUnmount()`에 연결해 줍니다.

Kit client는 생성 중에 `createClient().use(...)` plugin을 실행합니다. 그중 하나가 async이면 client — 그리고 그로부터 만들어진 context — 는 그 promise가 resolve된 뒤에야 활성화됩니다. 실제 RPC와 wallet 작업은 setup이나 SSR 중에 실행하지 말고 hydration 이후 client lifecycle hook이나 사용자 동작으로 미루세요.

## 컴포저블

Root export는 계속 지원됩니다. 컴포저블은 새 코드에서 direct subpath import를 선호하세요. 이렇게 하면 bundler가 관련 없는 package entry 코드를 평가하지 않아도 됩니다.

```ts
import { useRpc } from "@vue-solana/vue/useRpc";
import { useWallet } from "@vue-solana/vue/useWallet";
```

Direct package subpath:

- `@vue-solana/vue/buffer-polyfill`
- `@vue-solana/vue/useAction`
- `@vue-solana/vue/useAirdrop`
- `@vue-solana/vue/useRequest`
- `@vue-solana/vue/useSubscription`
- `@vue-solana/vue/useTrackedData`
- `@vue-solana/vue/useSignIn`
- `@vue-solana/vue/useSolanaPay`
- `@vue-solana/vue/useSolanaPayConfirmation`
- `@vue-solana/vue/useSolanaQrCode`
- `@vue-solana/vue/useSolanaQrScanner`
- `@vue-solana/vue/useSelectedWalletAccount`
- `@vue-solana/vue/useSignTransactions`
- `@vue-solana/vue/useSignTransactionMessageWithSigners`
- `@vue-solana/vue/useSignAndSendTransactions`
- `@vue-solana/vue/useClientCapability`
- `@vue-solana/vue/useComputeBudget`
- `@vue-solana/vue/usePayer`
- `@vue-solana/vue/useIdentity`
- `@vue-solana/vue/usePlanTransaction`
- `@vue-solana/vue/usePlanTransactions`
- `@vue-solana/vue/swr`
- `@vue-solana/vue/useSolana`
- `@vue-solana/vue/useSolanaClient`
- `@vue-solana/vue/useRpc`
- `@vue-solana/vue/useConnection`
- `@vue-solana/vue/useAccountInfo`
- `@vue-solana/vue/useBalance`
- `@vue-solana/vue/useProgramAccount`
- `@vue-solana/vue/useProgramAccounts`
- `@vue-solana/vue/useProgramEvents`
- `@vue-solana/vue/useProgramInstruction`
- `@vue-solana/vue/useWallet`
- `@vue-solana/vue/useWallets`
- `@vue-solana/vue/useTransaction`
- `@vue-solana/vue/useTransactionConfirmation`
- `@vue-solana/vue/useTransactionDiagnostics`
- `@vue-solana/vue/useTransactionHistory`
- `@vue-solana/vue/useSignatureStatus`
- `@vue-solana/vue/useSimulateTransaction`
- `@vue-solana/vue/useSignMessage`
- `@vue-solana/vue/useSignAndSendTransaction`
- `@vue-solana/vue/useTokenBalance`
- `@vue-solana/vue/useTokenAccounts`
- `@vue-solana/vue/useTokenPortfolio`
- `@vue-solana/vue/kit`

Buffer polyfill이 필요한 브라우저 트랜잭션 코드에는 `@vue-solana/vue/buffer-polyfill`을 사용하세요. `installSolanaBufferPolyfill()`을 named import로 가져와 호출하세요. `import "@vue-solana/vue/buffer-polyfill"` 같은 side-effect import는 아무것도 설치하지 않습니다. 모든 `@vue-solana/*` package가 `"sideEffects": false`로 표시되어 있고 해당 subpath는 함수만 export하기 때문입니다. Kit API에는 `@vue-solana/vue/kit`을 사용하세요. `@solana/kit` 전체를 다시 export하므로 해당 package를 직접 설치할 필요가 없습니다. 더 낮은 수준의 core 사용에는 direct `@vue-solana/core/*` import도 계속 지원됩니다.

- `useSolana()`: 주입된 전체 Solana context를 반환합니다.
- `useSolanaClient()`: Kit `{ client, rpc }`를 context에서 반환합니다. 새 코드에 권장됩니다.
- `useRpc()`: cluster, endpoint, endpoints, connection status, latest blockhash, 주입된 Kit `client`, `checkConnection()`을 반환합니다.
- `useConnection()`: 주입된 Kit client를 반환합니다(`useSolanaClient()` 사용을 권장하며 deprecated입니다).
- `useAccountInfo(address, options?)`: 정규화된 account data(executable, lamports, owner, space, data bytes)를 로드하며 `subscribe: true`로 라이브 업데이트를 지원합니다.
- `useProgramAccounts(programId, options?)`: optional filters와 data slicing으로 program id가 소유한 accounts를 로드합니다.
- `useWallet()`: active wallet ref, computed connection state, wallet action을 반환합니다. 지연된 silent restore를 위한 `retryAutoConnect()`도 포함합니다.
- `useWalletAccountMessageSigner(account)`: wallet account용 Kit `MessageModifyingSigner`를 반환합니다.
- `useWalletAccountTransactionSigner(account, chain)`: wallet account용 Kit `TransactionModifyingSigner`를 반환합니다.
- `useWalletAccountTransactionSendingSigner(account, chain)`: wallet을 통해 서명하고 전송하는 Kit `TransactionSendingSigner`를 반환합니다.
- `useWallets()`: 발견된 browser extension wallet, Android Mobile Wallet Adapter wallet, 지원되는 iOS browser wallet entry, wallet 선택 action을 반환합니다.
- `useBalance(address, commitment?)`: address string의 lamport balance를 로드합니다.
- `useAirdrop()`: 테스트 네트워크와 로컬 validator에서 계정에 SOL을 에어드랍합니다.
- `useTokenAccounts(owner, options?)`: 기본적으로 Token과 Token-2022 program 모두를 쿼리하여 owner의 모든 SPL token account를 로드합니다.
- `useTokenBalance(mint, owner)`: associated token account를 통해 mint/owner 쌍의 SPL token balance와 decimals를 로드합니다.
- `useTokenPortfolio(owner, options?)`: owner의 클래식 SPL account를 mint별 totals가 있는 읽기 전용 반응형 portfolio로 로드하며, slot 기반 invalidation을 선택적으로 지원합니다. `includeToken2022`는 dynamic import로 opt-in Token-2022 helper로 전환합니다. 옵션은 ref/getter를 받고, 새로고침 실패나 owner 변경 시 `items`, `byMint`, `totals`를 비웁니다. `slotStatus` / `slotError`는 선택적 구독 상태를 제공합니다.
- `useTransaction(handler, options?)`: optional timeout 설정을 지원하는 generic async transaction state helper입니다.
- `useTransactionConfirmation(options?)`: 제출된 signature를 reactive status 및 timeout/error state와 함께 confirm합니다.
- `useTransactionDiagnostics(source, options?)`: reactive 히스토리, simulation, error, fee-budget 입력을 RPC 호출 없이 pure diagnostic report로 join합니다.
- `useSignatureStatus(signature, options?)`: signature status update를 읽거나 polling하거나 subscribe합니다.
- `useSignMessage()`: 지원되는 경우 설정된 wallet을 통해 임의의 인증 메시지에 서명합니다.
- `useSignAndSendTransaction()`: optional confirmation waiting과 함께 설정된 wallet을 통해 transaction에 서명하고 전송합니다.
- `useAction(handler)`: 재디스패치 시 abort되는 generic async action 상태 머신입니다.
- `useRequest(source, options?)`: 소스가 변경되면 다시 실행되는 one-shot request로, stale-while-revalidate를 지원합니다.
- `useSubscription(source, options?)`: RPC 구독 및 기타 reactive stream 소스의 실시간 데이터입니다.
- `useTrackedData(source, options?)`: one-shot fetch로 시드되는 RPC 구독으로, slot 기준 deduplicate됩니다.
- `useSignIn()`: 지갑의 Sign In With Solana(SIWS) 기능을 트리거합니다.
- `useSolanaPay()`: Solana Pay 전송 요청 URL을 만들고 파싱하며 reference별 확인 상태를 추적합니다.
- `useSolanaPayConfirmation()`: Solana Pay reference의 결제 상태를 주기적으로 조회합니다.
- `useSolanaQrCode()`: Solana Pay URL을 SVG QR 코드로 렌더링합니다.
- `useSolanaQrScanner(options?)`: 카메라와 `BarcodeDetector`로 Solana Pay QR 코드를 스캔합니다. 각 프레임은 먼저 `BarcodeDetector`로, 다음으로 선택적 사용자 정의 `decoder`, 마지막으로 필요할 때 로드되는 `jsqr` 디코더로 전달됩니다. `useBuiltInDecoder: false`를 지정하면 `jsqr` 다운로드를 건너뜁니다. `SolanaQrDecoder`는 동기 또는 비동기 디코더 시그니처를 설명하며, 예외를 던지거나 reject하거나 2초보다 오래 걸리는 디코더는 실패로 처리됩니다.
- `useSelectedWalletAccount()`: 지속성과 필터링이 있는 앱 전역 selected wallet account context를 읽습니다.
- `useSignTransactions()` / `useSignAndSendTransactions()`: 지갑 요청 한 번으로 여러 transaction을 서명하거나 서명 후 전송합니다.
- `useSignTransactionMessageWithSigners()`: `extraSigners`, 연결된 wallet, `client.payer` / `client.identity`로 Kit transaction message에 서명합니다. 서명만 하며 전송하지 않습니다.
- `usePayer()` / `useIdentity()`: Kit client의 reactive signer입니다. default Vue client는 설정된 payer를 노출하고, custom client는 signer를 설치할 수 있습니다.
- `usePlanTransaction()` / `usePlanTransactions()`: instruction 입력에서 transaction message를 계획합니다.
- `useSendTransaction()` / `useSendTransactions()`: `createSolanaClient()`가 설치한 official planner와 executor를 사용해 plan, sign, submit 후 `confirmed`를 기다리며 wallet popup이 없습니다. payer를 설정하세요.
- `useClientCapability(name)`: 클라이언트에 capability가 설치되어 있음을 단언하고, 없으면 설명적인 오류를 던집니다.

## 관련 가이드

- [RPC와 클러스터](/ko/guides/rpc-and-clusters): connection state를 읽고 endpoint를 설정합니다.
- [지갑](/ko/guides/wallets): wallet을 discover, select, connect, disconnect하고 capability를 확인합니다.
- [계정 읽기](/ko/guides/account-reads): balance, account info, program accounts, signature status를 읽습니다.
- [트랜잭션](/ko/guides/transactions): transaction을 sign, send, confirm하고 진행 상태를 표시합니다.
- [메시지 서명](/ko/guides/message-signing): 오프체인 인증 또는 소유권 challenge에 서명합니다.
- [Solana Pay](/ko/guides/solana-pay): `useSolanaPay()`로 결제 요청을 만들고 QR 코드를 렌더링·스캔합니다.
- [E2E 테스팅](/ko/guides/e2e-testing): Playwright 테스트에서 RPC, RPC 구독, 지갑을 모킹합니다.
- [오류](/ko/guides/errors): composable `error` ref를 안전한 UI 메시지로 매핑합니다.

## RPC 상태 읽기

```vue
<script setup lang="ts">
import { computed } from "vue";
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, status, error, latestBlockhash, checkConnection } = useRpc();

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

## Kit Client 사용

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { client, rpc } = useSolanaClient();
const slot = ref<bigint>();

async function checkSlot() {
  slot.value = await rpc.getSlot().send();
}

onMounted(checkSlot);
</script>

<template>
  <section>
    <p>Slot: {{ slot }}</p>
    <button type="button" @click="checkSlot">Check Slot</button>
  </section>
</template>
```

`useSolanaClient()`는 `useSolana()`와 같은 context를 반환하지만 Kit 읽기용으로 형태를 갖춥니다. `client`는 전체 `@solana/kit` 클라이언트이고 `rpc`는 그 read API입니다. RPC 결과는 `bigint`, account data는 `Uint8Array`입니다. [Kit 마이그레이션](/ko/guides/migration)을 참고하세요.

패키지 루트는 `SolanaClient` 타입과 `UseSolanaClientReturn`, `UseSolanaWalletReturn`, `UseSignAndSendTransactionReturn` 별칭도 export합니다. `@vue-solana/core`를 import하거나 `ReturnType<typeof useSolanaClient>`를 작성하지 않고 클라이언트 핸들이나 컴포저블 반환값에 이름을 붙일 때 사용하세요. Nuxt 앱에서는 같은 타입을 `@vue-solana/nuxt`에서 import할 수 있습니다.

## 잔액 읽기

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);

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
import { computed, ref } from "vue";
import { useTokenAccounts } from "@vue-solana/vue/useTokenAccounts";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { tokenAccounts, loading, error, refresh } = useTokenAccounts(owner);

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

`useTokenAccounts()`는 owner가 null이면 RPC를 호출하지 않고 state를 clear합니다. 옵션에 `programId`를 전달하면 단일 token program으로 결과를 제한할 수 있습니다.

## Token Balance 읽기

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useTokenBalance } from "@vue-solana/vue/useTokenBalance";

const mint = ref("PASTE_A_MINT_ADDRESS");
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, decimals, loading, error, refresh } = useTokenBalance(mint, owner);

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

`useTokenBalance()`는 associated token account가 없으면 error로 처리하지 않고 null balance와 decimals를 반환합니다. `balance`과 `decimals`은 한 번의 읽기에서 파생된 읽기 전용 computed ref이므로 읽기만 하고 대입하지 마세요.

## 읽기 컴포저블의 의미

`useBalance()`, `useAccountInfo()`, `useProgramAccounts()`, `useTokenAccounts()`, `useTokenBalance()`는 하나의 상태 머신을 공유합니다. v2에서 넘어온 사람에게 낯선 규칙이 둘 있습니다:

- **실패하면 `refresh()`는 resolve하지 않고 reject합니다.** 입력이 비어 있으면 `null`로 resolve합니다. `try`/`catch` 없는 `await refresh()`는 던집니다. `@click`에 바로 연결하는 것은 괜찮지만(Vue가 rejection을 삼킵니다) 직접 작성한 호출부는 처리해야 합니다. `useRequest()`만 예외로 시도 결과로 resolve합니다.
- **읽기가 실패하면 데이터가 빈 값으로 되돌아갑니다.** 마지막으로 성공한 balance가 새 `error` 옆에 남아 있지 않습니다. 무엇을 렌더링할지는 falsy 값이 아니라 `error`로 분기하세요.

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="balanceErrorMessage" />
  <p v-else-if="loading">불러오는 중…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

파싱할 수 없는 주소는 `error`에 `INVALID_ADDRESS`를 보고하고 RPC에 도달하지 않습니다. [계정 읽기](/guides/account-reads#refresh와-에러-의미)를 참고하세요.

`subscribe: true`를 사용하면 `useAccountInfo()`가 `accountNotifications`로 계정을 실시간으로 유지하면서(RPC subscriptions/`wsEndpoint` 필요) 동일한 refresh/error 의미를 유지합니다.

## 오류 처리

Composable `error` ref는 `@vue-solana/core/errors`의 `SolanaError | null`을 사용합니다. 사용자-facing UI에는 `error.value.code`로 분기하고, 원래 wallet, RPC, address parsing, timeout, storage failure 디버깅에는 `error.value.cause`를 보관하세요.

```ts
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

watchEffect(() => {
  if (error.value?.cause) {
    console.debug("Original Solana error", error.value.cause);
  }
});
```

`useSolana()`와 `useRpc()` 뒤의 주입된 context `error` ref는 wallet 부팅 작업과 공유됩니다. mobile wallet 등록, 저장된 wallet auto-connect, iOS callback 처리는 `WALLET_FAILURE`(wallet이 거절을 보고하면 `USER_REJECTED`)를 기록합니다. 다음 `checkConnection()`이나 성공한 `connect()`가 이를 지웁니다. 이 wallet 경로는 development에서만 `[Vue Solana]` prefix와 함께 `console.error`로 기록합니다.

## Account Info 읽기

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useAccountInfo } from "@vue-solana/vue/useAccountInfo";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
});

const accountInfoErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load account data from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ accountInfo?.lamports ?? "Unknown" }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="accountInfoErrorMessage">{{ accountInfoErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useAccountInfo()`는 address가 null이면 RPC를 호출하지 않고 state를 clear합니다. 잘못된 address string은 stale `accountInfo`를 clear하고 `error`를 설정하며 `getAccountInfo()`를 호출하지 않습니다.

`subscribe: true`를 전달하면 `getAccountInfo()`로 초기 데이터를 로드하고 `accountNotifications`로 `accountInfo`를 최신 상태로 유지합니다. `subscribe`의 기본값은 `false`(일회성, SSR 안전)이며 라이브 모드에는 RPC subscriptions(`wsEndpoint`)가 있는 client가 필요하고 component scope가 dispose될 때 자동으로 중지됩니다. `stopWatching()` API는 없습니다.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## Program Accounts 읽기

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useProgramAccounts } from "@vue-solana/vue/useProgramAccounts";

const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");
const { accounts, loading, error, refresh } = useProgramAccounts(programId, {
  commitment: "confirmed",
  filters: [{ dataSize: 165 }],
  dataSlice: { offset: 0, length: 32 },
});

const programAccountsErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana program id.";
    case "RPC_FAILURE":
      return "Unable to load program accounts from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Accounts: {{ accounts.length }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="programAccountsErrorMessage">{{ programAccountsErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useProgramAccounts()`는 program id가 null이면 RPC를 호출하지 않고 state를 clear합니다. 잘못된 program id string은 stale `accounts`를 clear하고 `error`를 설정하며 `getProgramAccounts()`를 호출하지 않습니다.

> 경고: `useProgramAccounts()`는 비용이 클 수 있습니다. 각 refresh는 큰 program-owned account set을 scan하고, 상당한 RPC credit을 소비하고, provider rate limit에 걸리거나 timeout될 수 있습니다. High-traffic UI path에서 broad scan을 실행하지 마세요. 프로덕션 read에는 좁은 filter, `dataSlice`, caching, indexing, pagination strategy, 전용 RPC infrastructure를 사용하세요.

## 지갑 상태

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets, selectedWallet, refreshWallets, selectWallet } = useWallets();
const { publicKey, connected, connecting, connect, disconnect } = useWallet();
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
    <p v-if="connecting">Connecting...</p>
    <button type="button" :disabled="!selectedWallet || connected || connecting" @click="connect">
      Connect
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

Browser extension wallet은 Solana Wallet Standard를 통해 발견됩니다. Android Mobile Wallet Adapter wallet은 `@solana-mobile/wallet-standard-mobile`을 통해 등록되며 지원되는 Android Chrome 클라이언트에서 같은 `useWallets()` 목록에 노출됩니다. iOS Phantom, Solflare, Backpack entry는 iOS 브라우저에서 wallet-specific universal link로 노출됩니다. `refreshWallets()`는 발견된 wallet list만 업데이트하고, `selectWallet()`은 active wallet만 설정합니다. Page refresh 후 extension이 이전에 승인된 account를 노출하더라도 `connect()`가 성공하기 전까지 `connected`는 false입니다. `connect()`가 성공하면 나머지 모든 발견된 wallet도 자체 `standard:disconnect` feature로 연결 해제되어, app에 대해 하나의 wallet만 authorized 상태로 유지됩니다.

Desktop native app wallet adapter는 아직 구현되지 않았습니다. Desktop native support에는 wallet-specific protocol link 또는 향후 native Wallet Standard registration이 필요합니다.

Plugin context가 없으면 composable은 inert SSR-safe state를 반환합니다. 실제 RPC와 wallet operation에는 여전히 plugin이 제공한 client context가 필요합니다.

## 메시지 서명

```ts
import { useSignMessage } from "@vue-solana/vue/useSignMessage";
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage } = useWallet();
const { signature, status, error, execute } = useSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Sign in to example.com"));
}
```

메시지 서명은 지갑 소유권 또는 인증 challenge를 위한 것입니다. 트랜잭션 서명이 아니며 온체인 상태 변경을 승인하지 않습니다. 메시지 서명을 노출하지 않는 지갑은 `canSignMessage`를 false로 보고하고 `execute()`는 unsupported-wallet error로 거부됩니다.

## Sign In With Solana

```ts
import { useSignIn } from "@vue-solana/vue/useSignIn";

const { signInResult, status, loading, error, signIn } = useSignIn();

async function handleSignIn() {
  const { account, signedMessage, signature } = await signIn({
    statement: "Sign in to My App",
    // 서버에서 nonce를 생성하고 서버에서 검증하세요.
    nonce: await fetchNonceFromBackend(),
  });

  // 세션을 만들기 전에 검증할 수 있도록
  // { account.address, signature, signedMessage }를 백엔드로 보내세요.
}
```

지갑은 SIWS 기능을 지원해야 합니다(그렇지 않으면 `canSignIn`이 false이고, `signIn()`은 `WALLET_FEATURE_UNSUPPORTED` 오류로 거부됩니다). 선택된 account가 없는 지갑은 먼저 connect됩니다.

### 서버에서 서명 검증하기

지갑은 사용자가 동의한 SIWS 메시지인 `signedMessage`에 대한 서명을 반환합니다. 검증 없이 결과를 신뢰하면 악의적인 클라이언트가 신원을 위조할 수 있으므로, 세션을 발급하기 전에 서버에서 검증하세요:

1. **메시지 확인**: `signedMessage`를 디코드하고 도메인이 여러분의 origin과 일치하는지, `uri`가 여러분의 것인지, `nonce`가 이 세션을 위해 서버가 발급한 것과 일치하는지, statement/resources가 예상과 일치하는지 확인하세요.
2. **서명 검증**: 서명은 SIWS 메시지 바이트의 Ed25519 서명입니다. `tweetnacl`(`nacl.sign.detached.verify(signedMessage, signature, account.publicKey)`)이나 다른 Ed25519 라이브러리로 sign-in 결과의 account `publicKey`에 대해 검증하세요.
3. **세션 바인딩**: 메시지 검사와 서명 검증이 모두 통과된 후에만 세션을 생성하세요. `account.address`를 키로 사용합니다.

서버는 발급한 nonce로부터 기대하는 메시지를 다시 도출하거나 수신된 메시지의 모든 필드를 검증하여, 만료되었거나 재사용된 nonce를 거부해야 합니다.

`signMessage()` 또는 `signIn()`이 완료되기 전에 어댑터는 Ed25519(WebCrypto)를 사용할 수 있는 경우 반환된 서명을 계정의 `publicKey`로도 검증하며, 일치하지 않으면 `INVALID_SIGNATURE`로 거부합니다. 이는 잘못 동작하는 지갑에 대비한 최선의 클라이언트 측 방어이며 Ed25519를 사용할 수 없는 곳에서는 건너뛰므로, 실제로 사용자를 인증하는 것은 위의 서버 측 검증입니다.

## 데이터 페칭 컴포저블

`useRequest`, `useSubscription`, `useTrackedData`는 Kit reactive store 프리미티브 위에 구축된 SWR 스타일 데이터 레이어입니다:

```ts
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import { useTrackedData } from "@vue-solana/vue/useTrackedData";
import { address } from "@vue-solana/vue/kit";

const { rpc, rpcSubscriptions } = useSolanaClient().client;
const someAddress = address("...");

const { data, status, refresh } = useTrackedData({
  rpcRequest: rpc.getBalance(someAddress),
  rpcValueMapper: (lamports) => lamports,
  rpcSubscriptionRequest: rpcSubscriptions.accountNotifications(someAddress),
  rpcSubscriptionValueMapper: ({ lamports }) => lamports,
});

// data.value는 SolanaRpcResponse 봉투입니다: data.value.value와
// data.value.context.slot.
```

- `useRequest`는 ref/computed 소스의 identity가 변경되면 다시 실행됩니다. `null`을 전달하면 비활성화됩니다(상태 `disabled`).
- `useSubscription`은 재연결하는 동안 stale 값을 유지합니다. `reconnect()`가 stream을 다시 엽니다.
- `useTrackedData`는 fetch와 구독을 slot 기준으로 deduplicate하여 순서가 뒤바뀐 도착도 값을 되돌릴 수 없습니다.

`rpcValueMapper`와 `rpcSubscriptionValueMapper` 콜백은 **래핑되지 않은** 응답 값(`balance의 경우 value.lamports`)을 받고, 반환되는 `data` ref는 전체 `SolanaRpcResponse` 봉투를 유지하므로 `data.value?.context.slot`을 읽을 수 있습니다.

### `useRequest`로 one-shot 요청하기

`useRequest`는 범용 SWR 요청입니다. 요청 함수, Kit 요청 객체(`send()`가 있는 것), 그중 하나의 `ref`/`computed`, 또는 비활성화를 위한 `null`을 받습니다:

```ts
import { computed } from "vue";
import { useRequest } from "@vue-solana/vue/useRequest";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpc } = useSolanaClient();
const someAddress = ref("...");

const { data, error, status, refresh } = useRequest(
  computed(() => (someAddress.value ? rpc.getBalance(someAddress.value) : null)),
  {
    // 내부 signal과 결합되는 선택적 시도별 취소.
    getAbortSignal: () => AbortSignal.timeout(5_000),
  },
);

// data.value는 raw 응답 값입니다. status는
// "fetching" | "success" | "error" | "disabled"입니다.
```

재검증이 실행되는 동안 이전 `data`와 `error`가 채워진 상태로 유지되므로 UI는 계속 렌더링됩니다. `refresh()`는 수동으로 다시 실행되고 시도 결과로 resolve됩니다.

### `useSubscription`으로 스트림 구독하기

`useSubscription`은 Kit reactive stream 소스(`reactiveStore()` 기반 duck typing)를 소비하고, 컴포넌트 unmount 시 연결을 해제하며, stale-while-revalidate를 통한 수동 재연결을 지원합니다:

```ts
import { useSubscription } from "@vue-solana/vue/useSubscription";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpcSubscriptions } = useSolanaClient().client;

const { data, error, status, reconnect } = useSubscription(
  computed(() => (someAddress.value ? rpcSubscriptions.slotNotifications() : null)),
  { onError: (cause) => console.error(cause) },
);

// 상태는 "loading" | "loaded" | "error" | "disabled"입니다.
// reconnect()는 data가 마지막으로 알려진 값을 유지한 채 stream을 다시 엽니다.
```

오류는 마지막으로 알려진 `data`를 보존합니다. `null` 소스는 구독을 비활성화하고 상태를 지웁니다.

### 마운트 간 캐시 키 지정

마운트 간 캐시 키 지정을 위해서는 `@vue-solana/vue/swr`의 SWR 어댑터를 사용하세요:

```ts
import {
  useRequestSwr,
  useSubscriptionSwr,
  useTrackedDataSwr,
  clearSwrCache,
} from "@vue-solana/vue/swr";

const balance = useRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

같은 키로 마운트된 컴포넌트는 자체 요청이 재검증되는 동안 마지막으로 알려진 값으로 시드됩니다. `useAction` 어댑터는 없습니다. action은 읽을 수 있어 캐시 가능한 데이터가 아니라 mutation이므로, 데이터 레이어의 mutation API(또는 `useAction` 자체)를 사용하세요.

캐시 동작 세부 사항:

- 키는 어댑터별로 네임스페이스가 지정됩니다(`request:`, `subscription:`, `tracked:`). 따라서 동일한 키를 어댑터 간에 안전하게 사용할 수 있습니다.
- `null`/`undefined` 소스는 컴포저블을 비활성화하고 해당 키의 캐시 항목을 **지웁니다**. 컴포넌트가 이미 비활성화된 소스로 마운트되는 경우에도 마찬가지입니다.
- `useTrackedDataSwr`는 전체 `SolanaRpcResponse` 봉투를 캐시하므로, 리마운트된 컴포넌트는 값과 slot context를 모두 복원합니다.
- 캐시는 모듈 수준 `Map`입니다. 서버에서는 요청별로 키에 네임스페이스를 지정하거나 요청 사이에 `clearSwrCache()`를 호출하여 요청 간 누수를 방지하세요.
- `deleteSwrKey(key)`는 adapter prefix를 포함한 **전체** cache key로 항목 하나를 제거합니다(`deleteSwrKey("request:balance")`이며 `"balance"`가 아닙니다). 오래된 값을 하나만 지워야 할 때 사용하고, `clearSwrCache()`는 여전히 전부 비웁니다.
- 캐시는 최대 1024개 항목을 보관하며 가장 오래된 write부터 제거합니다. 기존 key를 다시 write하면(remount 또는 재검증된 결과) 위치가 최신으로 갱신되므로, 활발히 사용되는 key는 남고 유휴 key가 제거됩니다.

devnet에 대한 5개 컴포저블 모두의 실행 가능한 데모(SWR 리마운트 동작 포함)는 [Vue Vite 예제](/ko/examples/vue-vite)의 Live Data Panels를 참고하세요.

## 트랜잭션 상태

```ts
import { useSignAndSendTransaction } from "@vue-solana/vue/useSignAndSendTransaction";

const { signature, confirmation, status, loading, error, execute } = useSignAndSendTransaction();

await execute(transaction, {
  confirm: true,
  confirmation: { commitment: "confirmed" },
  skipPreflight: false,
});
```

현재 wallet은 연결되어 있어야 하며 `signAndSendTransaction` 또는 `signTransaction`을 지원해야 합니다. Android Mobile Wallet Adapter wallet은 가능할 때 `signTransaction`과 app-side RPC submission을 선호합니다. 이렇게 하면 wallet이 성공적으로 전송했지만 browser page가 wallet adapter의 반환 signature를 받지 못하는 mobile handoff edge case를 피할 수 있습니다.

`confirm: true`가 없으면 `execute()`는 제출 후 반환하고 `status`를 `sent`로 설정합니다. Confirmation을 활성화하면 status는 `sending`, `confirming`을 거쳐 요청한 commitment에 맞게 `processed`, `confirmed`, `finalized` 중 하나로 이동합니다. Confirmation timeout 또는 failure가 발생해도 제출된 `signature`는 유지되므로 앱은 explorer 링크를 보여줄 수 있습니다.

`useSignAndSendTransaction()`은 wallet adapter가 결과를 반환하지 않는 경우에도 `loading`을 clear합니다. 이 stale case에서는 `error`가 설정되고 chain status를 알 수 없을 수 있으므로 retry 전에 연결된 wallet 또는 explorer를 확인하세요.

### 지갑 요청 입력과 반환값

Wallet 서명 흐름은 트랜잭션 입력으로 Solana 트랜잭션 스키마를 따르는 raw `Uint8Array` wire bytes를 받습니다. `@vue-solana/vue/kit`의 helper로 만들거나 base64/base58 RPC 응답에서 decode하세요. base64 문자열, 트랜잭션 객체, instruction 목록은 여기서 허용되지 않습니다.

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()`는 서명할 raw message bytes를 받습니다. 모든 wallet send 요청은 Kit `SendTransactionOptions`도 받습니다:

| Option                | Description                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `skipPreflight`       | 전송 전 preflight simulation을 건너뜁니다.                                                       |
| `maxRetries`          | RPC node retry 횟수 (`bigint`).                                                                  |
| `minContextSlot`      | 트랜잭션의 blockhash 또는 nonce가 존재한다고 알려진 slot. 이보다 먼저 보내면 거부될 수 있습니다. |
| `preflightCommitment` | Preflight simulation에 사용하는 commitment.                                                      |

반환 형태:

- `useSignMessage().execute(bytes)`는 `{ signedMessage, signature }`로 resolve되며 둘 다 `Uint8Array`입니다.
- `useSignTransactions().execute(transactions)`는 서명된 `Uint8Array[]`로 resolve됩니다(`signedTransactions`로도 노출). 트랜잭션 하나에는 단일 요소 array를 전달하세요.
- `useSignAndSendTransaction().execute(transaction)`는 제출된 `signature` 문자열로 resolve됩니다. `confirm: true`이면 `confirmation`도 채웁니다.
- `useSignAndSendTransactions().execute(transactions)`는 signature의 `string[]`로 resolve됩니다(`signatures`로도 노출).

Wallet은 서명 전에 메시지나 트랜잭션을 수정할 수 있습니다 — 예를 들어 자체 instruction을 추가하거나 fee payer를 변경 — Wallet Standard는 이를 명시적으로 허용합니다. 반환된 `signedMessage`나 서명된 트랜잭션 bytes를 다시 읽고 입력과 byte 단위로 일치한다고 가정하지 마세요.

### 클라이언트 전송 트랜잭션

`useSendTransaction()`과 `useSendTransactions()`는 연결된 wallet 대신 client의 transaction-sending capability를 사용합니다. `createSolanaClient()`와 `createSolanaPlugin()`은 official `solanaRpc()`와 `rpcAirdrop()` stack을 기본적으로 설치하며, `solanaRpc()`가 transaction planner와 plan-signing/plan-sending executor를 직접 설치하므로 custom fallback이나 추가 수동 plugin 설치가 필요하지 않습니다.

executor는 새 blockhash를 가져오고 resource limit을 추정하거나 유지하며, 설정이 있지 않으면 preflight simulation을 수행하고, client signer로 서명한 뒤 RPC로 제출하고 `confirmed` commitment을 기다립니다. `status`는 send-and-confirm 작업이 완료된 뒤에만 `sending`에서 `sent`로 바뀝니다. 단일 결과의 `data.context.signature`에서 submitted signature를 확인할 수 있고 batch 결과에는 plan result tree가 포함됩니다. wallet popup이 없으므로 client가 적절한 signer를 소유한 trusted context에서만 사용하세요.

direct Vue/core client에서 `payer` 또는 `payerSecretKey`로 payer를 설정하세요. payer가 없으면 plan과 send가 불가능합니다. production funded key는 server 또는 relayer에 두어야 합니다. Nuxt public runtime config에 raw secret이나 `payerSecretKey`를 넣지 말고 end-user browser에 funded keypair를 보내지 마세요.

wallet composable은 별개입니다. `useSignAndSendTransaction()`는 기본적으로 RPC submission 뒤에 반환하거나 `confirm: true`를 전달하면 선택한 commitment까지 기다립니다. client-sent transaction은 항상 official executor의 `confirmed` send-and-confirm 동작을 사용합니다.

## 트랜잭션 시뮬레이션

`useSimulateTransaction()`은 제출하거나 `payer`를 요구하지 않고 raw wire transaction bytes를 미리 봅니다. core의 `simulateTransaction()` helper를 호출하고 정규화된 `err`, logs, fees, lamport 및 token balance 변경, loaded addresses, return data를 `data`로 노출합니다. `err`가 null이 아니면 실패한 시뮬레이션이 데이터로 반환된 것이며, 잘못된 입력, RPC method 누락, transport 실패만 reject됩니다.

```vue
<script setup lang="ts">
import { useSimulateTransaction } from "@vue-solana/vue/useSimulateTransaction";

const { data, status, loading, error, execute, reset } = useSimulateTransaction();

async function preview() {
  await execute(transaction, { replaceRecentBlockhash: true });
  console.log(data.value?.err, data.value?.logs, data.value?.balanceChanges);
}
</script>
```

`status`는 `idle`, `simulating`, `simulated`, `error`를 거칩니다. 새 preview를 시작하면 이전 preview가 abort됩니다. Nuxt에서 auto-import되는 alias는 `useSolanaSimulateTransaction()`입니다.

## 수수료 및 컴퓨트 예산 정책

`useComputeBudget(messageSource, policySource?, options?)`는 reactive Kit transaction message에 대해 로컬 수수료 정책을 해결합니다. simulation 결과는 `options.simulationResult`로 전달하고, 없으면 client의 `rpc.simulateTransaction`으로 Kit resource limit을 추정합니다. message에 서명하거나 전송하지는 않습니다.

```vue
<script setup lang="ts">
import { useComputeBudget } from "@vue-solana/vue/useComputeBudget";

const { budget, message, status, loading, error, apply, refresh, reset } = useComputeBudget(
  messageRef,
  { mode: "standard", maxLamports: 6_000n },
  { simulationResult: simulationResultRef },
);

await apply();
</script>
```

`status`는 `idle`, `computing`, `computed`, `error`를 거칩니다. message, 정책, simulation의 reactive 변경은 진행 중 작업을 supersede하며, scope가 dispose되면 활성 추정이 abort됩니다. `budget`에는 `computeUnitLimit`, `computeUnitPriceMicroLamports`, `priorityFeeLamports`, `baseFeeLamports`, `estimatedFeeLamports`, `capped`, `cappedBy`가 포함됩니다. 모든 값은 로컬 추정값이며 network 보장이 아닙니다. `useFeePolicy()`는 alias이고, Nuxt에서 auto-import되는 alias는 `useSolanaComputeBudget()`입니다.

## 전송 정책

`useSendPolicy(messageSource, policySource?, options?)`는 서명, 전송, 재전송, confirmation 폴링 없이 권고용 전송 결정을 계산합니다. 로컬 수수료 정책을 적용하거나(`fee: null`이면 건너뜀) 전달된 `currentBlockHeight`로 blockhash 유효성을 분류하고 confirmation 의도를 반환합니다.

```vue
<script setup lang="ts">
import { useSendPolicy } from "@vue-solana/vue/useSendPolicy";

const { message, budget, lifetime, confirmation, notes, status, apply } = useSendPolicy(
  messageRef,
  { fee: { mode: "standard" }, confirmation: "confirmed" },
  { simulationResult: simulationResultRef, currentBlockHeight: currentBlockHeightRef },
);
</script>
```

`status`는 `idle`, `resolving`, `resolved`, `error`를 거칩니다. `lifetime.status`는 `fresh`, `stale`, `unknown`이며 `currentBlockHeight`가 없으면 `unknown`입니다. `notes`는 기본값과 주의 사항을 설명하며, Kit executor가 전송 중 blockhash를 바꿀 수 있고 `confirmation`은 `useTransactionConfirmation()`에 대한 안내라는 점을 포함합니다. Nuxt에서 auto-import alias는 `useSolanaSendPolicy()`입니다.

## 트랜잭션 기록

`useTransactionHistory(addressSource, options?)`는 트랜잭션 본문을 가져오지 않고 reactive 주소의 signature 메타데이터를 나열합니다. `data`와 편의 alias인 `items`, `hasMore`, `status`, `loading`, `loadingMore`, `error`, `refresh()`, `loadMore()`, `reset()`을 노출합니다. `refresh()`는 첫 페이지를 교체하고 진행 중 요청을 중단하며, `loadMore()`는 `nextBefore`로 다음 이전 페이지를 추가합니다. 연결된 지갑이나 `payer`는 필요하지 않습니다.

```vue
<script setup lang="ts">
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";

const { data, items, hasMore, loading, loadingMore, error, refresh, loadMore } =
  useTransactionHistory(walletAddress);
</script>
```

`status`는 `idle`, `loading`, `loaded`, `error`를 거칩니다. 주소 source나 실제 `limit`, `commitment`, `until`이 바뀌면 새 첫 페이지를 시작하고, scope가 해제되면 진행 중 요청을 abort합니다. Nuxt에서는 자동 import alias가 `useSolanaTransactionHistory()`입니다.

## 배치 트랜잭션

```ts
import { useSignTransactions } from "@vue-solana/vue/useSignTransactions";
import { useSignAndSendTransactions } from "@vue-solana/vue/useSignAndSendTransactions";

const { signedTransactions, execute: signMany } = useSignTransactions();
const { signatures, execute: signAndSendMany } = useSignAndSendTransactions();

// N개 트랜잭션에 대한 지갑 요청 한 번.
const signed = await signMany([transactionA, transactionB]);

// N개 서명에 대한 지갑 요청 한 번.
const sent = await signAndSendMany([transactionA, transactionB], { minContextSlot });
```

둘 다 지갑의 배치 기능을 우선합니다. `useSignTransactions`는 legacy 배치 `signAllTransactions` 기능으로 폴백하고, `useSignAndSendTransactions`는 단일 요청을 순차적으로 전송하는 방식으로 폴백합니다. 배치 서명은 전부 아니면 전부입니다(거부되면 아무것도 서명되지 않음). 하지만 sign-and-send 폴백은 이후 트랜잭션이 실패하면 이전 트랜잭션이 이미 제출된 상태로 남을 수 있습니다. 이 경우 이미 전송된 트랜잭션을 `signatures`에 담은 `PartialSignAndSendError`로 거부되므로 재시도 시 건너뛸 수 있습니다:

```ts
import { PartialSignAndSendError } from "@vue-solana/vue/useSignAndSendTransactions";

try {
  await signAndSendMany([transactionA, transactionB]);
} catch (error) {
  if (error instanceof PartialSignAndSendError) {
    // error.signatures: 이미 도달한 트랜잭션 — 나머지만 다시 전송합니다.
  }
}
```

## 선택된 지갑 Account

영속성과 필터링을 갖춘 앱 전체 selected-account 상태를 위해 루트 근처에 provider를 한 번 마운트하고 어디서든 읽으세요:

```vue
<script setup lang="ts">
import { SelectedWalletAccountProvider } from "@vue-solana/vue/useSelectedWalletAccount";
</script>

<template>
  <SelectedWalletAccountProvider :filter-wallet="filter">
    <RouterView />
  </SelectedWalletAccountProvider>
</template>
```

```ts
import { useSelectedWalletAccount } from "@vue-solana/vue/useSelectedWalletAccount";

const [selectedAccount, setSelectedAccount, filteredWallets] = useSelectedWalletAccount();
```

선택 항목은 기본적으로 `localStorage`에 `${walletName}:${accountAddress}`로 저장되고(`stateSync`로 커스터마이즈하거나 `null`로 비활성화) 지갑과 account가 사용 가능할 때 다음 방문 시 복원됩니다. `filterWallet`은 어떤 지갑 account가 제공되는지 제한합니다. Nuxt에서는 모듈의 runtime plugin이 이 context를 자동으로 설치합니다.

## Wallet Account Signer

wallet account를 Kit signer interface로 노출해, wallet wrapper를 직접 만들지 않고 Kit이 signer를 기대하는 곳에 그대로 전달할 수 있습니다. 세 composable은 `useWallets()` / `useSelectedWalletAccount()`의 account 객체 또는 해당 address를 받으며, ref나 getter로 전달하면 `setup()`에서 만든 signer 하나가 선택된 account를 따라갈 수 있습니다.

```ts
import { useSelectedWalletAccount } from "@vue-solana/vue/useSelectedWalletAccount";
import { useWalletAccountMessageSigner } from "@vue-solana/vue/useWalletAccountMessageSigner";
import { useWalletAccountTransactionSigner } from "@vue-solana/vue/useWalletAccountTransactionSigner";
import { useWalletAccountTransactionSendingSigner } from "@vue-solana/vue/useWalletAccountTransactionSendingSigner";

const [selectedAccount] = useSelectedWalletAccount();

const messageSigner = useWalletAccountMessageSigner(selectedAccount);
const transactionSigner = useWalletAccountTransactionSigner(selectedAccount, "solana:devnet");
const sendingSigner = useWalletAccountTransactionSendingSigner(selectedAccount, "solana:devnet");
```

- `useWalletAccountMessageSigner(account)`는 Kit `MessageModifyingSigner`(`modifyAndSignMessages`)를 반환합니다. wallet이 서명 전에 메시지를 다시 쓸 수 있으므로(예: 자체 인증 envelope 추가) modifying interface를 의도적으로 사용합니다.
- `useWalletAccountTransactionSigner(account, chain)`는 Kit `TransactionModifyingSigner`(`modifyAndSignTransactions`)를 반환하며, 앱이 서명된 바이트를 자체 RPC로 제출하는 경우에 사용합니다. 요청마다 wire transaction 하나에 서명하고, 호출자가 붙인 lifetime constraint를 유지하거나 wallet이 메시지 바이트를 다시 쓴 경우 서명된 메시지에서 새 constraint를 도출합니다.
- `useWalletAccountTransactionSendingSigner(account, chain)`는 Kit `TransactionSendingSigner`(`signAndSendTransactions`)를 반환하며, wallet이 transaction을 직접 서명·제출하고 signer가 signature bytes를 resolve하는 흐름에 사용합니다. transaction이 하나면 가능한 경우 단일 `signAndSendTransaction` 요청을 우선 사용하고, 그렇지 않으면 batch 요청을 사용하거나 transaction마다 단일 요청으로 순차 fallback합니다. fallback 도중 실패하면 이미 전송된 signature를 담은 `PartialSignAndSendError`로 reject되며, 각 send 요청은 120초 후 `TRANSACTION_TIMEOUT`으로 시간 초과됩니다.

account는 호출 시점에 resolve됩니다. 서명은 연결된 wallet을 통해 이루어지므로 wallet이 없으면 `NO_WALLET_SELECTED`, 연결되지 않았으면 `WALLET_NOT_CONNECTED`, 연결된 account가 다르면 `INVALID_INPUT`이 발생합니다. 비어 있는 ref(아직 선택 없음)도 `address`와 서명에서 `INVALID_INPUT`을 발생시킵니다. message 및 transaction-modifying signer는 항목마다 wallet prompt를 여는 대신 batch를 `WALLET_FEATURE_UNSUPPORTED`로 거부합니다.

`chain`은 Solana chain identifier(`solana:mainnet`, `solana:devnet`, …)여야 합니다. wallet을 adapt할 때 adapter가 이미 chain을 선택했으므로 생성 시 검증되며 요청과 함께 전달되지 않습니다. account를 `chains`를 선언한 객체로 전달하면 signer는 해당 account가 지원하지 않는 chain도 거부합니다.

## 다중 서명자 메시지 서명

`useSignTransactionMessageWithSigners()`는 여러 출처의 signer로 Kit `TransactionMessage`에 서명하며 절대 제출하지 않습니다. Nuxt에서는 `useSolanaSignTransactionMessageWithSigners()`로 자동 import됩니다.

```ts
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { address, createNoopSigner } from "@vue-solana/vue/kit";

const { signedTransaction, status, loading, error, sign, reset } =
  useSignTransactionMessageWithSigners();

const coSigner = createNoopSigner(address("Vote111111111111111111111111111111111111111"));

// `message` is a Kit TransactionMessage; coSigner's signature slot stays null.
const partiallySigned = await sign(message, [coSigner]);
```

- `sign(message, extraSigners?, options?)`는 서명된 Kit `Transaction`으로 resolve되며 `signedTransaction`에 저장됩니다. `status`는 `"idle"`, `"signing"`, `"signed"`, `"error"` 중 하나이고 `loading`은 computed boolean입니다. `sign()`을 다시 호출하면 이전 `AbortSignal`을 abort하고 해당 상태 업데이트를 무효화합니다. `reset()`은 진행 중인 서명을 abort하고 `signedTransaction`, `status`, `error`를 초기화하며, scope dispose는 `status`나 `error`를 쓰지 않고 진행 중인 서명을 abort하고 `signedTransaction`을 지웁니다. `options.abortSignal`을 넘겨 개별 호출을 취소할 수도 있습니다.
- 각 필요한 서명 주소마다 우선순위는 해당 account meta 또는 fee payer에 이미 첨부된 signer, `extraSigners`, 연결된 wallet(`resolveWalletTransactionSigner()`가 `TransactionModifyingSigner`로 연결), `client.payer` / `client.identity` 순입니다. wallet이나 modifier의 다시 쓰기가 공동 서명자의 서명을 무효화하지 않도록 서명은 두 단계로 실행됩니다. 먼저 wallet 외의 modifying signer가 실행되고, 다음으로 wallet bridge가 마지막에(해당 주소가 여전히 필요할 때만) 실행되어 `messageBytes` 변경을 그 서명과 함께 유지하며, 마지막으로 partial signer가 최종 message bytes에 대해 동시에 실행됩니다. sending-only signer(`signAndSendTransactions`만 보유)는 필터링되어 호출되지 않으며, disconnected이거나 `signTransaction()`을 할 수 없는 선택된 wallet은 미리 호출되지 않고 커버되지 않는 필요한 서명이 이를 필요로 할 때만 사용됩니다. pool signer는 `addSignersToTransactionMessage()`로 첨부되며 fee payer가 없으면 첫 번째 client signer, wallet signer, `pool` 항목이 사용됩니다.
- `/kit`의 `createNoopSigner(address)`는 외부 공동 서명자를 위한 placeholder입니다. 해당 슬롯이 `null`로 유지되므로 부분 서명은 성공하고 transaction은 여전히 `getTransactionEncoder()`로 인코딩할 수 있습니다. placeholder가 아닌 partial signer는 자신의 주소에 대해 0이 아닌 64바이트 서명을 반환해야 합니다. dictionary의 여분 key는 제거되고 `signatures`는 최종 필요 signer 주소만 메시지 순서대로 정확히 갖도록 다시 구성되므로 인코딩과 디코딩에서 슬롯이 밀리지 않습니다. placeholder가 아닌 슬롯이 서명되지 않거나 0으로 남으면 `INVALID_INPUT`으로 실패합니다. 이 composable은 `client.rpc.sendTransaction`이나 `wallet.signAndSendTransaction`을 절대 호출하지 않습니다. 외부 서명을 병합하고 `assertIsFullySignedTransaction()`으로 확인한 뒤 직접 명시적으로 전송하세요.
- 취소된 호출(새로운 `sign()`, `reset()`, scope dispose, `options.abortSignal`에 의한 취소)은 `error`나 `"error"` 상태를 쓰지 않으며, wallet prompt가 나중에 완료되더라도 abort 이유(`signal.reason`, 기본값은 `AbortError`)로 reject됩니다. 오류 코드: 잘못된 message, 잘못된 `extraSigners`, fee payer와 fallback signer 모두 없음, 계정 전환, 자신의 서명을 빠뜨린 partial signer, 잘못된 modifying signer 결과, 무관한 wallet이 선택된 상태에서 커버되지 않는 필요한 주소, wallet 외 signer의 예기치 못한 실패는 `INVALID_INPUT`(`USER_REJECTED` 오류는 여전히 `USER_REJECTED`로 매핑). `wallet`이 `null`이고 필요한 서명이 커버되지 않으면 `NO_WALLET_SELECTED`(따라서 `extraSigners`나 `client.payer` / `client.identity`만으로 서명 가능). 커버되지 않는 필요한 서명이 선택된 wallet을 필요로 하고 그 wallet이 disconnected이거나 `signTransaction()` 불가이면 `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`. wallet bridge에서는 `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE`가 발생합니다.

Vue 밖에서는 `@vue-solana/core/wallet`의 `resolveWalletTransactionSigner(wallet)`(`@vue-solana/core`에도 포함)가 연결된 `SolanaWallet`을 `wallet.signTransaction()`을 사용하는 `wallet.publicKey`용 Kit `TransactionModifyingSigner`(`modifyAndSignTransactions`)로 변환하며, wallet의 `messageBytes` 변경을 해당 서명과 짝지어 보존합니다.

## 클라이언트 Capability와 계획

```ts
import { usePayer, useIdentity } from "@vue-solana/vue/usePayer";
import { usePlanTransaction } from "@vue-solana/vue/usePlanTransaction";

// Kit 클라이언트의 반응형 signer(signer plugin 필요).
const payer = usePayer();
const identity = useIdentity();

// 전송 없이 instruction으로 트랜잭션 메시지를 계획합니다.
const { transactionMessage, execute } = usePlanTransaction();
const message = await execute(instructions);
```

`useClientCapability("payer")`는 클라이언트에 capability가 설치되어 있는지 확인하고, 없으면 setup 중에 설명적인 오류(훅 이름과 설치 방법 명시)를 throw합니다. 이 오류는 `code`가 `MISSING_CLIENT_CAPABILITY`인 `SolanaError` 하위 클래스 `MissingClientCapabilityError`이므로, `isSolanaError()`로 다른 패키지 오류처럼 좁힐 수 있습니다. default Vue client는 `solanaRpc()`에서 planner와 plan-signing·plan-sending executor를 이미 받습니다. 직접 만든 client(예: `createClient()`와 `rpcTransactionPlanner()`만 사용)는 `rpcTransactionPlanSendingExecutor()`와 signer plugin을 직접 설치해야 합니다. setup 이후 capability가 사라지면 `usePlanTransaction()` / `useSendTransaction()`에서도 같은 코드가 나타납니다.

## 기존 Signature Confirm

앱에 이미 제출된 signature가 있고 signing/sending과 별도로 특정 commitment를 기다리고 싶다면 `useTransactionConfirmation()`을 사용하세요.

```ts
import { useTransactionConfirmation } from "@vue-solana/vue/useTransactionConfirmation";

const { signature, confirmation, status, loading, error, confirm, reset } =
  useTransactionConfirmation({ commitment: "confirmed", timeoutMs: 60_000 });

await confirm("PASTE_SUBMITTED_SIGNATURE", { commitment: "finalized" });
```

이 composable은 confirmation timeout 또는 RPC failure가 발생해도 제출된 `signature`를 유지하므로, 앱은 사용자에게 `error`를 표시하면서도 explorer 링크를 계속 보여줄 수 있습니다. 옵션은 `confirmTransactionSignature()`로 그대로 전달됩니다: `commitment`, `minContextSlot`, `timeoutMs`, `pollIntervalMs`, `abortSignal`, `searchTransactionHistory`. `commitment`는 기다릴 목표 confirmation level이고, `minContextSlot`은 `getSignatureStatuses` 읽기에 전달됩니다. 실패한 트랜잭션은 `TRANSACTION_FAILED`, 나타나지 않은 서명은 `TRANSACTION_NOT_FOUND`, 소진된 대기는 `TRANSACTION_TIMEOUT`으로 표시됩니다. 이 composable의 `error` ref는 항상 `SolanaError`이므로 confirmation을 abort하면 abort reason이 `RPC_FAILURE`로 normalize되고 원래 reason은 `error.cause`에 남습니다. raw abort reason이 필요하면 `confirmTransactionSignature()`를 직접 호출하세요.

## Signature Status 추적

```ts
import { useSignatureStatus } from "@vue-solana/vue/useSignatureStatus";

const { status, loading, error, refresh, stopPolling } = useSignatureStatus(
  "PASTE_SUBMITTED_SIGNATURE",
  {
    commitment: "confirmed",
    minContextSlot: 123n,
    pollIntervalMs: 5_000,
    searchTransactionHistory: true,
  },
);
```

`useSignatureStatus()`는 선택적 읽기 옵션 `commitment`와 `minContextSlot`을 `getSignatureStatuses()`로 전달합니다. 생략하면 클라이언트에 설정된/기본 RPC commitment가 사용됩니다. 별도의 확인 대기 흐름(그리고 `commitment`를 목표 수준으로 사용하는 경우)에는 `useTransactionConfirmation()`을 사용하세요.

Polling은 체인된 `setTimeout`으로 `getSignatureStatuses()`를 사용하므로, 느린 RPC는 다음 tick을 지연시킬 뿐 절대 겹치지 않습니다. `stopPolling()`은 현재 타이머를 clear하고 이후 자동 tick을 막습니다 — 단 감시 중인 signature가 바뀌면 새 signature에 대한 polling이 다시 시작됩니다. 잘못된 signature는 stale `status`를 clear하고 `error`를 설정하며 RPC를 호출하거나 polling을 시작하지 않습니다. `0` 이하의 잘못된 `pollIntervalMs` 값은 코드가 `INVALID_INPUT`인 `SolanaError`(core가 잘못된 옵션에 사용하는 것과 같은 코드)를 설정하고 polling을 시작하지 않습니다.

## 예제 앱

완전한 실행 가능한 Vue와 Vite 흐름은 [Vue Vite 예제](/ko/examples/vue-vite)를 참고하세요.
