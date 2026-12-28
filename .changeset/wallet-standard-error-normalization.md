---
"@vue-solana/core": patch
"@vue-solana/vue": patch
"@vue-solana/nuxt": patch
---

Classify Wallet Standard `WalletStandardError` codes in `normalizeSolanaError()` without adding `@wallet-standard/errors` as a dependency: user rejections map to `USER_REJECTED`, unsupported chain/feature codes to `WALLET_FEATURE_UNSUPPORTED` (preserving `feature`), and registry wallet/account-not-found codes to `WALLET_FAILURE`. The original error stays in `cause`, and existing `4001` / message-based rejection detection remains as a fallback.
