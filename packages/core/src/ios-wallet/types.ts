import type { SolanaChain, SolanaCluster, SolanaWalletInfo } from "../types";

export interface SolanaIosWalletAppIdentity {
  name: string;
  uri: string;
  icon?: string;
}

export interface GetSolanaIosWalletsOptions {
  redirectUrl?: string;
  chains?: readonly SolanaChain[];
  cluster?: SolanaCluster;
  /**
   * Web storage for the pending request and the wallet session. Defaults to
   * `"local"`, because an iOS wallet can deliver its response to a different
   * browsing context than the one that launched the deep link, and
   * `sessionStorage` is per tab. Use `"session"` to keep the credentials out of
   * persistent storage at the cost of that handoff.
   */
  storage?: IosWalletStorageMode;
  /**
   * When `false`, Vue Solana skips automatic iOS callback inspection and URL
   * clearing during plugin bootstrap. Use this when the app must read raw
   * callback params before they are cleared, then call
   * `handleSolanaIosWalletCallback()` itself. Defaults to `true`.
   */
  autoHandleCallback?: boolean;
}

export interface AdaptSolanaIosWalletOptions {
  appIdentity?: SolanaIosWalletAppIdentity;
  redirectUrl?: string;
  chain?: SolanaChain;
  cluster?: SolanaCluster;
  onChange?: () => void;
  /** See {@link GetSolanaIosWalletsOptions.storage}. */
  storage?: IosWalletStorageMode;
}

/** Web storage area used for iOS wallet state. */
export type IosWalletStorageMode = "local" | "session";

export interface IosWalletDefinition {
  id: string;
  name: string;
  icon: string;
  appUrl: string;
  installUrl: string;
  encryptionPublicKeyParam: string;
  connectUrl: string;
  signTransactionUrl?: string;
  signAllTransactionsUrl?: string;
  signAndSendTransactionUrl?: string;
}

export interface PendingIosWalletRequest {
  id: string;
  walletId: string;
  method: IosWalletMethod;
  dappEncryptionPublicKey: string;
  dappEncryptionSecretKey: string;
  redirectUrl: string;
  createdAt: number;
  requestedTransactionCount?: number;
  cluster?: SolanaCluster;
}

export interface IosWalletSession {
  walletId: string;
  publicKey: string;
  session: string;
  dappEncryptionPublicKey: string;
  dappEncryptionSecretKey: string;
  walletEncryptionPublicKey: string;
  sharedSecret: string;
  cluster?: SolanaCluster;
}

export type IosWalletMethod =
  | "connect"
  | "signTransaction"
  | "signAllTransactions"
  | "signAndSendTransaction";

export type IosWalletCallbackResult = {
  walletId: string;
  method: IosWalletMethod;
  publicKey?: string;
  signature?: string;
  transaction?: Uint8Array;
  transactions?: Uint8Array[];
};

export type IosWalletSignMethod = Exclude<IosWalletMethod, "connect">;

export type IosWalletInfo = SolanaWalletInfo & { wallet: IosWalletDefinition };
