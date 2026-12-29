# Wallet Standard Error Normalization Plan

Map `WalletStandardError` codes onto Vue Solana's stable `SolanaError` vocabulary so wallet-standard failures are classified by code rather than by English error-message substrings.

Status: **implemented and archived** (PR #209).

## Recommendation

Add a structural check in `normalizeSolanaError()` that recognizes `name === "WalletStandardError"` and reads `context.__code`, **without** adding `@wallet-standard/errors` as a direct dependency. This follows the existing structural `isSolanaError()` check in `packages/core/src/errors/base.ts` and avoids a new direct dep whose package also carries a `chalk`/`commander` CLI and `engines: node >= 22`.

Why now: `@wallet-standard/errors` is already present in the pnpm store as a transitive dependency of `@solana-mobile/mobile-wallet-adapter-protocol → @wallet-standard/core`, so real Wallet Standard errors can already reach our adapters, but they currently fall through unless their message happens to contain `"user rejected"` / `"user denied"` or they carry `code === 4001`.

### Codes to map

| Wallet Standard `context.__code` | Meaning                                          | Vue Solana code              |
| -------------------------------- | ------------------------------------------------ | ---------------------------- |
| `4001000`                        | `USER__REQUEST_REJECTED`                         | `USER_REJECTED`              |
| `6160000`                        | `FEATURES__WALLET_ACCOUNT_CHAIN_UNSUPPORTED`     | `WALLET_FEATURE_UNSUPPORTED` |
| `6160001`                        | `FEATURES__WALLET_ACCOUNT_FEATURE_UNIMPLEMENTED` | `WALLET_FEATURE_UNSUPPORTED` |
| `6160002`                        | `FEATURES__WALLET_FEATURE_UNIMPLEMENTED`         | `WALLET_FEATURE_UNSUPPORTED` |
| `3834000`                        | `REGISTRY__WALLET_NOT_FOUND`                     | `WALLET_FAILURE`             |
| `3834001`                        | `REGISTRY__WALLET_ACCOUNT_NOT_FOUND`             | `WALLET_FAILURE`             |

Keep the existing `4001` / message-based detection as a fallback for wallets that do not implement `WalletStandardError` (for example iOS and MWA callbacks).

## Scope

Behavioral improvement to `@vue-solana/core` only. No new package, no new `exports` subpath, no new public types, no new direct dependency, no Vue or Nuxt API changes. Vue/Nuxt composables inherit the improvement through `normalizeSolanaError()`.

## Implementation

### 1. `packages/core/src/errors/` (`errors.ts` barrel + `base.ts`, `normalize.ts`, `wallet-standard.ts`)

- Keep `normalizeSolanaError()` in `packages/core/src/errors/normalize.ts` and the `SolanaErrorCode` union / `SolanaError` class in `packages/core/src/errors/base.ts`; `packages/core/src/errors.ts` re-exports `base`, `normalize`, and `specialized` only.
- Put the Wallet Standard structural classifier in `packages/core/src/errors/wallet-standard.ts` (internal, not re-exported by the `errors.ts` barrel).
- Require `typeof cause === "object" && cause !== null`, `(cause as { name?: unknown }).name === "WalletStandardError"`, and a numeric `context.__code` in a local `const` map (define the six code constants locally with the upstream numbers and a comment citing `@wallet-standard/errors/src/codes.ts`; do not import the package).
- Preserve `cause` on the returned `SolanaError` and set `feature` from `context.featureName` (the field upstream `WalletStandardErrorContext` actually defines for all three `616000*` codes), accepting `context.feature` as a fallback for custom producers.
- In production builds `@wallet-standard/errors` sets `message` to a CLI decode instruction (`Wallet Standard error #<code>; Decode this error by running ...`). When the cause message matches that template, substitute a readable per-code fallback message (an explicit `fallbackMessage` argument still wins).
- Precedence in `normalizeSolanaError()`: `isSolanaError(cause)` → Wallet Standard structural map → existing `isUserRejectedError()` fallback → `fallbackCode`. Never re-wrap an existing `SolanaError`.
- Do not change `isSolanaError()`'s name list or the `WALLET_FAILURE` / `RPC_FAILURE` policy described in `AGENTS.md`.

### 2. Tests — `packages/core/src/errors.test.ts`

- Rejection `WalletStandardError` (`context.__code: 4001000`) with a non-English message normalizes to `USER_REJECTED`.
- All three `616000*` codes normalize to `WALLET_FEATURE_UNSUPPORTED`, using upstream context shapes (`featureName`, `chain`, `walletName`, …) on `Error` instances and retaining `feature`.
- Both `383400*` codes normalize to `WALLET_FAILURE` (never `RPC_FAILURE`).
- Production-format decode-instruction messages normalize to the readable per-code fallback message while keeping the original error in `cause`, and an explicit `fallbackMessage` overrides it.
- Unknown `context.__code`, wrong `name`, non-numeric `__code`, and `null` `context` fall back to the supplied `fallbackCode`.
- Existing `4001` / `"user rejected"` / `"user denied"` cases stay green.
- `packages/vue/src/composables/useWallet.test.ts` and `plugin.wallet-auto-connect-retry.test.ts`: confirm wallet errors and silent auto-connect retry suppression work for an `Error`-shaped Wallet Standard `USER_REJECTED`.

### 3. Docs

- `apps/docs/content/guides/errors.md`: add one short sentence under "Stable Error Codes" noting that Wallet Standard `WalletStandardError` codes are mapped to `USER_REJECTED`, `WALLET_FEATURE_UNSUPPORTED`, or `WALLET_FAILURE` with the original error kept in `cause`.
- Mirror the same sentence in `apps/docs/content/locales/{de,es,fr,ja,ko,zh}/guides/errors.md` with identical heading structure (gated by `packages/core/src/locale-docs.test.ts`), proper accented French/Spanish, Latin-script identifiers, and locale-prefixed internal links.
- No change to `apps/docs/public/llms-full.txt` prose budget beyond regeneration via `pnpm --filter docs llms`.

### 4. Release metadata

- Add a `patch` changeset listing all three packages at the same level (`@vue-solana/core`, `@vue-solana/vue`, `@vue-solana/nuxt`), per the version-lock rule in `AGENTS.md`.

## Acceptance Criteria

- A `WalletStandardError` with code `4001000` produces `USER_REJECTED` regardless of its message language.
- Unsupported chain/feature codes produce `WALLET_FEATURE_UNSUPPORTED` with `feature` populated from `context.featureName`.
- Registry wallet/account-not-found codes produce `WALLET_FAILURE`, never `RPC_FAILURE`.
- Production decode-instruction messages (`Wallet Standard error #...`) never surface as `SolanaError.message` for mapped codes unless the caller passes an explicit `fallbackMessage`.
- `normalizeSolanaError()` still returns an existing `SolanaError` unchanged and still recognizes legacy `4001` / message-based rejections.
- No new direct dependency appears in any `package.json` or `pnpm-lock.yaml`.
- Locale heading structure matches English for all seven `errors.md` files.

## Verification

```sh
pnpm format
pnpm lint
pnpm test
pnpm typecheck
pnpm build:packages
pnpm check:entries
pnpm check:esm-map
pnpm size:packages
pnpm pack:size
pnpm smoke:standalone-installs
```

## Out Of Scope

- No direct dependency on `@wallet-standard/errors` (its CLI deps and `node >= 22` engine are not worth the gain; revisit only if upstream ships a lean errors-only subpath).
- No new `SolanaErrorCode` values and no change to `isSolanaError()`'s structural contract.
- No change to wallet-adapter error throwing sites, Sign In With Solana verification, or iOS/MWA error callbacks beyond inheriting the normalization.
- No example panel or e2e flow: this is a core classification change covered by unit tests.
