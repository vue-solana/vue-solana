---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add `useWallet().retryAutoConnect()` (also available as `useSolanaWallet().retryAutoConnect()` in Nuxt) for the race where a browser extension injects its Wallet Standard provider after the plugin's one boot-time auto-connect attempt. The action retries only a session the boot would have restored (the wallet was left connected, or `autoConnect` is enabled with a previous selection), always uses `connect({ silent: true })`, waits for an in-flight boot attempt, shares concurrent calls, and resolves `false` instead of rejecting. It stops after an explicit disconnect, a `USER_REJECTED` silent restore, or a silent restore with no prior authorization, until the user selects a wallet again, so apps can replace hand-rolled storage reads and reconnect timers with one supported call.
