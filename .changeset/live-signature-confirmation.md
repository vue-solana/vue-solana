---
"@vue-solana/core": minor
"@vue-solana/vue": minor
"@vue-solana/nuxt": minor
---

Add opt-in websocket-backed signature confirmation for signatures already submitted by a wallet. `confirmTransactionSignatureLive()` on the new `@vue-solana/core/transaction-confirmation-live` subpath listens to `rpcSubscriptions.signatureNotifications()` (raced with an initial `getSignatureStatuses()` seed check) and supports an optional `lastValidBlockHeight` gate, while `confirmTransactionSignature()` stays the HTTP-polling default. `useTransactionConfirmation()` gains `subscribe?: boolean` (default `false`), asserts `rpcSubscriptions.signatureNotifications` and `rpc.getSignatureStatuses` at setup when enabled, and aborts in-flight waits on supersede or component scope disposal. Read-only SSR clients fail fast with `MISSING_CLIENT_CAPABILITY` and a hint to use `subscribe: false`; no `ws` channel enters the Nuxt server bundle.
