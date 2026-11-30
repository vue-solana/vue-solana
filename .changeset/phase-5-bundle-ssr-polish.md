---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Move iOS wallet discovery to a crypto-free `@vue-solana/core/ios-wallet-discovery` entry and defer the encrypted deep-link/callback code behind dynamic imports, reducing the `createSolanaPlugin` eager import by about 20% (37.4 KB minified). Keep Phase 1–4 data composables inert during SSR, defer the `useProgramInstruction()` payer check to `send()`, and document server-side read patterns for Nuxt without exposing `wallet`, `payer`, or `payerSecretKey` in public runtime config.
