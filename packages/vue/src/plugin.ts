import { normalizeSolanaError } from "@vue-solana/core/errors";
import type { GetSolanaIosWalletsOptions } from "@vue-solana/core/ios-wallet-discovery";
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
          }
        },
        onError: (cause) => {
          error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
          logDevError("Failed to handle Solana iOS wallet callback", cause);
        },
      });
      let unsubscribeWallets: (() => void) | null = null;
      let mobileWalletRegistrationPromise: Promise<void> | null = null;
      let attemptedAutoConnectWallet: string | null = null;
      let rpcCheckId = 0;
      let bootstrapId = 0;
      // A callback import resolves after its `refreshWallets()` pass has moved
      // on (mobile registration or a manual refresh may have superseded it).
      let iosCallbackGeneration = 0;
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

        const generation = ++iosCallbackGeneration;
        unsubscribeWallets ??= subscribeSolanaWallets(refreshWallets);
        void applyIosWalletCallback(generation);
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

      async function applyIosWalletCallback(generation: number) {
        const handled = await walletRegistry.handleIosWalletCallback();

        // The handler cleared the callback URL and stored a session; rebuild
        // discovery so the restored account shows up. A later refresh already
        // did that job, and a disposed plugin must not resurrect it.
        if (handled && !disposed && generation === iosCallbackGeneration) {
          refreshWallets();
        }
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
        if (!options.autoConnect && !wasConnected) {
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
        void activeWallet
          .connect({ silent: true })
          .catch((cause) => {
            // Restoring a remembered session is invisible housekeeping; only an
            // app that asked for `autoConnect` hears about a failure.
            if (options.autoConnect) {
              error.value = normalizeSolanaError(cause, "WALLET_FAILURE");
            }

            logDevError("Failed to auto-connect Solana wallet", cause);
          })
          .finally(() => {
            triggerRef(wallet);
          });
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
        setWallet(nextWallet) {
          selectedWallet.value = null;
          wallet.value = nextWallet;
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
