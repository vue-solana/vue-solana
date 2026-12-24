---
title: 故障排查
description: 常见的安装、TypeScript、钱包、RPC 和 Nuxt 问题。
ogSection: 支持
surroundOrder: 4
---

使用本指南诊断 Vue Solana 在 Vue、Nuxt、TypeScript、钱包发现、RPC 调用和交易中的常见问题。先找到与你的应用匹配的错误消息或行为，再按顺序完成检查，之后再考虑提交 issue。

## 无法解析 `@solana/web3-compat`

v2.0.0 从每个 Vue Solana 包中移除了 `@solana/web3-compat`，因此针对该包的缺少声明错误几乎总是意味着你的应用仍在从被删除的旧版表面导入：`@vue-solana/core/web3`、`@vue-solana/vue/web3`、`@vue-solana/nuxt/web3`，或直接依赖 `@solana/web3-compat`。

请把这些导入更新为 Kit 对应的写法——参见 [Kit 迁移指南](/zh/guides/migration)。如果你仍在使用 v1.x 包：v1 包为文档中的 core 导入发布过包内声明 shim，v1 应用只有在直接导入该包时才需要添加自己的 `@solana/web3-compat` shim。升级到 `@vue-solana/*@^2` 后就不再需要任何 shim。

## 使用 `require` 时出现 `ERR_PACKAGE_PATH_NOT_EXPORTED`

v3 仅发布 ESM：`require` 导出条件和顶层 `main` 字段都已移除。因此在 CommonJS 中 `require("@vue-solana/core")` 会以 `No "exports" main defined` 失败，require 子路径会以 `Package subpath './kit' is not defined by "exports"` 失败。

把导入该包的模块改为 ESM。在 `package.json` 中添加 `"type": "module"`，或把文件重命名为 `.mjs`:

```js
import { createSolanaClient } from "@vue-solana/core/kit";
```

Nuxt 和 Vite 应用本身已经打包为 ESM,不受影响。如果无法脱离 CommonJS,请把 `@vue-solana/*` 固定在 `^2`,该版本仍然提供 `.cjs` 构建。

## `Vue Solana plugin is not installed`

这表示客户端代码在没有安装插件的情况下尝试使用 Solana 客户端或钱包操作。当前 composable 在 Nuxt 服务端渲染期间会返回惰性的 SSR 安全状态，但真实 RPC 和钱包操作仍然需要客户端插件上下文。

Vue 中：

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

Nuxt 中，注册模块：

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
});
```

Nuxt 模块让 Vue Solana 插件在浏览器中仅运行于客户端，并为 SSR context 安装独立的服务器插件，因此 `useSolanaRpc()` 会在服务器上渲染配置的 cluster。自动导入的 composable 可以在 SSR 期间调用，但客户端 RPC 和钱包工作应在 hydration 之后或从用户操作中运行。如果页面需要初始 HTML 中包含 Solana 数据，请把 RPC URL 放入私有的 `runtimeConfig.solanaServer`，在服务器路由中调用 `@vue-solana/nuxt/server` 的 `useServerSolanaClient()`，并通过 `useAsyncData()` 把结果传给页面——参见 [Nuxt 包文档](/packages/nuxt) 中的「SSR 期间的服务器端 RPC」一节。绝不要把带凭据的 RPC URL 放入 `runtimeConfig.public.solana`；public config 会被打包到浏览器中。

## `No Solana wallet is configured`

尚未选择或手动配置钱包。调用 `connect()` 或发送交易前，请使用 `useWallets()` 或 `useSolanaWallets()` 选择一个已发现的钱包。

```ts
const { wallets, selectWallet } = useSolanaWallets();

selectWallet(wallets.value[0]);
```

RPC 读取和余额读取不需要钱包。

## 未检测到浏览器钱包

常见原因：

- 未安装 Solana 钱包扩展。
- 钱包扩展在当前浏览器配置中被禁用。
- 应用正在 SSR 或非浏览器环境中运行。
- 钱包未实现 Wallet Standard。

安装 Phantom、Solflare 或 Backpack 等钱包，然后在页面加载后调用 `refreshWallets()`。

## 未检测到 Mobile Wallet Adapter

Android Mobile Wallet Adapter Web 注册只在以安全上下文（HTTPS）提供的 Android 浏览器中可用。

常见原因：

- 应用运行在桌面、iOS、Firefox Android、Brave Android、Opera Android 或其他不支持的浏览器中。
- 未安装兼容的 Solana 移动钱包。
- Vue 插件或 Nuxt 模块传入了 `mobileWallet: false`。
- 钱包发现发生在 hydration 之前，或页面还不能访问 `window`。

请在 Android Chrome 中打开应用，安装兼容钱包，然后在页面加载后调用 `refreshWallets()`。

## iOS 钱包链接没有完成

iOS 钱包支持使用 Phantom、Solflare 和 Backpack universal link。批准后，钱包应用会重定向回你的应用 URL。

常见原因：

- 应用没有运行在 iOS 浏览器中。
- 设备上没有安装 Phantom、Solflare 或 Backpack。
- Vue 插件或 Nuxt 模块传入了 `iosWallet: false`。
- 配置的 `redirectUrl` 没有返回到会刷新钱包状态的同一个应用页面。
- 钱包刷新或回调处理只在 SSR 期间运行，而不是在客户端运行。

请把 iOS 钱包工作保持在客户端，确保重定向 URL 会再次加载应用，并在重定向页面加载后调用 `refreshWallets()`。Vue 插件会在钱包刷新期间处理 iOS 回调；直接使用 core 辅助函数的应用应先调用 `handleSolanaIosWalletCallback()`，再依赖适配后的钱包会话。

## 从钱包返回后 iOS 钱包仍处于断开状态

静默恢复不会启动 iOS 钱包链接。它只会报告共享存储中已有的会话，或消费当前 URL 中已有的回调。如果应用在插件引导之后才读取回调参数，这些参数通常已被消费并清除。

请按顺序检查：

- 将 iOS 钱包相关工作放在客户端，并确保重定向 URL 返回到安装插件或调用 core 辅助函数的页面。
- Vue 和 Nuxt 应用会在引导阶段消费回调参数（在 Nuxt 客户端插件以 `order: -10` 注册之后），并在会话保存后重建钱包发现。若要先读取原始参数，请设置 `iosWallet: { autoHandleCallback: false }`，以相同的存储模式调用 `handleSolanaIosWalletCallback({ clearUrl: true, storage })`，然后调用 `refreshWallets()`。
- 仅使用 core 辅助函数的应用应尽早调用 `handleSolanaIosWalletCallback()`。如需先检查 URL，请使用 `hasIosWalletCallbackParams()`。
- 当钱包在另一个标签页中响应时，发起链接的标签页通过 `storage` 事件等待共享会话，其自身 URL 中没有回调参数。两个标签页必须使用相同的 `storage` 模式；默认值为 `localStorage`。
- 显式 `disconnect()`，或以 `USER_REJECTED` 拒绝的静默恢复，会抑制后续的静默恢复，直到再次选择钱包。
- 要开始新的钱包授权，请使用不带 `silent` 调用 `connect()` 的可见操作。`connect({ silent: true })` 和 `retryAutoConnect()` 都不会启动钱包。

## `Solana wallet is not connected`

交易 helper 在钱包报告 `connected: true` 且 `publicKey` 非空之前被调用了。

请先调用 `connect()`，或在发送前检查 `connected.value`。

## 本地开发中刷新后钱包看起来已连接

选择已发现的钱包不应把它标记为已连接。即使浏览器扩展暴露了之前授权的账户，`connected` 也只应在 `connect()` 成功后变为 true。

如果本地 Vue 或 Nuxt 示例在刷新后仍然立即显示已连接，请重新构建工作区包并完全重启开发服务器，让 Vite/Nuxt 丢弃过期的包输出：

```sh
pnpm build:packages
pnpm dev:vue
```

Nuxt 请在重新构建包后使用 `pnpm dev:nuxt`。

## `Solana wallet does not support signTransaction`

配置的钱包没有暴露 `signAndSendTransaction` 或 `signTransaction`。请使用支持所选 Solana chain 交易签名的钱包。

## 钱包交易没有返回结果

当钱包适配器开始移动端 handoff 但浏览器 promise 从未 settle 时，可能会出现这种情况。Vue Solana 会清除 `loading` 并设置 `error`，而不是让应用卡在发送状态。如果钱包在响应丢失前已经提交交易，交易仍可能成功，因此重试前请检查钱包活动或 Solana explorer。

当 Android Mobile Wallet Adapter 钱包支持 `signTransaction` 时，Vue Solana 优先使用钱包签名加应用侧 RPC 提交。这可以避免钱包发送成功但浏览器页面没有收到适配器返回签名的常见情况。

## `Buffer is not defined`

某些 Solana 交易序列化路径在浏览器运行时中仍然期望 Node 兼容的 `Buffer` 全局变量。在浏览器 Vue 应用中，请在创建或序列化交易前初始化 Vue 包的 Buffer polyfill。Nuxt 应用使用 `@vue-solana/nuxt/buffer-polyfill`。

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

该 helper 由框架包提供，因此应用不需要为了 Vue Solana 交易示例直接安装或导入 `buffer`。

## Module `buffer` Has Been Externalized

如果控制台显示 `Module "buffer" has been externalized for browser compatibility`，请把应用中直接从 `buffer` 的导入替换为来自 `@vue-solana/vue/buffer-polyfill` 或 `@vue-solana/nuxt/buffer-polyfill` 的 `installSolanaBufferPolyfill()`，然后重启开发服务器。Vite 可能缓存了之前优化过的依赖。

## `ws` 导致 Nuxt SSR 失败

旧版服务端客户端通过完整客户端导入 `@solana/kit`，它会创建 RPC 订阅，并把 Node 的 CommonJS 包 `ws` 带进 ESM 服务端 bundle。`@vue-solana/nuxt/server` 和 SSR 上下文现在使用无订阅的只读客户端，因此升级后请从 `nuxt.config.ts` 中删除 `vite.ssr.external: ["ws"]`。如果你用 `createSolanaClient()` 自行构建服务端客户端，它仍会安装订阅，可能仍需要外部化。

## RPC 请求以 429 失败

`429`（或类似 `Too many requests` 的 JSON-RPC 消息）表示 RPC 提供商的速率限制在请求执行前将其拒绝。请先检查重试/故障转移传输层：把 `endpoints` 和 `transport` 传给 `createSolanaPlugin()`、`createSolanaClient()` 或 `createServerSolanaClient()`，让被限流的读取退避并尝试下一个端点。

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

默认配置下没有重试，因此 `429` 会表现为 `RPC_FAILURE`。写入默认不会重放：即使配置了重试，`sendTransaction`、`sendRawTransaction` 和 `requestAirdrop` 也会快速失败，因为重复提交可能导致双花或重复转账。如果同一个端点持续返回 `429`，请改用带密钥的提供商，或把读取分散到 `endpoints`；[RPC and Clusters guide](/zh/guides/rpc-and-clusters#retry-and-failover) 列出了所有选项以及 `RpcTransportError.details` 字段。

## 余额读取失败

常见原因：

- 地址字符串不是有效的 Solana public key。
- RPC endpoint 不可用或被限流。
- 钱包地址所在 cluster 与配置的 RPC endpoint 不一致。

请使用 `useRpc()` 或 `useSolanaRpc()` 检查配置的 cluster 和 endpoint。

如果共享端点正在限流，使用 [Chainstack 或 Alchemy](/zh/concepts/clusters#托管-rpc-提供商) 的免费带密钥端点可以让应用拥有独立配额和面板。先从 devnet 开始，切换到 mainnet 前请检查方法可用性。

## Nuxt 自动导入缺失

确保 `@vue-solana/nuxt` 已列在 `modules` 中，并在安装包后重启 Nuxt 开发服务器。

如果 TypeScript 仍然无法识别自动导入，请重新生成 Nuxt 类型：

```sh
npx nuxi prepare
```

## 仍然需要帮助？

如果以上章节都没有覆盖你的错误，请先搜索[已有 issue](https://github.com/vue-solana/vue-solana/issues)，再[提交新 issue](https://github.com/vue-solana/vue-solana/issues/new)，并附上包名与版本、Vue 或 Nuxt 版本、最小复现步骤以及完整的错误文本。其他渠道请参阅[联系](/zh/contact)页面；请勿为安全漏洞公开提交 issue。
