---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add typed `SolanaQrCodeOptions` to `useSolanaQrCode()`, exposing core's styled QR fields such as `logo`, `margin`, and `color` without parsing the generated SVG. Omitted fields keep `createQR()`'s defaults, and the legacy positional `generate(url, size, background, color)` call shape keeps working. The Nuxt module also pre-bundles the lazy `qrcode` dependency so apps no longer need an `optimizeDeps.include: ["qrcode"]` workaround.
