---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Fix iOS browser wallet deep links losing the pending request and session. Pending requests and sessions now default to `localStorage` instead of `sessionStorage`, because an iOS wallet can deliver its callback to a different tab or browsing context than the one that launched the link; the reported symptom was a callback that could never complete. The new `storage: "local" | "session"` option on `iosWallet`, `getSolanaIosWallets()`, `adaptSolanaIosWallet()`, and `handleSolanaIosWalletCallback()` opts back into the per-tab behavior.

Pending requests are keyed per wallet, so two wallets no longer overwrite each other. A second launch for the same wallet supersedes the earlier request and records a `WALLET_FAILURE` for that earlier handoff. When the earlier wait sees the storage change (cross-tab), it rejects promptly instead of waiting out the redirect timeout; same-document launches do not receive a browser `storage` event. When a callback arrives without a wallet identifier, a lone non-expired pending request is still matched, but multiple ambiguous or stale-id callbacks are left untouched. Pending requests and handoff-failure records expire after ten minutes and are swept on the next discovery pass instead of only when a callback arrives.

`connect()` now waits for a session with `waitForIosWalletSession()` (also exported, along with `subscribeIosWalletStorageChanges()`), so a connection completed in a returning tab settles the tab that launched the link. Handoff failures and cancellations reported in another tab also settle the launching tab with their `SolanaError` code. The Vue plugin refreshes discovery on the corresponding session `storage` event. A callback with no matching pending request now reports `WALLET_FAILURE` instead of `INVALID_INPUT`, and wallet-reported errors clear the pending request. The iOS wallet docs and knowledge bundle describe the new storage keys and their credential handling.
