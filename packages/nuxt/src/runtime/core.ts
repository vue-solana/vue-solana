/**
 * Small, DOM-free Solana helpers for Nuxt apps that do not depend on
 * `@vue-solana/core` directly.
 *
 * This subpath stays intentionally narrow. It is not a mirror of
 * `@vue-solana/core` and it must not grow wallet, browser, or Reactivity APIs.
 */
export {
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
  getWebSocketEndpoint,
} from "@vue-solana/core/clusters";
export { confirmTransactionSignature } from "@vue-solana/core/transaction";
export { createSolanaError, isSolanaError, normalizeSolanaError } from "@vue-solana/core/errors";
