---
title: "钱包"
description: 发现钱包、选择活跃钱包、连接、断开连接并检查能力。
ogSection: 指南
surroundOrder: 8
---

Vue Solana 通过同一个钱包流程暴露浏览器扩展钱包、Android Mobile Wallet Adapter 钱包，以及受支持的 iOS 浏览器钱包链接。

使用 `useWallets()` 发现并选择钱包。使用 `useWallet()` 连接、断开连接、读取活跃公钥，并检查钱包能力。

当前钱包支持基于以下库：

- 浏览器扩展钱包：`@wallet-standard/app`、`@wallet-standard/base`、`@wallet-standard/features` 和 `@solana/wallet-standard-features`。
- Android 移动端原生钱包：`@solana-mobile/wallet-standard-mobile`，它会在受支持的 Android Chrome 移动网页和 PWA 运行时中，将 Solana Mobile Wallet Adapter 注册为 Wallet Standard 钱包。
- iOS 浏览器钱包：Phantom、Solflare 和 Backpack 的钱包专属 universal links。
- Solana 基础类型和交易辅助函数：`@solana/kit` 的类型和消息构建器，全部通过 `@vue-solana/vue/kit`、`@vue-solana/nuxt/kit` 和 `@vue-solana/core/kit` 重新导出。

## 钱包来源

当前钱包来源包括：

- 通过 Solana Wallet Standard 暴露的浏览器扩展钱包。
- 在受支持的 Android Chrome 客户端上，通过 Wallet Standard 注册的 Android Mobile Wallet Adapter。
- 面向 Phantom、Solflare 和 Backpack 等受支持钱包的 iOS 浏览器钱包链接。

所有来源都会出现在同一个发现到的钱包列表中。除非需要平台特定的 UI 文案，否则应用不应为浏览器、Android 和 iOS 钱包构建分离的公开流程。

## 支持矩阵

| 钱包路径               | 状态                                 | 呈现方式                                                | 说明                                                      |
| ---------------------- | ------------------------------------ | ------------------------------------------------------- | --------------------------------------------------------- |
| 浏览器扩展钱包         | 已支持                               | `platform: "browser"`, `source: "wallet-standard"`      | 使用 Solana Wallet Standard 注册。                        |
| Android 原生移动端钱包 | 在 Android Chrome 和 Chrome PWA 支持 | `platform: "mobile"`, `source: "mobile-wallet-adapter"` | 通过 `@solana-mobile/wallet-standard-mobile` 注册。       |
| iOS 浏览器钱包         | 支持已配置的钱包链接                 | `platform: "mobile"`, `source: "deep-link"`             | Phantom、Solflare 和 Backpack 通过 universal links 暴露。 |
| 手动/自定义钱包对象    | 已支持                               | 应用提供的钱包                                          | 必须实现 `SolanaWallet` 接口。                            |
| 桌面原生应用钱包       | 尚未支持                             | 默认不暴露                                              | 预留的 `protocol-link` 元数据可用于未来适配器。           |

今天可用的功能：

- 在一个 `wallets` 列表中发现所有受支持来源的钱包。
- 选择一个活跃钱包，而不立即连接它。
- 持久化已选择的钱包身份元数据，用于可选的重新连接流程。
- 当所选钱包支持相关能力时，连接、断开连接、签署消息、签署交易，以及签署并发送交易。
- 当一个钱包连接后，断开所有其他已发现的钱包，使同一时间只有一个钱包保持授权。
- 基于 `canSignMessage`、`canSignTransaction`、`canSignAllTransactions` 和 `canSignAndSendTransaction` 渲染不支持能力的 UI。

尚未包含的内容：

- 内置钱包弹窗或 UI 包。
- 桌面原生 protocol-link 适配器。
- 服务端钱包提示。
- 私钥或助记词处理。

## Vue 钱包流程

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

选择钱包不会连接它。钱包会保持断开状态，直到 `connect()` 成功 resolve。

连接钱包时也会断开所有其他已发现的钱包。同一时间只有一个钱包对应用保持授权，这一点很重要：之前授权的扩展仍可能继续响应签名请求，这正是错误钱包弹出 `signMessage` 确认的常见原因。

## Nuxt 钱包流程

Nuxt 通过 `useSolanaWallets()` 和 `useSolanaWallet()` 自动导入同一个钱包流程。

```vue
<script setup lang="ts">
const { wallets, selectedWallet, selectWallet, refreshWallets } = useSolanaWallets();
const { publicKey, connected, connect, disconnect } = useSolanaWallet();
</script>
```

请从客户端的用户操作触发钱包工作。钱包提示不应在 SSR 期间运行。

## 能力检查

钱包可能支持不同功能。渲染操作前请检查能力。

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

对于框架无关代码，请使用来自 `@vue-solana/core/wallet` 的钱包断言。

```ts
import { assertWalletCanSign, assertWalletConnected } from "@vue-solana/core/wallet";

assertWalletConnected(wallet);
console.log(wallet.publicKey);

assertWalletCanSign(wallet);
const signed = await wallet.signTransaction(transaction);
```

iOS deep-link 钱包（Phantom、Solflare 和 Backpack universal links）不暴露 `signMessage`。对于这些钱包，`canSignMessage` 为 `false`；请显示不可用或禁用状态并附简短说明，而不要显示通用的签名消息按钮。

## 自动连接

`autoConnect` 只会重新连接用户此前选择过、并且在客户端再次被发现的钱包身份。

用户保持连接状态的钱包，即使关闭了 `autoConnect`，在页面刷新后也会被恢复。恢复是一次静默连接（`connect({ silent: true })`）：遵循 Wallet Standard `silent` 标志的钱包只会返回它已经授予的授权，不会弹出提示，也不会启动钱包应用。`silent` 只是提示而非保证，忽略它的钱包可能会在页面加载时显示连接提示。如果钱包不再授权该站点，它会保持未连接状态。显式调用 `disconnect()` 会清除该会话。

Vue Solana 只会在 `localStorage["vue-solana:selected-wallet"]` 下存储钱包身份元数据：`name`、可用时的 `platform`/`source`，以及钱包保持连接期间的 `connected: true`。它永远不会存储私钥、会话数据或交易数据。

当用户明确清除钱包选择时，调用 `selectWallet(null)`。只有当你的应用拥有自定义钱包对象时，才应从 `useWallet()` 调用 `setWallet(customWallet)`；普通应用 UI 应从 `useWallets()` 选择钱包。

如果本地存储不可用，钱包选择仍可在当前页面会话中工作，但持久化恢复可能会失败，并产生标准化的 `STORAGE_FAILURE` 错误。

### 钱包发现延迟后重试

浏览器扩展会在不同时间注入其 Wallet Standard 提供方，而被锁定的钱包即使在被发现后也可能拒绝静默恢复。Vue Solana 在应用启动时只尝试一次自动连接；如果这次尝试发生在扩展响应之前，它就会被耗尽，钱包会一直保持未连接，直到有操作重试。

`useWallet()` 为此提供了 `retryAutoConnect()`。它只会重试启动尝试本应恢复的会话：用户保持连接的钱包，或在启用 `autoConnect` 时此前选择过的钱包。它始终使用 `connect({ silent: true })` 语义，因此不会额外弹出提示。

```vue
<script setup lang="ts">
import { watch } from "vue";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets } = useWallets();
const { retryAutoConnect } = useWallet();

// 浏览器扩展完成注入后，列表会增长。
watch(wallets, () => {
  void retryAutoConnect();
});
</script>
```

Nuxt 通过 `useSolanaWallet()` 提供相同的操作。重复调用是安全的：并发调用共享一次尝试，在没有可恢复内容时解析为 `false`。一旦用户断开连接、静默恢复被以 `USER_REJECTED` 拒绝，或钱包报告没有先前的授权，它会在本页面会话的剩余时间内停止；再次选择钱包会重新启用它。它永远不会 reject，也不会向共享的 `error` ref 写入标准化错误，因此可以安全地放在 watcher、定时器和重试循环中。

### iOS 返回标签页与静默恢复

对于 iOS 深度链接钱包，`connect({ silent: true })` 只用于恢复：它会消费当前 URL 中已有的回调参数，然后报告共享存储中已保存的会话。它绝不会启动钱包链接。如果没有回调也没有已保存的会话，它会以钱包仍未连接的状态解析；要开始新的钱包授权，应使用不带 `silent` 调用 `connect()` 的可见操作。

Vue 插件会在引导阶段消费回调参数，并在会话保存后重建钱包发现，因此返回标签页会显示恢复后的账户。当钱包在另一个标签页中响应时，该标签页保存会话，发起链接的标签页通过 `storage` 事件（core 中的 `waitForIosWalletSession()`）完成等待；它自己的 URL 中没有回调参数。如果应用通过 `iosWallet: { autoHandleCallback: false }` 自行处理回调，请尽早消费它，然后调用 `refreshWallets()` 以显示恢复后的账户。显式 `disconnect()`，或以 `USER_REJECTED` 拒绝的静默恢复，会抑制后续的静默恢复，直到再次选择钱包。

## 用于认证的消息签名

消息签名用于证明链下认证的钱包控制权。它不会授权链上交易。请使用清晰的挑战文本，并在后端验证它。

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

保持 nonce 一次性且短期有效。不要将原始钱包或 RPC 错误消息作为面向用户的认证错误。

## 移动端钱包

在受支持的 Android Chrome 客户端上，Vue 插件和 Nuxt 模块默认启用 Android Mobile Wallet Adapter 注册。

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

传入 `mobileWallet: false` 可禁用 Android Mobile Wallet Adapter 注册。

iOS 钱包链接在 iOS 浏览器上默认启用。传入 `iosWallet` 选项可自定义应用身份、重定向 URL、chains、cluster 或存储。传入 `iosWallet: false` 可禁用 iOS 钱包链接发现。

待处理的 deep link 请求及其后的钱包会话会以 `vue-solana:ios-wallet:*` 写入 `localStorage`，因为 iOS 可能把钱包响应投递到与打开链接不同的标签页或浏览上下文，而 `sessionStorage` 是按标签页隔离的。会话包含临时 dapp 加密密钥对和钱包签发的会话 token，绝不包含私钥。其他标签页通过 `storage` 事件感知写入并重新发现钱包，因此在返回的标签页中完成的连接也会出现在打开链接的标签页中。传入 `storage: "session"` 可改为把这些状态放在 `sessionStorage` 中；此时回调必须落在同一个标签页。如果回调落在另一个标签页且钱包拒绝或取消，发起连接的标签页会以同一个 `SolanaError` 拒绝；如果始终没有回调到达，则会在十分钟后以 `REDIRECT_TIMEOUT` 拒绝。对同一个钱包发起第二次连接会替换较早的请求，并让较早那次连接以 `WALLET_FAILURE` 失败。待处理请求和交接失败记录会在十分钟后过期，并在写入时和下次启动时清理。

Android 注意事项：

- Android MWA 注册仅在客户端运行，并且在 SSR 期间为空操作。
- 预计只在以安全上下文（HTTPS）提供且支持 mobile wallet adapter bridge 的 Android 浏览器中工作。
- 钱包切换可能会离开浏览器并返回应用；请保留 UI 状态，让用户在重定向后能看到已提交的签名。
- Vue Solana 会把 MWA 钱包适配到与扩展钱包相同的 `SolanaWallet` 接口。
- 移动端钱包包会通过默认 wallet-not-found 处理器处理已安装钱包的回退 UI。
- 在 MWA 连接到已安装的钱包应用之前，浏览器可能会显示一次性的 Local Network Access 提示。
- MWA 默认的应用身份名称依次取自 `<meta name="application-name">`、`og:site_name` 和主机名，绝不使用页面标题：钱包会把授权绑定到该身份，因此它在每个页面和语言下都必须保持一致。设置 `mobileWallet.appIdentity` 可显式固定它。
- Android Chrome 上的 Phantom 在每次签名请求时都会拒绝已保存的 MWA 授权，即使刚刚连接也是如此。此时 Vue Solana 会在同一次钱包访问中请求新的授权，因此 Phantom 会在每次消息或交易确认之前先显示“批准此应用”界面。这是预期行为；接受已保存授权的钱包会直接进入确认界面。
- 通过 Android MWA 签名并发送时，由钱包签名，再通过应用自己的 RPC（而不是钱包的）提交交易。Phantom 从不响应 MWA 的签名并发送请求，因此之前不会出现付款确认。`skipPreflight` 等发送选项作用于你的 RPC。
- 对于 Android MWA 交易发送，当钱包支持 `signTransaction` 时，Vue Solana 会请求移动端钱包签署，然后通过应用的 RPC 连接提交已签名交易。这样可以让返回的签名由应用掌控，并避免一种移动端切换边界情况：钱包已成功发送，但浏览器页面没有收到 wallet adapter 响应。

iOS 注意事项：

| 能力                    | 当前行为                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| 发现                    | Phantom、Solflare 和 Backpack 条目可以出现在 iOS 浏览器中。                               |
| 连接                    | 使用钱包专属 universal links 和重定向回调。                                               |
| 会话处理                | 应用应在重定向后先处理回调状态，再假设钱包已连接。                                        |
| 存储                    | 待处理请求和会话默认使用 `localStorage`；`storage: "session"` 改为使用 `sessionStorage`。 |
| 消息签名                | iOS deep-link 钱包不暴露；`canSignMessage` 为 `false`。                                   |
| 交易                    | 能力取决于钱包链接和返回的会话数据。                                                      |
| Desktop Safari 原生应用 | 未实现。                                                                                  |

如果你直接使用 iOS core 辅助函数，请在客户端启动早期调用 `handleSolanaIosWalletCallback()`，以便在应用读取钱包状态前验证并解密重定向数据。

对于自定义回调路由，请使用导出的辅助函数检查 URL，而不要硬编码参数名：

```ts
import {
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
} from "@vue-solana/core/ios-wallet";

const url = new URL(window.location.href);

if (hasIosWalletCallbackParams(url)) {
  // 在消费回调之前，只读取应用需要的参数。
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

`IOS_WALLET_REQUEST_ID_PARAM`（`vue_solana_ios_request_id`）也会被 `hasIosWalletCallbackParams()` 识别，并由处理器清除。它是待处理请求的内部关联 ID，大多数应用应忽略它。

默认情况下，Vue Solana 会在插件 bootstrap 期间处理它。Nuxt 模块以 `order: -10` 注册客户端插件，但 Vue 插件会把 bootstrap 工作安排在 `setTimeout(...)` 中；在那次刷新期间，它会检查 `hasIosWalletCallbackParams()`，懒加载 iOS 回调处理器，并调用 `handleSolanaIosWalletCallback({ clearUrl: true, storage })`。

如果你的应用必须在 Vue Solana 清除回调参数前读取原始参数，请禁用自动处理：

```ts
import { createSolanaPlugin } from "@vue-solana/vue";

createSolanaPlugin({
  cluster: "devnet",
  iosWallet: { autoHandleCallback: false },
});
```

当 `autoHandleCallback: false` 时，Vue Solana 不会检查或清除回调参数，也不会导入回调处理器。普通钱包发现仍会继续运行。应用读取 URL 后，请自行调用 `handleSolanaIosWalletCallback({ clearUrl: true, storage })`（使用与插件配置相同的 `storage` 模式）。在 Nuxt 中，当应用需要完全手动控制插件安装时，也可以设置 `solana.clientPlugin: false`。

## 手动钱包接口

自定义钱包集成可以通过 Vue 插件或 `setWallet()` 直接提供一个 `SolanaWallet` 对象。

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

手动钱包对象永远不应向 Vue Solana 暴露私钥。请将密钥托管保留在钱包提供方内部。

## 直接 Core 辅助函数

只有当你正在构建自己的钱包集成层时，才应使用直接 core 辅助函数。

```ts
import { registerSolanaMobileWallet } from "@vue-solana/core/mobile-wallet";
import { getRegisteredSolanaWallets } from "@vue-solana/core/wallet-standard";

registerSolanaMobileWallet();

const wallets = getRegisteredSolanaWallets();
```

如果你直接使用 iOS core 辅助函数，请在依赖重定向后返回的 iOS 钱包连接之前调用 `handleSolanaIosWalletCallback()`。

## 安全注意事项

- 永远不要向用户请求私钥。
- iOS 钱包的待处理请求和会话包含凭据（临时加密密钥对和钱包签发的会话 token），因此请把 `vue-solana:ios-wallet:*` 存储键视为机密：不要复制到日志、URL 或服务器请求中，并调用 `disconnect()` 清除它们。`storage: "session"` 将其生命周期限制在单个标签页内。
- 将钱包名称、图标和元数据视为不可信显示数据。
- 签署消息或交易前要求明确的用户操作。
- 对不支持的能力显示禁用或解释性 UI，而不是盲目尝试钱包调用。
- 示例和教程默认保持使用 devnet；只有在明确涉及真实资金时才使用 `mainnet`。

官方参考：

- <a href="https://github.com/wallet-standard/wallet-standard" target="_blank" rel="noopener noreferrer">Wallet Standard</a>
- <a href="https://github.com/anza-xyz/wallet-adapter/tree/master/packages/wallets/wallet-standard" target="_blank" rel="noopener noreferrer">Solana Wallet Standard</a>
- [Solana 文档](https://solana.com/docs)

## UI 配方

Vue Solana 提供可复制的 UI 模式文档，而不是组件库。请先参阅[钱包指南](/zh/guides/wallets)和[交易指南](/zh/guides/transactions)。当前配方包括：

- 连接按钮：钱包指南中的连接操作，在选中钱包前、连接中或已连接时禁用。
- 钱包列表：钱包指南中 `useWallets()` 的发现结果。
- 账户芯片：钱包指南中来自 `useWallet()` 的已连接 `publicKey`。
- 交易状态徽章：交易指南中 `useSignAndSendTransaction()` 的 `status`、`signature` 和 `confirmation`。
- 只读活动列表：交易指南中 `useTransactionHistory()` 的 `items`、`hasMore` 和 `loadMore()`。

请将这些片段复制并调整到自己的组件中。如需请求新配方或扩展现有配方，请提交 [UI 配方请求](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)。请先搜索现有 issue；重复出现的请求将作为是否需要单独 UI 计划的判断依据。
