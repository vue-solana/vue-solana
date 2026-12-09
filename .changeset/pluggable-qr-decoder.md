---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add a pluggable decoder to `useSolanaQrScanner()`. Pass `decoder` to `start()` (or to the composable) to run a custom sync or async frame decoder after `BarcodeDetector` and before the built-in `jsqr` path, so apps can supply a stronger decoder such as a WASM/ZXing build without a new dependency or forking the composable. Set `useBuiltInDecoder: false` to skip loading `jsqr` entirely, and pass `decoder: null` to a `start()` call to ignore a composable-level decoder. The decoder signature is exported as `SolanaQrDecoder`. A decoder that throws, rejects, or takes longer than two seconds is treated as "no code in this frame", so a broken third-party decoder cannot stall the scan loop, and frames still decoding when the scanner is stopped or restarted are discarded. The default path, lazy `jsqr` loading, frame sizes, and crop behavior are unchanged.
