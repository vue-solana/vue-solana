---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add opt-in HTTP RPC retry and endpoint failover. `SolanaConfig` gains `endpoints` (ordered HTTP fallbacks after the primary `endpoint`) and `transport` (`retry` with attempts/backoff/jitter/`retryOn`/`onRetry`, and `failover` with `ordered` or `round-robin` plus `onFailover`). Both full and read-only clients use the new `createSolanaRpcTransport()` wrapper, which retries HTTP `408`/`429`/`5xx`, provider rate-limit JSON-RPC errors and common transient network failures, honours `Retry-After`, never retries aborted requests, and never replays `sendTransaction`, `sendRawTransaction`, or `requestAirdrop` under the default policy. Exhausted attempts throw `RpcTransportError` (code `RPC_FAILURE`, non-secret `details`); non-retryable errors pass through unchanged. Failover is HTTP-only, so `wsEndpoint` and `rpcSubscriptions` keep their single-endpoint behavior. With no `endpoints` or `transport` configured, behavior is identical to previous releases. Nuxt forwards `endpoints` and declarative transport settings through public runtime config, strips the function hooks, and `@vue-solana/nuxt/server` accepts the same options for private server-side reads (the SSR context client uses them too). Vue's `useRpc()` also exposes the resolved `endpoints` list.
