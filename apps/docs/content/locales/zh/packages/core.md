---
title: "@vue-solana/core"
description: 框架无关的 Solana 配置、RPC、钱包类型和交易 helper。
ogSection: 包
surroundOrder: 16
---

[`@vue-solana/core`](https://www.npmjs.com/package/@vue-solana/core) 包含 Vue Solana 包使用的框架无关 Solana primitive。

当你想要 Kit 客户端、endpoint helper、共享钱包类型、Android Mobile Wallet Adapter 注册 helper、iOS 浏览器钱包 helper、token 账户读取和交易 helper，但不想安装 Vue 插件时，可以直接使用此包。

`@vue-solana/core` 基于现代的 [`@solana/kit`](https://www.npmjs.com/package/@solana/kit)。`createSolanaClient()` 位于 `@vue-solana/core/kit` subpath，该 subpath 重新导出全部的 `@solana/kit`。遗留的 `@solana/web3-compat` API 和 `web3` subpath 已在 v2.0.0 中移除——完整的 before/after 映射请参阅 [Kit 迁移](/zh/guides/migration)。

## 安装

```sh
pnpm add @vue-solana/core
```

该包仅发布 ESM。在 CommonJS 中 `require("@vue-solana/core")` 会以 `No "exports" main defined` 失败。请把导入该包的模块改为 ESM，或者继续使用仍提供 `.cjs` 构建的 `@vue-solana/core@^2`。参见[从 v2 升级到 v3](/zh/guides/migration#从-v2-升级到-v3)。

## 快速开始

```ts
import { address } from "@vue-solana/core/kit";
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({ cluster: "devnet" });

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

你也可以直接创建 Kit 客户端：

```ts
import { createSolanaClient } from "@vue-solana/core/kit";

const client = createSolanaClient({ cluster: "devnet" });

const slot = await client.rpc.getSlot().send();

console.log(slot); // bigint
```

`createSolanaContext()` 返回 `{ cluster, endpoint, endpoints, wsEndpoint, client }`；`client` 带有 `client.rpc` 和 `client.rpcSubscriptions`。

根导出仍然受支持。也可以使用直接 subpath 导出，只导入某个模块自己拥有的 helper：

```ts
import { createSolanaClient } from "@vue-solana/core/kit";
import { createSolanaContext } from "@vue-solana/core/rpc";
import { parseAddress } from "@vue-solana/core/address";
import { getTokenBalance } from "@vue-solana/core/token-accounts";
import type { SolanaConfig } from "@vue-solana/core/types";
```

直接 subpath：

- `@vue-solana/core/address`
- `@vue-solana/core/buffer-polyfill`
- `@vue-solana/core/types`
- `@vue-solana/core/clusters`
- `@vue-solana/core/diagnostics`
- `@vue-solana/core/errors`
- `@vue-solana/core/fee-policy`
- `@vue-solana/core/ios-wallet`
- `@vue-solana/core/ios-wallet-discovery`
- `@vue-solana/core/kit`
- `@vue-solana/core/mobile-wallet`
- `@vue-solana/core/mobile-wallet-support`
- `@vue-solana/core/program-client`
- `@vue-solana/core/rpc`
- `@vue-solana/core/timeout`
- `@vue-solana/core/transaction`
- `@vue-solana/core/transaction-history`
- `@vue-solana/core/wallet`
- `@vue-solana/core/wallet-standard`
- `@vue-solana/core/token-accounts`
- `@vue-solana/core/token-portfolio`
- `@vue-solana/core/token-portfolio-2022`

## 相关指南

- [RPC 和 Clusters](/zh/guides/rpc-and-clusters)：配置 cluster 名称、自定义 RPC endpoint、WebSocket endpoint 和客户端 helper。
- [钱包](/zh/guides/wallets)：发现 Wallet Standard 钱包、注册移动钱包来源并检查钱包能力。
- [交易](/zh/guides/transactions)：安全地签名、发送、确认并处理交易超时。
- [Solana Pay](/zh/guides/solana-pay)：编码支付请求，渲染和扫描二维码，并按引用确认结算。
- [错误](/zh/guides/errors)：基于稳定 `SolanaError` code 分支，并避免把原始 cause 暴露给用户 UI。

## 配置

```ts
type SolanaCluster = "mainnet" | "mainnet-beta" | "testnet" | "devnet" | "localnet";

type SolanaRpcFailoverStrategy = "ordered" | "round-robin";

interface SolanaRpcTransportConfig {
  retry?: {
    maxAttempts?: number;
    backoffMs?: number;
    maxBackoffMs?: number;
    jitter?: boolean;
    retryOn?: (error: unknown, context: SolanaRpcRetryContext) => boolean;
    onRetry?: (event: SolanaRpcRetryEvent) => void;
  };
  failover?: {
    strategy?: SolanaRpcFailoverStrategy;
    onFailover?: (event: SolanaRpcFailoverEvent) => void;
  };
}

interface SolanaConfig {
  cluster?: SolanaCluster;
  endpoint?: string;
  endpoints?: string[];
  wsEndpoint?: string;
  transport?: SolanaRpcTransportConfig;
  commitment?: Commitment;
  autoConnect?: boolean;
  payer?: TransactionSigner;
  payerSecretKey?: string;
}
```

支持的 cluster 是 `mainnet`（旧别名 `mainnet-beta`）、`testnet`、`devnet` 和 `localnet`。钱包 helper 使用 Wallet Standard chain identifier，例如 `solana:devnet`，这些 identifier 由 `getSolanaChain()` 从 cluster 派生。如果省略 `endpoint`，包会使用所选 cluster 的公共 Solana RPC endpoint。如果省略 `wsEndpoint`，它会从 RPC endpoint 派生。

`autoConnect` 默认为 `false`。通过 Vue 插件或 Nuxt 模块启用后，Vue Solana 只会重新连接用户之前选择、并且在客户端再次发现的钱包身份。它只在 `localStorage["vue-solana:selected-wallet"]` 下存储钱包身份元数据：`name`，以及可用时的 `platform`/`source`。它永远不会存储私钥、session 数据或交易数据，也不会连接任意已安装钱包。

`payer` 是 Kit `TransactionSigner`，用作客户端发送交易时的费用支付方和签名者。`payerSecretKey` 是 base64 编码的 64 字节 Ed25519 keypair，secret key 在前；client 会在创建时派生其 address，并在首次使用时导入 signing key，因此 public half 与 seed 不匹配的 keypair 会在第一次签名时被拒绝，而不是在创建 client 时。address 来自未经校验的 public half，所以在第一次签名成功之前请将 `payer.address` 视为未确认。签名通过 WebCrypto 导入 key，而浏览器只在 secure context（`https`，或 `localhost` 上的 `http`）中暴露 WebCrypto；在此之外，第一次 `signTransactions()` 调用会抛出 WebCrypto 错误，而不是 key 无效的错误。两个选项都支持 direct core/Vue client。

`createSolanaClient()` 在未配置 `commitment` 时默认组合 `@solana/kit-plugin-rpc` 的官方 `solanaRpc()` 和 `rpcAirdrop()`（配置了 `commitment` 会显式构建相同 stack 使其到达 RPC 层）。`solanaRpc()` 会自行安装 transaction planner 以及 plan-signing 和 plan-sending executor。旧的 custom fallback sender 不再使用。客户端暴露 RPC 读取和订阅，以及 `planTransaction(s)` 和 `sendTransaction(s)`。官方 executor 会获取新的 blockhash、处理 resource limit 和 preflight、使用可用 signer 签名、提交 RPC 交易，并在 send resolve 前等待 `confirmed` commitment。client-sent 交易需要 `payer` signer。

`endpoints` 在 `endpoint` 之后添加有序的 HTTP 后备端点，`transport` 为 HTTP RPC 请求启用重试和端点故障转移。两者都是可选的：都不配置时，客户端保持早期版本的单端点、单次尝试行为。默认策略下，重试永远不会重放 `sendTransaction`、`sendRawTransaction` 或 `requestAirdrop`；被中止的请求不会重试；尝试次数耗尽时会抛出带非机密 `details` 的 `RpcTransportError`（code 为 `RPC_FAILURE`）。故障转移仅适用于 HTTP；`wsEndpoint` 和 `rpcSubscriptions` 保持不变。完整选项列表见 [RPC and Clusters](/zh/guides/rpc-and-clusters#retry-and-failover)。

永远不要把 raw secret 或 `payerSecretKey` 放入 Nuxt public runtime config。不要把有资金的 signing key 发送到 end-user browser；请使用 server 或 relayer 边界，demo 则使用未充值的 ephemeral signer。

Solana mainnet 请使用 `mainnet`。这是 Solana 官方的主网集群名称。旧的 `mainnet-beta` 写法仍然被接受，并重定向到相同的 `https://api.mainnet.solana.com` 端点。

## Context

```ts
interface SolanaContext {
  cluster: SolanaCluster;
  endpoint: string;
  endpoints: readonly string[];
  wsEndpoint: string;
  client: SolanaClient;
}
```

`client` 是由 `createSolanaClient()` 构建的 [`@solana/kit`](https://www.npmjs.com/package/@solana/kit) 客户端，暴露 `client.rpc`、`client.rpcSubscriptions`、`planTransaction(s)` 和 `sendTransaction(s)`。

## 钱包接口

```ts
interface SolanaWallet {
  publicKey: Address | null;
  connected: boolean;
  connecting?: boolean;
  disconnecting?: boolean;
  platform?: SolanaWalletInfo["platform"];
  source?: SolanaWalletInfo["source"];
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage?: (message: Uint8Array) => Promise<SolanaSignMessageResult>;
  signTransaction?: (transaction: SolanaTransaction) => Promise<SolanaTransaction>;
  signAllTransactions?: (transactions: SolanaTransaction[]) => Promise<SolanaTransaction[]>;
  signAndSendTransaction?: (
    transaction: SolanaTransaction,
    options?: SendTransactionOptions,
  ) => Promise<{ signature: Signature }>;
}
```

通过 Solana Wallet Standard 发现的浏览器钱包和受支持的 iOS 浏览器钱包链接会适配到此接口。你也可以提供一个实现 `SolanaWallet` 的自定义对象。即使浏览器扩展暴露了之前授权的账户，已发现钱包在 `connect()` 成功解析前仍保持断开状态。

`publicKey` 是已连接账户的 base58 编码 Kit `Address`（字符串）。`SolanaTransaction` 是 `Uint8Array`——钱包原样签名的原始 wire 交易字节；首字节用于区分 legacy 与 versioned 交易。

Android Mobile Wallet Adapter 通过 `@solana-mobile/wallet-standard-mobile` 注册，然后通过相同的 Wallet Standard adapter 适配。

## 钱包元数据

```ts
interface SolanaWalletInfo {
  name: string;
  icon: string;
  chains: readonly string[];
  platform?: "browser" | "mobile" | "desktop";
  source?: "wallet-standard" | "mobile-wallet-adapter" | "deep-link" | "protocol-link";
  appUrl?: string;
  installUrl?: string;
  callbackUrl?: string;
  capabilities?: {
    connect?: boolean;
    disconnect?: boolean;
    signMessage?: boolean;
    signTransaction?: boolean;
    signAllTransactions?: boolean;
    signAndSendTransaction?: boolean;
  };
  accounts: readonly SolanaWalletAccountInfo[];
  wallet: unknown;
}
```

当前元数据值：

- 浏览器扩展钱包使用 `platform: "browser"` 和 `source: "wallet-standard"`。
- Android Mobile Wallet Adapter 使用 `platform: "mobile"` 和 `source: "mobile-wallet-adapter"`。
- iOS 浏览器钱包使用 `platform: "mobile"` 和 `source: "deep-link"`。
- `protocol-link` 为可能的未来桌面原生钱包 adapter 保留。

## Wallet Standard Helper

```ts
type SolanaChain = "solana:mainnet" | "solana:testnet" | "solana:devnet" | "solana:localnet";
```

`SolanaChain` 是钱包发现、移动钱包注册、iOS 钱包链接和钱包 adapter 签名选项使用的 Wallet Standard chain identifier。需要从配置的 Solana cluster 派生时，请使用 `getSolanaChain(cluster)`。

- `getSolanaChain(cluster)`：把 `mainnet-beta` 或 `mainnet`、`devnet`、`testnet` 或 `localnet` 映射为 Solana Wallet Standard chain ID。
- `isSolanaStandardWallet(wallet)`：检查 Wallet Standard 钱包是否支持 Solana。
- `getRegisteredSolanaWallets()`：在浏览器环境返回已发现的 Solana Wallet Standard 钱包，包括在支持客户端注册后的 Android Mobile Wallet Adapter。
- `subscribeSolanaWallets(listener)`：订阅 Wallet Standard register/unregister 事件。
- `adaptSolanaStandardWallet(walletInfo, options?)`：把已发现的 Wallet Standard 钱包适配为 `SolanaWallet`。
- `disconnectSolanaStandardWallet(walletInfo)`：通过钱包自身的 `standard:disconnect` 能力断开已发现的 Wallet Standard 钱包，不进行适配，因此应用从未选择过的钱包不会获得 `change` 订阅。钱包没有断开能力时返回 `false`，并会以钱包自身的错误 reject。

## 移动钱包 Helper

- `registerSolanaMobileWallet(options?)`：在支持的 Android Chrome 客户端上通过 Wallet Standard 注册 Android Mobile Wallet Adapter。
- `isSolanaMobileWalletSupported()`：返回当前运行时是否支持 Android MWA Web 注册。
- `getDefaultMobileWalletAppIdentity()`：从当前 document 派生默认 Mobile Wallet Adapter 应用身份。
- `getSolanaIosWallets(options?)`：在 iOS 浏览器上返回 Phantom、Solflare 和 Backpack iOS 浏览器钱包条目。
- `adaptSolanaIosWallet(walletInfo, options?)`：把 iOS deep-link 钱包条目适配为 `SolanaWallet`。
- `handleSolanaIosWalletCallback(options?)`：验证并解密 iOS 钱包重定向回调。
- `hasIosWalletCallbackParams(url)`：当 URL 包含 Vue Solana 识别的任意 iOS 钱包回调查询参数时返回 `true`。在读取或处理自定义回调路由之前使用它。
- `IOS_WALLET_CALLBACK_PARAM_NAMES`：公开钱包回调参数名的只读列表（`data`、`nonce`、`errorCode`、`errorMessage` 以及钱包加密公钥参数）。
- `IOS_WALLET_REQUEST_ID_PARAM`：内部关联参数 `vue_solana_ios_request_id`。它属于高级/内部用途；应用通常不需要读取它。
- `IOS_WALLET_ALL_CALLBACK_PARAM_NAMES`：检测/清理使用的完整只读列表，包括内部 request id 参数。
- `waitForRedirect(options?)`：结束对 iOS 钱包重定向的等待。它有意不会在页面内 resolve（重定向会重新加载页面，由启动流程处理回调）；超过 `timeoutMs`（默认 10 分钟）后以 `REDIRECT_TIMEOUT` 拒绝，`signal` 被中止时以该 signal 的原因为拒绝原因，因此自定义 deep link 流程可以重置 `connecting` 状态，而不是一直挂起。
- `waitForIosWalletSession(walletId, options?)`：当该钱包的会话出现在共享存储中时 resolve，包括由其他标签页写入的会话。适配器的 `connect()` 使用它，因此即使钱包响应落到另一个浏览上下文，连接也会完成。超时或 `signal` 中止时像 `waitForRedirect()` 一样拒绝。若要把待处理请求和会话保存在 `sessionStorage` 而不是默认的 `localStorage`，请向 `getSolanaIosWallets()`、`adaptSolanaIosWallet()` 和 `handleSolanaIosWalletCallback()` 传入 `storage: "session"`。
- `subscribeIosWalletStorageChanges(onChange, storageMode?)`：报告来自其他标签页的会话写入和整个存储清空（`walletId` 或 `null`）。待处理请求和失败键会被忽略。Vue 插件用它在跨标签页交接后刷新钱包发现。
- `isSolanaIosBrowserWalletSupported()`：返回当前运行时是否应暴露 iOS 浏览器钱包链接。

这些 helper 都是 SSR 安全的。当 `window` 不可用、页面不处于安全上下文，或浏览器不是 Android 时，Android 注册会直接返回且不注册。浏览器不是 iOS 浏览器运行时时，iOS 钱包发现返回空列表。

## Helper

根 `@vue-solana/core` 导出会重新导出下面的公共 helper。如果想只导入某个 helper 的模块而不是整个 barrel，请使用直接 subpath。

| Import path                             | 包含内容                                                                                       | 何时使用                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `@vue-solana/core/address`              | `parseAddress()` 和地址输入类型。                                                              | 你以字符串、类似 ref 的对象或 getter 形式接受 Solana 地址，并需要一个经过验证和规范化的 `Address`。  |
| `@vue-solana/core/clusters`             | 默认 cluster 和 endpoint helper。                                                              | 你需要包内置的 `mainnet`、`mainnet-beta`、`testnet`、`devnet` 或 `localnet` RPC/WebSocket endpoint。 |
| `@vue-solana/core/diagnostics`          | `buildDiagnosticReport()` 及其别名 `createTransactionDiagnostics()`。                          | 你需要从历史、模拟、错误和手续费预算数据中获得不调用 RPC 的纯函数摘要。                              |
| `@vue-solana/core/errors`               | `SolanaError`、错误工厂和错误 guard。                                                          | 你需要稳定错误 code 来处理面向用户的钱包、RPC、地址、交易、超时或存储失败。                          |
| `@vue-solana/core/fee-policy`           | `resolveFeePolicy()` 和可解释的计算预算类型。                                                  | 你需要本地限额的计算单元和优先费估算，但不对交易签名或发送。                                         |
| `@vue-solana/core/fee-policy` (send)    | 用于费用 + 生命周期 + 确认建议决策的 `resolveSendPolicy()`。                                   | 在调用 `useSendTransaction()` 或 `confirmTransactionSignature()` 之前，你需要一个发送时策略对象。    |
| `@vue-solana/core/ios-wallet`           | iOS 浏览器钱包发现、deep-link adapter 和回调处理。                                             | 你在不使用 Vue 插件统一钱包流程的情况下接入 iOS 钱包链接。                                           |
| `@vue-solana/core/ios-wallet-discovery` | 不含加密代码的 iOS 发现、adapter 和插件启动用浏览器辅助函数。                                  | 你需要 iOS 钱包列表或 adapter，但不想加载 `tweetnacl` 或回调/deep-link 代码。                        |
| `@vue-solana/core/kit`                  | `createSolanaClient()`、`createReadOnlySolanaClient()` 和完整的 `@solana/kit` 表面。           | 你想要现代 Kit API，但不想在自己的 `package.json` 中安装 `@solana/kit`。                             |
| `@vue-solana/core/mobile-wallet`        | Android Mobile Wallet Adapter 注册 helper。                                                    | 你需要在读取 Wallet Standard 钱包前注册 Android MWA。                                                |
| `@vue-solana/core/rpc`                  | `createSolanaContext()`。                                                                      | 你想在不安装 Vue 插件的情况下获得已配置的 Kit 客户端和解析后的 cluster endpoint。                    |
| `@vue-solana/core/timeout`              | 生成 Solana 超时错误的 Promise timeout helper。                                                | 你需要与交易确认 helper 一致的超时行为。                                                             |
| `@vue-solana/core/transaction`          | 交易模拟、发送和确认 helper。                                                                  | 你需要预览交易、使用感知钱包的发送路径，或为现有签名获取确认结果。                                   |
| `@vue-solana/core/transaction-history`  | 在不获取交易正文的情况下列出签名元数据的 helper（`getTransactionHistory()`）。                 | 你需要分页的活动列表或用于更早页面的 `before` 游标时。                                               |
| `@vue-solana/core/token-accounts`       | 无状态 SPL Token 账户读取（`getTokenAccountsByOwner`、`getTokenAccount`、`getTokenBalance`）。 | 你需要通过 Kit RPC `jsonParsed` API 读取 token 账户或余额。                                          |
| `@vue-solana/core/token-portfolio`      | `getTokenPortfolio()` 和经典 SPL 账户的规范化 portfolio 类型。                                 | 你需要按 mint 分组的只读账户列表，包含 decimals、UI 金额和总计。                                     |
| `@vue-solana/core/token-portfolio-2022` | 用于选择性读取 Token-2022 portfolio 的 `getTokenPortfolio2022()`。                             | 你的应用持有 Token-2022 账户，并希望通过单独的入口读取。                                             |
| `@vue-solana/core/types`                | 共享 TypeScript 类型。                                                                         | 你需要 `SolanaConfig`、`SolanaContext`、`SolanaWallet`、钱包元数据或交易选项类型。                   |
| `@vue-solana/core/wallet`               | 钱包状态断言和钱包能力错误。                                                                   | 你需要在调用钱包方法前验证所选钱包已连接或支持签名。                                                 |
| `@vue-solana/core/wallet-standard`      | Wallet Standard chain 映射、发现、订阅和 adapter helper。                                      | 你正在 Solana Wallet Standard 之上构建自己的钱包发现层。                                             |

### Clusters 和 RPC

- `DEFAULT_CLUSTER`：默认 cluster，当前为 `devnet`。
- `getClusterEndpoint(cluster?)`：返回 cluster 的 HTTP RPC endpoint。
- `getClusterWebSocketEndpoint(cluster?)`：返回 cluster 的 WebSocket endpoint。
- `getWebSocketEndpoint(endpoint)`：把 `http`/`https` RPC URL 转换为 `ws`/`wss` URL。
- `resolveSolanaEndpoints(config?)`：使用与创建客户端相同的默认值和推导规则返回 `{ cluster, endpoint, endpoints, wsEndpoint }`。`endpoints` 是完整的有序 HTTP 列表，主端点在前且已去除重复项。
- `createReadOnlySolanaClient(config?)`：创建仅含 `rpc` 的无订阅客户端。请在 Node/Nitro 代码中使用，以便把 Kit 的 WebSocket 通道及其 `ws` 依赖从服务端 bundle 中 tree-shake 掉。
- `createSolanaClient(config?)`：创建 `@solana/kit` 客户端，其 `rpc` 连接到解析后的端点和 WebSocket 订阅，并默认安装官方 transaction planner 和 transaction-sending executor。`transport` 为 HTTP RPC 请求添加可选的重试/故障转移；WebSocket 订阅传输永远不会改变。
- `createSolanaContext(config?)`：为框架无关应用的设置创建 `{ cluster, endpoint, endpoints, wsEndpoint, client }`。

```ts
import { createSolanaClient } from "@vue-solana/core/kit";

const client = createSolanaClient({ cluster: "devnet" });

const slot = await client.rpc.getSlot().send();
```

`createSolanaContext` 等价写法：

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({ cluster: "devnet" });

const slot = await solana.client.rpc.getSlot().send();
```

### Kit

`@vue-solana/core/kit` subpath 重新导出全部的 `@solana/kit` —— 完整的公开表面，值和类型都有 —— 因此你无需在自己 `package.json` 中安装 `@solana/kit`：

```ts
import { address, lamports } from "@vue-solana/core/kit";
import type { Address, Commitment, Lamports, Signature, SolanaRpcApi } from "@vue-solana/core/kit";
```

- `createSolanaClient(config?)`：为给定的 `SolanaConfig` 构建 Kit 客户端。复用 `clusters.ts` 的 endpoint 解析，从解析后的 WebSocket endpoint 连接 `rpcSubscriptionsUrl`，并默认安装官方 transaction planner 和 RPC transaction-sending executor。
- `client.rpc`：以 RPC 函数形式暴露完整的 Solana 读取 API（`getSlot`、`getBalance`、`getBlockHeight`、`getSignatureStatuses` 等），通过 `.send()` 调用。
- `address(value)`：验证并返回 `Address`（base58 字符串 brand）——替代 `new PublicKey(...)` 的 Kit 版本。
- `lamports(value: bigint)`：返回 `Lamports` 值——替代原始 lamport 数字的 Kit 版本。
- 常用类型：`Address`、`Commitment`、`Lamports`、`Rpc`、`Signature`、`SolanaRpcApi`、`SolanaClient`。该 subpath 会重新导出 `@solana/kit` 导出的所有类型，不仅仅是这些。
- 有四个名字同时存在于 Kit 和本库中。从包根（`@vue-solana/core`）导入时解析为**本库的**版本，从 `/kit` subpath 导入时解析为 **Kit 的**版本：`SolanaError`、`SolanaErrorCode`、`isSolanaError`、`TransactionStatus`。由于包根的判断函数与 Kit 的错误类不匹配，检查 Kit 自身抛出的错误时，请从 `@vue-solana/core/kit` 导入 `isSolanaError`。

RPC 数值结果是 `bigint`，账户数据是 `Uint8Array` 而不是 `Buffer`。详见 [Kit 迁移](/zh/guides/migration)。

### 动作

`createSolanaActionStore()` 将每次调用接收新 `AbortSignal` 的异步函数包装成 abort-on-redispatch 的动作状态机。UI 框架会将返回的 store 桥接到响应式状态；Vue 组合式函数 `useAction()` 构建于此 store 之上。

```ts
import { createSolanaActionStore, isSolanaActionAborted } from "@vue-solana/core/action";

const { dispatch, getState, subscribe, reset, withSignal } = createSolanaActionStore(
  (signal, address: Address) => client.rpc.getBalance(address).send(),
);

await dispatch(address);
```

- 每次 `dispatch` 都会用新的 `AbortSignal` 中止上一笔未完成的调用；被取代的调用会以 abort 错误被拒绝，绝不会破坏状态。
- `getState()` / `subscribe(listener)`: `SolanaActionState`（`status`、`data`、`error`）的快照和流。
- `withSignal(signal, ...args)`: 为单次 `dispatch` 组合调用方提供的取消源（每次尝试的超时、共享 kill switch）。

### 地址

- `parseAddress(value)`：解析地址字符串、类似 ref 的值或 getter，输入为空时返回 `null`。无效 base58 字符串抛出 `INVALID_ADDRESS`。按原样接受 `Address` 值。

```ts
import { parseAddress } from "@vue-solana/core/address";

const address = parseAddress("11111111111111111111111111111111");
const balance = address ? await client.rpc.getBalance(address).send() : null;
```

### 钱包

- `isWalletConnected(wallet)`：检查钱包是否已连接且有 public key。
- `assertWalletConnected(wallet)`：如果钱包未连接则抛出 `WALLET_NOT_CONNECTED`。
- `assertWalletCanSign(wallet)`：如果钱包未连接或不支持 `signTransaction` 则抛出错误。
- `assertWalletCanSignMessage(wallet)`：如果钱包未连接或不支持 `signMessage` 则抛出错误。
- `resolveWalletTransactionSigner(wallet)`：通过 `wallet.signTransaction()` 把已连接的 `SolanaWallet` 桥接为服务于 `wallet.publicKey` 的 Kit `TransactionModifyingSigner`（`modifyAndSignTransactions`）。它解码并返回钱包的 `messageBytes` 及其对应签名（生命周期约束未变时保留，被改写时重新推导），并针对 `messageBytes` 验证签名（不匹配时抛出 `INVALID_SIGNATURE`），且绝不发送交易。请把这类修改型签名者放在部分签名者之前运行，让所有共同签名者都对钱包最终的 bytes 签名。

```ts
import { assertWalletCanSign } from "@vue-solana/core/wallet";

assertWalletCanSign(wallet);
const signedTransaction = await wallet.signTransaction(transaction);
```

### 交易

- `signAndSendTransaction(client, wallet, transaction, options?)`：使用配置的钱包签名并发送原始 wire 交易字节，返回 RPC signature。暴露 `signAndSendTransaction` 的钱包会委托给它；否则交易用 `wallet.signTransaction` 签名，并通过 `client.rpc.sendTransaction(...).send()` 提交。Android Mobile Wallet Adapter 钱包优先使用签名加应用侧 RPC 提交，让应用拥有提交过程，并能在钱包 handoff 后可靠返回 RPC signature。
- `simulateTransaction(client, transaction, options?)`：模拟原始 wire 交易字节而不提交。返回规范化的 `err`、`logs`、`fee`、lamport 与 token 余额变化、loaded addresses、return data、replacement blockhash 和 units consumed。非 null 的 `err` 是以数据形式返回的模拟失败，而不是抛出的错误。接受 `commitment`、`minContextSlot`、`sigVerify`、`replaceRecentBlockhash` 和 `abortSignal`；`sigVerify` 与 `replaceRecentBlockhash` 互斥，同时传入会抛出 `INVALID_INPUT`。格式错误的字节也会抛出 `INVALID_INPUT`，传输失败则抛出 `RPC_FAILURE`。
- `getTransactionHistory(client, address, options?)`（来自 `@vue-solana/core/transaction-history`）：在不获取交易正文的情况下列出地址的签名元数据。返回按时间从新到旧排列的 `items`，包含 `signature`、`slot`、可选的 `blockTime`、`err`、可选的 `memo` 和 `confirmationStatus`，以及用于更早页面的 `hasMore` 和 `nextBefore` 游标。接受 `before`、`until`、`limit`（1–1000，默认 50）、`commitment`（不允许 `processed`）和 `abortSignal`。无效的 `limit` 抛出 `INVALID_INPUT`，缺失或无效的地址抛出 `INVALID_ADDRESS`，传输失败抛出 `RPC_FAILURE`。
- `confirmTransactionSignature(client, signature, options?)`：等待已提交签名达到请求的 commitment。默认使用 `confirmed` commitment、60 秒超时、1500 毫秒轮询间隔，并轮询 `client.rpc.getSignatureStatuses([signature]).send()`。接受 `pollIntervalMs`（必须大于 `0`）、`abortSignal` 和 `searchTransactionHistory`。失败的交易抛出 `TRANSACTION_FAILED`，从未出现的签名抛出 `TRANSACTION_NOT_FOUND`，耗尽的等待抛出 `TRANSACTION_TIMEOUT`。当签名可能已离开近期状态缓存时，请传递 `searchTransactionHistory: true`——否则旧签名不会出现在结果中，超时后将得到 `TRANSACTION_NOT_FOUND`。

client-sent flow 与这个感知钱包的 helper 分开。client 通过 `createSolanaClient()` 安装的官方 `rpcTransactionPlanSendingExecutor()` 暴露 `sendTransaction()` 和 `sendTransactions()`，Vue composable 包装这些方法。它们会 plan、sign、submit 并等待 `confirmed` commitment；只有 send-and-confirm 操作完成后状态才会变为 `sent`。单笔结果在 `data.context.signature` 提供已提交的签名，batch 结果包含完整的 plan result tree。官方 sender 不显示钱包弹窗。

```ts
import { confirmTransactionSignature, signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction);
await confirmTransactionSignature(client, signature, { commitment: "confirmed" });
```

### SPL Token

Token 读取使用 Kit RPC `jsonParsed` API——无需 `@solana/spl-token` 依赖。

- `getTokenAccountsByOwner(client, owner, options?)`：以 `TokenAccountInfo[]` 返回某个所有者的所有 SPL Token 和 Token-2022 账户（`{ address, mint, owner, amount: bigint, decimals, state, isNative }`）。传入 `programId` 可限制为单个 program。
- `getTokenAccount(client, address, commitment?)`：返回单个解析后的 token 账户（`TokenAccountInfo | null`）。账户不存在或不是 token 账户时返回 `null`。
- `getTokenBalance(client, mint, owner, commitment?)`：读取给定 mint 的所有者 token 账户，返回 `{ amount, decimals }`。不存在 token 账户时返回 `null`。
- `@vue-solana/core/token-portfolio` 的 `getTokenPortfolio(client, owner, options?)`：将经典 SPL 账户聚合为 `{ accounts, byMint, totals, unresolvedMints }`，可用时解析 mint decimals，否则回退到解析后的账户 decimals。接受 `commitment`、`abortSignal` 和 `programId`（默认为经典 SPL Token 程序）。Token-2022 账户通过 `@vue-solana/core/token-portfolio-2022` 的 `getTokenPortfolio2022()` 单独读取。

```ts
import { getTokenBalance } from "@vue-solana/core/token-accounts";

const balance = await getTokenBalance(client, mint, owner);
if (balance) {
  console.log(`${balance.amount} (${balance.decimals} decimals)`);
}
```

### Solana Pay

Solana Pay 辅助函数直接基于 `@solana/kit` 实现；无需额外的 Solana Pay 包或 `gill`。

- `encodeURL(fields)` / `encodeTransferRequestURL(fields)` / `encodeTransactionRequestURL(fields)`：构建 `solana:` 转账或交易请求 URL。`amount` 是以 lamport 为单位的 `bigint`，会编码为十进制 SOL 字符串。
- `parseURL(value)`：校验并解析转账请求，返回带类型的 `recipient`、`amount`、`splToken`、`reference`、`label`、`message` 和 `memo` 字段。协议、收款方、代币 mint、引用、金额无效或 URL 格式错误时抛出 `ParseURLError`。
- `createQR(url, size?, background?, color?)`：将二维码渲染为 SVG 字符串。`createQRDataURL()` 和 `createQRCanvas()` 提供其他渲染目标。`qrcode` 编码器按需延迟加载，因此只使用 URL 的消费者不会把它打进 bundle。
- `createRecipient(address)`、`createSPLToken(address)`、`isValidSolanaAddress(value)`：地址校验辅助函数。
- `createSolanaPayReference()` 和 `verifySolanaPayPayment()` 位于 `@vue-solana/core/solana-pay-confirmation`；`getSolanaPayPaymentStatus()` 位于 `@vue-solana/core/solana-pay-status`。

```ts
import { createQR, encodeURL, parseURL } from "@vue-solana/core/solana-pay";
import { address } from "@vue-solana/core/kit";

const url = encodeURL({
  recipient: address("PASTE_A_SOLANA_ADDRESS"),
  amount: 100_000_000n,
  label: "Example store",
});

const parsed = parseURL(url.toString());
const svg = await createQR(url);
```

引用值是 Kit `Address` 字符串。使用 `parseURL()` 解析扫描器输出，并在签名前向用户展示收款方、金额、代币、标签和消息。

### 错误和超时

- `SolanaError`：规范化错误类，带稳定 `code` 和可选原始 `cause`。
- `RpcTransportError`：重试/故障转移传输层耗尽尝试预算时抛出的子类。其 `code` 为 `RPC_FAILURE`，`cause` 是最终底层错误，`details` 携带 `attempts`、`endpointsTried`、`failoverExhausted`、`lastEndpointIndex` 和最终 `statusCode`，且不包含端点 URL。
- `createSolanaError(code, message, options?)`：创建规范化 Solana 错误。
- `isSolanaError(error)`：把 unknown error 收窄为 `SolanaError`。
- `normalizeSolanaError(cause, fallbackCode, fallbackMessage?, options?)`：把未知失败转换为 `SolanaError`，并把常见钱包拒绝映射到 `USER_REJECTED`。
- `withTimeout(promise, timeoutMs, createError?, options?)`：用调用方提供的超时错误与 promise 竞争。对 `NaN`/负数超时拒绝 `INVALID_INPUT`；`{ signal }` 以 signal 的原因中止等待，`{ code, message }` 设置默认超时错误。
- `withSolanaTimeout(promise, timeoutMs, message)`：用 `TRANSACTION_TIMEOUT` 错误与 promise 竞争。

## 错误模型

Vue Solana 会把常见的钱包、RPC、地址、交易和存储失败规范化为 `SolanaError`。应用应基于稳定的 `error.code` 值分支，而不是解析 adapter 或 RPC 消息。

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "USER_REJECTED":
        // The user declined a wallet prompt.
        break;
      case "TRANSACTION_TIMEOUT":
        // 操作超时；重试前请检查签名状态。
        break;
      case "TRANSACTION_NOT_FOUND":
        // 签名从未落地；可安全重试。
        break;
      case "TRANSACTION_FAILED":
        // 交易在链上失败；请查看 error.cause。
        break;
      case "RPC_FAILURE":
        // RPC 或确认失败。重试/故障转移传输层会通过
        // RpcTransportError 附加非机密的尝试详情。
        console.error(error.cause);
        break;
    }
  }
}
```

稳定错误 code 包括：

- `NO_WALLET_SELECTED`
- `WALLET_NOT_CONNECTED`
- `WALLET_FEATURE_UNSUPPORTED`
- `WALLET_FAILURE`
- `USER_REJECTED`
- `INVALID_SIGNATURE`
- `INVALID_ADDRESS`
- `INVALID_INPUT`
- `TRANSACTION_TIMEOUT`
- `TRANSACTION_NOT_FOUND`
- `TRANSACTION_FAILED`
- `REDIRECT_TIMEOUT`
- `DECRYPTION_FAILED`
- `MISSING_CLIENT_CAPABILITY`
- `RPC_FAILURE`
- `STORAGE_FAILURE`

`SolanaError.cause` 保留原始钱包 adapter、RPC、解析或存储错误用于调试。除非应用明确信任该来源，否则不要向最终用户展示原始 `cause` 详情。

## Buffer Polyfill

序列化 Solana 交易的浏览器代码可能需要 Node 兼容的 `Buffer` 全局。在交易代码之前用 `@vue-solana/core/buffer-polyfill` 的 `installSolanaBufferPolyfill()` 初始化它。仅剩的包自有类型 shim 覆盖此 polyfill 导入的浏览器 `buffer/` subpath。

三个包都标记了 `"sideEffects": false`，因此 bundler 可以删除任何绑定未被使用的导入。请像上面的示例一样以 named import 引入 polyfill 并调用它。像 `import "@vue-solana/core/buffer-polyfill"` 这样的副作用导入不会安装任何东西，因为该 subpath 只导出函数。
