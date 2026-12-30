---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add Kit signer composition helpers: core `resolveWalletTransactionSigner(wallet)` (bridging a connected `SolanaWallet` to a Kit `TransactionPartialSigner`) and `useSignTransactionMessageWithSigners()` in `@vue-solana/vue` (with top-level subpath export and Nuxt auto-import `useSolanaSignTransactionMessageWithSigners()`), which signs a transaction message with attached signers, `extraSigners`, the connected wallet, and `client.payer` / `client.identity` without ever submitting it.
