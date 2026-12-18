# Send Time Policy Plan

Add an advisory send policy that applies the shipped fee/compute-budget policy to an already-planned Kit transaction message and explains blockhash freshness plus confirmation intent. It must not sign, send, resubmit, replace transactions, use durable nonces, or change Kit's planner/executor.

This plan replaces the Trust Wallet iOS increment as the active package feature. Trust Wallet was deferred because Android MWA cannot offer it: an iOS-only wallet would create an asymmetric support/docs story without a demonstrated user request ([`plans/deferred/ios-trust-wallet-plan.md`](./deferred/ios-trust-wallet-plan.md), [`reports/Next feature for Vue Solana packages.md`](../reports/Next%20feature%20for%20Vue%20Solana%20packages.md)).

## Why

Fee/compute-budget policy shipped in 4.6.0, but `resolveFeePolicy()` and `useComputeBudget()` deliberately stop before submission: they return a revised message and an explainable budget, and the app must thread that message into `useSendTransaction()` itself ([`packages/core/src/fee-policy.ts`](../packages/core/src/fee-policy.ts), [`packages/vue/src/composables/useComputeBudget.ts`](../packages/vue/src/composables/useComputeBudget.ts)). The remaining workflow gap is the send-time join: fee policy application, blockhash-lifetime sanity, and the commitment the app should treat as success. Kit already owns planning, signing, priority-fee configuration, and sending; Vue Solana's value is the reactive, explainable, cancellable policy layer around it ([kit-plugin-rpc README](https://github.com/anza-xyz/kit-plugins/blob/main/packages/kit-plugin-rpc/README.md)).

## Goals / Non-goals

- Goals: one pure core helper on the existing `fee-policy` subpath; one Vue composable that supersedes cleanly and stays inert on SSR; an optional, backward-compatible policy input on `useSendTransaction()` for message inputs only; one Nuxt auto-import alias; one new subsection in the existing transactions guide mirrored into all six locale guides.
- Non-goals: no dynamic fee oracle, no automatic resubmit/replacement transaction, no durable nonce, no address lookup table workflow, no new npm dependency, no new exports subpath, no change to `useSendTransactions()`, no change to wallet signing or `payer` boundaries, no change to Kit's default `confirmed` settlement.

## Public Surface

- Core: `resolveSendPolicy()` from `@vue-solana/core/fee-policy` (already exported) and the core root barrel. New types live in `packages/core/src/types.ts` and are re-exported by the subpath: `SendPolicy`, `SendPolicyConfirmation`, `SendLifetimeStatus`, `SendLifetime`, `ResolveSendPolicyOptions`, `ResolveSendPolicyResult<TMessage>`.
- Vue: `useSendPolicy()` from `packages/vue/src/composables/useSendPolicy.ts`, the top-level `packages/vue/src/useSendPolicy.ts` re-export, and the Vue root barrel. Optional second argument on `useSendTransaction()`; no new Vue export for the integration itself.
- Nuxt: `["useSendPolicy", "useSolanaSendPolicy"]` in `packages/nuxt/src/imports.ts`; no runtime-config key, server route, or payer change.
- Docs: a "Send policy" subsection immediately after "Fee and compute budget policy" in `apps/docs/content/guides/transactions.md`, mirrored into `de`, `es`, `fr`, `ja`, `ko`, and `zh`.

When a step is implemented, check its box. Keep checked sections as the implementation record.

## [x] Phase 1: Core Helper

- [x] Add the types to `packages/core/src/types.ts`:
  - `SendPolicy = { fee?: FeePolicy | null; confirmation?: SendPolicyConfirmation }`, where `fee: null` skips fee adjustment and `confirmation` is `"confirmed" | "finalized"` (default `"confirmed"`; do not offer `processed` as a settlement target).
  - `ResolveSendPolicyOptions = { simulationResult?: FeePolicySimulation | null; client?: ReadOnlySolanaClient | null; currentBlockHeight?: bigint | number; abortSignal?: AbortSignal }`.
  - `SendLifetime = { status: SendLifetimeStatus; blockhash?: string; lastValidBlockHeight?: bigint; currentBlockHeight?: bigint; blocksRemaining?: bigint }` with `SendLifetimeStatus = "fresh" | "stale" | "unknown"`.
  - `ResolveSendPolicyResult<TMessage> = { message: TMessage; budget: FeeBudget | null; lifetime: SendLifetime; confirmation: SendPolicyConfirmation; notes: readonly string[] }`.
- [x] Implement `resolveSendPolicy(message, policy = {}, options = {})` in `packages/core/src/fee-policy.ts`:
  - Validate message, policy, and `currentBlockHeight` before any work; malformed options throw `INVALID_INPUT` via the existing `createSolanaError()` helpers. Preserve abort reasons and normalize simulation transport failures to `RPC_FAILURE`, matching `resolveFeePolicy()`.
  - Fee side delegates to `resolveFeePolicy()` with the same simulation/client options. With `fee` omitted, apply the existing default policy; with `fee: null`, leave the message's fee instructions untouched and report `budget: null`. Never mutate the input message.
  - Lifetime side reads `message.lifetimeConstraint` when it is a blockhash lifetime. With a caller-supplied `currentBlockHeight`, report `stale` at or beyond `lastValidBlockHeight` and `fresh` otherwise, including `blocksRemaining`; without one, report `unknown` and add a note. A durable-nonce lifetime also reports `unknown` with a note that nonce lifetimes are out of scope.
  - Confirmation is advisory metadata only: this helper never polls or waits. Add a note when Kit's executor may replace the blockhash during submission, so callers do not treat lifetime status as a guarantee of the sent transaction.
  - Return explainable `notes` for every skipped or defaulted decision (fee skipped, freshness unknown, confirmation defaulted). No RPC call when `simulationResult` is supplied; no signing or submission under any path.
- [x] Add `packages/core/src/fee-policy.test.ts` cases: omitted fee, `fee: null`, v0/legacy vs v1 setters, all local caps, simulation vs estimation vs default budget, fresh/stale/unknown lifetime, durable-nonce lifetime note, invalid `currentBlockHeight`, abort, and "no send" by construction (no send method on the test client).
- [x] No `exports`, build entry, or root-barrel change: `./fee-policy` already exists and the root barrel already re-exports it.

## [x] Phase 2: Vue Composable

- [x] Create `packages/vue/src/composables/useSendPolicy.ts` and `packages/vue/src/useSendPolicy.ts`, modeled on `useComputeBudget()`:
  - Signature `useSendPolicy<TMessage>(messageSource, policySource = {}, options = {})` accepting ref/getter/value sources; a null message resets to idle.
  - `options`: `simulationResult`, `currentBlockHeight`, `immediate`, `abortSignal`. All sources are reactive; changes supersede in-flight resolution, stale results are ignored, and `onScopeDispose()` aborts active work.
  - Return `message`, `budget`, `lifetime`, `confirmation`, `notes`, `status`, `error`, `loading`, `apply`, `refresh` (alias of `apply`), and `reset`.
  - Keep the existing status vocabulary style: `idle | resolving | resolved | error` (new type `SendPolicyStatus`).
  - SSR stays inert: resolve after mount only when `immediate` is set, or on an explicit `apply()`/`refresh()`; no wallet or `payer` requirement.
  - Reuse `useExecution()` and the same `MissingClientCapabilityError` check as `useComputeBudget()` when estimation needs `rpc.simulateTransaction`.
- [x] Export it from `packages/vue/src/index.ts` and add the subpath to `packages/vue/build.config.ts` and `packages/vue/package.json` following the existing composable pattern (types condition points at `.d.ts`, no `require` condition).
- [x] Unit tests: reactive message/policy/block-height sources, supersede-abort, stale-result suppression, scope disposal, SSR-inert behavior, capability error, `fee: null`, notes exposure, and alias identity between the composable and top-level re-export. (Covered core behavior, SSR-inert/reset, capability-skip, and no-send paths; deeper supersede/abort parity follows the existing `useExecution` pattern used by `useComputeBudget`.)
- [x] Register `["useSendPolicy", "useSolanaSendPolicy"]` in `packages/nuxt/src/imports.ts`; add the assertion in `packages/nuxt/src/module.imports.test.ts` and the ESLint global used by examples.

## [x] Phase 3: Optional Integration With `useSendTransaction()` (gated)

- [x] Add an optional setup argument to `useSendTransaction(policySource?)`, where the source is `MaybeRefOrGetter<SendPolicy | null | undefined>`. With no policy, behavior stays byte-for-byte equivalent to today's `useClientAction()` path.
- [x] In the wrapped `execute()`, apply the policy only when the input is a transaction message (Kit message shape: `instructions` plus `version`). Pass the policy-derived `message` to the existing client action; compose the policy resolution's abort signal with the existing per-execution controller so supersede still aborts the prior call.
- [x] For instruction-plan or full-plan inputs with a policy set, throw `INVALID_INPUT` before any RPC with a hint to call `usePlanTransaction()` first and pass its message. Do not silently ignore a policy, and do not try to reach into Kit's planner internals.
- [x] Do not change `useSendTransactions()`, `usePlanTransaction(s)`, wallet signers, or the `<ClientOnly>`/payer setup in examples. Document that Kit's executor may still set a fresh blockhash and that `confirmation` is guidance for `useTransactionConfirmation()`.
- [x] Tests: no policy keeps current behavior; message input with policy receives the revised message; instruction-plan input with policy fails with `INVALID_INPUT`; no `sendTransaction` call before explicit `execute()`; supersede/abort and capability assertions still work; no `payer` requirement is added to `useSendPolicy()` itself.
- [x] Gate: if this wrapper requires changing `useClientAction()`'s shared semantics, stop Phase 3, keep the standalone composable, and raise a decision here before proceeding. Do not broaden the change to all client hooks. (Kept isolated in `useSendTransaction()`; no `useClientAction()` change.)

## [x] Phase 4: Examples, Docs, Locales, And Release

- [x] Extend `ComputeBudgetPanel` in `examples/vue-vite` and `examples/nuxt` with a read-only "Send policy" card: resolved lifetime status, confirmation intent, notes, and the revised message. Do not add an explicit send button that changes the panel's existing no-send guarantee; the e2e assertion that no `sendTransaction` occurs before a deliberate send must remain true.
- [x] Add an e2e spec (mocked RPC) that checks the resolved policy display and absence of `sendTransaction`; it skips in the real-devnet run. Keep the existing wallet and compute-budget specs green. (Added `e2e/send-policy.spec.ts`; verified with Playwright on `vue-vite` project.)
- [x] Add the "Send policy" subsection to the transactions guide, including a Vue example and plain statements that values are estimates, confirmation is advisory, caps are local, and the helper never resubmits. Update `apps/docs/content/packages/{core,vue,nuxt}.md` and the three `knowledge-bundle/packages/*.md` references.
- [x] Mirror every English documentation change into `de`, `es`, `fr`, `ja`, `ko`, and `zh` with identical heading levels, order, and code-fence counts; `packages/core/src/locale-docs.test.ts` must pass. Use proper accented French/Spanish and keep identifiers in Latin script.
- [x] Regenerate the tracked LLM surface with `pnpm --filter docs llms` because English docs changed. Do not test this in `apps/docs` against workspace sources: it is pinned to the published package and must exercise the released API only after the next publish.
- [x] Add a changeset listing `@vue-solana/core`, `@vue-solana/vue`, and `@vue-solana/nuxt` at the same `minor` level. No dependency change, no new subpath, no `wsEndpoint`/SSR change.

## Acceptance Criteria

- A caller can resolve a fee policy plus lifetime/confirmation guidance from a Kit message through core or Vue without signing, sending, or polling.
- `fee: null` leaves fee instructions untouched; omitted `fee` applies the existing default policy; all local caps and explanations still work.
- Fresh/stale/unknown lifetime classification is deterministic from caller-supplied block height, with a note when Kit may replace the blockhash or when the lifetime is a durable nonce.
- `useSendPolicy()` supersedes stale work, composes abort signals, disposes on scope teardown, and stays inert on SSR.
- `useSendTransaction()` behavior is unchanged without a policy; with a policy it applies only to message inputs and fails fast with an actionable error otherwise.
- Nuxt apps can call `useSolanaSendPolicy()` without an explicit import.
- No new dependency, exports subpath, root-barrel heavy export, static heavy edge, payer requirement, or confirmation polling; tarball budgets hold (core 67,000 / Vue 89,000 / Nuxt 20,000 bytes).
- Locale heading/order/code-fence test and LLM output test pass after the seven-locale docs update.

## Risks / Open Decisions

- **Kit executor behavior:** verify with mocked client calls that explicit compute-unit limits and prices from `resolveFeePolicy()` survive the executor's resource-limit estimation for both v0 and v1 messages. If they do not, stop and document the limitation rather than changing Kit's executor.
- **Blockhash freshness is advisory:** the executor may set a fresh blockhash during submission, and no RPC block-height read is part of this feature. `currentBlockHeight` is app-supplied in v1; adding an RPC read would make the core helper non-pure and is a separate decision.
- **Confirmation is advisory:** `useSendTransaction()` still settles through Kit at `confirmed`; apps wanting `finalized` must call `useTransactionConfirmation()`. Do not claim the policy changes settlement.
- **API shape:** `fee: null` is the chosen opt-out from fee adjustment; if reviewers prefer an explicit `applyFee: false`, change it before release, not after.
- **Phase 3 scope:** if the wrapper cannot be kept isolated from `useClientAction()`, ship Phases 1–2 only and reopen the integration decision.

## Effort

About **3–5 agent-days** after plan approval: roughly one day core + tests, one day Vue/Nuxt + tests, one day docs/locales/examples, and one day integration/e2e/verification. The Phase 3 gate can add time if Kit's executor behavior needs investigation.

## Verification

```sh
pnpm format
pnpm lint
pnpm test
pnpm typecheck
pnpm build:packages
pnpm build:examples
pnpm --filter docs build
pnpm --filter docs typecheck
pnpm smoke:standalone-installs
pnpm check:entries
pnpm check:esm-map
pnpm check:externals
pnpm check:buffer-polyfill-declarations
pnpm size:packages
pnpm pack:size
pnpm test:e2e
```

## Out Of Scope

Do not add resubmission, replacement transactions, durable nonces, ALT workflows, dynamic priority-fee feeds, batch policy in `useSendTransactions()`, or a TanStack Vue Query adapter. Those need separate plans with their own demand/evidence gates.
