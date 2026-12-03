---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add a subscription-free read-only client for server-side reads. `createReadOnlySolanaClient()` in core exposes only the HTTP `rpc` surface, and `@vue-solana/nuxt/server` plus the Nuxt SSR context now use it, so Kit's Node `ws` channel and the `vite.ssr.external: ["ws"]` workaround are no longer needed. The browser client keeps its subscriptions, wallet, and sending capabilities unchanged.
