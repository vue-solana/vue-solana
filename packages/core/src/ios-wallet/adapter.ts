import type { Address } from "../kit";
import type { SolanaWallet, SolanaWalletConnectOptions, SolanaWalletInfo } from "../types";
import {
  DEFAULT_IOS_WALLET_CHAINS,
  getDefaultIosWalletRedirectUrl,
  hasIosWalletCallbackParams,
  isSolanaIosBrowserWalletSupported,
} from "./browser";
import { IOS_WALLETS, isIosWalletDefinition } from "./definitions";
import { sweepExpiredIosWalletState } from "./pending-request-storage";
import {
  getStoredIosWalletAccount,
  getStoredSession,
  removeStoredSession,
  waitForIosWalletSession,
} from "./session-storage";
import { assertStorageMode } from "./storage";
import type {
  AdaptSolanaIosWalletOptions,
  GetSolanaIosWalletsOptions,
  IosWalletCallbackResult,
  IosWalletInfo,
} from "./types";

export function getSolanaIosWallets(options: GetSolanaIosWalletsOptions = {}): SolanaWalletInfo[] {
  assertStorageMode(options.storage);

  if (!isSolanaIosBrowserWalletSupported()) {
    return [];
  }

  const chains = options.chains?.length ? options.chains : DEFAULT_IOS_WALLET_CHAINS;
  const callbackUrl = options.redirectUrl ?? getDefaultIosWalletRedirectUrl();

  // A flow the user abandoned leaves a secret-bearing pending request behind.
  // Discovery runs on every page boot, so use it to drop expired entries.
  sweepExpiredIosWalletState(options.storage);

  return IOS_WALLETS.map((wallet) => ({
    name: wallet.name,
    icon: wallet.icon,
    chains,
    platform: "mobile",
    source: "deep-link",
    appUrl: wallet.appUrl,
    installUrl: wallet.installUrl,
    callbackUrl,
    capabilities: {
      connect: true,
      disconnect: true,
      // iOS universal-link adapters currently do not expose message signing.
      signTransaction: Boolean(wallet.signTransactionUrl),
      signAllTransactions: Boolean(wallet.signAllTransactionsUrl),
      signAndSendTransaction: Boolean(wallet.signAndSendTransactionUrl),
    },
    accounts: getStoredIosWalletAccount(wallet.id, chains, options.storage, options.cluster),
    wallet,
  }));
}

export function adaptSolanaIosWallet(
  walletInfo: SolanaWalletInfo,
  options: AdaptSolanaIosWalletOptions = {},
): SolanaWallet {
  const definition = getIosWalletDefinition(walletInfo);
  assertStorageMode(options.storage);
  let connecting = false;
  let disconnecting = false;

  function notifySessionChange() {
    options.onChange?.();
  }

  return {
    // Read storage on every access: a deep-link callback can store a session
    // after this adapter was cached during discovery. `notifySessionChange`
    // triggers the framework's update when that happens.
    get publicKey() {
      const session = getStoredSession(definition.id, options.storage);
      return session?.publicKey ? (session.publicKey as Address) : null;
    },
    get connected() {
      const session = getStoredSession(definition.id, options.storage);
      return Boolean(session?.publicKey && session.session);
    },
    get connecting() {
      return connecting;
    },
    get disconnecting() {
      return disconnecting;
    },
    async connect(connectOptions?: SolanaWalletConnectOptions) {
      const callback = await readIosWalletCallback(options);

      if (callback?.walletId === definition.id) {
        notifySessionChange();
        return;
      }

      // A silent connect may only restore the stored session: launching the
      // wallet is a deep link, which needs a user gesture a page load lacks.
      if (connectOptions?.silent) {
        notifySessionChange();
        return;
      }

      connecting = true;
      options.onChange?.();

      try {
        // The registry preloads this chunk when iOS support is detected, so
        // the launch normally runs in the original user gesture.
        const { launchConnect } = await import("./deep-links");
        launchConnect(definition, options);
        // The wallet can deliver its answer to another tab. The session is
        // shared storage, so a storage event settles this wait even though this
        // document never sees the callback.
        await waitForIosWalletSession(definition.id, { storage: options.storage });
        // A valid session found after the wait is enough to settle this
        // connect, including same-document launches where no storage event
        // fires.
        if (!getStoredSession(definition.id, options.storage)) {
          throw new Error("iOS wallet did not store a session after the handoff");
        }
      } finally {
        connecting = false;
        options.onChange?.();
      }
    },
    async disconnect() {
      disconnecting = true;
      options.onChange?.();

      try {
        removeStoredSession(definition.id, options.storage);
        notifySessionChange();
      } finally {
        disconnecting = false;
        options.onChange?.();
      }
    },
    signTransaction: definition.signTransactionUrl
      ? async (transaction) => {
          const { launchSignTransaction } = await import("./deep-links");
          return launchSignTransaction(definition, transaction, options);
        }
      : undefined,
    signAllTransactions: definition.signAllTransactionsUrl
      ? async (transactions) => {
          const { launchSignAllTransactions } = await import("./deep-links");
          const signedTransactions = await launchSignAllTransactions(
            definition,
            transactions,
            options,
          );

          if (signedTransactions.length !== transactions.length) {
            throw new Error(
              `iOS wallet returned ${signedTransactions.length} signed transactions for ${transactions.length} requested transactions`,
            );
          }

          return signedTransactions;
        }
      : undefined,
    signAndSendTransaction: definition.signAndSendTransactionUrl
      ? async (transaction, sendOptions) => {
          const { launchSignAndSendTransaction } = await import("./deep-links");
          return launchSignAndSendTransaction(definition, transaction, sendOptions, options);
        }
      : undefined,
  };
}

export function isSolanaIosWalletInfo(walletInfo: SolanaWalletInfo): walletInfo is IosWalletInfo {
  return walletInfo.source === "deep-link" && isIosWalletDefinition(walletInfo.wallet);
}

/**
 * Callback intake is a one-shot bootstrap event, so the crypto-bearing
 * callback module is imported only when the URL actually carries wallet
 * response params. The discovery path (including `silent` connects) never
 * loads it.
 */
async function readIosWalletCallback(
  options: AdaptSolanaIosWalletOptions,
): Promise<IosWalletCallbackResult | null> {
  if (typeof window === "undefined" || !hasIosWalletCallbackParams(new URL(window.location.href))) {
    return null;
  }

  const { handleSolanaIosWalletCallback } = await import("./callback");

  return handleSolanaIosWalletCallback({ clearUrl: true, storage: options.storage });
}

function getIosWalletDefinition(walletInfo: SolanaWalletInfo) {
  if (!isIosWalletDefinition(walletInfo.wallet)) {
    throw new Error("Solana wallet info is not an iOS wallet");
  }

  return walletInfo.wallet;
}
