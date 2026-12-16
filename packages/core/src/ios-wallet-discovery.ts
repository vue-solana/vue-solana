/**
 * Crypto-free iOS wallet surface for plugin bootstrap: discovery, adapter,
 * session storage, and browser helpers. `tweetnacl` stays out of this entry:
 * the encrypted deep-link chunk is warmed up on iOS support, and the callback
 * module loads only when the URL actually carries a wallet response.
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
  IOS_WALLET_ALL_CALLBACK_PARAM_NAMES,
  IOS_WALLET_CALLBACK_PARAM_NAMES,
  IOS_WALLET_REQUEST_ID_PARAM,
  isIosBrowser,
  isSolanaIosBrowserWalletSupported,
  waitForRedirect,
} from "./ios-wallet/browser";
export type {
  SolanaIosWalletCallbackParamName,
  WaitForRedirectOptions,
} from "./ios-wallet/browser";
export {
  subscribeIosWalletStorageChanges,
  waitForIosWalletSession,
} from "./ios-wallet/session-storage";
export type { WaitForIosWalletSessionOptions } from "./ios-wallet/session-storage";

/**
 * Starts loading the encrypted deep-link chunk before a wallet gesture. iOS
 * custom-scheme navigation is gesture-sensitive, so the adapter's launch must
 * run in the click task once this chunk is cached.
 */
export function preloadIosWalletDeepLinks(): Promise<unknown> {
  return import("./ios-wallet/deep-links");
}

export type {
  AdaptSolanaIosWalletOptions,
  GetSolanaIosWalletsOptions,
  IosWalletInfo,
  IosWalletStorageMode,
  SolanaIosWalletAppIdentity,
} from "./ios-wallet/types";
