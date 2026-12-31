---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add Kit signer composition helpers: core `resolveWalletTransactionSigner(wallet)` (bridging a connected `SolanaWallet` to a Kit `TransactionModifyingSigner` over `wallet.signTransaction()` that keeps wallet `messageBytes` rewrites paired with their signature and verifies the signature) and `useSignTransactionMessageWithSigners()` in `@vue-solana/vue` (with top-level subpath export and Nuxt auto-import `useSolanaSignTransactionMessageWithSigners()`), which signs a transaction message in two phases (modifying signers first, then concurrent partial signers over the final bytes) with attached signers, `extraSigners`, the connected wallet, and `client.payer` / `client.identity` without ever submitting it. Supports `createNoopSigner()` external co-signer placeholders, rebuilds `signatures` with exactly the required signer keys, and rejects cancelled calls with `AbortError` without setting `error`.
