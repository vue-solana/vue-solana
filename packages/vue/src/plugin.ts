import { normalizeSolanaError } from "@vue-solana/core/errors";
import type { GetSolanaIosWalletsOptions } from "@vue-solana/core/ios-wallet-discovery";
import {
  isSolanaIosBrowserWalletSupported,
  subscribeIosWalletStorageChanges,
} from "@vue-solana/core/ios-wallet-discovery";
import { isSolanaMobileWalletSupported } from "@vue-solana/core/mobile-wallet-support";
import type { RegisterSolanaMobileWalletOptions } from "@vue-solana/core/mobile-wallet";
import { createSolanaContext } from "@vue-solana/core/rpc";
import { withTimeout } from "@vue-solana/core/timeout";
import type { SolanaConfig, SolanaWallet, SolanaWalletInfo } from "@vue-solana/core/types";
import { getSolanaChain, subscribeSolanaWallets } from "@vue-solana/core/wallet-standard";
import { ref, shallowRef, triggerRef, type App } from "vue";
import { solanaInjectionKey, type VueSolanaContext } from "./injection";
import {
  readSelectedWallet,
  stringifySelectedWallet,
  writeSelectedWallet,
  type PersistedSelectedWallet,
} from "./plugin/selected-wallet-storage";
import { createSolanaWalletRegistry } from "./plugin/wallet-registry";

export interface VueSolanaPluginOptions extends SolanaConfig {
  wallet?: SolanaWallet | null;
  mobileWallet?: false | RegisterSolanaMobileWalletOptions;
  iosWallet?: false | GetSolanaIosWalletsOptions;
}

const RPC_CHECK_TIMEOUT_MS = 10_000;

export interface VueSolanaPlugin {
  /** Installs the plugin on a Vue app (called synchronously by `app.use`). */
  install(app: App): void;
  /**
   * The app context built by `install`, available once `app.use(plugin)` has
   * run. Lets framework integrations (e.g. the Nuxt module) hand the live
   * context to consumers that run outside a component setup.
   */
  context: VueSolanaContext | null;
  /**
   * Stops the wallet discovery subscription and the deferred bootstrap started
   * by `install`. Vue has no plugin unmount hook, so call this from an app
   * teardown hook (`app.onUnmount` in Nuxt, after `app.unmount()` in Vue).
   * Safe to call more than once and before `install`. Without it the Wallet
   * Standard subscription outlives the app that created it. After `dispose()`,
   * `refreshWallets()` is a no-op, so a late mobile-wallet import or manual
   * call cannot resurrect the subscription. A connected wallet stays
   * connected; `dispose()` does not disconnect it or abort an in-flight
   * `connect()`.
   */
  dispose(): void;
}

export function createSolanaPlugin(options: VueSolanaPluginOptions = {}): VueSolanaPlugin {
  let teardown: (() => void) | null = null;

  const plugin: VueSolanaPlugin = {
    context: null,
    install(app: App) {
      const context = createSolanaContext(options);
      const wallet = shallowRef<SolanaWallet | null>(options.wallet ?? null);
      const wallets = shallowRef<SolanaWalletInfo[]>([]);
      const selectedWallet = shallowRef<SolanaWalletInfo | null>(null);
      const status = ref<VueSolanaContext["status"]["value"]>("idle");
      const error = ref<VueSolanaContext["error"]["value"]>(null);
      const latestBlockhash = ref<string | null>(null);
      // Set while an explicit disconnect or a rejected silent restore should
      // stop further automatic attempts. Cleared by an explicit selection, a
      // manual `setWallet()`, or a successful connection.
      let autoConnectSuppressed = false;
      let autoConnectRetry: Promise<boolean> | null = null;
      // The boot attempt is tracked so a retry fired by the same discovery
      // event can wait for its outcome instead of returning `false` because the
      // boot connect is still in flight.
      let autoConnectAttempt: Promise<void> | null = null;
      const walletRegistry = createSolanaWalletRegistry({
        cluster: context.cluster,
        client: context.client,
        iosWallet: options.iosWallet,
        getWalletInfos: () => wallets.value,
        onWalletChange: () => triggerRef(wallet),
        onConnectionChange: (walletInfo, connected) => {
          // Only the selected wallet's session is remembered; the exclusive
          // connect sweep disconnecting other wallets reports here too.
          if (selectedWallet.value && isSameWallet(walletInfo, selectedWallet.value)) {
            persistSelectedWallet(selectedWallet.value, connected);
            // Disconnecting is a choice: a later `retryAutoConnect()` must not
            // fight it. A successful connect re-enables silent restores.
            autoConnectSuppressed = !connected;
          }
        },
        onError: (cause) => {
          error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
          logDevError("Failed to handle Solana iOS wallet callback", cause);
        },
      });
      let unsubscribeWallets: (() => void) | null = null;
      let unsubscribeIosStorage: (() => void) | null = null;
      let mobileWalletRegistrationPromise: Promise<void> | null = null;
      let attemptedAutoConnectWallet: string | null = null;
      let rpcCheckId = 0;
      let bootstrapId = 0;
      // Set by `teardown`: once disposed, `refreshWallets()` must not
      // (re)subscribe or kick off the lazy mobile-wallet import — a promise
      // started before `dispose()` resolving afterwards would otherwise
      // resurrect a subscription that can never be torn down.
      let disposed = false;

      async function checkConnection() {
        const checkId = ++rpcCheckId;

        status.value = "checking";
        error.value = null;

        try {
          const response = await withTimeout(
            context.client.rpc.getLatestBlockhash().send(),
            RPC_CHECK_TIMEOUT_MS,
            () =>
              new Error(
                `RPC connection check timed out after ${RPC_CHECK_TIMEOUT_MS / 1_000} seconds.`,
              ),
          );
          const blockhash = response.value;

          if (checkId !== rpcCheckId) {
            return;
          }

          latestBlockhash.value = blockhash.blockhash;
          status.value = "connected";
        } catch (cause) {
          if (checkId !== rpcCheckId) {
            return;
          }

          status.value = "error";
          error.value = normalizeSolanaError(cause, "RPC_FAILURE");
          logDevError("Connection failed", cause);
        }
      }

      function refreshWallets() {
        if (disposed) {
          return;
        }

        unsubscribeWallets ??= subscribeSolanaWallets(refreshWallets);
        void applyIosWalletCallback();
        wallets.value = walletRegistry.getDiscoveredWallets();
        let restoredWallet: SolanaWalletInfo | null = null;
        let restoreConnection = false;

        if (selectedWallet.value) {
          selectedWallet.value =
            wallets.value.find((nextWallet) => isSameWallet(nextWallet, selectedWallet.value)) ??
            null;

          if (!selectedWallet.value) {
            wallet.value = options.wallet ?? null;
          }
        } else if (!options.wallet) {
          const persistedWallet = readSelectedWallet();
          restoreConnection = persistedWallet.connected;
          if (persistedWallet.error) {
            error.value = persistedWallet.error;
            logDevError("Failed to read the persisted Solana wallet", persistedWallet.error);
          }

          restoredWallet = persistedWallet.wallet
            ? (wallets.value.find((nextWallet) =>
                isSameWallet(nextWallet, persistedWallet.wallet),
              ) ?? null)
            : null;

          if (restoredWallet) {
            selectedWallet.value = restoredWallet;
            wallet.value = walletRegistry.getAdaptedWallet(restoredWallet);
          }
        }

        // Gate on platform support before the dynamic import: the module behind it
        // is ~98 KB (Mobile Wallet Adapter + qrcode) that only ever runs on Android
        // Chrome, and `registerSolanaMobileWallet` would throw it away anyway.
        if (options.mobileWallet !== false && isSolanaMobileWalletSupported()) {
          registerMobileWallets();
        }

        if (restoredWallet) {
          autoConnectWallet(restoredWallet, restoreConnection);
        }
      }

      async function applyIosWalletCallback() {
        const handled = await walletRegistry.handleIosWalletCallback();

        // The handler cleared the callback URL and stored a session; rebuild
        // discovery so the restored account shows up. A refresh that raced the
        // lazy import read discovery before the session existed, so it cannot
        // satisfy this pass. The registry's one-shot flag ends the recursion.
        if (handled && !disposed) {
          refreshWallets();
        }
      }

      /**
       * The wallet response can be handled in another tab (a new tab, or a
       * different browser). Sessions live in shared storage, so this tab
       * refreshes discovery when it sees that write and shows the wallet as
       * connected instead of staying on a stale list.
       */
      if (
        typeof window !== "undefined" &&
        options.iosWallet !== false &&
        isSolanaIosBrowserWalletSupported()
      ) {
        unsubscribeIosStorage = subscribeIosWalletStorageChanges(() => {
          if (disposed) {
            return;
          }

          try {
            refreshWallets();
            // The adapter reads session state from storage on access; invalidate the
            // shallow ref so computed publicKey/connected update after a remote
            // session write or removal.
            triggerRef(wallet);
          } catch (cause) {
            error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
            logDevError(
              "Failed to refresh Solana wallets after an iOS wallet storage change",
              cause,
            );
          }
        }, options.iosWallet?.storage);
      }

      function registerMobileWallets() {
        if (disposed) {
          return;
        }

        mobileWalletRegistrationPromise ??= import("@vue-solana/core/mobile-wallet")
          .then(({ registerSolanaMobileWallet }) => {
            if (disposed) {
              return;
            }

            registerSolanaMobileWallet({
              chains: [getSolanaChain(context.cluster)],
              ...(options.mobileWallet || {}),
            });
            refreshWallets();
          })
          .catch((cause) => {
            error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
            logDevError("Failed to register Solana mobile wallet", cause);
          })
          .finally(() => {
            mobileWalletRegistrationPromise = null;
          });
      }

      function selectWallet(nextWallet: SolanaWalletInfo | null) {
        selectedWallet.value = nextWallet;
        wallet.value = nextWallet
          ? walletRegistry.getAdaptedWallet(nextWallet)
          : (options.wallet ?? null);
        // Picking a wallet is an explicit intent to use it, so a previous
        // disconnect no longer suppresses silent restores.
        autoConnectSuppressed = false;
        // Re-selecting a wallet that is already connected keeps its session.
        persistSelectedWallet(nextWallet, Boolean(nextWallet && wallet.value?.connected));
      }

      function persistSelectedWallet(walletInfo: SolanaWalletInfo | null, connected: boolean) {
        const storageError = writeSelectedWallet(walletInfo, connected);

        if (storageError) {
          error.value = storageError;
          logDevError("Failed to persist the selected Solana wallet", storageError);
        }
      }

      /**
       * Reconnects the restored wallet without prompting: always when the user
       * left it connected (so a refresh does not show a connected wallet as
       * disconnected), and with `autoConnect` also when it was only selected.
       */
      function autoConnectWallet(walletInfo: SolanaWalletInfo, wasConnected: boolean) {
        if (autoConnectSuppressed || (!options.autoConnect && !wasConnected)) {
          return;
        }

        const activeWallet = wallet.value;
        const storageValue = stringifySelectedWallet(walletInfo);

        if (
          !activeWallet ||
          activeWallet.connected ||
          activeWallet.connecting ||
          attemptedAutoConnectWallet === storageValue
        ) {
          return;
        }

        attemptedAutoConnectWallet = storageValue;
        // Silent: restoring needs no prompt, and a prompt — or, for the Android
        // Mobile Wallet Adapter, launching the wallet app — needs a user gesture
        // a page load does not have.
        const attempt = activeWallet
          .connect({ silent: true })
          .catch((cause) => {
            // Restoring a remembered session is invisible housekeeping; only an
            // app that asked for `autoConnect` hears about a failure.
            if (options.autoConnect) {
              error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
            }

            // A rejected silent connect is not a transient discovery problem:
            // the wallet refused, so later retries must not ask again until the
            // user selects a wallet.
            if (normalizeSolanaError(cause, "WALLET_FAILURE").code === "USER_REJECTED") {
              autoConnectSuppressed = true;
            }

            logDevError("Failed to auto-connect Solana wallet", cause);
          })
          .finally(() => {
            triggerRef(wallet);
          });

        autoConnectAttempt = attempt;
        void attempt.finally(() => {
          if (autoConnectAttempt === attempt) {
            autoConnectAttempt = null;
          }
        });
      }

      /**
       * Retries the silent restore after an extension injects or is discovered
       * late: the plugin's boot attempt can run before the extension answers,
       * and that one attempt is spent.
       *
       * Unlike `autoConnectWallet()` this bypasses the once-per-wallet dedupe,
       * so an app can call it on every discovery change and on its own retry
       * timers. It keeps the same gates: only a wallet the user left connected
       * (or, with `autoConnect`, selected) is restored, never a wallet the user
       * explicitly disconnected, and a `USER_REJECTED` or empty silent restore
       * ends attempts for the rest of the session.
       */
      function retryAutoConnect(): Promise<boolean> {
        if (disposed || autoConnectSuppressed) {
          return Promise.resolve(false);
        }

        autoConnectRetry ??= performAutoConnectRetry().finally(() => {
          autoConnectRetry = null;
        });

        return autoConnectRetry;
      }

      async function performAutoConnectRetry(): Promise<boolean> {
        try {
          // A retry can be triggered by the same discovery event that started
          // the boot attempt. Wait for that attempt instead of reporting
          // `false` just because it is still in flight.
          if (autoConnectAttempt) {
            await autoConnectAttempt;
          }

          if (disposed || autoConnectSuppressed) {
            return false;
          }

          const activeWallet = wallet.value;

          if (activeWallet?.connected) {
            return true;
          }

          if (!activeWallet || activeWallet.connecting) {
            return false;
          }

          const restorableWallet = resolveRestorableWallet();

          if (!restorableWallet) {
            return false;
          }

          if (!selectedWallet.value) {
            // Adapt first: a throwing adapter must not leave a selection whose
            // `wallet` ref points at another wallet.
            const adaptedWallet = walletRegistry.getAdaptedWallet(restorableWallet);
            selectedWallet.value = restorableWallet;
            wallet.value = adaptedWallet;
          }

          const targetWallet = wallet.value;

          if (!targetWallet) {
            return false;
          }

          if (targetWallet.connected) {
            return true;
          }

          // Re-check after the discovery lookup: a manual connect or an
          // explicit disconnect can land while this call is being set up.
          if (targetWallet.connecting || disposed || autoConnectSuppressed) {
            return false;
          }

          try {
            await targetWallet.connect({ silent: true });
          } catch (cause) {
            if (normalizeSolanaError(cause, "WALLET_FAILURE").code === "USER_REJECTED") {
              autoConnectSuppressed = true;
            }

            logDevError("Failed to retry the Solana wallet auto-connect", cause);
            return false;
          } finally {
            triggerRef(wallet);
          }

          return Boolean(targetWallet.connected);
        } catch (cause) {
          // The action promises a boolean and "never rejects". Only unexpected
          // setup failures (for example adapting a malformed wallet) reach
          // here; a connect failure is handled above.
          logDevError("Failed to retry the Solana wallet auto-connect", cause);
          return false;
        }
      }

      /**
       * The wallet a silent restore may reconnect, or `null` when the session
       * does not qualify. The persisted record is read for its "left connected"
       * flag even when the selection is already in memory.
       */
      function resolveRestorableWallet(): SolanaWalletInfo | null {
        // An app-provided wallet is not a persisted session; the app owns it.
        if (options.wallet) {
          return null;
        }

        const persistedWallet = readSelectedWallet();

        if (persistedWallet.error) {
          logDevError("Failed to read the persisted Solana wallet", persistedWallet.error);
        }

        if (!options.autoConnect && !persistedWallet.connected) {
          return null;
        }

        if (selectedWallet.value) {
          return selectedWallet.value;
        }

        const persisted = persistedWallet.wallet;

        if (!persisted) {
          return null;
        }

        return wallets.value.find((nextWallet) => isSameWallet(nextWallet, persisted)) ?? null;
      }

      const vueContext: VueSolanaContext = {
        ...context,
        wallet,
        status,
        error,
        latestBlockhash,
        wallets,
        selectedWallet,
        checkConnection,
        refreshWallets,
        selectWallet,
        retryAutoConnect,
        setWallet(nextWallet) {
          selectedWallet.value = null;
          wallet.value = nextWallet;
          autoConnectSuppressed = false;
          const storageError = writeSelectedWallet(null);

          if (storageError) {
            error.value = storageError;
            logDevError("Failed to clear the persisted Solana wallet", storageError);
          }
        },
      };

      app.provide(solanaInjectionKey, vueContext);
      plugin.context = vueContext;

      teardown = () => {
        disposed = true;

        if (typeof window !== "undefined") {
          window.clearTimeout(bootstrapId);
        }

        unsubscribeWallets?.();
        unsubscribeWallets = null;
        unsubscribeIosStorage?.();
        unsubscribeIosStorage = null;
        // Release the Wallet Standard `change` subscriptions captured when
        // wallets were adapted — they must not outlive the app either.
        walletRegistry.disposeAllAdaptedWallets();
        // A late in-flight RPC check must not write into a context nobody reads.
        rpcCheckId += 1;
        teardown = null;
      };

      if (typeof window !== "undefined") {
        bootstrapId = window.setTimeout(() => {
          // Start the RPC check first: it clears the shared `error` ref
          // synchronously, so a refresh failure reported below is not wiped
          // before anything can read it.
          void checkConnection();

          try {
            refreshWallets();
          } catch (cause) {
            error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
            logDevError("Failed to refresh Solana wallets", cause);
          }
        }, 0);
      }
    },
    dispose() {
      teardown?.();
    },
  };

  return plugin;
}

function isSameWallet(wallet: SolanaWalletInfo, selectedWallet: PersistedSelectedWallet | null) {
  return (
    wallet.name === selectedWallet?.name &&
    wallet.source === selectedWallet.source &&
    wallet.platform === selectedWallet.platform
  );
}

function isDevEnvironment(): boolean {
  try {
    if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV === true) {
      return true;
    }
  } catch {
    // Ignore environments without `import.meta` (CommonJS bundling).
  }

  if (typeof process === "undefined") {
    return false;
  }

  const mode = process.env?.NODE_ENV;

  return mode === "development" || mode === "test";
}

function logDevError(message: string, cause: unknown): void {
  if (isDevEnvironment()) {
    console.error(`[Vue Solana] ${message}`, cause);
  }
}

export const VueSolana = createSolanaPlugin;
