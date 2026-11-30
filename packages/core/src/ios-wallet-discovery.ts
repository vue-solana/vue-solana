/**
 * Crypto-free iOS wallet surface for plugin bootstrap: discovery, adapter,
 * session storage, and browser helpers. The encrypted deep-link and callback
 * modules (and `tweetnacl`) load dynamically from the adapter/full entry only
 * when a wallet flow actually needs them.
 */
export {
  adaptSolanaIosWallet,
  getSolanaIosWallets,
  isSolanaIosWalletInfo,
} from "./ios-wallet/adapter";
export {
  getDefaultIosWalletAppIdentity,
  getDefaultIosWalletRedirectUrl,
  hasIosWalletCallbackParams,
  isIosBrowser,
  isSolanaIosBrowserWalletSupported,
  waitForRedirect,
} from "./ios-wallet/browser";
export type { WaitForRedirectOptions } from "./ios-wallet/browser";
export type {
  AdaptSolanaIosWalletOptions,
  GetSolanaIosWalletsOptions,
  IosWalletInfo,
  SolanaIosWalletAppIdentity,
} from "./ios-wallet/types";
