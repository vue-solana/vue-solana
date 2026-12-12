---
title: Roadmap
description: Planned features and improvements for Vue Solana.
ogSection: Roadmap
surroundOrder: 22
---

The packages are stable for production use with RPC reads, wallet discovery and connection, balance lookup, transactions, account reads, message signing, normalized error handling, Sign In With Solana, batch transaction signing and sending, transaction planning, SWR cache adapters, SPL token helpers, fee and compute-budget policy, transaction diagnostics, token portfolios, and reactive program-client adapters. This roadmap describes what comes next, ordered by impact rather than tied to a specific release.

## Current Audit And Next Steps

The 2026-11-18 audit list shipped through the feature queue plan in 4.6.0–4.10.0: fee and compute-budget policy in 4.6.0, the transaction diagnostics join in 4.7.0, token and portfolio reads in 4.8.0, program-client reactivity in 4.9.0, and bundle and SSR polish in 4.10.0. Phase 6 closed the UI-package question for this cycle. Work on the remaining items below only after a dedicated plan exists:

| Priority | Item                                                                                              | Status                                                                                                                          | Next step                                                                                                                                                                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shipped  | Fee/compute-budget policy                                                                         | Shipped in 4.6.0 through `resolveFeePolicy()`, `useComputeBudget()`, `useFeePolicy()`, and `useSolanaComputeBudget()`           | Policy over Kit's compute-budget setters with local spend caps; it never signs or sends. See [Transactions](/guides/transactions).                                                                                                                                                         |
| Shipped  | Transaction diagnostics join                                                                      | Shipped in 4.7.0 through `@vue-solana/core/diagnostics`, `useTransactionDiagnostics()`, and `useSolanaTransactionDiagnostics()` | Pure, RPC-free join of history, simulation, errors, fee budget, and app-supplied labels. See [Errors](/guides/errors).                                                                                                                                                                     |
| Shipped  | Token/portfolio reads                                                                             | Shipped in 4.8.0 through `getTokenPortfolio()`, `useTokenPortfolio()`, and `useSolanaTokenPortfolio()`                          | Classic SPL first; Token-2022 stays behind the opt-in subpath. See [Account Reads](/guides/account-reads).                                                                                                                                                                                 |
| Shipped  | Program-client reactivity                                                                         | Shipped in 4.9.0 through `useProgramAccount()`, `useProgramEvents()`, and `useProgramInstruction()`                             | Reactive adapters around Codama-generated clients; no codegen or registry. See [Account Reads](/guides/account-reads).                                                                                                                                                                     |
| Shipped  | Bundle and SSR polish                                                                             | Shipped in 4.10.0                                                                                                               | Crypto-free iOS discovery cut the plugin's eager import by about 20%; SSR read patterns are documented and the size guards stay green. See [RPC and Clusters](/guides/rpc-and-clusters).                                                                                                   |
| Shipped  | Transaction simulation helpers                                                                    | Shipped in 4.3.0 through `simulateTransaction()`, `useSimulateTransaction()`, and `useSolanaSimulateTransaction()`              | Record archived in [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md).                                                                                                                          |
| Shipped  | Nuxt server RPC utilities                                                                         | Shipped in 4.4.0 through `@vue-solana/nuxt/server` (`createServerSolanaClient()`, `useServerSolanaClient()`).                   | See the Server-Side RPC During SSR section in the Nuxt package docs.                                                                                                                                                                                                                       |
| Shipped  | Transaction history                                                                               | Shipped in 4.5.0 through `getTransactionHistory()`, `useTransactionHistory()`, and `useSolanaTransactionHistory()`.             | Record archived in [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md).                                                                                                                                    |
| Decided  | UI component package                                                                              | Closed for this cycle; no `@vue-solana/ui` package                                                                              | Keep the copyable recipes and collect requests through the [UI recipe request form](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). See the [decision record](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md). |
| Later    | Versioned docs, additional iOS wallets, Anchor helpers, desktop native wallets, advanced indexing | Missing or deferred; larger API or architecture commitments                                                                     | Keep here until each has a dedicated plan.                                                                                                                                                                                                                                                 |

Two older items are already covered: real-time subscriptions are implemented through `useSubscription()`, `useTrackedData()`, and the SWR adapters. The checked “desktop native wallets” item in `plans/deferred/native-wallet-plan.md` records a deferred decision, not an implementation. The SWR adapters stay dependency-free; a TanStack Query adapter is not planned unless apps start duplicating the same cache and refresh wiring.

## Transactions

### Transaction Simulation Helpers

Shipped: `simulateTransaction()` in core, `useSimulateTransaction()` in Vue, and `useSolanaSimulateTransaction()` in Nuxt simulate transactions before submission so apps can preview fees, account changes, and likely failures without spending SOL.

### Fee and Compute Budget Policy

Shipped in 4.6.0: `resolveFeePolicy()` in core, `useComputeBudget()` and `useFeePolicy()` in Vue, and `useSolanaComputeBudget()` in Nuxt choose and cap a budget over Kit's compute-budget setters. Values are estimates rather than guarantees, spend caps are enforced locally, and the helper never signs or sends. See [Transactions](/guides/transactions).

### Transaction Diagnostics Join

Shipped in 4.7.0: `buildDiagnosticReport()` and `createTransactionDiagnostics()` in core, `useTransactionDiagnostics()` in Vue, and `useSolanaTransactionDiagnostics()` in Nuxt join history, simulation, normalized errors, fee budget, and app-supplied program labels into one report. The builder is pure and RPC-free; it does not decode instructions, interpret memos, or retry. See [Errors](/guides/errors).

## Account Reads

### Token Portfolio

Shipped in 4.8.0: `getTokenPortfolio()` aggregates classic SPL token accounts by mint with resolved decimals, UI amounts, and totals, and `useTokenPortfolio()` with `useSolanaTokenPortfolio()` exposes the reactive read. Token-2022 stays behind the opt-in `@vue-solana/core/token-portfolio-2022` subpath, and prices or metadata remain the app's job. See [Account Reads](/guides/account-reads).

### Generated Program Clients

Shipped in 4.9.0: `useProgramAccount()`, `useProgramEvents()`, and `useProgramInstruction()` wrap Codama-generated clients with reactive decoded reads, live events, and an explicit `send()`. There is no IDL parsing, codegen, program registry, or automatic submission. See [Account Reads](/guides/account-reads).

## Bundle And SSR

Shipped in 4.10.0: iOS wallet discovery moved to the crypto-free `@vue-solana/core/ios-wallet-discovery` entry and the encrypted deep-link and callback code loads on demand, cutting the `createSolanaPlugin` eager import by about 20%. The read composables stay inert during SSR, server-side read patterns are documented, and `wallet`, `payer`, and `payerSecretKey` never enter public runtime config. See [RPC and Clusters](/guides/rpc-and-clusters).

## Ecosystem Integrations

### Desktop Native Wallet Support

Desktop native wallet support through protocol links via the unified wallet flows.

### Additional iOS Wallet Providers

Support more iOS browser wallets beyond the current Phantom, Solflare, and Backpack universal links.

### Anchor Provider And Program Helpers

An Anchor provider and helpers for Anchor program accounts and instructions.

### Wallet Modal Or UI Package

Closed for this cycle: keep the copyable recipes in the wallet and transaction guides as the default answer, and collect requests through the [UI recipe request form](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml). If the demand and ownership trigger ever fires, the first package would be an opt-in, unstyled, slot-driven `@vue-solana/ui@0.x`; see the [UI decision record](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md).

### Nuxt Server RPC Utilities

Shipped in 4.4.0: `createServerSolanaClient()` and `useServerSolanaClient()` from `@vue-solana/nuxt/server` read Solana data from Nitro server routes without exposing secrets.

### Versioned Docs

Versioned docs: an archived legacy docs build under `/v1/` with a `v1 | latest` dropdown and old-URL redirects, for users who have not yet migrated to the Kit path.

## Resilience And Advanced Patterns

### RPC Provider Failover

Opt-in HTTP retry and endpoint failover: `endpoints` adds ordered fallbacks after `endpoint`, and `transport` configures bounded retry/backoff with an `ordered` or `round-robin` strategy. The default single-endpoint, single-attempt behavior is unchanged, mutation requests are never replayed under the default policy, and WebSocket subscriptions keep their single `wsEndpoint`. See [RPC and Clusters](/guides/rpc-and-clusters#retry-and-failover).

### Advanced Account Indexing

Advanced program account indexing patterns and caching.
