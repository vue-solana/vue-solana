import type { SolanaError } from "@vue-solana/core/errors";
import type { SolanaContext, SolanaWallet, SolanaWalletInfo } from "@vue-solana/core/types";
import type { InjectionKey, Ref } from "vue";

export type SolanaConnectionStatus = "idle" | "checking" | "connected" | "error";

export interface VueSolanaContext extends SolanaContext {
  wallet: Ref<SolanaWallet | null>;
  status: Ref<SolanaConnectionStatus>;
  error: Ref<SolanaError | null>;
  latestBlockhash: Ref<string | null>;
  wallets: Ref<SolanaWalletInfo[]>;
  selectedWallet: Ref<SolanaWalletInfo | null>;
  checkConnection: () => Promise<void>;
  setWallet: (wallet: SolanaWallet | null) => void;
  refreshWallets: () => void;
  selectWallet: (wallet: SolanaWalletInfo | null) => void;
  /**
   * Retries the silent restore of the selected wallet after a delayed wallet
   * extension injection or discovery. Resolves `true` when the wallet is
   * connected afterwards, `false` when there was nothing to restore, the
   * restore is suppressed (an explicit disconnect, a `USER_REJECTED` silent
   * connect, or a silent connect that reports no prior authorization), or the
   * connect failed. Never rejects, never prompts, and concurrent calls share
   * one attempt.
   */
  retryAutoConnect: () => Promise<boolean>;
}

export const solanaInjectionKey: InjectionKey<VueSolanaContext> = Symbol.for(
  "vue-solana:context",
) as InjectionKey<VueSolanaContext>;
