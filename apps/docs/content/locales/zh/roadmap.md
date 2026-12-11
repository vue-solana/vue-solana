---
title: 路线图
description: Vue Solana 规划中的功能与改进。
ogSection: 路线图
surroundOrder: 22
---

这些包在生产环境中已经稳定支持 RPC 读取、钱包发现与连接、余额查询、交易、账户读取、消息签名、标准化错误处理、Sign In With Solana、批量交易签名与发送、交易规划、SWR 缓存适配器、SPL token 辅助函数、手续费与计算预算策略、交易诊断、token 投资组合以及面向程序客户端的响应式适配器。本路线图描述接下来的计划，按影响力排序，而不与特定版本绑定。

## 当前审查结果与下一步

2026 年 11 月 18 日审查中列出的项目已通过功能队列计划在 4.6.0–4.10.0 中发布：手续费与计算预算策略在 4.6.0，交易诊断合并在 4.7.0，token 与投资组合读取在 4.8.0，程序客户端响应式支持在 4.9.0，包体积与 SSR 打磨在 4.10.0。第 6 阶段已为本周期关闭 UI 包问题。只有在存在专项计划后才推进下面剩余的事项：

| 优先级  | 项目                                                                         | 状态                                                                                                                      | 下一步                                                                                                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shipped | 手续费／计算预算策略                                                         | 已于 4.6.0 通过 `resolveFeePolicy()`、`useComputeBudget()`、`useFeePolicy()` 和 `useSolanaComputeBudget()` 发布           | 在 Kit 计算预算 setter 之上提供策略，支出上限在本地执行；从不签名或发送。参见[交易](/zh/guides/transactions)。                                                                                                                              |
| Shipped | 交易诊断合并                                                                 | 已于 4.7.0 通过 `@vue-solana/core/diagnostics`、`useTransactionDiagnostics()` 和 `useSolanaTransactionDiagnostics()` 发布 | 纯函数、不依赖 RPC 地合并历史、模拟、错误、手续费预算和应用提供的标签。参见[错误](/zh/guides/errors)。                                                                                                                                      |
| Shipped | Token／投资组合读取                                                          | 已于 4.8.0 通过 `getTokenPortfolio()`、`useTokenPortfolio()` 和 `useSolanaTokenPortfolio()` 发布                          | 先支持经典 SPL token；Token-2022 保留在可选 subpath 之后。参见[账户读取](/zh/guides/account-reads)。                                                                                                                                        |
| Shipped | 程序客户端响应式支持                                                         | 已于 4.9.0 通过 `useProgramAccount()`、`useProgramEvents()` 和 `useProgramInstruction()` 发布                             | 围绕 Codama 生成客户端的响应式适配器；不做代码生成，也不维护注册表。参见[账户读取](/zh/guides/account-reads)。                                                                                                                              |
| Shipped | 包体积与 SSR 打磨                                                            | 已于 4.10.0 发布                                                                                                          | 不含加密代码的 iOS 发现入口使插件的 eager import 减少约 20%；SSR 读取模式已写入文档，体积守卫保持通过。参见 [RPC 与集群](/zh/guides/rpc-and-clusters)。                                                                                     |
| Shipped | 交易模拟辅助函数                                                             | 已于 4.3.0 通过 `simulateTransaction()`、`useSimulateTransaction()` 和 `useSolanaSimulateTransaction()` 发布              | 记录已归档至 [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md)。                                                                                |
| Shipped | Nuxt 服务端 RPC 工具                                                         | 4.4.0 起通过 `@vue-solana/nuxt/server`（`createServerSolanaClient()`、`useServerSolanaClient()`）提供。                   | 参见 Nuxt 包文档中的「SSR 期间的服务器端 RPC」一节。                                                                                                                                                                                        |
| Shipped | 交易历史                                                                     | 已于 4.5.0 通过 `getTransactionHistory()`、`useTransactionHistory()` 和 `useSolanaTransactionHistory()` 发布              | 记录已归档至 [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md)。                                                                                          |
| Decided | UI 组件包                                                                    | 本周期已关闭；不提供 `@vue-solana/ui` 包                                                                                  | 保留可复制的配方，并通过 [UI 配方表单](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)收集需求。参见[决策记录](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md)。 |
| 之后    | 版本化文档、更多 iOS 钱包提供方、Anchor 辅助函数、桌面原生钱包、高级账户索引 | 缺失或已延期；涉及较大的 API 或架构投入                                                                                   | 在各自有专项计划前保留在此处。                                                                                                                                                                                                              |

较早的两项已覆盖：实时订阅已通过 `useSubscription()`、`useTrackedData()` 和 SWR 适配器实现。`plans/deferred/native-wallet-plan.md` 中已勾选的“桌面原生钱包”记录的是延期决定，而不是实现。SWR 适配器保持零依赖；在多个应用开始重复相同的缓存与刷新接线之前，不会计划 TanStack Query 适配器。

## 交易

### 交易模拟辅助函数

已发布：core 中的 `simulateTransaction()`、Vue 中的 `useSimulateTransaction()` 和 Nuxt 中的 `useSolanaSimulateTransaction()` 可在提交前模拟交易，让应用无需花费 SOL 就能预览手续费、账户变化和可能的失败。

### 手续费与计算预算策略

已于 4.6.0 发布：core 的 `resolveFeePolicy()`、Vue 的 `useComputeBudget()` 和 `useFeePolicy()`、Nuxt 的 `useSolanaComputeBudget()` 在 Kit 计算预算 setter 之上选择并限制预算。数值是估算而非保证，支出上限在本地执行，辅助函数从不签名或发送。参见[交易](/zh/guides/transactions)。

### 交易诊断合并

已于 4.7.0 发布：core 的 `buildDiagnosticReport()` 和 `createTransactionDiagnostics()`、Vue 的 `useTransactionDiagnostics()`、Nuxt 的 `useSolanaTransactionDiagnostics()` 将历史、模拟、标准化错误、手续费预算和应用提供的程序标签合并为一个报告。该构建器为纯函数且不依赖 RPC；它不解码指令、不解释 memo，也不重试。参见[错误](/zh/guides/errors)。

## 账户读取

### Token 投资组合

已于 4.8.0 发布：`getTokenPortfolio()` 按 mint 聚合经典 SPL token 账户，解析 decimals、UI 金额与合计，`useTokenPortfolio()` 与 `useSolanaTokenPortfolio()` 提供响应式读取。Token-2022 保留在可选的 `@vue-solana/core/token-portfolio-2022` subpath 之后，价格或元数据仍由应用负责。参见[账户读取](/zh/guides/account-reads)。

### 生成的程序客户端

已于 4.9.0 发布：`useProgramAccount()`、`useProgramEvents()` 和 `useProgramInstruction()` 用响应式解码读取、实时事件和显式 `send()` 封装 Codama 生成的客户端。不涉及 IDL 解析、代码生成、程序注册表或自动提交。参见[账户读取](/zh/guides/account-reads)。

## 包体积与 SSR

已于 4.10.0 发布：iOS 钱包发现迁移到不含加密代码的 `@vue-solana/core/ios-wallet-discovery` 入口，加密的 deep link 与回调代码按需加载，使 `createSolanaPlugin` 的 eager import 减少约 20%。读取类 composable 在 SSR 期间保持惰性，服务器端读取模式已写入文档，`wallet`、`payer` 和 `payerSecretKey` 永不进入公开 runtime 配置。参见 [RPC 与集群](/zh/guides/rpc-and-clusters)。

## 生态集成

### 桌面原生钱包支持

通过统一钱包流程的协议链接支持的桌面原生钱包。

### 更多 iOS 钱包提供方

在现有 Phantom、Solflare 和 Backpack 通用链接之外，支持更多 iOS 浏览器钱包。

### Anchor provider 与程序辅助函数

面向 Anchor 程序账户与指令的 provider 及辅助函数。

### 专属钱包弹窗或 UI 包

本周期已关闭：默认答案仍是钱包与交易指南中的可复制配方，需求通过 [UI 配方表单](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)收集。如果需求与负责人触发条件将来满足，首个包将是可选的、无样式的、基于 slot 的 `@vue-solana/ui@0.x`；参见 [UI 决策记录](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md)。

### Nuxt 服务器 RPC 工具

4.4.0 已提供：`@vue-solana/nuxt/server` 的 `createServerSolanaClient()` 和 `useServerSolanaClient()` 可在 Nitro 服务器路由中读取 Solana 数据，且不会暴露密钥。

### 版本化文档

在 `/v1/` 下归档的旧版文档构建，带 `v1 | latest` 下拉与旧 URL 重定向，服务尚未迁移到 Kit 路径的用户。

## 韧性与高级模式

### RPC 提供方故障转移

可选的 HTTP 重试与端点故障转移：`endpoints` 在 `endpoint` 之后添加有序后备端点，`transport` 使用 `ordered` 或 `round-robin` 策略配置有上限的重试/退避。默认的单端点、单次尝试行为保持不变，写入在默认策略下不会重放，WebSocket 订阅保留单一的 `wsEndpoint`。参见 [RPC 与集群](/zh/guides/rpc-and-clusters#retry-and-failover)。

### 高级账户索引

高级程序账户索引模式与缓存。
