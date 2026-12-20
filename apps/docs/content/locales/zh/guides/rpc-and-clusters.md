---
title: "RPC 和集群"
description: 配置 Solana 集群、RPC 端点、WebSocket 端点和客户端辅助函数。
ogSection: 指南
surroundOrder: 7
---

Vue Solana 在 `@vue-solana/core`、`@vue-solana/vue` 和 `@vue-solana/nuxt` 之间共享集群和端点配置。

当你需要选择集群、提供自定义 RPC 端点，或了解 RPC 组合式函数暴露的内容时，请使用本指南。

## 集群名称

支持的集群名称包括：

- `devnet`
- `testnet`
- `mainnet`
- `mainnet-beta`（`mainnet` 的旧别名）
- `localnet`

Solana 主网请使用 `mainnet`。这是 Solana 官方的主网集群名称。旧的 `mainnet-beta` 写法仍然被接受，并重定向到相同的端点。

`devnet` 是默认值，因为它是示例和开发中最安全的集群。

## Core 设置

当你需要与框架无关的客户端设置时，请使用 `@vue-solana/core/rpc`。

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "devnet",
  commitment: "confirmed",
});

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

`createSolanaContext()` 返回解析后的 `cluster`、HTTP `endpoint`、有序的 `endpoints`、WebSocket `wsEndpoint`，以及一个 Kit `client`，其 `rpc` 用于发送 RPC 请求。

## 自定义 RPC 端点

生产应用通常应使用专用 RPC 提供商，而不是公共集群端点。

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://your-rpc.example.com",
  commitment: "confirmed",
});
```

如果省略 `wsEndpoint`，Vue Solana 会从 HTTP 端点推导它：将 `https` 转换为 `wss`，将 `http` 转换为 `ws`。

```ts
import { getWebSocketEndpoint } from "@vue-solana/core/clusters";

const wsEndpoint = getWebSocketEndpoint("https://api.devnet.solana.com");
```

## 托管 RPC 设置

内置的 devnet 端点足够完成第一次读取。对于打算保留的示例，或使用 WebSocket 订阅的应用，请在 [Chainstack](https://chainstack.com/pricing/) 或 [Alchemy](https://www.alchemy.com/pricing) 等提供商处创建免费的带密钥端点。[集群概念](/zh/concepts/clusters#托管-rpc-提供商) 对比了免费套餐及其取舍。

把提供商的 HTTP URL 作为 `endpoint` 传入：

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint` 可选。Vue Solana 会自动把 `https` 转换为 `wss`，因此 WebSocket URL 由上面的 HTTP URL 推导而来。只有当提供商使用不同的主机或端口时，才需要显式传入 `wsEndpoint`。

在 Nuxt 中，把仅供服务端使用的密钥保存在私有 runtime config 中，并按[SSR 期间的服务器端 RPC](/zh/guides/rpc-and-clusters#server-side-rpc-during-ssr) 所述用 `useServerSolanaClient()` 读取。不要把原始密钥放进 `runtimeConfig.public.solana`；public config 会被打包进浏览器。在纯客户端应用中，端点字符串设计上对用户可见，因此请使用提供商的域名 / IP 白名单，并让密钥远离版本控制。

免费套餐适合学习和低流量。在依赖 `useProgramAccounts()`、`useTokenAccounts()` 或历史查询之前，请检查提供商支持的方法：同一个方法可能在 devnet 可用、在 mainnet 受限，或需要归档套餐。

## 重试与故障转移

公共和共享 RPC 提供商在密钥超出速率限制时会返回 `429`，而单个端点也可能出现短暂故障。配置 `endpoints` 和 `transport` 即可重试被限流的读取，并在有序的 HTTP 端点之间进行故障转移。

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

默认行为与之前完全一致：单个端点、单次尝试、不重试。只有 `transport` 或 `endpoints` 要求时才会执行重试和故障转移。解析后的 `endpoint` 始终最先尝试，`endpoints` 会按顺序添加后备端点，重复的 URL 会被移除。

- `retry.maxAttempts`：跨所有端点的总尝试次数。配置了 `retry` 时默认为 `max(3, endpoints.length)`。
- `retry.backoffMs` / `retry.maxBackoffMs`：指数退避的基数与上限，默认启用 jitter。提供商的 `Retry-After` 响应头优先于计算出的延迟。
- `retry.retryOn`：替换默认的重试分类。默认情况下，传输层会重试 HTTP `408`、`429`、`5xx`、提供商的 JSON-RPC 限流错误以及常见的瞬时网络故障。默认策略永远不会重放 `sendTransaction`、`sendRawTransaction` 和 `requestAirdrop`。
- `failover.strategy`：`ordered` 只遍历列表一次，然后停留在最后一个端点上；`round-robin` 会循环。没有 `retry` 块的故障转移会对每个端点各尝试一次。
- `retry.onRetry` / `failover.onFailover`：可选的日志钩子。它们会收到尝试次数、端点索引和状态码，但绝不会收到端点 URL。

被中止的请求永远不会重试或故障转移：`AbortSignal` 的拒绝仍会像以前一样表现为相同的 `AbortError`。当尝试预算耗尽时，传输层会抛出 code 为 `RPC_FAILURE` 的 `RpcTransportError`；它的 `details` 字段会报告 `attempts`、`endpointsTried`、`failoverExhausted`、`lastEndpointIndex` 和最终 `statusCode`，且不会暴露端点 URL。不可重试的错误会原样传递，因此提供商的校验错误不会被掩盖成网络故障。

故障转移仅适用于 HTTP。`wsEndpoint` 保持单一值，`rpcSubscriptions` 永远不会故障转移，因此订阅不会在你不知情的情况下重放或重新订阅。在 Nuxt 中，`endpoints` 和声明式的 `transport` 设置可以通过 public runtime config 传递；函数钩子（`retryOn`、`onRetry`、`onFailover`）会被丢弃，因为 runtime config 必须可序列化。端点 URL 可能包含提供商 API 密钥，因此请把带密钥的 URL 保存在私有的 `runtimeConfig.solanaServer` 中，并在服务端读取时使用 `useServerSolanaClient()`。只有需要函数钩子时才用 `solana.clientPlugin: false` 自行安装插件：它只是跳过模块的插件，而在浏览器插件中配置的端点仍然对每位访问者可见，因此绝不要给它传入带密钥的 URL。

## Vue 设置

在应用启动附近安装一次 Vue 插件。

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

然后在组件中使用 `useRpc()` 读取 RPC 状态。

```vue
<script setup lang="ts">
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, status, latestBlockhash, error, checkConnection } = useRpc();
</script>

<template>
  <section>
    <p>集群：{{ cluster }}</p>
    <p>端点：{{ endpoint }}</p>
    <p>状态：{{ status }}</p>
    <p>最新 blockhash：{{ latestBlockhash }}</p>
    <p v-if="error">无法连接 RPC。</p>
    <button type="button" @click="checkConnection">检查 RPC</button>
  </section>
</template>
```

## Nuxt 设置

在 `nuxt.config.ts` 中配置模块。

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    commitment: "confirmed",
  },
});
```

Nuxt 会将模块选项存储在公共运行时配置中，因此选项必须可 JSON 序列化。Nuxt module 有意省略 `payer` 和 `payerSecretKey`；永远不要把 raw secret 放入 public runtime config。请在 client-only plugin 中创建 ephemeral `payer`，设置 `clientPlugin: false`，然后 install Vue plugin。

direct core 和 Vue client 可以向 `createSolanaClient()` / `createSolanaPlugin()` 传入 `payer` 或 `payerSecretKey`。默认 client 对 client-sent 交易使用官方 `solanaRpc()` 组合，`solanaRpc()` 会自行安装 transaction planner 以及 plan-signing 和 plan-sending executor。

在 Nuxt 页面和组件中使用自动导入的 `useSolanaRpc()` 组合式函数。

```vue
<script setup lang="ts">
const { cluster, endpoint, status, checkConnection } = useSolanaRpc();
</script>
```

Nuxt 的浏览器运行时插件仅在客户端运行，但服务器插件会在 SSR 期间使用配置的 cluster 和 endpoint 安装请求级 context，因此 `useSolanaRpc()` 渲染的是配置的 cluster，而不是硬编码的 `devnet`。钱包状态在 hydration 之前保持惰性；请把钱包工作放在客户端生命周期钩子或用户操作中。

<a id="server-side-rpc-during-ssr"></a>

## SSR 期间的服务器端 RPC

Nuxt 页面可以在服务端渲染 Solana 数据，并通过 `useAsyncData()` 传给组件。自动导入的 composable 在 SSR 期间可以安全调用，但会保持惰性：在水合之前不会启动 RPC 读取、订阅、钱包提示或发送。需要出现在初始 HTML 中的数据应放在 Nitro 服务端路由中。

### 私有配置

请将 RPC URL 和任何 API 密钥保存在 `solanaServer` 下的**私有** runtime config 中。服务端工具只接受读取选项（`cluster`、`endpoint`、`endpoints`、`transport`、`commitment`），并在运行时移除 `wallet`、`payer` 和 `payerSecretKey`，返回一个没有 WebSocket 订阅的只读客户端。这样 Kit 的 Node `ws` 通道不会进入 Nitro bundle，也就不需要 `vite.ssr.external: ["ws"]`。同样的 `transport` 重试/故障转移设置也适用于服务端；由于带密钥的端点 URL 永远不会到达浏览器，在服务端是安全的。绝不要把密钥放进会被打包到浏览器的 `runtimeConfig.public.solana`。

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

### 直接服务端客户端

当路由需要显式选项或自己的生命周期时，可用 `createServerSolanaClient()` 创建独立的只读客户端。常见情况下，`useServerSolanaClient()` 会读取当前请求的私有配置。两者都只返回 HTTP `rpc` 接口：没有 `rpcSubscriptions`、`airdrop`、planner 或发送能力，也不会打开 WebSocket。请使用 `client.rpc.*` 和下面的读取辅助函数；订阅、签名和发送请使用浏览器端 composable。

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Nitro 服务端路由

只返回页面需要的字段，并把插槽号和余额等 `bigint` 值转换为字符串。

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

然后在 SSR 期间使用 `useAsyncData()` 获取：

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

结果会存入 Nuxt payload，因此水合时不会再次获取。

### 只读 composable 模式

Vue composable 在服务端渲染期间不会获取数据或建立订阅。请在 Nitro 路由中使用对应的 core 工具，再通过 `useAsyncData()` 传递序列化后的结果：

这些服务端路由会从 `@vue-solana/core` 子路径导入辅助函数。请将 `@vue-solana/core` 添加为直接依赖（`pnpm add @vue-solana/core`）；pnpm 严格的 `node_modules` 结构不会向应用代码暴露间接依赖。

- `useRequest()` / `useTrackedData()` — 在路由中直接调用 `client.rpc.*`。
- `useTokenPortfolio()` — 使用 `@vue-solana/core/token-portfolio` 的 `getTokenPortfolio(client, owner)`。
- `useProgramAccount()` — 使用 `@vue-solana/core/program-client` 的 `fetchProgramAccount(client, input)` 单次读取；不要在 SSR 期间订阅。
- `useComputeBudget()` — 使用 `@vue-solana/core/fee-policy` 的 `resolveFeePolicy(message, policy, { client })`；它只估算，不会签名或发送。
- `useTransactionDiagnostics()` — 使用 `@vue-solana/core/diagnostics` 的 `buildDiagnosticReport({ ... })`；它只组合已获取的数据。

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

### SSR 生命周期规则

在 SSR 期间调用这些 composable 是安全的；状态会保持 idle/disabled，直到水合完成。
`useProgramInstruction()` 在 setup 时只需要 `sendTransaction`。`payer` 检查和真正的 `send()` 仅用于客户端；不要在 SSR 期间调用 `send()`。
订阅应在水合后启动。如果流数据需要填充 HTML，请在 Nitro 路由中单次读取。
钱包发现、签名和提示应保留在客户端组件中。绝不要把 `wallet`、`payer` 或 `payerSecretKey` 移到公开配置中。

## 端点辅助函数

当你需要内置端点值，但不想创建客户端时，请使用 `@vue-solana/core/clusters`。

```ts
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
} from "@vue-solana/core/clusters";

const endpoint = getClusterEndpoint(DEFAULT_CLUSTER);
const wsEndpoint = getClusterWebSocketEndpoint("devnet");
```

## 生产环境注意事项

- 生产流量优先使用专用 RPC 提供商。
- 避免在公共 RPC 端点上进行宽泛或频繁的扫描。
- 有意使用 WebSocket 订阅；不再需要时务必清理它们。
- 将 RPC 响应视为不可信输入，并处理缺失、过期或失败的数据。
