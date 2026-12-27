---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add an opt-in `subscribe?: boolean` option (default `false`) to `useAccountInfo()` / `useSolanaAccountInfo()` so account data can stay live through `accountNotifications` using the existing `useTrackedData()` pattern. One-shot reads, `refresh()`, and the return shape are unchanged; live mode requires RPC subscriptions and stops automatically when the component scope is disposed. No `stopWatching()` API is introduced.
