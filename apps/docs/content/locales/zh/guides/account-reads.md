---
title: "账户读取"
description: 在 Vue 或 Nuxt 中安全读取余额、账户数据、程序账户和签名状态。
ogSection: 指南
surroundOrder: 9
---

Vue Solana 为常见的 Solana 读取路径提供了组合式函数：余额、账户信息、程序账户和签名状态。

当你的应用需要读取链上状态，但不需要签署交易时，请使用本指南。

## 解析地址

与框架无关的代码可以使用 `parseAddress()` 规范化 Solana 地址。

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()` 接受 `Address`、地址字符串、类似 ref 的对象、getter、`null` 或 `undefined`。无效的地址字符串会抛出 `INVALID_ADDRESS`。

## 在 Vue 中读取余额

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);

const errorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "请输入有效的 Solana 地址。";
    case "RPC_FAILURE":
      return "无法加载余额。";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance ?? "未知" }}</p>
    <p v-if="loading">加载中...</p>
    <p v-if="errorMessage">{{ errorMessage }}</p>
    <button type="button" @click="refresh">刷新</button>
  </section>
</template>
```

## 读取账户信息

使用 `useAccountInfo()` 读取单个账户。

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

该组合式函数返回规范化的账户数据（`executable`、`lamports`、`owner`、`space` 和已解码的 `data` 字节），当地址变为 `null` 或无效时会清除过期状态。调用 `refresh()` 可按需重新读取账户。

传入 `subscribe: true` 可通过 `accountNotifications` 保持账户实时更新。实时模式是可选的（默认为 `false`），需要支持 RPC subscriptions（`wsEndpoint`）的客户端，并在组件作用域销毁时自动停止。`refresh()` 在失败时仍会 reject，在地址为空/无效时仍会返回 `null`。

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## 读取程序账户

使用 `useProgramAccounts()` 读取由某个程序 id 拥有的账户。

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

> 警告：程序账户扫描可能成本很高。请使用精确过滤器、`dataSlice`、`tokenAccountState`/memcmp/data-size 过滤器，并在不关心顺序时使用 `sortResults: false`。生产环境读取时，还应配合缓存、分页、索引或专用 RPC 基础设施。

## 生成的程序客户端

生成的 Kit/Codama 客户端已经知道如何编码和解码其账户、事件和指令。Vue Solana 直接接受这些编解码器：`ProgramCodec` 只需要 `decode(bytes)` 方法，因此不需要 IDL 解析器、代码生成或程序注册表。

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

`ProgramAccountSnapshot` 包含 `address`、`data`、`slot`、`exists`，以及在可用时的 `owner` 和 `lamports`。无效地址或编解码器会报告 `INVALID_INPUT`，缺少所需 RPC 方法的客户端会报告 `MISSING_CLIENT_CAPABILITY`，传输或解码失败会报告 `RPC_FAILURE`。读取和订阅都支持 `commitment` 与 `abortSignal`。

在 Vue 或 Nuxt 中，组合式函数增加了响应式输入、新调用取代旧调用以及订阅清理：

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

`useProgramAccount()` 提供 `data`、`status`、`error` 和 `refresh()`；设置 `subscribe: false` 可进行一次性读取。`useProgramEvents()` 保留最新的事件批次，并在输入变化时关闭流。`useProgramInstruction()` 在调用 `send()` 前不会提交，状态从 `pending` 变为 `confirmed`，`refresh()` 读取最后一次签名的确认状态。`refresh()` 失败时会报告 `error`，之后成功的 `refresh()` 会清除它。Nuxt 别名是 `useSolanaProgramAccount()`、`useSolanaProgramEvents()` 和 `useSolanaProgramInstruction()`。

## 代币投资组合

`useTokenPortfolio()` 会汇总所有者的传统 SPL 代币账户，在 mint 账户可用时解析 decimals，并提供 `items`、`byMint`、`totals`、`loading`、`error` 和 `refresh()`。所有者变化时会重新读取；客户端支持时，slot 通知也会使其失效。

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

账户列表来自 RPC `getTokenAccountsByOwner` 调用，而不是索引。价格和代币元数据由应用负责。改用单独的 Token-2022 读取时传入 `{ includeToken2022: true }`。

`portfolio` 提供完整结果，包括 `unresolvedMints`。`items`、`byMint` 和 `totals` 仅来自最近一次成功读取：刷新失败或所有者变更时，这些值会被清空，而不会在新的 `error` 旁继续显示旧余额。`commitment`、`invalidateOnSlot` 和 `includeToken2022` 接受 ref 或 getter，更改后会重新读取。由于 `refresh()` 来自 `useRequest`，失败时它会以 `undefined` 解决而不是抛出；请渲染 `error`。

启用 slot 失效时，`slotStatus` 和 `slotError` 会报告订阅状态。读取进行中到达的 slot 通知会合并为一次后续读取。所有者为 `null` 时，读取和 slot 订阅都会禁用。

## 读取签名状态

使用 `useSignatureStatus()` 跟踪已知交易签名。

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

轮询适合短时间的进度 UI。避免在高流量页面中无限期轮询。

## Nuxt 自动导入

Nuxt 以自动导入的组合式函数暴露相同的读取辅助工具：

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

Nuxt 组合式函数可以在 SSR 期间调用，并会返回惰性状态，直到 hydration 提供真实的客户端上下文。如果数据依赖仅浏览器可用的上下文，请从客户端生命周期钩子或用户操作触发网络刷新。

## Null 和无效输入

当地址、程序 id 或签名为 `null` 时，读取组合式函数会清空状态，并且不会调用 RPC。

无效地址字符串会清除过期数据、设置 `error`，并且不会调用 RPC 方法。根据 `error.value.code` 分支处理面向用户的消息；无法解析的地址会报告 `INVALID_ADDRESS`。

## refresh 与错误语义

`useBalance`、`useAccountInfo`、`useProgramAccounts`、`useTokenAccounts`、`useTokenBalance` 共用同一套状态机，因此在三个容易出错的情况下行为一致。

**`refresh()` 会 reject，失败时不会 resolve。** 成功时以新值 resolve，输入为空时以 `null` resolve，其余情况则以规范化后的 `SolanaError` reject。直接写 `@click="refresh"` 没问题，因为 Vue 会吞掉这个 rejection，但手写代码必须处理：

```ts
// 被 reject 的 promise 没有错误状态，所以这样写毫无意义。
await refresh();

// await 并上报。
try {
  await refresh();
} catch (cause) {
  console.error(cause);
}
```

`useRequest()` 是例外：它的 `refresh()` 以尝试结果 resolve，而不会 reject。

**读取失败时，数据会回退为空值。** 之前加载成功的余额不会留在新的错误旁边，因为和错误并排的陈旧值会被误读成当前数据。请根据 `error` 决定渲染什么：

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">加载中…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**`useTokenBalance` 的结果是只读的。** 它的 `balance` 和 `decimals` 是由一次读取派生出的 computed ref。请读取，不要赋值。

## RPC 成本检查清单

- 尽可能优先使用直接的单账户读取。
- 对程序账户扫描使用过滤器。
- 只需要部分账户数据时使用 `dataSlice`。
- 避免从落地页或每次路由导航发起宽泛扫描。
- 避免在公共 RPC 端点上使用激进的轮询间隔。
- 缓存或索引许多用户会重复请求的数据。
