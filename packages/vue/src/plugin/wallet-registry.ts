import {
  adaptSolanaIosWallet,
  getSolanaIosWallets,
  hasIosWalletCallbackParams,
  isSolanaIosBrowserWalletSupported,
  isSolanaIosWalletInfo,
  preloadIosWalletDeepLinks,
  type GetSolanaIosWalletsOptions,
} from "@vue-solana/core/ios-wallet-discovery";
import {
  adaptSolanaStandardWallet,
  type AdaptSolanaWalletOptions,
  disconnectSolanaStandardWallet,
  getRegisteredSolanaWallets,
  getSolanaChain,
} from "@vue-solana/core/wallet-standard";
import { withTimeout } from "@vue-solana/core/timeout";
import { sendSignedTransaction } from "@vue-solana/core/transaction";
import type {
  SolanaCluster,
  SolanaContext,
  SolanaWallet,
  SolanaWalletConnectOptions,
  SolanaWalletInfo,
} from "@vue-solana/core/types";

/**
 * A disconnect that never settles (the extension was disabled or uninstalled
 * while its injected script is still in the page) must not hold up the connect
 * that already succeeded.
 */
const DISCONNECT_TIMEOUT_MS = 2_000;

interface SolanaWalletRegistryOptions {
  cluster: SolanaCluster;
  client: SolanaContext["client"];
  iosWallet?: false | GetSolanaIosWalletsOptions;
  getWalletInfos: () => readonly SolanaWalletInfo[];
  onWalletChange: () => void;
  /**
   * Called after this app's `connect()` / `disconnect()` on any adapter
   * settles, with the adapter's resulting `connected` state. Wallet-initiated
   * changes (a `change` event) do not report here.
   */
  onConnectionChange?: (walletInfo: SolanaWalletInfo, connected: boolean) => void;
  onError?: (cause: unknown) => void;
}

export function createSolanaWalletRegistry(options: SolanaWalletRegistryOptions) {
  const adaptedWallets = new WeakMap<object, SolanaWallet>();
  // Adapters for non-object `wallet` values have no stable object to key a
  // `WeakMap` by, so they are cached here by wallet identity instead. The
  // wallet list is tiny (a handful of entries), so a strong `Map` is fine.
  const adaptedPrimitiveWallets = new Map<string, SolanaWallet>();
  // Every adapter this registry has created. The caches above only cover
  // adapters still reachable by key; a standard wallet unregistered from
  // discovery before teardown would no longer be found through
  // `options.getWalletInfos()`. Teardown iterates this set, so every
  // adapter's Wallet Standard `change` subscription is released.
  const trackedAdapters = new Set<SolanaWallet>();

  const sendTransaction: AdaptSolanaWalletSendTransaction = (signedTransaction, sendOptions) =>
    sendSignedTransaction(options.client, signedTransaction, sendOptions);

  function trackAdapter(adapter: SolanaWallet): SolanaWallet {
    trackedAdapters.add(adapter);
    return adapter;
  }

  function getAdaptedWallet(walletInfo: SolanaWalletInfo) {
    if (isSolanaIosWalletInfo(walletInfo)) {
      // iOS definitions are stable module-level objects, so unlike before
      // they are cached like standard wallets: rebuilding per call would
      // accumulate tracked adapters (and any future event subscription)
      // with no way to release the older ones before teardown.
      const cachedIosWallet = adaptedWallets.get(walletInfo.wallet);

      if (cachedIosWallet) {
        return cachedIosWallet;
      }

      const iosAdapter = decorateAdapter(
        adaptSolanaIosWallet(walletInfo, {
          chain: getSolanaChain(options.cluster),
          cluster: options.cluster,
          onChange: options.onWalletChange,
          ...(options.iosWallet || {}),
        }),
        walletInfo,
      );
      adaptedWallets.set(walletInfo.wallet, iosAdapter);
      return trackAdapter(iosAdapter);
    }

    if (!isObject(walletInfo.wallet)) {
      const primitiveKey = getPrimitiveWalletKey(walletInfo);
      const cachedPrimitiveWallet = adaptedPrimitiveWallets.get(primitiveKey);

      if (cachedPrimitiveWallet) {
        return cachedPrimitiveWallet;
      }

      const primitiveAdapter = decorateAdapter(
        adaptSolanaStandardWallet(walletInfo, {
          chain: getSolanaChain(options.cluster),
          onChange: options.onWalletChange,
          sendTransaction,
        }),
        walletInfo,
      );
      adaptedPrimitiveWallets.set(primitiveKey, primitiveAdapter);
      return trackAdapter(primitiveAdapter);
    }

    const cachedWallet = adaptedWallets.get(walletInfo.wallet);

    if (cachedWallet) {
      return cachedWallet;
    }

    // `connect` also closes the app's authorization with every other discovered
    // wallet; everything else on the adapter is untouched.
    const cachedAdapter = decorateAdapter(
      adaptSolanaStandardWallet(walletInfo, {
        chain: getSolanaChain(options.cluster),
        onChange: options.onWalletChange,
        sendTransaction,
      }),
      walletInfo,
    );

    adaptedWallets.set(walletInfo.wallet, cachedAdapter);
    return trackAdapter(cachedAdapter);
  }

  /**
   * The adapter this registry already built for a discovered wallet, if any.
   * Both caches are consulted so a primitive-keyed adapter (no stable object to
   * key a `WeakMap` by) is found just like a standard or iOS one.
   */
  function getCachedAdapter(walletInfo: SolanaWalletInfo) {
    return isObject(walletInfo.wallet)
      ? adaptedWallets.get(walletInfo.wallet)
      : adaptedPrimitiveWallets.get(getPrimitiveWalletKey(walletInfo));
  }

  let iosDeepLinksPreloadStarted = false;

  /**
   * iOS custom-scheme launches are gesture-sensitive. Warm the encrypted
   * deep-link chunk as soon as discovery knows an iOS wallet is available, so
   * the adapter's `await import()` is a cache hit inside the click task.
   */
  function ensureIosDeepLinksPreloaded() {
    if (
      iosDeepLinksPreloadStarted ||
      options.iosWallet === false ||
      typeof window === "undefined" ||
      !isSolanaIosBrowserWalletSupported()
    ) {
      return;
    }

    iosDeepLinksPreloadStarted = true;
    void preloadIosWalletDeepLinks().catch(() => undefined);
  }

  function getDiscoveredWallets() {
    ensureIosDeepLinksPreloaded();
    return [
      ...getRegisteredSolanaWallets(),
      ...(options.iosWallet === false
        ? []
        : getSolanaIosWallets({
            chains: [getSolanaChain(options.cluster)],
            cluster: options.cluster,
            ...(options.iosWallet || {}),
          })),
    ];
  }

  let iosCallbackHandled = false;
  // Dedupe refreshes that race the lazy import, without consuming the one-shot
  // flag before the handler has actually stored the restored session.
  let iosCallbackInFlight = false;

  /**
   * Callback intake is a one-shot bootstrap step. Without callback params (or
   * on a non-iOS agent) it returns immediately without loading the encrypted
   * iOS wallet entry, which carries `tweetnacl` and the crypto glue.
   */
  async function handleIosWalletCallback(): Promise<boolean> {
    if (
      iosCallbackHandled ||
      iosCallbackInFlight ||
      options.iosWallet === false ||
      options.iosWallet?.autoHandleCallback === false ||
      typeof window === "undefined"
    ) {
      return false;
    }

    iosCallbackInFlight = true;
    try {
      if (!hasIosWalletCallbackParams(new URL(window.location.href))) {
        return false;
      }

      if (!isSolanaIosBrowserWalletSupported()) {
        return false;
      }

      const { handleSolanaIosWalletCallback } = await import("@vue-solana/core/ios-wallet");
      handleSolanaIosWalletCallback({ clearUrl: true, storage: options.iosWallet?.storage });
      iosCallbackHandled = true;
      // The callback can store a session after discovery cached an iOS adapter;
      // nudge consumers even though the adapter object itself is unchanged.
      options.onWalletChange?.();
      return true;
    } catch (cause) {
      options.onError?.(cause);
      return false;
    } finally {
      iosCallbackInFlight = false;
    }
  }

  function decorateAdapter<T extends SolanaWallet>(adapter: T, walletInfo: SolanaWalletInfo): T {
    return reportConnectionChanges(makeConnectExclusive(adapter, walletInfo), walletInfo);
  }

  /**
   * Makes `connect()` also close the app's authorization with every other
   * discovered wallet.
   *
   * The sweep runs over *discovery*, not over adapters: a wallet the user
   * authorized in an earlier page session has no adapter here (our `connected`
   * flag is this app's state, not the extension's), so an adapter-only sweep
   * leaves it authorized — and a second authorized extension is what makes the
   * wrong wallet answer a signing request.
   *
   * `connect` is replaced in place rather than through a `Proxy` so the adapter
   * keeps its identity (the registry caches it) and the `publicKey`/`connected`
   * getters stay on the hot path with no interception.
   */
  function makeConnectExclusive<T extends SolanaWallet>(
    adapter: T,
    walletInfo: SolanaWalletInfo,
  ): T {
    const connect = adapter.connect.bind(adapter);

    adapter.connect = async (connectOptions?: SolanaWalletConnectOptions) => {
      await connect(connectOptions);

      // A silent connect with nothing to restore authorized nothing, so there
      // is no new exclusive wallet to protect.
      if (connectOptions?.silent && !adapter.connected) {
        return;
      }

      await disconnectOtherWallets(walletInfo, adapter);
    };

    return adapter;
  }

  /**
   * Reports the outcome of every app-driven `connect()` / `disconnect()`, so
   * the plugin can remember whether the selected wallet was left connected. A
   * failed `disconnect()` reports too (the adapter rolls back to connected); a
   * failed `connect()` does not, so a transient failure such as a locked wallet
   * keeps the session for the next load. `signIn()` reports when it changed the connection (an MWA sign-in is an
   * authorization, and a failed one may end disconnected). Replaced in place
   * for the same identity reasons as `makeConnectExclusive`.
   */
  function reportConnectionChanges<T extends SolanaWallet>(
    adapter: T,
    walletInfo: SolanaWalletInfo,
  ): T {
    const connect = adapter.connect.bind(adapter);
    const disconnect = adapter.disconnect.bind(adapter);
    const signIn = adapter.signIn?.bind(adapter);
    const report = () => options.onConnectionChange?.(walletInfo, adapter.connected);

    adapter.connect = async (connectOptions?: SolanaWalletConnectOptions) => {
      await connect(connectOptions);
      report();
    };
    adapter.disconnect = async () => {
      try {
        await disconnect();
      } finally {
        report();
      }
    };

    if (signIn) {
      adapter.signIn = async (input) => {
        const wasConnected = adapter.connected;

        try {
          return await signIn(input);
        } finally {
          if (adapter.connected !== wasConnected) {
            report();
          }
        }
      };
    }

    return adapter;
  }

  async function disconnectOtherWallets(
    currentWallet: SolanaWalletInfo,
    currentAdapter: SolanaWallet,
  ) {
    await Promise.all(
      options.getWalletInfos().map(async (walletInfo) => {
        const cachedWallet = getCachedAdapter(walletInfo);

        if (cachedWallet === currentAdapter || isSameWalletInfo(walletInfo, currentWallet)) {
          return;
        }

        try {
          // A cached adapter is disconnected through itself so its cached
          // account is cleared too; an uncached wallet has no state here yet.
          await withTimeout(
            disconnectWallet(walletInfo, cachedWallet),
            DISCONNECT_TIMEOUT_MS,
            () =>
              new Error(`Solana wallet "${walletInfo.name}" did not disconnect within its timeout`),
          );
        } catch {
          // A wallet that refuses to disconnect, prompts and is dismissed, has
          // no disconnect feature, or never answers must not fail the connect
          // that already succeeded. A wallet that answers *after* its timeout
          // can still restore its own cached account (the adapter treats a
          // failed disconnect as "still connected"); the wallet's `change`
          // subscription re-reads the list, so the UI stays truthful.
        }
      }),
    );
  }

  async function disconnectWallet(walletInfo: SolanaWalletInfo, cachedWallet?: SolanaWallet) {
    if (cachedWallet) {
      await cachedWallet.disconnect();
      return;
    }

    await disconnectSolanaStandardWallet(walletInfo);
  }

  /**
   * Releases every adapter's Wallet Standard `change` subscription. Called
   * from plugin teardown so adapted wallets never outlive the app.
   * Idempotent; wallets stay connected, only event delivery stops.
   */
  function disposeAllAdaptedWallets() {
    for (const adapter of trackedAdapters) {
      adapter.dispose?.();
    }
  }

  return {
    getAdaptedWallet,
    getDiscoveredWallets,
    handleIosWalletCallback,
    disposeAllAdaptedWallets,
  };
}

type AdaptSolanaWalletSendTransaction = NonNullable<AdaptSolanaWalletOptions["sendTransaction"]>;

function isObject(value: unknown): value is object {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

function getPrimitiveWalletKey(walletInfo: SolanaWalletInfo) {
  return `${walletInfo.name}::${String(walletInfo.wallet)}`;
}

/**
 * Identity of a discovered wallet across `refreshWallets()` rebuilds: the info
 * objects are recreated on every refresh, but the wallet objects they wrap are
 * the same. Metadata is the fallback because an extension that unregisters and
 * re-registers (an update, for example) comes back as a *new* wallet object;
 * identity alone would then classify the wallet we just connected as another
 * wallet and deauthorize it. Names are unique per wallet in practice, and
 * `source` keeps a browser extension apart from an iOS deep link of the same
 * name.
 */
function isSameWalletInfo(a: SolanaWalletInfo, b: SolanaWalletInfo): boolean {
  return a.wallet === b.wallet || (a.name === b.name && a.source === b.source);
}
