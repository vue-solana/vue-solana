# Pluggable QR Scanner Decoder Plan

**Archived:** complete and shipped on `feat/pluggable-qr-decoder` (PR #189) with a minor changeset for all three packages. `useSolanaQrScanner()` now takes `decoder` / `useBuiltInDecoder` options, the decoder type is exported as `SolanaQrDecoder`, and the hardening pass added the two-second decoder budget and the session counter that discards frames from a stopped or restarted scan. Kept as the implementation record; see `apps/docs/content/guides/solana-pay.md` for the user-facing guide.

Add an opt-in decoder hook to `useSolanaQrScanner()` so apps can supply a QR decoder (for example `rxing-wasm`) when the built-in `BarcodeDetector` + `jsqr` path cannot read a code. The default behavior and package size stay unchanged.

## Why

`useSolanaQrScanner()` (`packages/vue/src/composables/useSolanaQrScanner.ts`) already tries the browser `BarcodeDetector` first and falls back to a lazily imported `jsqr` decoder per frame. Some real codes that `BarcodeDetector` misses are also missed by `jsqr` but decoded by `rxing` (WASM/ZXing). Shipping `rxing` in the package would add payload and a WASM delivery shape for every consumer, and it is not reliable enough to be the default. The fix is a pluggable decoder surface with no new runtime dependency.

## Goals / Non-goals

- Goals: let an app plug in its own decoder without forking the composable; keep the current default path, lazy-loading, and bundle/pack size characteristics; keep the API small and Vue-idiomatic.
- Non-goals: no `rxing` dependency, no built-in WASM decoder, no new core package, no QR-generation changes, no scanner UI component, no automatic decoder download beyond the existing lazy `jsqr` default.

## [x] Public API

- Extend `useSolanaQrScanner(options?)` / `start()` options (pick one shape during implementation; prefer `start()` options to avoid breaking call sites, but allow composable-level defaults if ergonomic):
  - `decoder?: QrDecoder` — a custom frame decoder used as the JS fallback (runs when `BarcodeDetector` is unavailable or returns no result), same role `jsqr` plays today.
  - `decoders?: QrDecoder[]` — optional ordered fallback list; if present, tried after `BarcodeDetector` in order. (Alternative to a single `decoder`; decide one clear shape, do not ship both without need.)
  - `useBuiltInDecoder?: boolean` (default `true`) — when `false`, do not lazy-load `jsqr`; useful when the app supplies its own decoder and wants zero `jsqr` fetch.
- Implemented shape: a single `decoder` (the `decoders` list was dropped), composable-level defaults overridable per `start()`, and `decoder: null` on `start()` to ignore a composable-level decoder. Calling `start()` while scanning stays a no-op.
- Export a type for the decoder signature from the vue package (type-only export, no runtime cost):
  - `export type SolanaQrDecoder = (imageData: Uint8ClampedArray, width: number, height: number) => string | null | Promise<string | null>;`
  - Accept async decoders because WASM bindings are often async; `scanFrame()` already awaits the browser detector, so awaiting the JS decoder is a contained change.
- Keep the existing return shape (`scanning`, `result`, `parsed`, `error`, `scanFromText`, `start`, `stop`, `reset`) unchanged.
- Keep `scanFromText()` unchanged (it validates/parse path, not decode).

## [x] Runtime Behavior

- Default path (no options) is byte-for-byte in behavior: `BarcodeDetector` first, then lazily loaded `jsqr`, same `DECODE_SIZES` (`[360, 480]`), same center-crop, same `inversionAttempts: "dontInvert"`, same scan scheduling and error semantics.
- When a custom decoder is provided:
  - still try `BarcodeDetector` first unless a future option explicitly disables it (out of scope now; do not add unless needed);
  - run the custom decoder(s) when the browser detector finds nothing;
  - only lazy-load `jsqr` when the built-in decoder is still enabled and needed (no `jsqr` fetch when `useBuiltInDecoder: false` or when a supplied decoder fully replaces it — decide the exact rule and document it).
- Support async decoder results; normalize thrown/rejected decoder errors to "no result for this frame" (keep scanning), matching the current detector/jsQR defensive behavior. A decoder that has not settled after a two-second budget is treated the same way, so a hung WASM decoder cannot stall the chained-timeout loop.
- Tag each `start()` with a session counter (bumped by `stop()` too); discard frames that resolve for an older session so a stop/restart cannot deliver a stale result or stop the new scan.
- Do not widen the scan hot loop: decoding stays sequential (one frame at a time) via the existing chained-timeout schedule; never overlap decodes.
- Preserve the existing center-crop canvas logic and `DECODE_SIZES` for the built-in decoder. If custom decoders need the same frame, pass the same `ImageData`/width/height; do not add new canvas allocations per custom decoder.

## [x] Package / Size Discipline (high priority)

- Add **no new dependencies** to any package. `rxing`/`rxing-wasm` must not appear in `packages/*/package.json`.
- Keep `jsqr` as an optional/lazy dynamic `import("jsqr")` exactly as today; never convert it to a static import.
- Export only the decoder type from Vue (and only from Vue; scanning is a Vue composable, not core). No new core entry, no new subpath required unless the type is placed on a subpath — prefer exporting the type from the existing `useSolanaQrScanner` module/barrel.
- No changes to `packages/core` exports or bundle surface.
- Confirm `pnpm size:packages`, `pnpm pack:size`, and `scripts/check-lean-imports.mjs` stay green; no new static heavy edge.
- Do not add WASM-loading helpers or framework-agnostic decoder packages in this change.

## [x] Docs

- Update `apps/docs/content/guides/solana-pay.md` scanner section: document the default (`BarcodeDetector` + lazy `jsqr`) and the pluggable decoder option, with a short example showing a custom decoder (pseudo/adapter shape, not importing `rxing` in docs build).
- Mirror the English doc change to all locale guides (`de`, `es`, `fr`, `ja`, `ko`, `zh`) with identical heading levels/order and locale link rules.
- Update `apps/docs/content/packages/vue.md` (and locale mirrors) `useSolanaQrScanner()` API entry to list the new option/type.
- Update `knowledge-bundle/` Vue package reference if it lists the scanner API.
- Keep the security note: scanned data is hostile input; no auto-send.

## [x] Tests

- Unit tests for `useSolanaQrScanner` (Vue, node/jsdom as appropriate for the composable): custom decoder used when `BarcodeDetector` missing/unhelpful; async decoder supported; decoder error does not stop scanning; `useBuiltInDecoder: false` skips `jsqr` load; default path unchanged.
- E2e mock coverage: extend the scanner mock harness to simulate "BarcodeDetector misses, fallback decoder succeeds" and assert parsed result; keep the existing deterministic no-real-camera approach.
- Confirm no test imports `rxing`.

## [x] Release / Verification

- Changeset: all three packages bump to `minor` because `@vue-solana/core`, `@vue-solana/vue`, and `@vue-solana/nuxt` are version-locked by repo policy; core has no code changes. (`@vue-solana/nuxt` re-exports the new types through `export type *`.)
- Run: `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`, `pnpm build:packages`, `pnpm build:examples`, `pnpm --filter docs build`, `pnpm check:entries`, `pnpm check:esm-map`, `pnpm check:externals`, `pnpm size:packages`, `pnpm pack:size`, `pnpm test:e2e`.

## Acceptance Criteria

- An app can pass a custom (sync or async) decoder and successfully scan a code that `BarcodeDetector` does not return.
- Default behavior is unchanged when no decoder option is passed.
- No new runtime dependency; `jsqr` remains lazy and is not fetched when explicitly disabled in favor of a custom decoder.
- `size:packages` / `pack:size` baselines stay within budget (or are updated only with measured evidence, which should not be necessary).
- Scanned values still flow through `parseURL()`; invalid/non-Solana-Pay codes still surface `error` and keep scanning.
- No SSR regression (`start()` remains browser-only).

## Out Of Scope

- Bundling `rxing`/WASM decoder.
- Image/file upload decoding API (separate feature; can build on the same decoder type later).
- Changing QR generation (`useSolanaQrCode` / core solana-pay).
- Auto-send or any signing/settlement behavior.
