---
title: "@vue-solana/vue"
description: 用于 Solana 应用的 Vue 插件和 composable。
ogSection: 包
surroundOrder: 17
---

[`@vue-solana/vue`](https://www.npmjs.com/package/@vue-solana/vue) 提供用于 Solana RPC 访问、余额读取、钱包状态和交易 helper 状态的 Vue 插件与 composable。

## 安装

```sh
pnpm add @vue-solana/vue
```

该包仅发布 ESM。Vite 应用本身已经打包为 ESM，不需要改动；在 CommonJS 中 `require("@vue-solana/vue")` 会以 `No "exports" main defined` 失败。请把导入该包的模块改为 ESM，或者继续使用仍提供 `.cjs` 构建的 `@vue-solana/vue@^2`。参见[从 v2 升级到 v3](/zh/guides/migration#从-v2-升级到-v3)。

创建或序列化交易的浏览器应用可以从 `@vue-solana/vue/buffer-polyfill` 初始化 Buffer polyfill。

## 插件设置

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

Android Mobile Wallet Adapter 注册会在支持的 Android Chrome 客户端上默认启用。传入 `mobileWallet` 选项可以自定义 MWA 应用身份，或传入 `mobileWallet: false` 禁用 Android 移动钱包注册。

iOS 浏览器钱包链接会在 iOS 浏览器上为 Phantom、Solflare 和 Backpack 默认启用。传入 `iosWallet` 选项可以自定义应用身份、重定向 URL、chains、cluster、存储或 `autoHandleCallback`，或传入 `iosWallet: false` 禁用 iOS 钱包链接发现。默认情况下，插件会在 bootstrap 刷新期间检查回调 URL、懒加载 iOS 处理器，并在消费后清除回调参数；如果你的应用需要先读取原始参数，请设置 `iosWallet: { autoHandleCallback: false }`。

也可以传入自定义 RPC endpoint：

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    commitment: "confirmed",
  }),
);
```

支持的 cluster 是 `mainnet`（旧别名 `mainnet-beta`）、`devnet`、`testnet` 和 `localnet`。Solana mainnet 请使用 `mainnet`；这是 Solana 官方的主网集群名称。

### 插件选项

| 选项             | 类型                           | 默认值             | 说明                                                                                                             |
| ---------------- | ------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `cluster`        | Solana cluster                 | `devnet`           | 省略 `endpoint` 时使用的 cluster。`mainnet-beta` 作为 `mainnet` 的旧别名仍然被接受。                             |
| `endpoint`       | `string`                       | Cluster endpoint   | HTTP RPC endpoint。                                                                                              |
| `wsEndpoint`     | `string`                       | Derived endpoint   | WebSocket RPC endpoint。                                                                                         |
| `endpoints`      | `string[]`                     | `[]`               | 在 `endpoint` 之后按顺序尝试的 HTTP RPC 备用端点。failover 仅适用于 HTTP。                                       |
| `transport`      | `SolanaRpcTransportConfig`     | Disabled           | 可选的 HTTP 重试与 failover 设置。省略时保持默认的单次尝试行为。                                                 |
| `commitment`     | Commitment                     | Kit default        | RPC 调用的默认 commitment。                                                                                      |
| `autoConnect`    | `boolean`                      | `false`            | 只重新连接之前选择且再次发现的已发现钱包。                                                                       |
| `payer`          | `TransactionSigner`            | None               | 客户端发送交易时的费用支付方和签名者。                                                                           |
| `payerSecretKey` | `string`                       | None               | base64 编码的 64 字节 Ed25519 keypair，secret key 在前。创建 client 时派生 address，首次使用时导入 signing key。 |
| `wallet`         | `SolanaWallet`                 | Disabled           | 自定义钱包 adapter。                                                                                             |
| `mobileWallet`   | `MobileWalletOptions \| false` | Enabled on Android | Android Mobile Wallet Adapter 选项。                                                                             |
| `iosWallet`      | `iOSWalletOptions \| false`    | Enabled on iOS     | iOS 钱包 universal-link 选项。设置 `autoHandleCallback: false` 可在 Vue Solana 清除回调参数前先检查它们。        |

`payer` 和 `payerSecretKey` 支持 direct Vue/core client。client-sent 交易需要 `payer`。`payerSecretKey` 在创建 client 时从未经校验的 public half 派生 address，因此在第一次签名成功之前请将 `payer.address` 视为未确认；不匹配的 keypair 会在第一次签名时被拒绝，而不是在创建时。签名通过 WebCrypto 导入 key，而浏览器只在 secure context（`https`，或 `localhost` 上的 `http`）中暴露 WebCrypto。永远不要把 raw secret 或 `payerSecretKey` 放入 Nuxt public runtime config，也不要把有资金的 signing key 发送到 end-user browser。

`createSolanaPlugin()` 的默认 client 在未配置 `commitment` 时使用官方 `solanaRpc()` 和 `rpcAirdrop()` 组合（配置了 `commitment` 会显式构建相同 stack 使其到达 RPC 层），`solanaRpc()` 会自行安装 transaction planner 以及 plan-signing 和 plan-sending executor。旧的 custom fallback sender 不再使用。官方 executor 会在 `execute()` resolve、`status` 变为 `sent` 之前等待 `confirmed` commitment。

### 客户端与插件生命周期

`createSolanaPlugin()` 会在 `install()` 期间构建一次 Kit client。请在模块作用域创建插件并复用该实例：

```ts
// solana.ts
import { createSolanaPlugin } from "@vue-solana/vue";

export const solana = createSolanaPlugin({ cluster: "devnet" });
```

再次调用 `createSolanaPlugin()` 会构建新的 client 和 context，并丢弃现有的钱包选择和 RPC 状态。如果你的配置是响应式的——例如 cluster 切换——请基于配置做 memoize，只在值真正变化时构建新的插件（和 client），而不是每次渲染都构建：

```ts
import { computed, ref } from "vue";

const cluster = ref<SolanaCluster>("devnet");
const plugin = computed(() => createSolanaPlugin({ cluster: cluster.value }));
```

拆除应用时请释放该 plugin。`createSolanaPlugin()` 会启动一个 Wallet Standard 发现订阅和一个延迟 bootstrap；`dispose()` 会同时停止它们，使它们不会比应用活得更久：

```ts
export const solana = createSolanaPlugin({ cluster: "devnet" });
const app = createApp(App).use(solana);

app.unmount();
solana.dispose();
```

可以安全地多次调用，也可以在 `use()` 之前调用。Nuxt 应用无需任何代码：模块的 runtime plugin 会把它接到 `vueApp.onUnmount()` 上。

Kit client 会在构建期间运行其 `createClient().use(...)` 插件。当其中某个插件是异步的，client——以及由它构建的任何 context——只会在该 promise resolve 后才激活。请把真正的 RPC 和钱包工作推迟到 hydration 之后的客户端生命周期钩子或用户操作，而不要在 setup 或 SSR 期间运行。

## Composables

根导出仍然受支持。对于 composable，新代码优先使用直接 subpath 导入，这样 bundler 可以避免执行无关的包入口代码：

```ts
import { useRpc } from "@vue-solana/vue/useRpc";
import { useWallet } from "@vue-solana/vue/useWallet";
```

直接包 subpath：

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

浏览器交易代码需要 Buffer polyfill 时，使用 `@vue-solana/vue/buffer-polyfill`。请以 named import 引入 `installSolanaBufferPolyfill()` 并调用它；像 `import "@vue-solana/vue/buffer-polyfill"` 这样的副作用导入不会安装任何东西，因为所有 `@vue-solana/*` 包都标记了 `"sideEffects": false`，且该 subpath 只导出函数。需要 Kit API 时，使用 `@vue-solana/vue/kit` — 它会重新导出全部 `@solana/kit`，因此你无需自行安装该包。较底层 core 用法仍然支持直接 `@vue-solana/core/*` 导入。

- `useSolana()`：返回完整注入的 Solana context。
- `useSolanaClient()`：返回 context 中的 Kit `{ client, rpc }`。新代码推荐使用。
- `useRpc()`：返回 cluster、endpoint、endpoints、连接状态、latest blockhash、注入的 Kit `client` 和 `checkConnection()`。
- `useConnection()`：返回注入的 Kit `client`（已弃用，推荐使用 `useSolanaClient()`）。
- `useAccountInfo(address, options?)`：加载规范化账户数据（executable、lamports、owner、space、data 字节），并可通过 `subscribe: true` 启用实时更新。
- `useProgramAccounts(programId, options?)`：使用可选过滤器和数据切片加载 program id 拥有的账户。
- `useWallet()`：返回活跃钱包 ref、计算出的连接状态和钱包操作，包括用于延迟静默恢复的 `retryAutoConnect()`。
- `useWalletAccountMessageSigner(account)`：返回钱包账户的 Kit `MessageModifyingSigner`。
- `useWalletAccountTransactionSigner(account, chain)`：返回钱包账户的 Kit `TransactionModifyingSigner`。
- `useWalletAccountTransactionSendingSigner(account, chain)`：返回通过钱包签名并发送的 Kit `TransactionSendingSigner`。
- `useWallets()`：返回已发现的浏览器扩展钱包、Android Mobile Wallet Adapter 钱包、受支持的 iOS 浏览器钱包条目和钱包选择操作。
- `useBalance(address, commitment?)`：加载地址字符串的 lamport 余额。
- `useAirdrop()`：在测试网络和本地验证器上将 SOL 空投到账户。
- `useTokenAccounts(owner, options?)`：加载某个所有者的所有 SPL token 账户，默认同时查询 Token 和 Token-2022 program。
- `useTokenBalance(mint, owner)`：通过关联 token 账户加载 mint/owner 对的 SPL token 余额和小数位数。
- `useTokenPortfolio(owner, options?)`：将 owner 的经典 SPL 账户加载为只读的响应式 portfolio，包含按 mint 汇总的 totals 和可选的 slot 失效。`includeToken2022` 通过动态 import 切换到选择启用的 Token-2022 helper。选项接受 ref/getter；刷新失败或 owner 变更时会清空 `items`、`byMint` 和 `totals`，`slotStatus` / `slotError` 提供可选订阅的状态。
- `useTransaction(handler, options?)`：通用异步交易状态 helper，带可选超时设置。
- `useTransactionConfirmation(options?)`：用响应式状态和超时/错误状态确认已提交签名。
- `useTransactionDiagnostics(source, options?)`：将响应式历史、模拟、错误和手续费预算输入合并为一个不调用 RPC 的纯诊断报告。
- `useSignatureStatus(signature, options?)`：读取、轮询或订阅签名状态更新。
- `useSignMessage()`：在配置的钱包支持时签署任意认证消息。
- `useSignAndSendTransaction()`：通过配置的钱包签名并发送交易，可选等待确认。
- `useAction(handler)`：通用异步 action 状态机，重新派发时中止。
- `useRequest(source, options?)`：源变更时重新触发的单次请求，支持 stale-while-revalidate。
- `useSubscription(source, options?)`：来自 RPC 订阅和其他响应式流源的实时数据。
- `useTrackedData(source, options?)`：由单次请求播种的 RPC 订阅，按 slot 去重。
- `useSignIn()`：触发钱包的 Sign In With Solana（SIWS）功能。
- `useSolanaPay()`：构建和解析 Solana Pay 转账请求 URL，并按引用跟踪确认状态。
- `useSolanaPayConfirmation()`：轮询 Solana Pay 引用的支付状态。
- `useSolanaQrCode()`：将 Solana Pay URL 渲染为 SVG 二维码。
- `useSolanaQrScanner(options?)`：通过摄像头和 `BarcodeDetector` 扫描 Solana Pay 二维码。每一帧先交给 `BarcodeDetector`，再交给可选的 `decoder`，最后交给按需加载的 `jsqr` 解码器；设置 `useBuiltInDecoder: false` 可跳过 `jsqr` 下载。`SolanaQrDecoder` 描述同步或异步解码器签名；抛出异常、被拒绝或耗时超过两秒的解码器会被视为未命中。
- `useSelectedWalletAccount()`：读取应用级选中钱包账户 context，带持久化和过滤。
- `useSignTransactions()` / `useSignAndSendTransactions()`：在一次钱包请求中签署（或签署并发送）多笔交易。
- `useSignTransactionMessageWithSigners()`：使用 `extraSigners`、已连接钱包以及 `client.payer` / `client.identity` 对 Kit 交易消息签名；只签名，绝不发送。
- `usePayer()` / `useIdentity()`：Kit client 的响应式 signer。默认 Vue client 会暴露配置的 payer，custom client 可以安装 signer。
- `usePlanTransaction()` / `usePlanTransactions()`：从 instruction 输入规划交易消息。
- `useSendTransaction()` / `useSendTransactions()`：使用 `createSolanaClient()` 安装的官方 planner 和 executor，进行 plan、sign、submit 并等待 `confirmed`，不显示 wallet popup。请配置 payer。
- `useClientCapability(name)`：断言某能力已安装在 client 上，缺失时抛出描述性错误。

## 相关指南

- [RPC 和 Clusters](/zh/guides/rpc-and-clusters)：读取连接状态并配置 endpoint。
- [钱包](/zh/guides/wallets)：发现、选择、连接、断开连接并检查钱包能力。
- [账户读取](/zh/guides/account-reads)：读取余额、账户信息、program accounts 和签名状态。
- [交易](/zh/guides/transactions)：签名、发送、确认并展示交易进度。
- [消息签名](/zh/guides/message-signing)：签署链下认证或所有权 challenge。
- [Solana Pay](/zh/guides/solana-pay)：用 `useSolanaPay()` 构建支付请求并渲染或扫描二维码。
- [E2E 测试](/zh/guides/e2e-testing)：在 Playwright 测试中模拟 RPC、RPC 订阅和钱包。
- [错误](/zh/guides/errors)：把 composable `error` ref 映射为安全 UI 消息。

## 读取 RPC 状态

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

## 使用 Kit 客户端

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

`useSolanaClient()` 返回与 `useSolana()` 相同的 context，但为 Kit 读取塑形：`client` 是完整的 `@solana/kit` 客户端，`rpc` 是它的读取 API。RPC 结果是 `bigint`，账户数据是 `Uint8Array`。参见 [Kit 迁移](/zh/guides/migration)。

包根入口还导出 `SolanaClient` 类型以及 `UseSolanaClientReturn`、`UseSolanaWalletReturn` 和 `UseSignAndSendTransactionReturn` 别名。使用它们为客户端句柄或 composable 返回值命名，无需导入 `@vue-solana/core`，也不必写 `ReturnType<typeof useSolanaClient>`；Nuxt 应用可以从 `@vue-solana/nuxt` 导入相同的类型。

## 读取余额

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

## 读取 Token 账户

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

`useTokenAccounts()` 在 owner 为 null 时清除状态且不调用 RPC。在选项中传入 `programId` 可将结果限制为单个 token program。

## 读取 Token 余额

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

`useTokenBalance()` 在关联 token 账户不存在时返回 null balance 和 decimals，不会将其视为错误。它的 `balance` 和 `decimals` 是由一次读取派生出的只读 computed ref——请读取，不要赋值。

## 读取组合式函数的语义

`useBalance()`、`useAccountInfo()`、`useProgramAccounts()`、`useTokenAccounts()`、`useTokenBalance()` 共用一套状态机。其中两条规则会让从 v2 过来的人措手不及：

- **失败时 `refresh()` 会 reject 而不是 resolve**，输入为空时以 `null` resolve。不带 `try`/`catch` 的 `await refresh()` 会抛出。直接接到 `@click` 没问题——Vue 会吞掉 rejection——但手写调用方必须处理。`useRequest()` 是例外，仍以尝试结果 resolve。
- **读取失败时，数据会回退为空值。** 最后一次成功的余额不会留在新的 `error` 旁边，因为和错误并排的陈旧值会被误读成当前数据。请根据 `error` 而不是 falsy 值来决定渲染什么。

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="balanceErrorMessage" />
  <p v-else-if="loading">加载中…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

无法解析的地址会在 `error` 中报告 `INVALID_ADDRESS`，且不会到达 RPC。参见[读取账户](/guides/account-reads#refresh-与错误语义)。

使用 `subscribe: true` 时，`useAccountInfo()` 还会通过 `accountNotifications` 保持账户实时更新（需要 RPC subscriptions/`wsEndpoint`），同时保持相同的 refresh/error 语义。

## 错误处理

Composable `error` ref 使用来自 `@vue-solana/core/errors` 的 `SolanaError | null`。面向用户的 UI 请基于 `error.value.code` 分支，并保留 `error.value.cause` 用于调试原始钱包、RPC、地址解析、超时或存储失败。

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

`useSolana()` 和 `useRpc()` 背后的注入 context `error` ref 与钱包启动工作共享：移动钱包注册、已保存钱包的自动连接和 iOS 回调处理会写入 `WALLET_FAILURE`（钱包报告拒绝时为 `USER_REJECTED`）。下一次 `checkConnection()` 或成功的 `connect()` 会清除它。这些钱包路径仅在开发环境以 `[Vue Solana]` 前缀写入 `console.error`。

## 读取账户信息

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

`useAccountInfo()` 会在地址为 null 时清除状态且不调用 RPC。无效地址字符串会清除过期 `accountInfo`、设置 `error`，并且不调用 `getAccountInfo()`。

传入 `subscribe: true` 会先通过 `getAccountInfo()` 加载初始数据，并通过 `accountNotifications` 保持 `accountInfo` 实时更新。`subscribe` 默认为 `false`（单次读取，SSR 安全）；实时模式需要支持 RPC subscriptions（`wsEndpoint`）的客户端，并在组件作用域销毁时自动停止。没有 `stopWatching()` API。

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## 读取 Program Accounts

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

`useProgramAccounts()` 会在 program id 为 null 时清除状态且不调用 RPC。无效 program id 字符串会清除过期 `accounts`、设置 `error`，并且不调用 `getProgramAccounts()`。

> 警告：`useProgramAccounts()` 可能成本很高。每次刷新都可能扫描大量 program-owned account、消耗大量 RPC credits、触发 provider 限流或超时。不要从高流量 UI 路径运行宽泛扫描。生产读取请使用窄过滤器、`dataSlice`、缓存、索引、分页策略或专用 RPC 基础设施。

## 钱包状态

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

浏览器扩展钱包通过 Solana Wallet Standard 发现。Android Mobile Wallet Adapter 钱包通过 `@solana-mobile/wallet-standard-mobile` 注册，并在支持的 Android Chrome 客户端上暴露到同一个 `useWallets()` 列表中。iOS Phantom、Solflare 和 Backpack 条目通过 iOS 浏览器上的钱包专用 universal link 暴露。`refreshWallets()` 只更新已发现钱包列表，`selectWallet()` 只配置活跃钱包。即使扩展在页面刷新后暴露之前授权的账户，`connected` 也会在 `connect()` 成功前保持 false。`connect()` 成功时还会通过各钱包自身的 `standard:disconnect` 能力断开所有其他已发现的钱包，使同一时间只有一个钱包对应用保持授权。

尚未实现桌面原生应用钱包 adapter。桌面原生支持需要钱包专用 protocol link 或未来的原生 Wallet Standard 注册。

没有插件上下文时，composable 会返回惰性的 SSR 安全状态。真实 RPC 和钱包操作仍然需要插件提供的客户端上下文。

## 消息签名

```ts
import { useSignMessage } from "@vue-solana/vue/useSignMessage";
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage } = useWallet();
const { signature, status, error, execute } = useSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Sign in to example.com"));
}
```

消息签名用于钱包所有权或认证 challenge。它不是交易签名，也不授权链上状态变更。不暴露消息签名的钱包会让 `canSignMessage` 为 false，`execute()` 会以不支持钱包错误拒绝。

## Sign In With Solana

```ts
import { useSignIn } from "@vue-solana/vue/useSignIn";

const { signInResult, status, loading, error, signIn } = useSignIn();

async function handleSignIn() {
  const { account, signedMessage, signature } = await signIn({
    statement: "Sign in to My App",
    // 在服务端生成 nonce，并在服务端验证。
    nonce: await fetchNonceFromBackend(),
  });

  // 将 { account.address, signature, signedMessage } 发送到后端，
  // 在创建会话前完成验证。
}
```

钱包必须支持 SIWS 功能（否则 `canSignIn` 为 false，且 `signIn()` 会以 `WALLET_FEATURE_UNSUPPORTED` 错误拒绝）。没有已选账户的钱包会先连接。

### 在服务端验证签名

钱包返回的是对 `signedMessage`（用户同意的 SIWS 消息）的签名。若不经验证就信任该结果，恶意客户端便可伪造身份，因此在签发会话前必须在服务端验证：

1. **检查消息**：解码 `signedMessage`，确认域名与你的 origin 一致、`uri` 属于你、`nonce` 与服务端为本次会话签发的一致，且 statement/resources 与预期相符。
2. **验证签名**：该签名是 SIWS 消息字节的 Ed25519 签名。使用 `tweetnacl`（`nacl.sign.detached.verify(signedMessage, signature, account.publicKey)`）或任何 Ed25519 库，对照登录结果中账户的 `publicKey` 进行验证。
3. **绑定会话**：只有在消息检查与签名验证都通过后才应创建会话——以 `account.address` 为键。

服务端必须从其签发的 nonce 重新推导预期消息（或验证收到消息的每个字段），以拒绝过期或重放的 nonce。

在 `signMessage()` 或 `signIn()` 完成之前，当 Ed25519（WebCrypto）可用时，适配器还会用账户的 `publicKey` 校验返回的签名，不匹配时以 `INVALID_SIGNATURE` 拒绝。这是针对行为异常钱包的尽力客户端防护，在 Ed25519 不可用时会跳过，因此真正完成用户身份验证的是上面的服务端校验。

## 数据获取 Composables

`useRequest`、`useSubscription` 和 `useTrackedData` 是构建在 Kit 响应式 store 原语之上的 SWR 风格数据层：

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

// data.value 是 SolanaRpcResponse 封套：data.value.value 和
// data.value.context.slot。
```

- `useRequest` 在 ref/computed 源身份变化时重新触发；传入 `null` 会禁用它（状态 `disabled`）。
- `useSubscription` 在重连期间保留过期值；`reconnect()` 重新打开流。
- `useTrackedData` 对请求和订阅做 slot 去重，乱序到达也不会使值回退。

`rpcValueMapper` 和 `rpcSubscriptionValueMapper` 回调接收**解包后**的响应值（余额是 `value.lamports`），而返回的 `data` ref 保留完整的 `SolanaRpcResponse` 封套，因此可以读取 `data.value?.context.slot`。

### 使用 `useRequest` 的单次请求

`useRequest` 是通用的 SWR 请求。它接受请求函数、Kit 请求对象（任何带 `send()` 的对象）、两者的 `ref`/`computed`，或用于禁用的 `null`：

```ts
import { computed } from "vue";
import { useRequest } from "@vue-solana/vue/useRequest";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpc } = useSolanaClient();
const someAddress = ref("...");

const { data, error, status, refresh } = useRequest(
  computed(() => (someAddress.value ? rpc.getBalance(someAddress.value) : null)),
  {
    // 可选的按次取消，与内部 signal 组合。
    getAbortSignal: () => AbortSignal.timeout(5_000),
  },
);

// data.value 是原始响应值；status 是
// "fetching" | "success" | "error" | "disabled"。
```

重新验证运行期间，先前的 `data` 和 `error` 保持填充，UI 继续渲染。`refresh()` 手动重新触发并解析出本次结果。

### 使用 `useSubscription` 的流订阅

`useSubscription` 消费任何 Kit 响应式流源（基于 `reactiveStore()` 的鸭子类型），在组件卸载时拆除连接，并支持带 stale-while-revalidate 的手动重连：

```ts
import { useSubscription } from "@vue-solana/vue/useSubscription";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpcSubscriptions } = useSolanaClient().client;

const { data, error, status, reconnect } = useSubscription(
  computed(() => (someAddress.value ? rpcSubscriptions.slotNotifications() : null)),
  { onError: (cause) => console.error(cause) },
);

// 状态为 "loading" | "loaded" | "error" | "disabled"。
// reconnect() 在 data 保留最后已知值的同时重新打开流。
```

错误会保留最后已知的 `data`；`null` 源禁用订阅并清除状态。

### 跨挂载的缓存键

跨挂载缓存键使用 `@vue-solana/vue/swr` 中的 SWR 适配器：

```ts
import {
  useRequestSwr,
  useSubscriptionSwr,
  useTrackedDataSwr,
  clearSwrCache,
} from "@vue-solana/vue/swr";

const balance = useRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

以相同键挂载的组件在自身请求重新验证期间，会立即从最后已知值播种。没有 `useAction` 适配器——action 是变更，不是可缓存的读取；请使用你数据层的变更 API（或 `useAction` 本身）。

缓存行为细节：

- 键按适配器命名空间隔离（`request:`、`subscription:`、`tracked:`），因此同一键可安全地跨适配器使用。
- `null`/`undefined` 源会禁用 composable 并**清除**该键的缓存条目——即使组件以已禁用的源挂载也是如此。
- `useTrackedDataSwr` 缓存完整的 `SolanaRpcResponse` 封套，因此重挂载的组件同时恢复值和 slot context。
- 缓存是模块级 `Map`。在服务器端，按请求为键命名空间化，或在请求之间调用 `clearSwrCache()` 以避免跨请求泄漏。
- `deleteSwrKey(key)` 按**完整**缓存键（含适配器前缀）移除单个条目（`deleteSwrKey("request:balance")`，而非 `"balance"`）。只让一个过期值消失时使用它；`clearSwrCache()` 仍然清空全部。
- 缓存最多保留 1024 个条目，并优先移除最早的写入。重写已有键（重挂载或重新校验的结果）会刷新其位置，因此活跃使用的键不会被移除，而闲置的键会。

针对 devnet 的全部五个 composable 的可运行演示（包括 SWR 重挂载行为），请参阅 [Vue Vite 示例](/zh/examples/vue-vite)中的 Live Data Panels。

## 交易状态

```ts
import { useSignAndSendTransaction } from "@vue-solana/vue/useSignAndSendTransaction";

const { signature, confirmation, status, loading, error, execute } = useSignAndSendTransaction();

await execute(transaction, {
  confirm: true,
  confirmation: { commitment: "confirmed" },
  skipPreflight: false,
});
```

当前钱包必须已连接，并且支持 `signAndSendTransaction` 或 `signTransaction`。Android Mobile Wallet Adapter 钱包在可用时优先使用 `signTransaction` 加应用侧 RPC 提交。这避免了钱包发送成功但浏览器页面没有收到钱包 adapter 返回签名的移动端 handoff 边缘情况。

没有 `confirm: true` 时，`execute()` 会在提交后返回，并把 `status` 设置为 `sent`。启用确认后，状态会经过 `sending`、`confirming`，然后变为 `processed`、`confirmed` 或 `finalized`，以匹配请求的 commitment。如果确认超时或失败，已提交的 `signature` 仍然可用，因此应用可以链接到 explorer。

如果钱包 adapter 从不返回结果，`useSignAndSendTransaction()` 也会清除 `loading`。这种 stale 情况下会设置 `error`，链上状态可能未知，因此重试前请检查连接的钱包或 explorer。

### 钱包请求的输入与返回值

钱包签名流程接受符合 Solana 交易 schema 的原始 `Uint8Array` wire bytes 作为交易输入。请用 `@vue-solana/vue/kit` 中的辅助函数构建它们（或从 base64/base58 RPC 响应中解码）；这里不接受 base64 字符串、交易对象和指令列表。

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` 接受要签名的原始消息 bytes。每个钱包发送请求也都接受 Kit 的 `SendTransactionOptions`：

| Option                | Description                                                                 |
| --------------------- | --------------------------------------------------------------------------- |
| `skipPreflight`       | 发送前跳过 preflight 模拟。                                                 |
| `maxRetries`          | RPC 节点重试次数（`bigint`）。                                              |
| `minContextSlot`      | 交易中任何 blockhash 或 nonce 已知存在的最早 slot；在此之前发送可能被拒绝。 |
| `preflightCommitment` | 用于 preflight 模拟的 commitment。                                          |

返回值形式：

- `useSignMessage().execute(bytes)` resolve 为 `{ signedMessage, signature }`，两者都是 `Uint8Array`。
- `useSignTransactions().execute(transactions)` resolve 为已签名的 `Uint8Array[]`（也以 `signedTransactions` 暴露）；单个交易请传入单元素数组。
- `useSignAndSendTransaction().execute(transaction)` resolve 为已提交的 `signature` 字符串；使用 `confirm: true` 时还会填充 `confirmation`。
- `useSignAndSendTransactions().execute(transactions)` resolve 为签名的 `string[]`（也以 `signatures` 暴露）。

钱包可能在签名前修改消息或交易——例如添加自己的指令或更改 fee payer——Wallet Standard 明确允许这样做。请重新读取返回的 `signedMessage` 或已签名交易 bytes，而不要假设它们与你的输入逐字节一致。

### 客户端发送交易

`useSendTransaction()` 和 `useSendTransactions()` 使用客户端的 transaction-sending capability，而不是已连接的钱包。`createSolanaClient()` 和 `createSolanaPlugin()` 默认安装官方 `solanaRpc()` 和 `rpcAirdrop()` stack，`solanaRpc()` 会自行安装 transaction planner 以及 plan-signing 和 plan-sending executor，因此这些 composable 不需要 custom fallback，也不需要再次手动安装 plugin。

executor 会获取新的 blockhash，估计或保留 resource limit，除非另有配置否则执行 preflight simulation，使用客户端 signer 签名，通过 RPC 提交并等待 `confirmed` commitment。只有 send-and-confirm 操作完成后，`status` 才会从 `sending` 变为 `sent`。单笔结果在 `data.context.signature` 提供已提交的签名，batch 结果包含 plan result tree。没有钱包弹窗，因此只应在客户端拥有适当 signer 的可信上下文中使用此流程。

在 direct Vue/core client 中使用 `payer` 或 `payerSecretKey` 配置 `payer`。没有 payer 的 client 无法 plan 或 send。生产环境的有资金 key 应保留在 server 或 relayer 中。永远不要把 raw secret 或 `payerSecretKey` 放入 Nuxt public runtime config，也不要把有资金的 keypair 发送到 end-user browser。

钱包 composable 是分开的：`useSignAndSendTransaction()` 默认在 RPC submission 后返回，或在传入 `confirm: true` 时等待所选 commitment。客户端发送交易始终使用官方 executor 的 `confirmed` send-and-confirm 行为。

## 模拟交易

`useSimulateTransaction()` 在不提交交易、也不要求 `payer` 的情况下预览原始 wire 交易字节。它会调用 core 的 `simulateTransaction()` 辅助函数，并将规范化的 `err`、日志、手续费、lamport 与 token 余额变化、loaded addresses 和 return data 作为 `data` 暴露。非 null 的 `err` 是以数据形式返回的模拟失败；只有无效输入、缺少 RPC 方法或传输失败才会 reject。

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

`status` 会依次经过 `idle`、`simulating`、`simulated` 和 `error`；发起新的预览会中止上一次预览。在 Nuxt 中，自动导入的别名是 `useSolanaSimulateTransaction()`。

## 费用与计算预算策略

`useComputeBudget(messageSource, policySource?, options?)` 针对响应式 Kit 交易消息解析本地费用策略。模拟结果通过 `options.simulationResult` 传入；未提供时，客户端会使用 `rpc.simulateTransaction` 估算 Kit 资源限制。它不会对消息签名或发送。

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

`status` 会依次经过 `idle`、`computing`、`computed` 和 `error`。消息、策略或模拟的响应式变化会取代进行中的工作，作用域销毁会中止活跃的估算。`budget` 包含 `computeUnitLimit`、`computeUnitPriceMicroLamports`、`priorityFeeLamports`、`baseFeeLamports`、`estimatedFeeLamports`、`capped` 和 `cappedBy`。所有值都是本地估算，不是网络保证。`useFeePolicy()` 是别名，Nuxt 中自动导入的别名是 `useSolanaComputeBudget()`。

## 发送策略

`useSendPolicy(messageSource, policySource?, options?)` 在不签名、不发送、不重发、也不轮询确认的情况下解析建议性的发送决策。它应用本地费用策略（或通过 `fee: null` 跳过），根据传入的 `currentBlockHeight` 对 blockhash 新鲜度分类，并报告确认意图。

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

`status` 会经过 `idle`、`resolving`、`resolved` 和 `error`。`lifetime.status` 为 `fresh`、`stale` 或 `unknown`；没有 `currentBlockHeight` 时为 `unknown`。`notes` 解释默认值和注意事项，包括 Kit 的 executor 可能在提交期间替换 blockhash，以及 `confirmation` 只是给 `useTransactionConfirmation()` 的指导。在 Nuxt 中自动导入别名是 `useSolanaSendPolicy()`。

## 交易历史

`useTransactionHistory(addressSource, options?)` 在不获取交易正文的情况下列出响应式地址的签名元数据。它暴露 `data`、便捷别名 `items` 和 `hasMore`，以及 `status`、`loading`、`loadingMore`、`error`、`refresh()`、`loadMore()` 和 `reset()`。`refresh()` 替换第一页并中止进行中的请求；`loadMore()` 使用 `nextBefore` 追加下一页更早的记录。无需连接钱包或 `payer`。

```vue
<script setup lang="ts">
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";

const { data, items, hasMore, loading, loadingMore, error, refresh, loadMore } =
  useTransactionHistory(walletAddress);
</script>
```

`status` 会依次经过 `idle`、`loading`、`loaded`、`error`。地址来源或实际生效的 `limit`、`commitment`、`until` 变化会重新加载第一页；作用域销毁时会中止进行中的请求。在 Nuxt 中，自动导入的别名是 `useSolanaTransactionHistory()`。

## 批量交易

```ts
import { useSignTransactions } from "@vue-solana/vue/useSignTransactions";
import { useSignAndSendTransactions } from "@vue-solana/vue/useSignAndSendTransactions";

const { signedTransactions, execute: signMany } = useSignTransactions();
const { signatures, execute: signAndSendMany } = useSignAndSendTransactions();

// 一次钱包请求处理 N 笔交易。
const signed = await signMany([transactionA, transactionB]);

// 一次钱包请求处理 N 个签名。
const sent = await signAndSendMany([transactionA, transactionB], { minContextSlot });
```

两者都优先使用钱包的批量能力。`useSignTransactions` 回退到旧版批量 `signAllTransactions` 功能；`useSignAndSendTransactions` 回退为按顺序发送单一请求。批量签名是全有或全无（一次拒绝则全部不签名），但“签名并发送”的回退路径可能让前面的交易已经提交。发生这种情况时会以 `PartialSignAndSendError` 拒绝，其 `signatures` 列出已发送的交易，因此重试时可以跳过它们：

```ts
import { PartialSignAndSendError } from "@vue-solana/vue/useSignAndSendTransactions";

try {
  await signAndSendMany([transactionA, transactionB]);
} catch (error) {
  if (error instanceof PartialSignAndSendError) {
    // error.signatures：已经落地的交易——只重发其余的。
  }
}
```

## 已选钱包账户

对于带持久化和过滤的应用级已选账户状态，在根部附近挂载一次 provider，然后随处读取：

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

选择默认以 `${walletName}:${accountAddress}` 形式持久化在 `localStorage` 中（传入 `stateSync` 可自定义，传入 `null` 可禁用），当钱包与账户可用时会在下次访问时恢复。`filterWallet` 限制提供哪些钱包账户。在 Nuxt 中，模块的 runtime 插件会自动安装此 context。

## 钱包账户签名器

将钱包账户暴露为 Kit 的 signer 接口，这样你就可以在 Kit 期望 signer 的任何地方直接传入它，而无需手写钱包包装器。这三个 composable 接受 `useWallets()` / `useSelectedWalletAccount()` 返回的账户对象或其地址，也可以放在 ref 或 getter 中，因此在 `setup()` 中创建的单个 signer 可以跟随当前选中的账户：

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

- `useWalletAccountMessageSigner(account)` 返回 Kit 的 `MessageModifyingSigner`（`modifyAndSignMessages`）。之所以采用 modifying 接口，是因为钱包可能在签名前重写消息（例如添加自己的认证封装）。
- `useWalletAccountTransactionSigner(account, chain)` 返回 Kit 的 `TransactionModifyingSigner`（`modifyAndSignTransactions`），适用于由应用通过自己的 RPC 提交已签名字节的场景。它每次请求签名一个线事务，并保留调用方附加的生命周期约束；如果钱包重写了消息字节，则从已签名消息中重新派生新的约束。
- `useWalletAccountTransactionSendingSigner(account, chain)` 返回 Kit 的 `TransactionSendingSigner`（`signAndSendTransactions`），适用于由钱包自行签名并提交交易、signer 解析签名字节的流程。对于单笔交易，它会在可用时优先使用单次 `signAndSendTransaction` 请求；否则使用批量请求，或按顺序退回到每笔交易一次的单独请求。如果回退过程中途失败，会抛出携带已落地签名的 `PartialSignAndSendError`，并且每次发送请求在 120 秒后以 `TRANSACTION_TIMEOUT` 超时。

账户在调用时解析。签名通过已连接的钱包进行，因此未选择钱包会抛出 `NO_WALLET_SELECTED`，钱包未连接会抛出 `WALLET_NOT_CONNECTED`，连接的账户不同则会抛出 `INVALID_INPUT`。空 ref（尚未选择）也会让 `address` 和签名抛出 `INVALID_INPUT`。消息与交易 modifying signer 会以 `WALLET_FEATURE_UNSUPPORTED` 拒绝批量请求，而不是为每一项逐个弹出钱包提示。

`chain` 必须是 Solana 链标识符（`solana:mainnet`、`solana:devnet` 等）。它在创建时校验，不会随请求转发，因为适配钱包时适配器已经选择了链。当账户以声明了 `chains` 的对象形式传入时，signer 还会拒绝该账户不支持的链。

## 多签名者消息签名

`useSignTransactionMessageWithSigners()` 使用来自多个来源的签名者对 Kit `TransactionMessage` 签名，并且绝不提交交易。在 Nuxt 中它以 `useSolanaSignTransactionMessageWithSigners()` 自动导入。

```ts
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { address, createNoopSigner } from "@vue-solana/vue/kit";

const { signedTransaction, status, loading, error, sign, reset } =
  useSignTransactionMessageWithSigners();

const coSigner = createNoopSigner(address("Vote111111111111111111111111111111111111111"));

// `message` is a Kit TransactionMessage; coSigner's signature slot stays null.
const partiallySigned = await sign(message, [coSigner]);
```

- `sign(message, extraSigners?, options?)` 解析为签名后的 Kit `Transaction` 并保存在 `signedTransaction` 中。`status` 为 `"idle"`、`"signing"`、`"signed"` 或 `"error"`，`loading` 是计算得到的布尔值。再次调用 `sign()` 会中止之前的 `AbortSignal` 并忽略其状态更新；`reset()` 中止进行中的签名并重置 `signedTransaction`、`status` 和 `error`，而作用域销毁会中止进行中的签名并清空 `signedTransaction`，且不写入 `status` 或 `error`。你也可以传入 `options.abortSignal` 来取消单次调用。
- 对于每个必需的签名地址，优先级依次为：已附加到该账户元数据或手续费支付者的签名者、`extraSigners`、已连接钱包（由 `resolveWalletTransactionSigner()` 桥接为 `TransactionModifyingSigner`）、`client.payer` / `client.identity`。签名分两个阶段执行，因此钱包或修改型签名者的改写绝不会让共同签名者的签名失效：先运行非钱包的修改型签名者，然后钱包桥接最后运行（仅当其地址仍是必需签名者时），把 `messageBytes` 的改写与其签名成对保留，最后部分签名者针对最终消息 bytes 并发运行。仅用于发送的签名者（只有 `signAndSendTransactions`）会被过滤且从不调用；已选择但未连接或不能 `signTransaction()` 的钱包绝不会被预先调用，只会在未覆盖的必需签名需要它时才被咨询。池中的签名者通过 `addSignersToTransactionMessage()` 附加；如果没有手续费支付者，则使用第一个客户端签名者、钱包签名者或 `pool` 条目。
- `/kit` 中的 `createNoopSigner(address)` 是外部共同签名者的占位符：它的槽位保持为 `null`，因此部分签名可以成功，交易仍能用 `getTransactionEncoder()` 编码。非占位符的部分签名者必须为自己的地址返回非全零的 64 字节签名；字典中多余的键会被剔除，`signatures` 会按消息顺序仅包含最终的必需签名者地址，因此编码和解码绝不会让槽位错位。非占位符槽位若仍未签名或全零，会以 `INVALID_INPUT` 失败。这个组合式函数从不调用 `client.rpc.sendTransaction` 或 `wallet.signAndSendTransaction`；请合并外部签名、检查 `assertIsFullySignedTransaction()`，然后显式地自行提交。
- 被取消的调用——无论是被新的 `sign()` 取代、`reset()`、作用域销毁还是 `options.abortSignal` 触发——都不会写入 `error` 或 `"error"` 状态，而是以中止原因（`signal.reason`，默认为 `AbortError`）拒绝，即使钱包弹窗稍后才有结果也一样。错误码：消息格式错误、`extraSigners` 无效、既无手续费支付者也无可回退签名者、账户切换、部分签名者未返回自身签名、修改型签名者结果无效、选择了无关钱包时存在未覆盖的必需地址，或非钱包签名者出现意外失败时抛出 `INVALID_INPUT`（`USER_REJECTED` 错误仍映射为 `USER_REJECTED`）；当 `wallet` 为 `null` 且仍有必需签名未覆盖时为 `NO_WALLET_SELECTED`（因此 `extraSigners` 或 `client.payer` / `client.identity` 单独也能签名）；未覆盖的必需签名需要所选钱包，而它未连接或无法 `signTransaction()` 时为 `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`；来自钱包桥接的错误为 `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE`。

在 Vue 之外，`@vue-solana/core/wallet`（也在 `@vue-solana/core` 中）的 `resolveWalletTransactionSigner(wallet)` 会把已连接的 `SolanaWallet` 包装成基于 `wallet.signTransaction()`、服务于 `wallet.publicKey` 的 Kit `TransactionModifyingSigner`（`modifyAndSignTransactions`），并把钱包对 `messageBytes` 的改写与其签名一起保留。

## 客户端能力与规划

```ts
import { usePayer, useIdentity } from "@vue-solana/vue/usePayer";
import { usePlanTransaction } from "@vue-solana/vue/usePlanTransaction";

// 来自 Kit 客户端的响应式签名者（需要 signer 插件）。
const payer = usePayer();
const identity = useIdentity();

// 从指令规划交易消息，而不发送。
const { transactionMessage, execute } = usePlanTransaction();
const message = await execute(instructions);
```

`useClientCapability("payer")` 会断言某项能力已安装在客户端上，缺失时在 setup 阶段抛出描述性错误（指出钩子名称及安装方式）。该错误是 `MissingClientCapabilityError`——`code` 为 `MISSING_CLIENT_CAPABILITY` 的 `SolanaError` 子类——因此 `isSolanaError()` 可以像其他包错误一样收窄它。默认 Vue client 已从 `solanaRpc()` 获得 planner 以及 plan-signing 和 plan-sending executor；手动构建的客户端（例如只用 `createClient()` 加 `rpcTransactionPlanner()`）必须自行安装 `rpcTransactionPlanSendingExecutor()` 和 signer 插件。能力在 setup 之后消失时，`usePlanTransaction()` / `useSendTransaction()` 也会返回同样的代码。

## 确认现有签名

当应用已有已提交签名，并希望独立于签名和发送流程等待特定 commitment 时，请使用 `useTransactionConfirmation()`：

```ts
import { useTransactionConfirmation } from "@vue-solana/vue/useTransactionConfirmation";

const { signature, confirmation, status, loading, error, confirm, reset } =
  useTransactionConfirmation({ commitment: "confirmed", timeoutMs: 60_000 });

await confirm("PASTE_SUBMITTED_SIGNATURE", { commitment: "finalized" });
```

当确认超时或 RPC 调用失败时，该 composable 会保留已提交的 `signature`，因此应用仍然可以展示 explorer 链接，同时向用户展示 `error`。选项会透传给 `confirmTransactionSignature()`：`commitment`、`minContextSlot`、`timeoutMs`、`pollIntervalMs`、`abortSignal` 和 `searchTransactionHistory`。`commitment` 是要等待的目标确认级别；`minContextSlot` 会透传给 `getSignatureStatuses` 读取。失败的交易展示 `TRANSACTION_FAILED`，从未出现的签名展示 `TRANSACTION_NOT_FOUND`，耗尽的等待展示 `TRANSACTION_TIMEOUT`。由于该 composable 的 `error` ref 始终是 `SolanaError`，中止确认会把中止原因归一化为 `RPC_FAILURE`，原始原因保留在 `error.cause`；需要原始中止原因时请直接调用 `confirmTransactionSignature()`。

## 跟踪签名状态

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

`useSignatureStatus()` 会把可选的读取选项 `commitment` 和 `minContextSlot` 转发给 `getSignatureStatuses()`。省略时使用客户端已配置/默认的 RPC commitment。若需要单独的“等待确认完成”流程（以及把 `commitment` 作为目标级别），请使用 `useTransactionConfirmation()`。

轮询使用链式 `setTimeout` 调用 `getSignatureStatuses()`，因此慢速 RPC 只会延迟下一次 tick，而不会与自身重叠。调用 `stopPolling()` 会清除当前计时器并阻止后续自动 tick——直到被观察的签名发生变化，此时会为新签名重新启动轮询。无效签名会清除过期 `status`、设置 `error`，且不调用 RPC 或启动轮询。小于或等于 `0` 的无效 `pollIntervalMs` 会设置代码为 `INVALID_INPUT` 的 `SolanaError`（与 core 用于格式错误选项的代码相同），且不启动轮询。

## 示例应用

完整可运行的 Vue 和 Vite 流程，请参阅 [Vue Vite 示例](/zh/examples/vue-vite)。
