---
title: "계정 읽기"
description: Vue 또는 Nuxt에서 잔액, 계정 데이터, 프로그램 계정, 서명 상태를 안전하게 읽습니다.
ogSection: 가이드
surroundOrder: 9
---

Vue Solana는 일반적인 Solana 읽기 경로를 위한 컴포저블을 제공합니다. 잔액, 계정 정보, 프로그램 계정, 서명 상태를 읽을 수 있습니다.

트랜잭션 서명 없이 체인 상태를 읽어야 할 때 이 가이드를 사용하세요.

## 주소 파싱

프레임워크와 무관한 코드에서는 `parseAddress()`로 Solana 주소를 정규화할 수 있습니다.

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()`는 `Address`, 주소 문자열, ref 형태 객체, getter, `null`, `undefined`를 받을 수 있습니다. 잘못된 주소 문자열은 `INVALID_ADDRESS`를 throw합니다.

## Vue에서 잔액 읽기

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

## 계정 정보 읽기

단일 계정에는 `useAccountInfo()`를 사용합니다.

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

컴포저블은 정규화된 계정 데이터(`executable`, `lamports`, `owner`, `space`, 디코딩된 `data` 바이트)를 반환하며, 주소가 `null`이 되거나 잘못되면 오래된 state를 비웁니다. 필요할 때 계정을 다시 읽으려면 `refresh()`를 호출하세요.

`subscribe: true`를 전달하면 `accountNotifications`로 계정을 실시간으로 유지할 수 있습니다. 라이브 모드는 선택 사항이며(기본값 `false`) RPC subscriptions(`wsEndpoint`)가 있는 client가 필요하고 component scope가 dispose될 때 자동으로 중지됩니다. `refresh()`는 실패 시 reject하고 비어 있거나 잘못된 주소에서는 `null`을 반환하는 의미를 유지합니다.

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## 프로그램 계정 읽기

프로그램 id가 소유한 계정에는 `useProgramAccounts()`를 사용합니다.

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

> 경고: 프로그램 계정 스캔은 비용이 클 수 있습니다. 좁은 필터, `dataSlice`, `tokenAccountState`/memcmp/data-size 필터를 사용하고, 순서가 중요하지 않다면 `sortResults: false`를 사용하세요. 프로덕션 읽기에는 캐싱, 페이지네이션, 인덱싱 또는 전용 RPC 인프라를 추가하세요.

## 생성된 프로그램 클라이언트

생성된 Kit/Codama 클라이언트는 계정, 이벤트, 명령어를 인코딩하고 디코딩하는 방법을 이미 알고 있습니다. Vue Solana는 해당 코덱을 그대로 받습니다. `ProgramCodec`에는 `decode(bytes)` 메서드만 필요하므로 IDL 파서, 코드 생성, 프로그램 레지스트리가 필요하지 않습니다.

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

`ProgramAccountSnapshot`에는 `address`, `data`, `slot`, `exists`와 사용 가능한 경우 `owner`, `lamports`가 포함됩니다. 잘못된 주소나 코덱은 `INVALID_INPUT`, 필요한 RPC 메서드가 없는 클라이언트는 `MISSING_CLIENT_CAPABILITY`, 전송 또는 디코딩 실패는 `RPC_FAILURE`를 보고합니다. 읽기와 구독은 `commitment`와 `abortSignal`을 지원합니다.

Vue 또는 Nuxt에서는 컴포저블이 반응형 입력, 오래된 작업 교체, 구독 정리를 추가합니다.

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

`useProgramAccount()`는 `data`, `status`, `error`, `refresh()`를 제공하며, 한 번만 읽으려면 `subscribe: false`를 지정합니다. `useProgramEvents()`는 가장 최근 이벤트 배치를 유지하고 입력이 바뀌면 스트림을 닫습니다. `useProgramInstruction()`은 `send()`를 호출하기 전에는 전송하지 않고 `pending` 후 `confirmed`를 보고하며, `refresh()`는 마지막 서명의 확인 상태를 읽습니다. `refresh()`가 실패하면 `error`를 보고하고, 이후 성공한 `refresh()`는 이를 해제합니다. Nuxt 별칭은 `useSolanaProgramAccount()`, `useSolanaProgramEvents()`, `useSolanaProgramInstruction()`입니다.

## 토큰 포트폴리오

`useTokenPortfolio()`는 소유자의 기존 SPL 토큰 계정을 집계하고, mint 계정이 있으면 decimals를 확인한 뒤 `items`, `byMint`, `totals`, `loading`, `error`, `refresh()`를 제공합니다. 소유자가 바뀌면 다시 읽고, 클라이언트가 지원하면 slot 알림으로 무효화합니다.

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

계정 목록은 인덱스가 아니라 RPC `getTokenAccountsByOwner` 호출에서 가져옵니다. 가격과 토큰 메타데이터는 앱의 책임입니다. 대신 별도의 Token-2022 읽기를 사용하려면 `{ includeToken2022: true }`를 전달하세요.

`portfolio`는 `unresolvedMints`를 포함한 전체 결과를 제공합니다. `items`, `byMint`, `totals`는 가장 최근에 성공한 읽기에서만 파생됩니다. 새로고침이 실패하거나 owner가 바뀌면 새 `error` 옆에 오래된 금액을 표시하지 않고 해당 값을 비웁니다. `commitment`, `invalidateOnSlot`, `includeToken2022`는 ref/getter를 받으며, 변경하면 읽기를 다시 실행합니다. `refresh()`는 `useRequest`에서 오므로 실패 시 reject하지 않고 `undefined`로 이행됩니다. UI에서는 `error`를 표시하세요.

슬롯 무효화가 활성화되어 있으면 `slotStatus`와 `slotError`가 구독 상태를 보고합니다. 읽기 진행 중에 도착한 슬롯 알림은 한 번의 후속 읽기로 합쳐집니다. owner가 `null`이면 읽기와 슬롯 구독이 모두 비활성화됩니다.

## 서명 상태 읽기

알려진 트랜잭션 서명을 추적하려면 `useSignatureStatus()`를 사용합니다.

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

짧게 표시되는 진행 UI에는 polling을 사용할 수 있습니다. 트래픽이 많은 페이지에서 무기한 polling하지 마세요.

## Nuxt 자동 Import

Nuxt는 같은 읽기 helper를 자동 import 컴포저블로 노출합니다.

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

Nuxt 컴포저블은 SSR 중 호출할 수 있으며 hydration으로 실제 client context가 제공될 때까지 inert state를 반환합니다. 브라우저 전용 context에 의존하는 데이터의 네트워크 refresh는 client lifecycle hook 또는 사용자 액션에서 실행하세요.

## Null 및 잘못된 입력

주소, 프로그램 id 또는 서명이 `null`이면 읽기 컴포저블은 RPC를 호출하지 않고 state를 비웁니다.

잘못된 주소 문자열은 오래된 데이터를 지우고 `error`를 설정하며 RPC 메서드를 호출하지 않습니다. 사용자에게 보여 줄 메시지는 `error.value.code`를 기준으로 분기하세요. 파싱할 수 없는 주소는 `INVALID_ADDRESS`를 보고합니다.

## refresh와 에러 의미

`useBalance`, `useAccountInfo`, `useProgramAccounts`, `useTokenAccounts`, `useTokenBalance`는 하나의 상태 머신을 공유하므로 세 가지 경우에 동일하게 동작합니다.

**`refresh()`는 거부합니다. 실패해도 resolve하지 않습니다.** 성공하면 새 값으로 resolve하고, 입력이 비어 있으면 `null`로 resolve하며, 그 외에는 정규화된 `SolanaError`와 함께 거부합니다. Vue가 거부를 삼키므로 `@click="refresh"`만 쓰는 것은 괜찮지만, 직접 작성한 코드는 처리해야 합니다:

```ts
// 거부된 promise에는 에러 상태가 없으므로 이건 쓸모가 없습니다.
await refresh();

// await 하고 보고합니다.
try {
  await refresh();
} catch (cause) {
  console.error(cause);
}
```

`useRequest()`만 예외입니다. 이 컴포저블의 `refresh()`는 거부하는 대신 시도 결과로 resolve합니다.

**읽기가 실패하면 데이터가 빈 값으로 되돌아갑니다.** 이전에 읽어둔 잔액이 새 에러 옆에 남아 있으면 최신 데이터처럼 보이므로 남겨 두지 않습니다. 무엇을 렌더링할지는 `error`로 분기하세요:

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">불러오는 중…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**`useTokenBalance`의 결과는 읽기 전용입니다.** `balance`과 `decimals`은 한 번의 읽기에서 파생된 계산 ref입니다. 읽기만 하세요. 대입해도 효과가 없습니다.

## RPC 비용 체크리스트

- 가능하면 직접 단일 계정 읽기를 선호하세요.
- 프로그램 계정 스캔에는 필터를 사용하세요.
- 계정 데이터 일부만 필요하면 `dataSlice`를 사용하세요.
- landing page 또는 모든 route navigation에서 broad scan을 실행하지 마세요.
- 공개 RPC endpoint에서 공격적인 polling interval을 피하세요.
- 많은 사용자가 반복 요청할 데이터는 캐시하거나 인덱싱하세요.
