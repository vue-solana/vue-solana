# iOS Trust Wallet Support Plan

**Deferred on 2026-12-17 (not recommended as the next feature).** The Android path cannot offer Trust Wallet through `@solana-mobile/wallet-standard-mobile`, so adding it only on iOS would create an asymmetric wallet story and extra docs/test surface without a demonstrated user request. This plan is kept only as the recorded research output from [`reports/Next feature for Vue Solana packages.md`](../../reports/Next%20feature%20for%20Vue%20Solana%20packages.md). Revisit if Android MWA support appears or explicit user demand is recorded. The send-time policy plan that replaced it is archived at [`plans/archived/send-time-policy-plan.md`](../archived/send-time-policy-plan.md).

Add Trust Wallet to the existing iOS browser-wallet deep-link flow so it is discovered and used through the unchanged `useWallets()` / `useWallet()` API. This is the only unchecked runtime item in [`plans/deferred/native-wallet-plan.md`](./native-wallet-plan.md) and is the top package recommendation of [`reports/Next feature for Vue Solana packages.md`](../../reports/Next%20feature%20for%20Vue%20Solana%20packages.md).

Roadmap status: "Later — keep here until each has a dedicated plan." This file is that plan. Once shipped, strike the deferred item and leave the checked feature title in the native-wallet plan.

## Why

The iOS adapter currently defines exactly three wallets — Phantom, Solflare, and Backpack — in `packages/core/src/ios-wallet/definitions.ts`, and every other layer (discovery, callback identification, pending sessions, capability flags, Vue plugin refresh, Nuxt runtime) is wallet-agnostic. Recent releases hardened that path rather than widening it: 4.17.0 moved pending requests and sessions to per-wallet storage with cross-tab handoff, and 4.18.0 added callback parameter inspection and an opt-out ([`packages/core/CHANGELOG.md`](../../packages/core/CHANGELOG.md)). Adding one more wallet definition is the smallest concrete runtime win that follows that trajectory without a new dependency, subpath, composable, or public type.

## Goals / Non-goals

- Goals: Trust Wallet appears in iOS browser discovery, connects with the shared encrypted deep-link session, and exposes only the signing methods its current iOS contract actually supports. Keep the unified wallet API unchanged.
- Non-goals: no new `@vue-solana/*` export or composable, no Nuxt auto-import or runtime-config key, no Android MWA or desktop-native work, no wallet modal/UI package, no WalletConnect bridge, no change to the exclusive-connect contract, no send-time fee policy (that needs its own plan — see the runner-up in the research report).

## [ ] Phase 0: Verify The Vendor Contract (gate)

Do not write adapter code until this is answered from Trust Wallet's current official documentation or app behavior, recorded with a dated source link in this plan:

- [ ] Connect URL, encryption-public-key callback parameter name, and the query parameter names for `app_url` / `dapp_encryption_public_key` / `redirect_link` / `cluster`.
- [ ] Which endpoints exist: `connect`, `signTransaction`, `signAllTransactions`, `signAndSendTransaction`. Absence means the capability must stay unadvertised, not emulated.
- [ ] Callback response envelope: param names for nonce and encrypted data, whether `session` and `public_key` fields match the existing decoder, and how error responses are reported.
- [ ] Whether the callback can land in a different tab and whether the existing `localStorage` handoff still applies; keep the `storage: "session"` opt-out working either way.
- [ ] Brand/icon and install URL from an official Trust Wallet asset, so discovery does not ship a broken or third-party icon.

If the contract does not fit the existing shared-secret/deep-link envelope, stop: record the mismatch here, close this plan as infeasible for the current adapter, and open a separate protocol plan instead of adding wallet-specific branching across `deep-links.ts` and `callback.ts`.

## [ ] Phase 1: Core Definition And Genericity

- [ ] Add a `trustwallet` entry to `IOS_WALLETS` in `packages/core/src/ios-wallet/definitions.ts` with verified metadata and only the supported method URLs. Do not add a URL that the vendor does not publish: `getIosWalletMethodUrl()` already turns a missing URL into a clear "does not support … through iOS deeplinks" error before a link opens.
- [ ] Confirm `getIosWalletDefinitionByCallbackUrl()` can identify Trust Wallet responses. If its encryption key parameter collides with another wallet's parameter, extend the definition with an explicit, optional callback discriminator rather than reordering `IOS_WALLETS` or matching on unrelated params; error-only callbacks must continue to fall back to a lone pending request (`packages/core/src/ios-wallet/callback.ts`).
- [ ] If Trust Wallet uses different query parameter names, add optional per-definition fields in `packages/core/src/ios-wallet/types.ts` and use them in `deep-links.ts` / `callback.ts` with the current Phantom/Solflare/Backpack names as defaults. Keep this a data-driven override, not a `switch (definition.id)`.
- [ ] Keep `packages/core/src/ios-wallet/crypto.ts` untouched unless verification proves a different ECDH encoding; any change there affects all three existing wallets and must have its own tests.
- [ ] Do not re-export the full iOS entry from the core root barrel. Keep `isSolanaMobileWalletSupported()` and the crypto-free discovery path as the only eager surface; `tweetnacl` and the deep-link chunk stay lazy behind the existing plugin gate ([`AGENTS.md`](../../AGENTS.md), [`scripts/check-lean-imports.mjs`](../../scripts/check-lean-imports.mjs)).

## [ ] Phase 2: Tests

- [ ] `definitions.test.ts`: discovery includes Trust Wallet, lookup by id works, callback identification works for each advertised parameter shape, and `isIosWalletDefinition()` accepts it.
- [ ] `adapter.test.ts`: capability flags match only the supported method URLs; connect/disconnect/sign flows resolve through the shared adapter; no silent fallback to an unadvertised method.
- [ ] `deep-links.test.ts`: connect and signing URLs carry the verified parameter names, request ids, and cluster handling; unsupported signing throws before `openIosWalletUrl()` is called.
- [ ] `callback.test.ts` and `callback-feedback.test.ts`: success, error-only, stale request id, expired request, and cross-tab session handoff for Trust Wallet; stale failure records are still cleared on a later successful connect.
- [ ] Exclusive-connect regression: connecting Trust Wallet disconnects Phantom/Solflare/Backpack, and connecting any other discovered wallet disconnects Trust Wallet, including wallets with no cached adapter ([`packages/vue/src/plugin/wallet-registry.ts`](../../packages/vue/src/plugin/wallet-registry.ts)).
- [ ] No new static `tweetnacl` / full-iOS edge from a Vue export; `pnpm size:packages` stays green.

## [ ] Phase 3: Vue, Nuxt, And Examples

- [ ] No new composable, top-level re-export, root-barrel export, or Nuxt alias. Verify instead that the existing plugin discovery and `subscribeIosWalletStorageChanges()` refresh pick up the new definition, and that `useWallets()` reports it with the same `SolanaWalletInfo` shape.
- [ ] Add no runtime-config field: wallet selection and `payer` boundaries stay unchanged.
- [ ] If an example app has a wallet list that hard-codes iOS providers, add Trust Wallet there only as display data; do not add a dedicated panel or a separate e2e spec unless discovery is mocked differently for iOS. The existing wallet specs should continue to pass unchanged.

## [ ] Phase 4: Docs, Locales, And Release

- [ ] Update only the iOS-supported-wallet enumeration in `apps/docs/content/guides/wallets.md`; do not create a new guide page. Mirror the same heading structure and code-fence counts into `de`, `es`, `fr`, `ja`, `ko`, and `zh` under `apps/docs/content/locales/`. Keep French/Spanish accents and Latin-script identifiers per the repo locale rules.
- [ ] Update the wallet-support entries in `knowledge-bundle/` and the package references if they enumerate iOS wallets.
- [ ] Regenerate the tracked LLM surface with `pnpm --filter docs llms` because the English docs changed.
- [ ] Add a changeset listing `@vue-solana/core`, `@vue-solana/vue`, and `@vue-solana/nuxt` at the same level. Use `minor` for a new supported wallet unless maintainers explicitly classify wallet metadata as a patch; never mix levels or omit a package.
- [ ] Strike the Trust Wallet item in `plans/deferred/native-wallet-plan.md` and leave `## [x] Future iOS Wallet Support` once shipped. Do not mark the roadmap row shipped on the strength of a merged PR alone — verify discovery in an iOS browser first.

## Acceptance Criteria

- On a supported iOS browser, `useWallets()` lists Trust Wallet alongside the existing iOS wallets; on other platforms it does not appear.
- Connect, disconnect, message signing when advertised, transaction signing, and sign-and-send work through the existing adapter and unified API with no new public symbols.
- Capabilities reflect only verified endpoints; an unsupported method fails before opening a wallet link.
- Callback identification, pending-request expiry, request-id mismatch handling, and cross-tab session handoff work for Trust Wallet without regressions for the three existing wallets.
- The exclusive-connect sweep still leaves exactly one authorized wallet after a successful connect.
- No new dependency, exports subpath, root-barrel heavy export, or static heavy import edge; tarball budgets hold (core 67,000 / Vue 89,000 / Nuxt 20,000 bytes).
- Locale heading/order/code-fence test passes for every touched guide; LLM output test passes after regeneration.

## Risks / Open Decisions

- **Primary risk:** Trust Wallet's iOS universal-link contract may differ from the Phantom-style envelope. Phase 0 is a hard gate; if it fails, do not approximate the protocol.
- **Callback param collision:** if Trust Wallet reuses another wallet's encryption key param, use an explicit discriminator over an ordered lookup.
- **Sign In With Solana:** do not advertise SIWS or `signMessage` unless the verified endpoints support them; absence is acceptable for this increment.
- **Manual verification:** an iOS device/browser is required for the final go/no-go; mocked tests prove wiring, not vendor behavior.
- **Release level:** minor versus patch is a maintainer call, but the three packages must stay version-locked.

## Effort

About **1–2 agent-days** of code/tests/docs after the protocol is verified, plus device verification. Phase 0 can take longer if vendor documentation is thin; that time is research, not implementation.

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

## Out Of Scope / Follow-up

Open a separate plan for **send-time reliability/fee policy** (advisory priority fee, blockhash freshness, and confirmation policy over the existing `@vue-solana/core/fee-policy` subpath, with no auto-resubmit and no durable nonce). The research report scores it highest in abstract value, but it changes transaction-submission semantics and should not be bundled into a wallet-metadata increment.
