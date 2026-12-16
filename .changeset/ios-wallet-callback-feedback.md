---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add iOS wallet callback inspection helpers and an opt-out for automatic callback handling. `@vue-solana/core/ios-wallet` exports callback parameter name constants/types and keeps `hasIosWalletCallbackParams()` on the iOS subpaths; Vue/Nuxt apps can set `iosWallet.autoHandleCallback: false` to read callback params before the plugin clears them, then handle the callback and refresh discovery manually. Docs also clarify that iOS deep-link wallets do not expose `signMessage` and that silent connect is restore-only.
