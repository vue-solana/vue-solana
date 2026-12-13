---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Fix iOS browser wallet deep links losing the pending request and session. Pending requests and sessions now default to `localStorage` instead of `sessionStorage`, because an iOS wallet can deliver its callback to a different tab or browsing context than the one that launched the link; the reported symptom was a callback that could never complete. The new `storage: "local" | "session"` option on `iosWallet`, `getSolanaIosWallets()`, `adaptSolanaIosWallet()`, and `handleSolanaIosWalletCallback()` opts back into the per-tab behavior. Pending requests are keyed per wallet, so two tabs or wallets no longer overwrite each other, and they expire after ten minutes and are swept on the next discovery pass instead of only when a callback arrives. `connect()` now waits for a session with `waitForIosWalletSession()` (also exported, along with `subscribeIosWalletStorageChanges()`), so a connection completed in a returning tab settles the tab that launched the link, and the Vue plugin refreshes discovery on the corresponding `storage` event. A callback with no matching pending request now reports `WALLET_FAILURE` instead of `INVALID_INPUT`, and wallet-reported errors clear the pending request. The iOS wallet docs and knowledge bundle describe the new storage keys and their credential handling.
