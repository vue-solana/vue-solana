---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Upgrade Solana Kit to 8.7.0 and align RPC option surfaces.

- Bump `@solana/kit` to `^8.7.0` and `@solana/kit-plugin-rpc` to `^0.23.0`, keeping the workspace Kit override in sync so a single Kit copy is installed.
- Add `innerInstructionsEncoding` to core `simulateTransaction()` options.
- Add `minContextSlot` to `confirmTransactionSignature()` options and forward it to `getSignatureStatuses` reads.
- Add optional `commitment` and `minContextSlot` forwarding to `useSignatureStatus()`.
- Add `sortResults` and `tokenAccountState` filter support to `useProgramAccounts()`.
- Inherit Kit 8.7.0 fixes and type updates through the dependency bump (signature-status/airdrop/simulation/program-account RPC option parity, codec/RPC/error bug fixes).
