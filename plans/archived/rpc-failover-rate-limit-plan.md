# RPC Failover And Rate-Limit Handling Plan

Add an opt-in RPC transport layer that retries rate-limited requests and can fail over across multiple HTTP RPC endpoints, without changing the default single-endpoint behavior or breaking the existing Kit client surface.

Roadmap status: "Later — keep here until each has a dedicated plan." This file is that plan.

Status: shipped and archived (PR #191). The changeset is staged for the next minor; the roadmap entry stays descriptive until that version ships.

## Why

Apps using public or shared RPC providers hit `429` rate limits and transient transport failures. Today `@vue-solana/core` builds a single-endpoint Kit RPC (`packages/core/src/kit.ts` via `createDefaultRpcTransport`) and every composable surfaces raw `RPC_FAILURE`. There is no retry, no backoff, and no failover. This is production-relevant, but the API touches the client construction boundary and subscription behavior, so it needs a deliberate design.

## Goals / Non-goals

- Goals: opt-in rate-limit retry with backoff; opt-in ordered endpoint failover for HTTP RPC; preserve the default client behavior exactly when not configured; keep Kit-first (no new RPC client dependency); clear observability/hooks.
- Non-goals: no hosted RPC product, no automatic provider discovery, no load-balancing scheduler beyond simple ordered/round-robin policy, no caching layer, no indexer, no breaking change to `createSolanaClient()` / `createReadOnlySolanaClient()` defaults, no secret management.

## Design Constraints

- Default remains a single endpoint with current behavior (no retries, no failover) unless configured.
- No new runtime dependency. Build on Kit transport primitives (`createDefaultRpcTransport` / custom transport) and existing core utilities.
- Do not duplicate Kit RPC API types; keep `SolanaClient` / `ReadOnlySolanaClient` shapes intact.
- Keep `@solana/kit` single-copy discipline (`pnpm-workspace.yaml` override remains authoritative).
- Never log or expose endpoint credentials placed in URLs; treat endpoint URLs as potentially secret.
- Size discipline: core-only transport logic; no new Vue/Nuxt bundle weight beyond config pass-through/types.

## [x] Config Surface (core)

Shipped: `SolanaConfig` and `ReadOnlySolanaClientConfig` take ordered `endpoints` after the primary `endpoint` plus a nested `transport` object (`retry`, `failover`). `endpoint` still works alone, and `resolveSolanaEndpoints()` returns the deduped ordered list. Retryable failures are HTTP 429/408/5xx and network/timeout errors, JSON-RPC rate-limit messages inside an HTTP 200 body, and `Retry-After` is honoured. Aborts never retry. Exhausted attempts throw `RpcTransportError` with `RPC_FAILURE`, the last error as `cause`, and non-secret attempt details.

- Extend `SolanaConfig` (and `ReadOnlySolanaClientConfig` where applicable) with an opt-in failover/retry config, e.g.:
  - `endpoints?: string[]` (or `rpcEndpoints`) ordered HTTP endpoints; `endpoint` remains the primary/single form.
  - `transport?: { retry?: { maxAttempts?: number; backoffMs?: number; maxBackoffMs?: number; jitter?: boolean; retryOn?: (error, context) => boolean }; failover?: { strategy?: "ordered" | "round-robin"; onFailover?: (info) => void } }`
  - Keep names finalization as an implementation decision, but preserve backward compat: existing `endpoint` keeps working.
- Define what counts as rate-limited / retryable:
  - HTTP 429 and provider rate-limit RPC errors => retryable (respect `Retry-After` when available).
  - Transient network/5xx/timeouts => retryable for idempotent reads; be conservative for send/ mutation methods (default: do not blindly replay `sendTransaction`/`sendRawTransaction` unless explicitly safe/idempotent by signature semantics are confirmed).
  - AbortSignal aborts => never retry.
- Normalize surfaced errors to existing `RPC_FAILURE` with cause/details; add typed metadata (endpoint index, attempts) without leaking secrets.

## [x] Transport Implementation (core)

Shipped: `packages/core/src/rpc-transport.ts` exports `createSolanaRpcTransport()` and wraps Kit's default transport per endpoint. `createSolanaClient()` and `createReadOnlySolanaClient()` both use it and keep the stock transport when nothing is configured. Per-request attempt loops are bounded; `ordered` walks the endpoint list once and sticks to the last entry, `round-robin` cycles.

- Add a small internal transport wrapper in core (e.g. `packages/core/src/rpc-transport.ts`) that:
  - wraps Kit's default HTTP transport per endpoint;
  - applies retry/backoff for retryable failures;
  - advances to next endpoint on configured failover conditions;
  - preserves request/response shape expected by Kit RPC.
- Integrate in `buildSolanaClient()` and `createReadOnlySolanaClient()` so both full and read-only clients benefit.
- Ensure commitment/default-RPC-config behavior remains identical to current code (current `buildSolanaClient`/`createReadOnlySolanaClient` logic around `DEFAULT_RPC_CONFIG` must not regress).
- Keep per-request attempt budget bounded (no infinite retries).

## [x] Subscriptions (explicit decision)

Option A shipped: retry/failover applies to HTTP RPC only. `wsEndpoint` / `rpcSubscriptions` are untouched, and the `SolanaClient` / `ReadOnlySolanaClient` shapes are unchanged.

- Decide and document scope before coding:
  - Option A (recommended first slice): failover/retry applies to **HTTP RPC only**; `rpcSubscriptions` keeps single `wsEndpoint` (documented limitation). Simplest, no subscription-replay semantics.
  - Option B: add `wsEndpoints` failover for subscriptions with reconnect/re-subscribe handling.
- If Option A: config/types must make this unambiguous (`wsEndpoint` unchanged; no fake ws failover). Add roadmap/docs note.
- If Option B: handle subscription restart, slot/notification continuity caveats, and abort/dispose semantics; requires dedicated tests. Do not half-ship.

## [x] Vue / Nuxt Surface

Shipped: Vue gains types (`SolanaContext.endpoints`, `useRpc().endpoints`, and the root `RpcTransportError` / `RpcTransportFailureDetails` exports). Nuxt forwards declarative `endpoints` / `transport` fields through public runtime config and strips the `retryOn`, `onRetry`, and `onFailover` hooks because public config must be serializable; apps that need the hooks set `clientPlugin: false` and install the plugin themselves (with no secret-bearing URL). `@vue-solana/nuxt/server` accepts `endpoints` / `transport` for server-side reads, and the SSR runtime context forwards both to `createReadOnlySolanaClient()`. Wallet/payer stripping rules are unchanged.

- Vue: no new composable required; config flows through `createSolanaClient()` / plugin options. Export any new public config/types from core/vue barrels only if needed by consumers (type-only).
- Nuxt: pass through new public-safe config keys in module/runtime config merge/strip logic (`packages/nuxt/src/module.ts`, runtime plugin) — but only non-secret fields. Endpoint URLs may contain API keys; document that secret-bearing endpoints must not go in public runtime config and should be used via server routes / server client.
- Nuxt server: `@vue-solana/nuxt/server` should accept failover config for server-side HTTP reads (safe because server-only).
- Keep `wallet`/`payer`/`payerSecretKey` stripping rules unchanged.

## [x] Observability / Errors

Shipped: `onRetry` / `onFailover` receive non-secret events; nothing logs by default. `RpcTransportError` is in `isSolanaError`'s structural name list, so `normalizeSolanaError` preserves it, and aborts surface as aborts.

- Optional callback/hook for failover/retry events (endpoint switched, retry scheduled) for app logging/metrics; no console noise by default.
- Error objects/codes: reuse `RPC_FAILURE`/`normalizeSolanaError`; attach non-secret context (attempt count, whether failover exhausted) in a typed, documented way.
- Ensure abort/cancellation surfaces as abort (existing `AbortError` behavior), not as failover.

## [x] Tests

Shipped: `packages/core/src/rpc-transport.test.ts` covers 429 / HTTP-200 rate-limit / 503 retries, provider errors delivered with HTTP 200 (default classification and a custom `retryOn`), transport timeouts, Safari's `TypeError: Load failed`, abort passthrough, non-retryable passthrough, the mutation guard, `Retry-After`, jitter bounds, both failover strategies, exhaustion details/cause, validation, read-only + full client integration, and unchanged ws subscriptions. Nuxt module tests cover config forwarding and hook stripping through `loadNuxt`, and `server-plugin.test.ts` asserts the SSR context forwards `endpoints` / `transport` to the read-only client.

- Core unit tests: retry on 429/503/network error, no retry on abort, backoff/jitter bounds, failover order, exhausted endpoints => `RPC_FAILURE`, send-transaction not unsafely replayed (per decided rule), `createReadOnlySolanaClient` parity.
- Integration-style test with a fake transport/server returning 429 then success, and endpoint-down then second-endpoint success.
- Subscription behavior test confirming documented scope (no regression; ws unchanged for Option A).
- Nuxt module tests: config merge/strip includes new keys correctly; no secret leakage into public runtime config expectations.
- Size/pack checks: no new dependency, no bundle-size regression.

## [x] Docs

Shipped: `guides/rpc-and-clusters.md` (Retry and Failover), `packages/core.md`, `packages/nuxt.md`, and `troubleshooting.md` (429) updated in English and all six locales; the roadmap moves RPC failover to Planned until the release; `knowledge-bundle/` core and Nuxt references updated; the llms surface is regenerated.

- English docs: `apps/docs/content/guides/rpc-and-clusters.md` (new failover/rate-limit section), `apps/docs/content/packages/core.md` config/API, Nuxt server docs, troubleshooting note for 429s.
- Mirror to all locale guides/package docs (`de`, `es`, `fr`, `ja`, `ko`, `zh`) with identical structure.
- `knowledge-bundle/` core/nuxt references updated.
- Roadmap: move item from “Later” to “Planned/This plan” only when implementation starts; after ship, mark shipped with version (do not pre-mark).

## [x] Release / Verification

Shipped: `.changeset/rpc-failover-rate-limit.md` (minor for core/vue/nuxt). All gates pass: format, lint, test (1380 tests), typecheck, build:packages, build:examples, docs build, check:entries, check:esm-map, check:externals, size:packages, pack:size (core budget raised to 64,000 after the measured 62,714), smoke:standalone-installs, smoke:docs-surface, test:e2e.

- Changeset: minor for `@vue-solana/core` (and `@vue-solana/vue`/`@vue-solana/nuxt` if public types/config surface changes). Confirm semver impact.
- Run: `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs build`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm size:packages`, `pnpm pack:size`, `pnpm smoke:standalone-installs`, `pnpm smoke:docs-surface`, `pnpm test:e2e`.

## Acceptance Criteria

- With default config, behavior is identical to today (single endpoint, no retries).
- With failover configured, a 429/transient failure can retry and/or move to the next endpoint and succeed.
- Aborted requests do not retry or fail over.
- No secret-bearing endpoint config is required in Nuxt public runtime config; server-side path is documented.
- Subscription behavior is explicitly documented (and tested) per chosen scope.
- No new dependencies; package size/bundle guards stay green.

## Open Decisions (resolved)

- HTTP-only failover first (Option A) vs HTTP + WS failover (Option B) — Option A.
- Safe default for retrying transaction-send methods — never replay `sendTransaction`, `sendRawTransaction`, or `requestAirdrop`; a custom `retryOn` can widen the rule.
- Whether failover state is per-client or per-request — per-request; `ordered` walks once then sticks to the last endpoint, `round-robin` cycles.
- Public config naming (`endpoints` vs `rpcEndpoints`, nested `transport` vs flat options) — `endpoints` plus nested `transport`, consistent with the existing `SolanaConfig`.
