# Feature Queue Phases

**Archived:** Phases 0–6 are complete and the optional TanStack Query decision was evaluated after release. The shipped APIs are in 4.6.0–4.10.0, the user-facing roadmap marks each phase with its release version, and the UI decision remains closed in [`ui-evidence-gate.md`](./ui-evidence-gate.md). Kept as the implementation and measurement record; do not reopen it for new work — start a new plan file.

Status: Phases 0–6 complete on `plan/feature-queue-phase-0` through `plan/feature-queue-phase-6`; Phase 6 closed the UI question without creating a UI package. The one remaining optional decision (a TanStack Query adapter) was evaluated after release and declined. Owner: TBD.

This plan turns the stronger feature queue from [`reports/Vue Solana UI library.md`](../../reports/Vue%20Solana%20UI%20library.md) into shippable slices. It supersedes the priority order currently written in `apps/docs/content/roadmap.md`; Phase 0 updates that roadmap and every locale mirror.

The queue is: fee/compute-budget policy, diagnostics joining history + simulation + errors, token/portfolio reads, program-client reactivity, and bundle/SSR polish. A UI package is explicitly **not** in this plan; Phase 6 is only an evidence gate for deciding later.

## Sequencing principles

- Ship thin, reversible slices in the existing cross-layer shape: core helper, Vue composable, top-level Vue subpath re-export, Nuxt auto-import, docs section, example panel, tests, changeset.
- Prefer read-only work. Mutations, retries, resubmission, custodial behavior, and program catalogs stay out until a dedicated decision.
- Do not add a fourth package, CSS contract, design tokens, icon set, or React/Wallet Standard UI dependency.
- Keep the single-`@solana/kit` copy, ESM-only exports, `sideEffects: false`, lean eager graphs, SSR-safe Nuxt boundaries, and published-docs pin policy intact.
- Use workspace examples for unreleased code. `apps/docs` imports the pinned published version, so its demo code can only use a new API after the post-publish pin bump. Markdown prose may land earlier.
- Every docs section must be mirrored into `de/es/fr/ja/ko/zh` with identical heading levels, order, and code-fence counts. Regenerate the tracked LLM surface only when English content actually changes.
- Complete phases in order where dependencies exist. Bundle/SSR polish is a parallel track that starts after Phase 0 and reports at every phase boundary.
- When a phase ships, update `AGENTS.md` and move the corresponding completed record to `plans/archived/` using `plans/archived/transaction-history.md` as the template.

## Phase map

| Phase | Theme                        | Size | Depends on | Result                                                         |
| ----- | ---------------------------- | ---- | ---------- | -------------------------------------------------------------- |
| 0     | Roadmap and guardrails       | S    | none       | Updated roadmap, recorded baselines, shared definition of done |
| 1     | Fee/compute-budget policy    | M    | 0          | Core policy helper, Vue/Nuxt composables, docs, examples       |
| 2     | Transaction diagnostics join | M    | 1          | Core diagnostic report builder, Vue/Nuxt composable, docs      |
| 3     | Token/portfolio reads        | M/L  | 2          | Reactive portfolio reads, classic first, Token-2022 opt-in     |
| 4     | Program-client reactivity    | L    | 3          | Generic reactive adapters around Codama-generated clients      |
| 5     | Bundle and SSR polish        | L    | 0, ongoing | Smaller Vue eager chunk, verified SSR boundaries, size guard   |
| 6     | UI evidence gate             | S    | 1–5        | Decision to keep recipes or open a separate UI plan            |

## Phase 0 — Roadmap and guardrails

Goal: make the queue the single source of truth and record the numbers that later phases must not regress.

- [x] Replace the priority table in `apps/docs/content/roadmap.md` with this queue. Mark simulation, SSR server RPC, and transaction history as shipped; keep wallet modal/UI, Anchor, RPC failover, versioned docs, and desktop native work under "Later" with links to their existing plans/reports.
- [x] Mirror the roadmap change into `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/roadmap.md`. Keep heading structure and code-fence counts identical; run `pnpm test` to prove the locale-docs gate passes.
- [x] Regenerate the tracked LLM surface with `pnpm --filter docs llms` because the English roadmap changed. No commit was made in Phase 0; the generated output remains in the working tree with the other branch changes.
- [x] Record baseline output from `pnpm size:packages`, `pnpm pack:size`, and `pnpm build:packages` in this file. Note the current Vue eager chunk and any `IOS_DEBT_*` exemptions from `scripts/check-lean-imports.mjs`.
- [x] Add this plan's link to `AGENTS.md` under plans/handoff notes so the next agent sees the active queue.
- [x] Confirm no forbidden dependency is needed for Phases 1–4. TanStack Query and any UI framework stay outside the committed scope.

Exit criteria: roadmap and locales updated, baselines recorded, all CI gates listed at the bottom green, no dependency-policy exception opened.

### Phase 0 baselines

Measured on `plan/feature-queue-phase-0` after `pnpm build:packages`:

- `pnpm build:packages`: green. The pre-existing "Generated an empty chunk: `types`" warning remains; declaration batching is unchanged.
- `pnpm size:packages`: green. Root entries are `@vue-solana/core` 276.4 KB minified / 77.8 KB gzip, `@vue-solana/vue` 376.7 KB / 113.2 KB, and `@vue-solana/nuxt` runtime plugin 192.5 KB / 60.1 KB. The Kit mirror is 247.2 KB / 68.5 KB for both core and vue.
- iOS debt note: `scripts/check-lean-imports.mjs` reports 23,136 bytes of built ESM in the eager Vue graph plus `tweetnacl`. The only exemption is `IOS_DEBT_ENTRIES = new Set(["index.mjs"])` for specifiers `@vue-solana/core/ios-wallet` and `tweetnacl`; Phase 5 must remove it rather than move the weight to another eager entry.
- `pnpm pack:size`: green. Core 50 files / 43,802 bytes (budget 50,000), Vue 139 files / 73,500 bytes (budget 80,000), Nuxt 16 files / 13,374 bytes (budget 20,000), with no `.d.mts` in any tarball.
- Dependency policy: no new dependency is needed for Phases 1–4; TanStack Query and UI frameworks are explicit non-goals.
- Phase 0 verification: `pnpm format`, `pnpm lint`, `pnpm test` (101 files / 1180 tests), `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs build`, `pnpm --filter docs typecheck`, `pnpm smoke:standalone-installs`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, `pnpm size:packages`, `pnpm pack:size`, and `pnpm test:e2e` (38 tests) all passed. The export checks were rerun sequentially after a parallel verification run briefly raced the package rebuild.

## Phase 1 — Fee/compute-budget policy

Goal: let an app choose and cap a compute budget without reimplementing Kit setters or guessing from simulation output. This is policy over existing Kit primitives, not a new transport.

Working API names may change during implementation; the boundaries are fixed.

- [x] Core: add `@vue-solana/core/fee-policy` exporting `resolveFeePolicy()` plus `FeePolicy`, `FeeBudget`, and result types. Inputs: a message, a policy (`mode: "economy" | "standard" | "priority"`, `maxLamports`, `maxMicroLamportsPerComputeUnit`, `computeUnitBufferPercent`), and an optional simulation result from `simulateTransaction()`. Output: a modified message and a report with `computeUnitLimit`, `computeUnitPriceMicroLamports`, `estimatedFeeLamports`, and `capped`.
- [x] Keep it pure of signing and sending. Require the caller's client only for optional estimation; throw `MISSING_CLIENT_CAPABILITY` when the estimation method is absent, `INVALID_INPUT` for malformed policy values, and `RPC_FAILURE` for transport failures.
- [x] Vue: add `useComputeBudget()` (alias `useFeePolicy()` if both names aid discovery) built on the shared action store. It watches reactive message/policy sources, exposes `budget`, `status`, `error`, `apply()`, and `refresh()`, and supersedes in-flight work on scope dispose.
- [x] Add the top-level `src/useComputeBudget.ts` re-export and register `useSolanaComputeBudget()` in `packages/nuxt/src/imports.ts`.
- [x] Docs: add a "Fee and compute budget policy" section to the English transactions guide and mirror it into all six locales. State plainly that values are estimates, not guarantees, and that spend caps are enforced locally.
- [x] Examples: add a read-only panel in `examples/vue-vite` and `examples/nuxt` that takes simulation output, shows the chosen budget, and applies it to a displayed message. Do not send.
- [x] Tests: unit coverage for presets, caps, buffer math, invalid options, missing capability, abort/supersede, and RPC normalization; extend the e2e RPC mock with simulation and message-update assertions.
- [x] Add a changeset and update `AGENTS.md`.

Explicit non-goals: no dynamic fee oracle, no automatic priority-fee injection at send time, no retry/resubmission, no durable nonce, no wallet UI, no fee market prediction.

Exit criteria: all CI gates green, `pnpm size:packages` shows no new static heavy edge, docs/locales/LLM surface consistent, changeset present.

### Phase 1 verification

Measured on `plan/feature-queue-phase-1`; no commit was made.

- `pnpm format`, `pnpm lint`, `pnpm test` (103 files / 1202 tests), `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs build` (398 prerendered routes, 0 link errors), `pnpm --filter docs typecheck`, `pnpm smoke:standalone-installs`, `pnpm smoke:docs-surface`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, `pnpm size:packages`, `pnpm pack:size`, and `pnpm test:e2e` (40 tests) all passed.
- Export-map checks cover 22 core, 46 Vue, and 6 Nuxt entries. The standalone smoke consumers now import `@vue-solana/core/fee-policy` and `@vue-solana/vue/useComputeBudget`; all three packages install and typecheck from packed tarballs.
- `pnpm size:packages`: root entries are `@vue-solana/core` 279.9 KB minified / 78.9 KB gzip, `@vue-solana/vue` 381.5 KB / 114.5 KB, and `@vue-solana/nuxt` runtime plugin 192.5 KB / 60.1 KB. The Kit mirror remains 247.2 KB / 68.5 KB. The new `@vue-solana/vue/useComputeBudget` report-only entry is 68.3 KB / 21.3 KB, and the lean-import gate reports no new static heavy edge; the only note is the unchanged deferred iOS wallet debt.
- `pnpm pack:size`: core 29 files / 33,591 bytes, Vue 142 files / 75,606 bytes, Nuxt 16 files / 13,390 bytes, with no `.d.mts` in any tarball.
- The export, externals, and size checks were rerun sequentially after a parallel run briefly raced the standalone smoke test's package rebuild, matching the workflow note in `AGENTS.md`.
- The implementation record is archived at [`plans/archived/fee-policy-compute-budget.md`](./fee-policy-compute-budget.md).

## Phase 2 — Transaction diagnostics join

Goal: give apps one explainable object for "why did this transaction fail?" using data that already exists, without turning the library into an instruction decoder.

- [x] Core: add `@vue-solana/core/diagnostics` with `buildDiagnosticReport()`/`createTransactionDiagnostics()`. It joins a `getTransactionHistory()` item, a `simulateTransaction()` result, a normalized `SolanaError`, and an optional Phase 1 fee budget into stable fields: `summary`, `code`, `logs`, `balanceChanges`, `unitsConsumed`, `feeBudget`, and `suggestions`.
- [x] Keep the builder pure and RPC-free. Map only known `SolanaError` codes and raw RPC error shapes. Allow an app-supplied label map for program addresses, but ship no built-in program registry.
- [x] Vue: add `useTransactionDiagnostics()` with reactive inputs for signature/history item, simulation result, and error; expose `report`, `status`, and `refresh()`. Nuxt alias: `useSolanaTransactionDiagnostics()`.
- [x] Docs: add a "Diagnosing a failed transaction" section to the errors guide, link it from the transactions guide, and mirror both changes into all six locales.
- [x] Examples: add a panel that starts from a failed history item, runs the existing simulation mock, and renders the joined report beside the normalized error card.
- [x] Tests: unit tests for each input combination, unknown-code passthrough, app-supplied labels, and empty/partial data; e2e fixture with a failed simulation and a history `err`.
- [x] Add a changeset and update `AGENTS.md`.

Explicit non-goals: no instruction decoding, no token-transfer categorization, no memo interpretation, no explorer URL presets, no auto-retry, no server-side persistence.

Exit criteria: all CI gates green, diagnostics remain dependency-free and lean, locale structure test passes, changeset present.

Verified on `plan/feature-queue-phase-2`; no commit was made.

- `pnpm format`, `pnpm lint`, `pnpm test` (105 files / 1223 tests), and `pnpm typecheck`: green.
- `pnpm build:examples`, `pnpm --filter docs build`, and `pnpm smoke:standalone-installs`: green, including the new standalone imports for both public subpaths.
- `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, and `pnpm size:packages`: green.
- `pnpm pack:size`: core 54 files / 49,989 bytes, Vue 145 files / 77,374 bytes, Nuxt 16 files / 13,404 bytes, with no `.d.mts` in any tarball. The core budget has 11 bytes of headroom, so any larger diagnostics change needs a corresponding trim or a deliberate budget decision.
- `pnpm test:e2e`: 42 passed, including the diagnostics fixture on both example apps.
- The implementation record is archived at [`plans/archived/transaction-diagnostics.md`](./transaction-diagnostics.md).

## Phase 3 — Token/portfolio reads

Goal: replace repeated `getTokenAccountsByOwner` + mint/decimals wiring with a reactive, read-only portfolio view. Mutations are a separate later decision.

- [x] Core 3a: add `@vue-solana/core/token-portfolio` with `getTokenPortfolio()`. Aggregate classic SPL accounts for an owner, resolve mint decimals where available, and return normalized `accounts`, `byMint`, and `totals`, plus `abortSignal` and `commitment` options. Reuse `packages/core/src/token-accounts.ts`; do not duplicate parsing.
- [x] Core 3b: add a separate opt-in `@vue-solana/core/token-portfolio-2022` subpath for Token-2022 accounts. Keep extension/zk-heavy code lazy behind that subpath so the classic entry stays lean.
- [x] Vue: add `useTokenPortfolio(ownerSource, options?)` with reactive owner watching, `items`, `loading`, `error`, `refresh()`, and subscription-driven invalidation where the client supports it. Keep `useTokenBalance()` unchanged. Nuxt alias: `useSolanaTokenPortfolio()`.
- [x] Docs: add a "Token Portfolio" section to `apps/docs/content/guides/account-reads.md` (the repo has no tokens guide) and mirror it into all six locales. Document that account lists are RPC-derived, not indexed, and that prices/metadata are the app's job.
- [x] Examples: add a portfolio panel to both example apps with mocked multiple accounts, zero balances, and parse failures.
- [x] Tests: unit coverage for aggregation, decimal normalization, missing mint data, classic/Token-2022 separation, abort/supersede, and RPC error normalization; e2e mocks for `getTokenAccountsByOwner` and `getAccountInfo`.
- [x] Add a changeset and update `AGENTS.md`.

Explicit non-goals: no transfer/mint/burn/ATA creation, no fiat pricing, no metadata indexing, no wallet custody changes, no Token-2022 zk code in the default graph.

Exit criteria: all CI gates green, lean-import gate still forbids static heavy edges, docs/locales consistent, changeset present.

Verified on `plan/feature-queue-phase-3`; the implementation record is archived at [`plans/archived/token-portfolio-reads.md`](./token-portfolio-reads.md).

- `pnpm format`, `pnpm lint`, `pnpm test` (108 files / 1249 tests), and `pnpm typecheck`: green.
- `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs typecheck`, `pnpm --filter docs build`, and `pnpm smoke:standalone-installs`: green (the first smoke attempt hit a transient registry TLS fetch error; a retry passed unchanged).
- `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, and `pnpm size:packages`: green.
- `pnpm pack:size`: core 58 files / 52,214 bytes under the deliberately raised 55,000-byte budget; Vue 148 files / 79,145 bytes; Nuxt 16 files / 13,420 bytes; no `.d.mts` in any tarball.
- `pnpm test:e2e`: 44 passed, including the new portfolio fixture on both example apps.

## Phase 4 — Program-client reactivity

Goal: make Codama-generated clients pleasant in Vue without generating code or cataloging programs.

- [x] Core: add `@vue-solana/core/program-client` with generic helpers that accept a codec and address from a generated client: decoded account fetch/subscribe helpers returning typed data plus slot/address metadata, with `abortSignal`, `commitment`, and the existing error-code policy.
- [x] Vue: add `useProgramAccount()`, `useProgramEvents()`, and `useProgramInstruction()`. They take reactive addresses/args and a generated client namespace, expose `data`, `status`, `error`, `refresh()`, and an explicit `send()` for instruction calls, and track pending/confirmed state. No automatic send.
- [x] Add top-level Vue subpath re-exports and Nuxt aliases for all three composables.
- [x] Docs: add a "Generated program clients" guide section showing reactive inputs, refresh, and pending/confirmed state. Use a local codec in the runnable example so no new generated-client dependency is forced on consumers; mirror the section into all six locales.
- [x] Tests: unit tests with fake codecs and client namespaces, subscription cleanup, stale-input supersede, and error normalization; e2e coverage through the existing subscription mock.
- [x] Add a changeset and update `AGENTS.md`.

Explicit non-goals: no IDL parsing, no codegen, no program registry, no Anchor provider, no auto-submit, no wallet/payer redesign.

Exit criteria: all CI gates green, no new program-specific dependency in core/vue, docs/locales consistent, changeset present.

Implementation record: `plans/archived/program-client-reactivity.md`.

Verification on `plan/feature-queue-phase-4`:

- `pnpm format`, `pnpm lint`, `pnpm test` (112 files / 1294 tests), `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs typecheck`, and `pnpm --filter docs build`: green.
- `pnpm smoke:standalone-installs`: green for the new core/Vue subpaths and the Nuxt aliases. The first attempt exposed a contravariant `ProgramCodec` signature that rejected plain `Uint8Array` decoders in a fresh consumer; the codec now accepts `Uint8Array`, which generated Kit decoders also satisfy.
- `pnpm check:entries` (core 26 / Vue 51 / Nuxt 6), `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, and `pnpm size:packages`: green; no static heavy edge was introduced.
- `pnpm pack:size`: core 60 files / 55,074 bytes under the raised 56,000-byte budget, Vue 157 files / about 84.1 KB under the raised 85,000-byte budget, Nuxt 16 files / 13,446 bytes; no `.d.mts` in any tarball.
- `pnpm test:e2e`: 46 passed on both example apps, including the new program-client fixture.

## Phase 5 — Bundle and SSR polish

This is a parallel track. Start it after Phase 0 and report at every phase boundary; do not let it block Phases 1–4.

- [x] Execute the iOS wallet lazy-loading work in `plans/deferred/bundle-performance-followups.md`: WebCrypto request ids, dynamic imports inside adapter async methods, a crypto-free `ios-wallet-discovery` entry, gated deep-link intake, and removal of the `IOS_DEBT_*` exemptions.
- [x] Verify the measured eager-chunk reduction against the Phase 0 baseline. `pnpm size:packages` must stay green and the report must show the debt removed rather than moved into another eager entry.
- [x] Audit every composable added in Phases 1–4 for SSR behavior. Browser-only work must stay behind client lifecycle boundaries and have `ssr-inert`-style tests like the existing suite.
- [x] Finish the Nuxt server RPC documentation referenced in `apps/docs/content/roadmap.md` and add SSR examples for the new read-only composables. Do not move `payer`, `payerSecretKey`, or `wallet` into public runtime config.
- [x] Keep the lean-import graph and pack-size budgets green. Do not add new budgets without a measurement; the Nuxt runtime report remains report-only as documented.
- [x] Optional decision (evaluated after release, not committed): declined — no TanStack Query adapter. The trigger was "at least two apps duplicate the same cache/refresh wiring". Evidence gathered on 2026-12-08: `@tanstack/*` appears in no workspace `package.json` or app source; the only cache wiring in the repository is `packages/vue/src/swr.ts` (a module-level `Map` behind `useRequestSwr` / `useSubscriptionSwr` / `useTrackedDataSwr`) plus the core data composables it wraps. Both example apps and the docs demo call those adapters directly rather than reimplementing cache/refresh logic, and the GitHub search `repo:vue-solana/vue-solana is:issue` returns `total_count: 0`, so there is no external duplication signal either. React's `@solana/react/query` parity is the only motivation; it would add an optional peer dependency plus a new export-map/smoke-matrix surface, so revisit only when two independent apps duplicate the same wiring (or explicit requests arrive) and record the measurement in a new plan.

Exit criteria: measured eager-chunk improvement, no static heavy edges, SSR tests green, docs updated, all CI gates green.

### Phase 5 verification

Verified on `plan/feature-queue-phase-5` (commit `d7ffbf9`).

- `pnpm format`, `pnpm lint`, `pnpm test` (114 files / 1311 tests), `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs typecheck`, `pnpm --filter docs build`, `pnpm smoke:standalone-installs`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, `pnpm size:packages`, `pnpm pack:size`, and `pnpm test:e2e` (46 tests) all passed. Export checks cover 27 core / 51 Vue / 6 Nuxt entries. The export/externals checks were rerun sequentially after a parallel run briefly raced the standalone smoke rebuild.
- Named-import measurement with the same esbuild method on the parent branch and this branch: `import { createSolanaPlugin } from "@vue-solana/vue"` fell from 190.1 KB to 152.7 KB minified (37.4 KB, ~20%) and is 47.1 KB gzip here. `pnpm size:packages` reports no `IOS_DEBT_*` note and fails on any static `tweetnacl` or full `@vue-solana/core/ios-wallet` edge from a Vue export; the user-facing plugin import shrank. The core root report is 290.1 KB; that row is unchanged by this phase because `ios-wallet-discovery` is not a root re-export.
- SSR coverage: `ssr-inert.test.ts` now exercises the Phases 1–4 read/action composables through Vue's SSR renderer with a payer-less client, including `useProgramAccount` with and without subscription, `useProgramEvents`, `useProgramInstruction`, `useTokenPortfolio`, `useComputeBudget`, and the live-data primitives. `useProgramInstruction` checks only `sendTransaction` at setup and defers the `payer` check to `send()`; `useTokenPortfolio` keeps `slotNotifications()` behind `reactiveStore()`.
- `pnpm pack:size`: core 67 files / 56,492 bytes under the measured 57,000-byte budget (raised from 56,000 after the new discovery entry measured about 56.5 KB), Vue 157 files / about 84.65 KB under 85,000, Nuxt 16 files / 13,600 bytes under 20,000; no `.d.mts` in any tarball. No new budget was added without a measurement, and the Nuxt runtime size report remains report-only.
- Docs: English and `de/es/fr/ja/ko/zh` Nuxt package pages and RPC guides now cover private server config, `createServerSolanaClient()`, Nitro routes, SSR patterns for the new read-only composables, and the rule that `wallet`, `payer`, and `payerSecretKey` never enter public runtime config. The tracked LLM surface was regenerated with `pnpm --filter docs llms`; locale structure and docs policy tests pass.
- The optional TanStack Query adapter was not added; the post-release evaluation below records the evidence and the decline.

## Phase 6 — UI evidence gate

No UI implementation is committed here. This phase records whether the earlier "recipes, not a library" decision still holds.

- [x] Add a lightweight docs feedback path for UI recipe requests so demand can be measured; the repository currently has zero issues and Discussions disabled.
- [x] Keep the copyable recipes in the wallets/transactions guides as the default answer: connect button, wallet list, account chip, transaction status badge, and read-only activity list.
- [x] Evaluate the separate-UI-plan trigger: three unsolicited requests for the same component, or two independent apps—one external—maintaining materially identical DOM/CSS/interaction markup, plus release stability and a named owner who accepts keyboard/focus, theming, translated strings, and real Android/iOS/desktop validation. Record that it did not fire.
- [x] Record the conditional scope for a future UI plan without creating it: opt-in, unstyled, slot-driven `@vue-solana/ui@0.x`, with `ActivityList` first, `WalletConnect` second, and wallet picker last. Exclude CSS files, tokens, icons, modal portals, focus traps, toast queues, QR camera components, token inputs, and mobile-handoff guarantees.
- [x] Record the decision here and either open a dedicated UI plan or close the question for this cycle.

Exit criterion: a written decision with evidence, not an implementation assumption.

### Phase 6 decision

Closed for this cycle. Keep copyable recipes and add the GitHub `UI recipe request` issue form at `.github/ISSUE_TEMPLATE/ui-recipe-request.yml`. Do not open a dedicated UI plan and do not create `@vue-solana/ui`.

Evidence checked on 2026-12-01 with the GitHub REST API for `vue-solana/vue-solana`:

- Issues are enabled, Discussions are disabled, and `open_issues_count` is `0`.
- `GET /issues?state=all` excluding pull requests returned no issues; the search `repo:vue-solana/vue-solana is:issue UI OR component OR button OR wallet picker` returned `total_count: 0`.
- No two independent apps were found maintaining materially identical DOM/CSS/interaction markup for a component that belongs in the library.
- No named owner accepted keyboard/focus, theming, translated strings, and real Android/iOS/desktop validation.
- The Phase 1–5 composables shipped in 4.6.0–4.10.0, so release stability alone does not block this gate; the demand and ownership conditions do.

The trigger is `(three unsolicited requests for the same component OR the two-app duplication signal) AND release stability AND a named owner`. Neither demand signal is present and no named owner accepted the responsibilities. Reopen with a new plan only when that full condition is met; if it fires, use the `@vue-solana/ui@0.x` scope above. The full record is [`plans/archived/ui-evidence-gate.md`](./ui-evidence-gate.md).

Verified on `plan/feature-queue-phase-6`; no commit was made.

- Added the `UI recipe request` issue form and an explicit "UI Recipes" section to the English and `de/es/fr/ja/ko/zh` wallets and transactions guides, naming the five default patterns and linking to the form with an absolute GitHub URL.
- `pnpm format`, `pnpm lint`, `pnpm test` (114 files / 1315 tests), `pnpm typecheck`, `pnpm --filter docs typecheck`, and `pnpm --filter docs build` (398 prerendered routes, 0 link errors) all passed.
- `pnpm --filter docs llms` regenerated the tracked `apps/docs/public/llms-full.txt`; the locale structure and LLM-output tests pass. No published package surface, dependency, or export changed, so no changeset was added.

### Post-ship follow-up — roadmap refresh and closed decisions

Recorded 2026-12-08, after Phases 1–5 shipped in 4.6.0–4.10.0.

- The English roadmap and all six locale mirrors now mark the queue items as shipped with their release versions (4.6.0 fee policy, 4.7.0 diagnostics, 4.8.0 token portfolio, 4.9.0 program clients, 4.10.0 bundle/SSR polish), replace the stale audit-era priority table with `Shipped` / `Decided` / `Later` rows, record the closed UI decision with the issue-form link, and link the archived phase records.
- The optional TanStack Query decision is recorded in Phase 5 with its evidence: the repository's only cache wiring is `packages/vue/src/swr.ts`, both example apps and the docs demo call those adapters directly instead of reimplementing cache/refresh logic, `@tanstack/*` appears in no workspace manifest, and the GitHub issue search returns zero issues. No dependency, export subpath, smoke-matrix row, or changeset was added.
- The plan itself moved to `plans/archived/feature-queue-phases.md`; `AGENTS.md`, the archived phase records, and `ui-evidence-gate.md` now point at the archived path. No package source changed, so only the docs/plan gates were rerun.
- Verification on 2026-12-08: `pnpm format`, `pnpm lint`, `pnpm test` (117 files / 1337 tests), `pnpm smoke:docs-surface`, `pnpm --filter docs build`, and `pnpm --filter docs generate` all completed. `nuxt generate` prerendered 974 routes and reported no error or warning on any `/roadmap` page; its 5 errors are pre-existing `missing-hash` links inside the locale `rpc-and-clusters` pages (and its 51 warnings are pre-existing uppercase-anchor warnings), untouched by this change. The tracked LLM surface was regenerated after the English roadmap edit (`llms-full.txt` 301,567 bytes under the 320,000-byte budget), and `apps/docs/llms-output.test.ts` plus the locale-docs gate pass. No changeset: no published package source, export, or dependency changed.

## Verification gates for every phase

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

`pnpm --filter docs build` and `pnpm --filter docs typecheck` only prove new APIs after the docs pin is bumped following a publish. Before that, prove unreleased code through `packages/*` tests and the two example apps.

## Definition of done checklist

Met by Phases 1–6; each item is recorded in that phase's verification block above.

- [x] Exact `types`/`import` export subpaths, ESM-only, no `.d.mts` in tarballs, no root-barrel re-export of heavy paths.
- [x] No forbidden dependency, no second `@solana/kit` copy, no new static heavy edge in `pnpm size:packages`.
- [x] Core helper + Vue composable + top-level Vue subpath re-export + Nuxt auto-import all present and covered by export/import checks.
- [x] Error codes follow the existing policy: malformed options are `INVALID_INPUT`, transport failures are `RPC_FAILURE`, missing client methods are `MISSING_CLIENT_CAPABILITY`.
- [x] Unit tests, e2e mock coverage, both example panels, English docs section, six locale mirrors, and regenerated LLM surface where applicable.
- [x] Changeset added; `AGENTS.md` updated; completed phase record archived under `plans/archived/`.
