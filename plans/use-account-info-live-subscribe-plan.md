# useAccountInfo Live Subscribe Plan

Add an opt-in live mode to `useAccountInfo()` so Vue/Nuxt apps can keep account data fresh through Solana RPC subscriptions without introducing a one-off `watch`/`stopWatching()` API.

## Recommendation

Add `subscribe?: boolean` (default `false`) to `useAccountInfo()` and implement the live path with the existing `useTrackedData()` pattern used by `useProgramAccount()`. Keep the existing one-shot path as the default. Do **not** add `stopWatching()`; scope disposal/unmount handles teardown the same way as other composables.

### Why this shape

- Matches existing live-data APIs (`useProgramAccount()`, `useTrackedData()`, `useSubscription()`) instead of reviving the stale `watch: true` / `stopWatching()` shape that was never implemented.
- Preserves current behavior by default: SSR-safe, one-shot, no websocket subscription unless requested.
- Keeps the public API small. A separate `useAccountInfoSubscription()` hook would duplicate naming/docs for a case the shared primitives already model, and a docs-only recipe would leave a common need undiscoverable.
- Avoids API drift across read composables: this is one explicit opt-in flag on an existing composable, not a new control surface.

### Alternatives considered (not recommended)

- **`watch: true` + `stopWatching()`**: matches the stale docs, but not the codebase’s live-read pattern and adds manual lifecycle state the scope already owns.
- **New `useAccountInfoSubscription()` composable**: clear separation, but duplicates API/docs/tests and encourages parallel one-shot/live account hooks.
- **Docs recipe only (`useTrackedData()` / `useSubscription()`)**: lowest code risk, but leaves the gap in the package API and requires users to reimplement address parsing/decoding/capability handling.

## Scope

Package/runtime feature. Ship as a full vertical slice (core behavior in Vue composable, Nuxt alias/types covered by existing mapping, docs/locales, tests, changeset). No new package, no new subpath, no new dependency.

## API

```ts
export interface UseAccountInfoOptions {
  commitment?: Commitment;
  /**
   * Seed from `getAccountInfo` and keep live via `accountNotifications`.
   * Default: false (one-shot fetch).
   */
  subscribe?: boolean;
  /** Per-connection abort signal (live mode) / per-attempt signal (one-shot mode) where supported. */
  getAbortSignal?: (attempt: number) => AbortSignal | null | undefined;
}
```

Return shape remains unchanged:

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

Notes:

- `subscribe` defaults to `false`.
- No `stopWatching()`. Component scope disposal stops the subscription.
- `refresh()` remains available in both modes.

## Implementation

### 1. Vue composable

File: `packages/vue/src/composables/useAccountInfo.ts`

- Keep the existing one-shot path for `subscribe !== true` so default behavior stays compatible.
- For `subscribe === true`:
  - Assert capabilities with `useClientCapability()`:
    - `rpc.getAccountInfo`
    - `rpcSubscriptions.accountNotifications` with hint: set `subscribe: false` for a one-shot fetch without RPC subscriptions.
  - Parse/watch the address input the same way as today (null/empty => clear state, invalid => `INVALID_ADDRESS`, no RPC).
  - Build `useTrackedData()` sources:
    - `rpcRequest`: `client.rpc.getAccountInfo(parsedAddress, { encoding: "base64", commitment })`
    - `rpcSubscriptionRequest`: `client.rpcSubscriptions.accountNotifications(parsedAddress, { encoding: "base64", commitment })`
    - `rpcValueMapper` / `rpcSubscriptionValueMapper`: normalize the RPC account value with the existing `normalizeAccountInfo()`; return `null` when the account does not exist.
  - Preserve `accountInfo` as the normalized account value (not the slot envelope). Slot is used only for `useTrackedData` dedupe, as in `useProgramAccount()`.
  - Expose `loading/error/refresh` from the active mode. Keep the existing external return names.
- Ensure invalid-address and null-address behavior is identical across one-shot and live modes.
- Keep SSR safe by default (`subscribe: false`). Live mode should be documented as client/subscription-backed.

Implementation detail to decide during coding (record in PR): whether to keep one-shot mode on `useAddressRead()` for maximal compatibility, or route one-shot mode through `useRequest()` for closer parity with other live-capable composables. Default plan: keep one-shot mode on `useAddressRead()` unless tests show no semantic regression from `useRequest()`.

### 2. Tests

Files:

- `packages/vue/src/composables/useAccountInfo.test.ts`
- `packages/vue/test-utils/useAccountInfo.ts` (extend as needed for subscription mocks)

Add/keep coverage for:

- existing one-shot behavior unchanged (default and `subscribe: false`);
- live mode seeds from initial `getAccountInfo` and normalizes data;
- live mode updates when `accountNotifications` emits a newer-slot value;
- out-of-order/stale slot updates do not regress state;
- null/empty address clears state and does not call RPC/subscription;
- invalid address sets `INVALID_ADDRESS` and does not call RPC/subscription;
- missing `rpcSubscriptions.accountNotifications` throws `MissingClientCapabilityError` with the subscribe-false hint;
- `refresh()` refetches/reconnects;
- scope disposal stops further updates/teardown path is clean;
- SSR-safe default path remains non-subscribing.

Run targeted tests first, then package/vue test suite as needed.

### 3. E2E / examples

Default: no new example panel unless implementation needs manual validation.

If a demo is added (recommended only if cheap):

- add a small live-account-info demo in `examples/vue-vite` and `examples/nuxt`;
- extend `e2e/helpers.ts` to emit `accountNotifications` websocket payloads;
- add/extend Playwright coverage to assert initial read + live update and no `sendTransaction`.

Do not require real RPC integration for the subscription demo; mock path is sufficient.

### 4. Docs

Update only when the feature ships (docs are currently correct after removing the stale `watch` example). When shipping:

- `apps/docs/content/packages/vue.md`
- `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/packages/vue.md`
- `packages/vue/README.md`
- `packages/nuxt/README.md` / `apps/docs/content/packages/nuxt.md` + locale mirrors only if Nuxt-facing example text is added
- `knowledge-bundle/` and skill references if they mention `useAccountInfo` options

Doc rules:

- show `subscribe?: boolean` (default `false`), not `watch` / `stopWatching()`;
- mention websocket subscription / client capability requirement;
- mention scope disposal/unmount for teardown;
- keep locale heading structure and code fence counts aligned with English.

### 5. Release / checks

- Add a changeset bumping `@vue-solana/core`, `@vue-solana/vue`, and `@vue-solana/nuxt` at the same minor version (new public option/behavior).
- Checks before merge:
  - `pnpm lint`
  - `pnpm format`
  - `pnpm test` (or targeted Vue tests plus full suite)
  - `pnpm typecheck`
  - `pnpm build:packages`
  - `pnpm build:examples`
  - `pnpm test:e2e` if e2e/demo changes are included

## Risks / guardrails

- **Semantic drift:** `useAddressRead()` currently clears data on error and rethrows from `refresh()`. `useTrackedData()` keeps stale data on reconnect/error in some cases. Preserve the documented/expected behavior; do not accidentally change one-shot semantics.
- **Invalid input parity:** invalid address must still produce `INVALID_ADDRESS` and no RPC call in both modes.
- **No API creep:** do not add `watch` aliases, `stopWatching()`, or live modes for unrelated read composables in the same PR.
- **No bundle/dep creep:** no new dependencies; reuse existing Kit RPC subscription methods already exposed by the client.
- **No secret/config changes:** no Nuxt runtime config or server-route changes.

## Acceptance criteria

- `useAccountInfo(address, { subscribe: true })` loads once, then updates on account notifications.
- Default `useAccountInfo(address)` behavior is unchanged.
- No `watch` / `stopWatching()` API is introduced.
- Missing subscription capability fails with a clear capability error and subscribe-false hint.
- Tests cover one-shot, live, invalid/null input, supersede/stale slot, refresh, and disposal.
- Docs/locales (if updated for the shipped feature) match the real API.
