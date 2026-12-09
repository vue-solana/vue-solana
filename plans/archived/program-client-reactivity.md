# Program-Client Reactivity Plan (Phase 4)

Implements Phase 4 of the active feature queue. The goal is to make generated Kit/Codama program clients pleasant in Vue without generating code or cataloging programs.

Public surface:

- Core: `fetchProgramAccount()`, `subscribeProgramAccount()`, `decodeProgramAccountValue()`, `decodeProgramAccountResponse()`, `parseProgramEventLogs()`, and `subscribeProgramEvents()` from `@vue-solana/core/program-client`.
- Vue: `useProgramAccount()`, `useProgramEvents()`, and `useProgramInstruction()` from `@vue-solana/vue/useProgram*` subpaths or the root barrel.
- Nuxt: auto-import aliases `useSolanaProgramAccount()`, `useSolanaProgramEvents()`, and `useSolanaProgramInstruction()`.
- Docs: a "Generated Program Clients" section in the account reads guide, linked from the core/Vue package docs and mirrored into all six locales.

Check a step when it is implemented; keep checked sections as the implementation record.

## [x] Core Helpers

- Added `packages/core/src/program-client.ts` with a duck-typed `ProgramCodec<TData>`: any generated `Codec`/`Decoder`/`getXDecoder()` with `decode(bytes, offset?)` satisfies it. The parameter is `Uint8Array` so plain local decoders are assignable; Kit decoders accepting `ReadonlyUint8Array` remain assignable.
- Account snapshots carry typed `data`, `address`, `slot`, `exists`, `owner`, and `lamports`. Base64 RPC data is decoded into a mutable `Uint8Array`; `programId` ownership is checked when supplied.
- Event parsing follows the `Program <id> invoke [depth]` / `Program data:` / `Program <id> success|failed` stack so only data lines emitted by the requested program are decoded.
- Fetch and subscription helpers forward `abortSignal` and `commitment`, fail fast with `MISSING_CLIENT_CAPABILITY` for missing RPC methods, normalize transport/decode failures to `RPC_FAILURE`, and rethrow abort reasons.
- Added the root barrel export, `./program-client` package export, build entry, docs subpath list, and standalone smoke imports. Heavy paths remain out of the root barrel.

## [x] Vue and Nuxt Composables

- `useProgramAccount()` uses `useTrackedData()` for live decoded reads with slot metadata and `useRequest()` for `subscribe: false` one-shot reads. Reactive inputs supersede stale reads; `refresh()` re-runs the current input.
- `useProgramEvents()` subscribes through `logsNotifications({ mentions: [programId] })`, bounds stored batches with `maxEvents` (default 50, newest first), and disposes the stream on stale inputs or scope teardown.
- `useProgramInstruction()` wraps one generated instruction in `useSendTransaction().execute()`. It exposes `send()` and pending/confirmed/error state and never submits automatically; a superseded execution resolves with its own result without writing state.
- Added top-level Vue subpath re-exports, root barrel exports, build entries, package exports, Nuxt auto-import aliases, and ESLint globals. New composables stay inert during SSR.

## [x] Docs and Examples

- English plus de/es/fr/ja/ko/zh account-reads guides document reactive inputs, refresh, event subscriptions, explicit sends, and the no-codegen/no-auto-submit boundary.
- Both example apps mount `ProgramClientPanel`, backed by local fake codecs and client namespaces. The e2e fixture pushes account and log notifications through the existing RPC-subscription mock.
- The program-client e2e spec asserts decoded account/slot data and decoded events, exercises refresh, and verifies that reads and subscriptions never call `sendTransaction`; the explicit send button is the only submit path.

## [x] Tests and Release Metadata

- Core tests cover decoding, ownership checks, malformed inputs/codecs, log-stack parsing, commitment/abort handling, capability failures, subscription cleanup, and error normalization.
- Vue tests cover reactive account reads and refresh, stale subscription supersede, bounded event batches, scope disposal, and explicit instruction send state.
- Added a changeset and updated `AGENTS.md`, `plans/archived/feature-queue-phases.md`, and the standalone smoke matrix.
- Raised the core tarball budget from 55,000 to 56,000 bytes and the Vue budget from 80,000 to 85,000 bytes after measuring the new entry/declarations at 55,074 bytes and about 84.1 KB respectively.

## Verification

Measured on `plan/feature-queue-phase-4`:

- `pnpm format`, `pnpm lint`, `pnpm test` (112 files / 1294 tests), and `pnpm typecheck`: green.
- `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs typecheck`, and `pnpm --filter docs build`: green.
- `pnpm smoke:standalone-installs`: green across core, Vue, and Nuxt consumers, including the new subpaths and auto-import aliases.
- `pnpm check:entries` (core 26 / Vue 51 / Nuxt 6), `pnpm check:esm-map`, `pnpm check:externals`, `pnpm check:buffer-polyfill-declarations`, and `pnpm size:packages`: green; no static heavy edge was introduced.
- `pnpm pack:size`: core 60 files / 55,074 bytes, Vue 157 files / about 84.1 KB, Nuxt 16 files / 13,446 bytes, with no `.d.mts` in any tarball.
- `pnpm test:e2e`: 46 passed on both example apps, including the new program-client fixture.
- Locale structure, docs export-map, SSR-inert, and Nuxt import guards passed inside `pnpm test`.

## Acceptance Criteria

- Generated Kit/Codama codecs work directly; no IDL parsing, codegen, program registry, Anchor provider, or program-specific dependency was added.
- Decoded account reads expose slot/address metadata, follow reactive inputs, support refresh, and clean up subscriptions.
- Program events are decoded from `logsNotifications`, bounded, and superseded safely.
- Instruction sends are explicit and report pending/confirmed/error state without auto-submitting.
- Nuxt apps get all three `useSolanaProgram*` auto-imports.
- All verification gates are green, locale structure matches, and a changeset is present.

## Out Of Scope

- No IDL parsing or code generation.
- No program registry or program-specific packages.
- No Anchor provider replacement or wallet/payer redesign.
- No automatic instruction submission or retry policy.
