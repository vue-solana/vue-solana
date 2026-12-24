# Kit 8.7.0 Upgrade Plan

## Goal

Upgrade Vue Solana's Solana Kit dependency line from `@solana/kit@^8.6.0` to `@solana/kit@^8.7.0`, keep package/runtime behavior stable, and expose the small set of new Kit 8.7.0 RPC options that fit existing Vue Solana wrappers.

Source: <https://github.com/anza-xyz/kit/releases/tag/v8.7.0> (2026-12-18).

## Implementation Status

Status: shipped and archived. The upgrade landed in `f12268e`; the remaining items below were optional and did not block the release. This plan is archived in PR #205.

Historical working-tree status: branch `kit-8.7.0-upgrade`, with core implementation, tests, docs/comments, changeset, format/lint/typecheck, full unit suite, and package build complete. Remaining work was limited to optional extra package-doc coverage and the final release gates that were not run yet (`build:examples`, docs build, pack-size check, standalone-install smoke test).

One verification caveat: `pnpm why @solana/kit` reports two Kit versions in the full workspace. The workspace/development packages resolve `@solana/kit@8.7.0`; the second copy (`8.6.0`) comes from `apps/docs`' intentionally pinned published `@vue-solana/*@4.14.0` dependency tree. That should disappear when the post-publish checklist bumps the docs pin to the new release. It is not caused by the workspace package changes on this branch.

## Starting State (pre-change)

- `packages/core/package.json` pinned `@solana/kit` to `^8.6.0` and `@solana/kit-plugin-rpc` to `^0.19.0`.
- `pnpm-workspace.yaml` overrode `@solana/kit` to `^8.6.0` and documented that the override must equal the core range.
- Only `@vue-solana/core` declared Kit packages; `@vue-solana/vue` and `@vue-solana/nuxt` consumed Kit through core/vue kit mirrors (`export * from "@solana/kit"` / package kit subpaths).
- Core built its client manually in `packages/core/src/kit.ts` (explicit `createSolanaRpcApi` / `createSolanaRpcSubscriptionsApi` config) rather than relying only on `solanaRpc()` defaults.
- Existing wrappers affected by 8.7.0 API additions:
  - `packages/core/src/transaction.ts` + `packages/core/src/types.ts` (`simulateTransaction`, `confirmTransactionSignature`)
  - `packages/vue/src/composables/useSignatureStatus.ts`
  - `packages/vue/src/composables/useProgramAccounts.ts`
  - `packages/vue/src/composables/useAirdrop.ts` (indirectly via `@solana/kit-plugin-rpc`)
  - docs/README comments that stated `getSignatureStatuses` takes no commitment parameter

## What the bump gives us for free

No wrapper code required, but validated by install/typecheck/tests:

- Kit bug fixes from 8.7.0: codec size-prefix/enum/shortU16 fixes, `SolanaError` context-code overwrite fix, unknown JSON-RPC code handling, preflight missing-simulation-data handling, instruction-plan unwrap/order fixes, offchain-message UTF-8/signer-order fixes, abort-listener leak fix, RPC bigint `$n` collision fix, subscription coalescer retry fix, program-notifications jsonParsed number typing fix, malformed transaction decode rejection, webcrypto-ed25519 view/copy fixes.
- `sendAndConfirmTransactionFactory` landed-before-block-height-exceeded fix (not used directly; our confirm path polls signatures).
- New Kit type exports/fields available through kit mirrors: `isSimulationError`, `SolanaErrorCodeWithSimulationResult`, `apiVersion`, `transactionIndex`, `numRewardPartitions`, block/accounts reward/meta fields, `loadedAccountsDataSize` on tx/block meta, etc.
- `getSignatureStatuses` now accepts `commitment`/`minContextSlot` in Kit. The manual RPC API config was reviewed; this upgrade keeps the existing confirmation semantics and only forwards `minContextSlot` as an explicit read option where it was added.

## Non-goals

- Do not add `@solana/kit` as a dependency to Vue/Nuxt packages.
- Do not bump `apps/docs/package.json`'s published `@vue-solana/*` pin as part of this source change (post-publish checklist only).
- Do not expose every new Kit RPC method/option across the whole surface; only add options that fit existing wrappers and have clear value.
- Do not refactor unrelated RPC/composable behavior.

## Implementation Plan

### 1. Bump dependencies

- [x] Update `packages/core/package.json`:
  - `@solana/kit`: `^8.6.0` -> `^8.7.0`
  - `@solana/kit-plugin-rpc`: `^0.19.0` -> `^0.23.0` (peer `@solana/kit ^8.6.0`, compatible with 8.7.0).
- [x] Update `pnpm-workspace.yaml`:
  - `overrides["@solana/kit"]` is now `^8.7.0`, exactly equal to the core range.
  - No stale 8.6.0 claim remains in the override comment.
- [x] Run install and check resolution:
  - `pnpm install --lockfile-only` updated the lockfile; the later Vitest invocation completed the workspace install.
  - `pnpm why @solana/kit` was run. Workspace packages resolve Kit 8.7.0; a second Kit 8.6.0 copy remains only through the intentionally pinned published `@vue-solana/*@4.14.0` docs dependency tree (see Implementation Status).

### 2. Review signature-status semantics

Kit 8.7.0 adds `commitment` and `minContextSlot` to `getSignatureStatuses`.

- [x] Audit `packages/core/src/kit.ts` manual RPC config: reviewed; kept the existing explicit config and did not change default-confirmation behavior.
- [x] `packages/core/src/transaction.ts` (`confirmTransactionSignature`):
  - updated the stale comment that claimed `getSignatureStatuses` takes no commitment parameter.
  - kept `options.commitment` as the _target confirmation level to wait for_.
  - added `minContextSlot` as an explicit read option and forward it only when defined.
  - added `minContextSlot` to `ConfirmTransactionOptions` in `packages/core/src/types.ts`.
- [x] `packages/vue/src/composables/useSignatureStatus.ts`:
  - removed the stale "no per-call commitment" comment.
  - added optional `commitment` and `minContextSlot` to `UseSignatureStatusOptions` and forwards them only when explicitly provided.
  - preserved the existing default behavior and polling semantics.
- [x] Updated tests:
  - `packages/core/src/transaction.test.ts` covers default absence of `minContextSlot` and explicit forwarding.
  - `packages/vue/src/composables/useSignatureStatus.test.ts` covers commitment/minContextSlot forwarding.

### 3. Add `simulateTransaction` inner instruction encoding support

- [x] Extended `SimulateTransactionOptions` in `packages/core/src/types.ts` with `innerInstructionsEncoding?: "json" | "jsonParsed"`.
- [x] Plumbed the option through `packages/core/src/transaction.ts`; it is included in the RPC config only when defined.
- [x] Kept the existing `sigVerify` / `replaceRecentBlockhash` mutual-exclusion validation unchanged.
- [x] `packages/vue/src/composables/useSimulateTransaction.ts` needed no logic change; its option type follows core.
- [x] Added a test in `packages/core/src/transaction.test.ts` asserting `innerInstructionsEncoding` forwarding.

### 4. Add `getProgramAccounts` option parity

- [x] Updated `packages/vue/src/composables/useProgramAccounts.ts`:
  - kept `memcmp.encoding` optional.
  - added `ProgramAccountTokenAccountStateFilter` and included `"tokenAccountState"` in `ProgramAccountFilter`.
  - added `sortResults?: boolean` to `UseProgramAccountsOptions`.
  - forwarded `sortResults` only when defined.
  - avoided brittle deep Kit type imports.
- [x] Updated `packages/vue/src/composables/useProgramAccounts.test.ts` for:
  - `sortResults` passthrough
  - token-account-state filter passthrough
  - existing filter/dataSlice behavior unchanged
- [x] Public type additions type-check through the existing `@vue-solana/vue/useProgramAccounts` export path.

### 5. Airdrop / plugin compatibility check

- [x] `@solana/kit-plugin-rpc@0.23.0` keeps the `rpcAirdrop()` client capability compatible with `packages/vue/src/composables/useAirdrop.ts` (verified by install/typecheck/tests/build).
- [x] No code change was needed in `packages/core/src/rpc-transport.ts`; `requestAirdrop` remains in the non-retryable mutation set.
- [x] Decision: no public airdrop `recentBlockhash` option was added. It is not exposed by the current `useAirdrop()` action shape and is deferred unless a clear need appears.

### 6. Docs and comments

- [x] Updated stale comments in:
  - `packages/core/src/transaction.ts`
  - `packages/vue/src/composables/useSignatureStatus.ts`
- [x] Updated docs/README content where the old behavior or program-account options were described:
  - `packages/vue/README.md` (signature-status read options)
  - `apps/docs/content/guides/account-reads.md` (`tokenAccountState`, `sortResults`)
  - all six locale mirrors of `account-reads.md` (de/es/fr/ja/ko/zh), including translated warning text
- [ ] Optional remaining doc coverage (not required for correctness):
  - `apps/docs/content/packages/vue.md` and its locale mirrors
  - `apps/docs/content/packages/nuxt.md` and its locale mirrors
  - `packages/nuxt/README.md`, if the program-account options should be enumerated there
- [x] Kept locale structure/headings aligned with English pages (full test suite passed with the locale-doc structure test).
- [x] Added release notes via a changeset instead of hand-editing historical changelogs.

### 7. Changeset

- [x] Added `.changeset/kit-8-7-0-upgrade.md`, bumping all three packages together at `minor`:
  - `@vue-solana/core`
  - `@vue-solana/vue`
  - `@vue-solana/nuxt`
- [x] Changeset mentions:
  - `@solana/kit@8.7.0` and `@solana/kit-plugin-rpc@0.23.0`
  - workspace override sync
  - `innerInstructionsEncoding`, `minContextSlot`, signature-status read options, `sortResults`, and `tokenAccountState`
  - inherited Kit 8.7.0 fixes and type updates

## Verification

Completed:

- [x] `pnpm install --lockfile-only` plus workspace install through the test command
- [x] `pnpm why @solana/kit` (caveat: two copies in the full workspace due to the docs' published-pin dependency tree; workspace packages are on 8.7.0)
- [x] `pnpm format`
- [x] `pnpm lint`
- [x] `pnpm test` (full root suite passed: 124 files / 1453 tests)
- [x] `pnpm typecheck`
- [x] `pnpm build:packages`

Remaining / optional before final release:

- [ ] `pnpm build:examples`
- [ ] `pnpm --filter docs build` (optional confidence check; docs app is pinned to published packages)
- [ ] `pnpm pack:size` / size checks
- [ ] `pnpm smoke:standalone-installs` before release/publish flow
- [ ] Optional package-doc expansion listed in section 6

## Risks / Notes

- **Signature-status commitment semantics:** `confirmTransactionSignature` still treats `options.commitment` as the target confirmation level. Only `minContextSlot` is forwarded at the core level; `useSignatureStatus()` forwards `commitment` only when the caller explicitly asks for a read commitment.
- **Kit default-commitment behavior changed in 8.7.0 for `getSignatureStatuses`:** reviewed the manual `createSolanaRpcApi` path; no behavior change was made on this branch.
- **Duplicate Kit copies:** workspace override remains equal to the core range. The remaining 8.6.0 copy is from the docs app's intentionally pinned published package tree and should be resolved by the post-publish pin bump.
- **Type widening:** new option unions are additive and source-compatible.
- **Locale drift:** the only English docs page changed with prose (`account-reads.md`) was mirrored across all six locales; heading structure stayed unchanged.
- **Historical working-tree note:** the original plan asked to leave changes uncommitted until explicitly requested; the upgrade was committed in `f12268e`.
