---
title: "지갑"
description: 지갑을 검색하고, 활성 지갑을 선택하고, 연결/해제하고, capability를 확인합니다.
ogSection: 가이드
surroundOrder: 8
---

Vue Solana는 브라우저 확장 지갑, Android Mobile Wallet Adapter 지갑, 지원되는 iOS 브라우저 지갑 링크를 하나의 지갑 flow로 노출합니다.

지갑 검색과 선택에는 `useWallets()`를 사용하세요. 활성 public key 읽기, 연결, 연결 해제, wallet capability 확인에는 `useWallet()`을 사용합니다.

현재 지갑 지원은 다음 라이브러리를 기반으로 합니다.

- 브라우저 확장 지갑: `@wallet-standard/app`, `@wallet-standard/base`, `@wallet-standard/features`, `@solana/wallet-standard-features`.
- Android 모바일 네이티브 지갑: `@solana-mobile/wallet-standard-mobile`. 지원되는 Android Chrome mobile web 및 PWA runtime에서 Solana Mobile Wallet Adapter를 Wallet Standard 지갑으로 등록합니다.
- iOS 브라우저 지갑: Phantom, Solflare, Backpack용 wallet-specific universal link.
- Solana primitive와 transaction helper: `@solana/kit` 타입과 message builder로, 전부는 `@vue-solana/vue/kit`, `@vue-solana/nuxt/kit`, `@vue-solana/core/kit`를 통해 다시 내보내집니다.

## 지갑 소스

현재 지갑 source는 다음과 같습니다.

- Solana Wallet Standard를 통한 브라우저 확장 지갑.
- 지원되는 Android Chrome client에서 Wallet Standard 등록을 통한 Android Mobile Wallet Adapter.
- Phantom, Solflare, Backpack 같은 지원 지갑의 iOS 브라우저 지갑 링크.

모든 source는 같은 discovered wallet list에 나타납니다. 플랫폼별 UI copy가 꼭 필요한 경우가 아니라면 앱은 browser, Android, iOS 지갑을 위한 별도 public flow를 만들지 않아야 합니다.

## 지원 행렬

| 지갑 경로                    | 상태                                  | 표시 방식                                               | 메모                                                              |
| ---------------------------- | ------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------- |
| 브라우저 확장 지갑           | 지원                                  | `platform: "browser"`, `source: "wallet-standard"`      | Solana Wallet Standard 등록을 사용합니다.                         |
| Android 네이티브 모바일 지갑 | Android Chrome 및 Chrome PWA에서 지원 | `platform: "mobile"`, `source: "mobile-wallet-adapter"` | `@solana-mobile/wallet-standard-mobile`로 등록됩니다.             |
| iOS 브라우저 지갑            | 설정된 wallet link에 대해 지원        | `platform: "mobile"`, `source: "deep-link"`             | Phantom, Solflare, Backpack이 universal link로 노출됩니다.        |
| 수동/custom wallet 객체      | 지원                                  | 앱이 제공한 wallet                                      | `SolanaWallet` interface를 구현해야 합니다.                       |
| 데스크톱 네이티브 앱 지갑    | 아직 지원되지 않음                    | 기본 노출 없음                                          | 향후 adapter를 위해 `protocol-link` metadata가 예약되어 있습니다. |

오늘 동작하는 것:

- 지원되는 모든 source의 지갑을 하나의 `wallets` list에서 검색.
- 즉시 연결하지 않고 활성 지갑 하나를 선택.
- 선택된 지갑 identity metadata를 optional reconnect flow를 위해 저장.
- 선택된 지갑이 지원하면 연결, 연결 해제, 메시지 서명, 트랜잭션 서명, 트랜잭션 서명/전송.
- 하나가 연결되면 나머지 모든 발견된 지갑을 연결 해제하여 하나의 지갑만 authorized 상태로 유지.
- `canSignMessage`, `canSignTransaction`, `canSignAllTransactions`, `canSignAndSendTransaction`에서 unsupported-capability UI 렌더링.

아직 포함되지 않는 것:

- built-in wallet modal 또는 UI package.
- desktop native protocol-link adapter.
- server-side wallet prompt.
- private key 또는 seed phrase 처리.

## Vue 지갑 Flow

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

지갑 선택은 연결이 아닙니다. `connect()`가 성공적으로 resolve될 때까지 지갑은 disconnected 상태로 유지됩니다.

지갑을 연결하면 나머지 모든 발견된 지갑도 연결 해제됩니다. 앱에 대해 한 번에 하나의 지갑만 authorized 상태로 남는데, 이전에 authorized된 extension이 계속 서명 요청에 응답할 수 있기 때문입니다. 엉뚱한 지갑이 `signMessage` 확인을 요청하는 흔한 원인입니다.

## Nuxt 지갑 Flow

Nuxt는 같은 지갑 flow를 `useSolanaWallets()`와 `useSolanaWallet()`로 자동 import합니다.

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>
```

지갑 작업은 client에서 사용자 액션으로 트리거하세요. Wallet prompt는 SSR 중 실행하면 안 됩니다.

## Capability 확인

지갑마다 지원하는 feature가 다를 수 있습니다. Action을 렌더링하기 전에 capability를 확인하세요.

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

프레임워크와 무관한 코드에서는 `@vue-solana/core/wallet`의 wallet assertion을 사용하세요.

```ts
import { assertWalletCanSign, assertWalletConnected } from "@vue-solana/core/wallet";

assertWalletConnected(wallet);
console.log(wallet.publicKey);

assertWalletCanSign(wallet);
const signed = await wallet.signTransaction(transaction);
```

iOS deep-link wallet(Phantom, Solflare, Backpack universal link)은 `signMessage`를 노출하지 않습니다. 이런 wallet에서는 `canSignMessage`가 `false`이므로, 일반적인 message signing 버튼 대신 짧은 설명이 있는 비활성/사용 불가 상태를 표시하세요.

## Auto Connect

`autoConnect`는 사용자가 이전에 선택했고 client에서 다시 discovery된 wallet identity만 reconnect합니다.

사용자가 연결된 상태로 둔 wallet은 `autoConnect`가 꺼져 있어도 page refresh 후 복원됩니다. 복원은 silent connect(`connect({ silent: true })`)입니다. Wallet Standard의 `silent` flag를 따르는 wallet은 이미 부여한 authorization만 알려 주며 prompt를 띄우거나 wallet app을 실행하지 않습니다. `silent`는 보장이 아닌 hint이므로, 이를 무시하는 wallet은 page load 시 connect prompt를 표시할 수 있습니다. wallet이 더 이상 site를 authorize하지 않으면 disconnected 상태로 남습니다. 명시적인 `disconnect()`는 session을 잊습니다.

Vue Solana는 `localStorage["vue-solana:selected-wallet"]`에 wallet identity metadata만 저장합니다. 저장되는 값은 `name`, 가능한 경우 `platform`/`source`, 그리고 wallet이 연결되어 있는 동안의 `connected: true`입니다. private key, session data, transaction data는 절대 저장하지 않습니다.

사용자가 명시적으로 wallet selection을 지우면 `selectWallet(null)`을 호출하세요. 앱이 custom wallet object를 소유할 때만 `useWallet()`의 `setWallet(customWallet)`을 사용합니다. 일반 앱 UI는 `useWallets()`에서 지갑을 선택해야 합니다.

local storage를 사용할 수 없으면 현재 page session에서는 wallet selection이 동작하지만 persisted restore는 정규화된 `STORAGE_FAILURE` 오류와 함께 실패할 수 있습니다.

### 지연된 wallet discovery 이후 재시도

브라우저 확장은 Wallet Standard provider를 서로 다른 시점에 주입하며, 잠긴 wallet은 discovery된 뒤에도 silent restore를 거부할 수 있습니다. Vue Solana는 app boot 시 auto-connect를 한 번만 시도합니다. 그 시도가 확장이 응답하기 전에 실행되면 소진되고, 무언가 다시 시도할 때까지 wallet은 disconnected 상태로 남습니다.

`useWallet()`은 이러한 경쟁 상황을 위해 `retryAutoConnect()`를 제공합니다. boot 시도가 복원했을 session만 재시도합니다. 즉, 사용자가 연결된 상태로 둔 wallet, 또는 `autoConnect`가 켜져 있을 때 이전에 선택한 wallet입니다. 항상 `connect({ silent: true })` semantics를 사용하므로 자체 prompt를 추가하지 않습니다.

```vue
<script setup lang="ts">
import { watch } from "vue";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets } = useWallets();
const { retryAutoConnect } = useWallet();

// 브라우저 확장이 injection을 마치면 목록이 늘어납니다.
watch(wallets, () => {
  void retryAutoConnect();
});
</script>
```

Nuxt에서는 `useSolanaWallet()`에서 같은 action을 사용할 수 있습니다. 반복 호출해도 안전합니다. 동시 호출은 하나의 시도를 공유하고, 복원할 것이 없으면 `false`로 resolve됩니다. 사용자가 disconnect하거나 silent restore가 `USER_REJECTED`로 거부되거나 wallet이 이전 authorization이 없음을 보고하면 해당 page session의 남은 기간 동안 중지되며, wallet을 다시 선택하면 다시 활성화됩니다. 절대 reject하지 않고 공유 `error` ref에 정규화된 오류를 쓰지 않으므로 watcher, timer, retry loop 안에서 안전합니다.

### iOS 복귀 탭과 silent restore

iOS deep-link wallet에서 `connect({ silent: true })`는 restore 전용입니다. 현재 URL에 있는 callback parameter를 소비한 뒤 shared storage에 저장된 session을 보고합니다. wallet link를 실행하지는 않습니다. callback도 저장된 session도 없으면 wallet이 연결되지 않은 상태로 resolve됩니다. 새로운 wallet 승인은 `silent` 없이 `connect()`를 호출하는 명시적 action으로 시작합니다.

Vue plugin은 bootstrap 때 callback parameter를 소비하고 session이 저장된 뒤 discovery를 다시 빌드하므로 복귀 탭에 복원된 account가 표시됩니다. wallet이 다른 탭에서 응답하면 그 탭이 session을 저장하고 링크를 연 탭은 `storage` 이벤트(core의 `waitForIosWalletSession()`)로 resolve됩니다. 해당 탭의 URL에는 callback parameter가 없습니다. 앱이 `iosWallet: { autoHandleCallback: false }`로 callback을 직접 처리한다면 이를 일찍 소비한 뒤 `refreshWallets()`를 호출해 복원된 account를 표시하세요. 명시적인 `disconnect()` 또는 `USER_REJECTED`로 거부된 silent restore는 wallet을 다시 선택할 때까지 이후의 silent restore를 억제합니다.

## 인증용 메시지 서명

메시지 서명은 off-chain auth에서 wallet control을 증명합니다. on-chain transaction을 승인하지 않습니다. 명확한 challenge text를 사용하고 backend에서 검증하세요.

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

Nonce는 1회용이며 짧게 유지하세요. Raw wallet 또는 RPC error message를 사용자에게 보여 주는 auth error로 사용하지 마세요.

## 모바일 지갑

지원되는 Android Chrome client에서는 Vue plugin과 Nuxt module에서 Android Mobile Wallet Adapter 등록이 기본 활성화됩니다.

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

Android Mobile Wallet Adapter 등록을 끄려면 `mobileWallet: false`를 전달하세요.

iOS wallet link는 iOS browser에서 기본 활성화됩니다. App identity, redirect URL, chain, cluster, storage를 customize하려면 `iosWallet` options를 전달하세요. iOS wallet link discovery를 끄려면 `iosWallet: false`를 전달합니다.

대기 중인 deep link 요청과 그에 따른 wallet session은 `vue-solana:ios-wallet:*` 아래 `localStorage`에 기록됩니다. iOS는 링크를 연 탭과 다른 탭이나 browsing context로 wallet 응답을 전달할 수 있고 `sessionStorage`는 탭마다 분리되기 때문입니다. Session에는 임시 dapp encryption key pair와 wallet이 발급한 session token이 들어 있으며 private key는 절대 들어가지 않습니다. 다른 탭은 `storage` event로 쓰기를 감지해 discovery를 다시 실행하므로, 돌아온 탭에서 완료된 연결이 링크를 연 탭에도 나타납니다. 이 상태를 `sessionStorage`에 두려면 `storage: "session"`을 전달하세요. 그러면 callback이 같은 탭에 도착해야 합니다. callback이 다른 탭에 도착하고 wallet이 거부하거나 취소하면, 링크를 연 탭은 같은 `SolanaError`로 reject됩니다. callback이 끝내 도착하지 않으면 10분 후 `REDIRECT_TIMEOUT`으로 reject됩니다. 같은 wallet에 대한 두 번째 실행은 이전 요청을 대체하고, 이전 실행은 `WALLET_FAILURE`로 실패합니다. 대기 중인 요청과 handoff 실패 기록은 10분 후 만료되며 쓰기 시점과 다음 시작 시 정리됩니다.

Android 메모:

- Android MWA 등록은 client-only이며 SSR 중에는 no-op입니다.
- Mobile wallet adapter bridge를 지원하는 secure context(HTTPS)로 제공되는 Android browser에서만 동작할 것으로 예상됩니다.
- Wallet handoff는 browser를 떠났다가 앱으로 돌아올 수 있습니다. Redirect 후 제출된 signature를 사용자가 볼 수 있도록 UI state를 보존하세요.
- Vue Solana는 MWA wallet을 extension wallet과 같은 `SolanaWallet` interface로 adapt합니다.
- Mobile wallet package는 기본 wallet-not-found handler를 통해 installed-wallet fallback UI를 처리합니다.
- MWA가 설치된 wallet app에 연결되기 전에 browser가 1회 Local Network Access prompt를 표시할 수 있습니다.
- 기본 MWA app identity 이름은 `<meta name="application-name">`, 그다음 `og:site_name`, 그다음 host에서 정해지며 page title은 사용하지 않습니다. wallet은 authorization을 identity에 묶기 때문에 모든 page와 locale에서 같아야 합니다. 명시적으로 고정하려면 `mobileWallet.appIdentity`를 설정하세요.
- Android Chrome의 Phantom은 연결 직후에도 서명 요청마다 저장된 MWA authorization을 거부합니다. 그러면 Vue Solana가 같은 wallet 방문 안에서 새 authorization을 요청하므로, Phantom은 메시지나 트랜잭션 prompt 전에 매번 앱 승인 화면을 보여 줍니다. 이는 예상된 동작입니다. 저장된 authorization을 받아들이는 wallet은 바로 prompt로 넘어갑니다.
- Android MWA에서 sign-and-send는 wallet이 서명하고, 트랜잭션은 wallet이 아니라 앱의 RPC로 전송됩니다. Phantom은 MWA의 sign-and-send 요청에 응답하지 않아 결제 prompt가 나타나지 않았습니다. `skipPreflight` 같은 send 옵션은 앱의 RPC에 적용됩니다.
- Android MWA transaction send에서는 wallet이 `signTransaction`을 지원할 때 Vue Solana가 mobile wallet에 서명을 요청한 뒤 앱의 RPC connection으로 signed transaction을 제출합니다. 이렇게 하면 반환 signature를 앱이 제어하고, wallet은 성공적으로 전송했지만 browser page가 wallet adapter response를 받지 못하는 mobile handoff edge case를 피할 수 있습니다.

iOS 메모:

| Capability                 | 현재 동작                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Discovery                  | iOS browser에서 Phantom, Solflare, Backpack entry가 나타날 수 있습니다.                                                  |
| Connection                 | Wallet-specific universal link와 redirect callback을 사용합니다.                                                         |
| Session handling           | Redirect 후 지갑이 연결되었다고 가정하기 전에 callback state를 처리해야 합니다.                                          |
| Storage                    | 대기 중인 요청과 session은 기본적으로 `localStorage`를 사용합니다. `storage: "session"`은 `sessionStorage`를 사용합니다. |
| 메시지 서명                | iOS deep-link wallet에서는 노출되지 않으며 `canSignMessage`는 `false`입니다.                                             |
| Transactions               | Capability는 wallet link와 반환된 session data에 따라 다릅니다.                                                          |
| Desktop Safari native apps | 구현되지 않았습니다.                                                                                                     |

iOS core helper를 직접 사용한다면 client startup 초기에 `handleSolanaIosWalletCallback()`을 호출해 redirect data가 앱의 wallet state 읽기 전에 validate 및 decrypt되도록 하세요.

사용자 지정 callback route에서는 parameter 이름을 하드코딩하지 말고 export된 helper로 URL을 검사하세요.

```ts
import {
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
} from "@vue-solana/core/ios-wallet";

const url = new URL(window.location.href);

if (hasIosWalletCallbackParams(url)) {
  // callback을 처리하기 전에 앱에 필요한 parameter만 읽으세요.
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

`IOS_WALLET_REQUEST_ID_PARAM`(`vue_solana_ios_request_id`)도 `hasIosWalletCallbackParams()`가 인식하며 handler가 제거합니다. 대기 중인 요청을 위한 내부 correlation id이므로 대부분의 앱은 무시해도 됩니다.

기본적으로 Vue Solana는 plugin bootstrap 중에 이를 처리합니다. Nuxt module은 client plugin을 `order: -10`으로 등록하지만, Vue plugin은 bootstrap 작업을 `setTimeout(...)`으로 예약합니다. 그 refresh 동안 `hasIosWalletCallbackParams()`를 확인하고, iOS callback handler를 lazy-load한 뒤 `handleSolanaIosWalletCallback({ clearUrl: true, storage })`를 호출합니다.

Vue Solana가 지우기 전에 앱이 raw callback parameter를 읽어야 한다면 자동 처리를 비활성화하세요.

```ts
import { createSolanaPlugin } from "@vue-solana/vue";

createSolanaPlugin({
  cluster: "devnet",
  iosWallet: { autoHandleCallback: false },
});
```

`autoHandleCallback: false`이면 Vue Solana는 callback parameter를 검사하거나 지우지 않고, callback handler도 import하지 않습니다. 일반 wallet discovery는 계속 동작합니다. 앱이 URL을 읽은 뒤 직접 `handleSolanaIosWalletCallback({ clearUrl: true, storage })`를 호출하세요(플러그인 설정과 같은 `storage` 모드를 사용). Nuxt에서는 앱이 plugin 설치를 완전히 수동으로 제어해야 할 때 `solana.clientPlugin: false`를 설정할 수도 있습니다.

## 수동 Wallet Interface

Custom wallet integration은 Vue plugin 또는 `setWallet()`을 통해 `SolanaWallet` 객체를 직접 제공할 수 있습니다.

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

수동 wallet object는 private key를 Vue Solana에 노출해서는 안 됩니다. Key custody는 wallet provider 내부에 유지하세요.

## Direct Core Helper

직접 core helper를 사용하는 것은 자체 wallet integration layer를 만들 때로 제한하세요.

```ts
import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
import { getRegisteredSolanaWallets } from "@vue-solana/core/wallet-standard";

registerSolanaMobileWallet();

const wallets = getRegisteredSolanaWallets();
```

iOS core helper를 직접 사용한다면 redirect 후 반환된 iOS wallet connection에 의존하기 전에 `handleSolanaIosWalletCallback()`을 호출하세요.

## 보안 메모

- 사용자에게 private key를 요청하지 마세요.
- iOS wallet의 대기 요청과 session에는 credential(임시 encryption key pair와 wallet이 발급한 session token)이 들어 있으므로 `vue-solana:ios-wallet:*` storage key를 secret으로 취급하세요. log, URL, server request에 복사하지 말고 `disconnect()`로 삭제하세요. `storage: "session"`은 수명을 하나의 탭으로 좁힙니다.
- wallet name, icon, metadata는 신뢰할 수 없는 display data로 취급하세요.
- 메시지 또는 트랜잭션에 서명하기 전에 명시적인 사용자 액션을 요구하세요.
- 지원되지 않는 capability에 대해서는 blind wallet call을 시도하지 말고 disabled 또는 explanatory UI를 보여 주세요.
- 예제와 튜토리얼은 devnet을 기본값으로 유지하세요. 실제 자금이 의도된 경우에만 `mainnet`을 사용합니다.

공식 reference:

- <a href="https://github.com/wallet-standard/wallet-standard" target="_blank" rel="noopener noreferrer">Wallet Standard</a>
- <a href="https://github.com/anza-xyz/wallet-adapter/tree/master/packages/wallets/wallet-standard" target="_blank" rel="noopener noreferrer">Solana Wallet Standard</a>
- [Solana Documentation](https://solana.com/docs)

## UI 레시피

Vue Solana는 component library를 제공하는 대신 복사 가능한 UI pattern을 문서화합니다. [wallets 가이드](/ko/guides/wallets)와 [transactions 가이드](/ko/guides/transactions)부터 확인하세요. 현재 레시피는 다음과 같습니다.

- Connect button: wallets 가이드의 connect 액션. wallet이 선택될 때까지, 연결 중이거나 이미 연결된 경우 disabled 상태입니다.
- Wallet list: wallets 가이드의 `useWallets()`가 반환하는 discovery 결과.
- Account chip: wallets 가이드의 `useWallet()`에서 가져온 연결된 `publicKey`.
- Transaction status badge: transactions 가이드의 `useSignAndSendTransaction()`가 반환하는 `status`, `signature`, `confirmation`.
- Read-only activity list: transactions 가이드의 `useTransactionHistory()`가 반환하는 `items`, `hasMore`, `loadMore()`.

이 스니펫을 자체 component에 복사해 활용하세요. 새 레시피나 기존 레시피 확장을 요청하려면 [UI recipe 요청](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)을 열어 주세요. 먼저 기존 issue를 검색하세요. 동일한 요청이 반복되면 별도의 UI plan이 필요한지 판단합니다.
