import { mount } from "@vue/test-utils";
import type { Mock } from "vitest";
import { afterEach, beforeEach, vi } from "vitest";
import { defineComponent, h, type App } from "vue";
import type { SolanaWalletInfo } from "@vue-solana/core/types";
import { getBase58Decoder } from "@vue-solana/core/kit";
import { createSolanaPlugin } from "../plugin";
import { useSolana } from "../composables/useSolana";
import { useWallet } from "../composables/useWallet";

const StandardConnect = "standard:connect";
const StandardDisconnect = "standard:disconnect";

type WalletAccount = SolanaWalletInfo["accounts"][number];

export type TestWalletAccount = WalletAccount & {
  features: readonly string[];
};

type DisconnectFeature = {
  disconnect: Mock;
};

type ConnectFeature = {
  connect: Mock;
};

export type TestStandardWallet = {
  version: "1.0.0";
  name: string;
  icon: string;
  chains: readonly string[];
  accounts: readonly TestWalletAccount[];
  features: Record<string, unknown>;
};

export const account = {
  address: "11111111111111111111111111111111",
  publicKey: new Uint8Array(32),
  chains: ["solana:devnet"],
  features: [],
} satisfies TestWalletAccount;

export interface SigningTestAccount {
  account: TestWalletAccount;
  /** Produces a real Ed25519 signature over `message` for `account.publicKey`. */
  sign(message: Uint8Array): Promise<Uint8Array>;
}

/**
 * A Wallet Standard account backed by a freshly generated Ed25519 key pair, so
 * the adapter's client-side signature check (Kit 8.5+) passes. The all-zero
 * `account` fixture cannot: Kit rejects small-order public keys.
 */
export async function createSigningTestAccount(): Promise<SigningTestAccount> {
  const keyPair = (await globalThis.crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const publicKey = new Uint8Array(
    await globalThis.crypto.subtle.exportKey("raw", keyPair.publicKey),
  );

  return {
    account: {
      address: getBase58Decoder().decode(publicKey),
      publicKey,
      chains: ["solana:devnet"],
      features: [],
    },
    async sign(message) {
      return new Uint8Array(
        await globalThis.crypto.subtle.sign(
          "Ed25519",
          keyPair.privateKey,
          message as unknown as BufferSource,
        ),
      );
    },
  };
}

export function createStandardWallet(
  accounts: readonly TestWalletAccount[] = [],
  name = "Test Wallet",
): TestStandardWallet {
  return {
    version: "1.0.0",
    name,
    icon: "data:image/png;base64,AA==",
    chains: ["solana:devnet"],
    accounts,
    features: {
      [StandardConnect]: {
        version: "1.0.0",
        connect: vi.fn().mockResolvedValue({ accounts: [account] }),
      },
      [StandardDisconnect]: {
        version: "1.0.0",
        disconnect: vi.fn().mockResolvedValue(undefined),
      },
    },
  };
}

export function getDisconnectFeature(wallet: TestStandardWallet): DisconnectFeature {
  return wallet.features[StandardDisconnect] as DisconnectFeature;
}

export function getConnectFeature(wallet: TestStandardWallet): ConnectFeature {
  return wallet.features[StandardConnect] as ConnectFeature;
}

export function createWalletInfo(standardWallet: TestStandardWallet): SolanaWalletInfo {
  return {
    name: standardWallet.name,
    icon: standardWallet.icon,
    chains: standardWallet.chains,
    accounts: standardWallet.accounts,
    wallet: standardWallet,
  };
}

export function mockStandardWalletDiscovery(
  accounts: readonly TestWalletAccount[] = [account],
  name?: string,
) {
  const standardWallet = createStandardWallet(accounts, name);
  const walletInfo = createWalletInfo(standardWallet);
  mockSolanaContext();
  mockWalletDiscovery([walletInfo]);

  return { standardWallet, walletInfo };
}

export function mountTwoStandardWallets() {
  const firstStandardWallet = createStandardWallet([], "First Wallet");
  const secondStandardWallet = createStandardWallet([], "Second Wallet");
  const firstWalletInfo = createWalletInfo(firstStandardWallet);
  const secondWalletInfo = createWalletInfo(secondStandardWallet);
  mockSolanaContext();
  mockWalletDiscovery([firstWalletInfo, secondWalletInfo]);
  const { solana, wallet } = mountSolanaPlugin(undefined, { wallet: true });

  return {
    firstStandardWallet,
    secondStandardWallet,
    firstWalletInfo,
    secondWalletInfo,
    solana,
    wallet,
  };
}

export function mockSolanaContext() {
  createSolanaContext.mockReturnValue({
    cluster: "devnet",
    endpoint: "https://api.devnet.solana.com",
    wsEndpoint: "wss://api.devnet.solana.com",
    client: {
      rpc: {
        getLatestBlockhash: vi.fn().mockReturnValue({
          send: vi.fn().mockResolvedValue({ value: { blockhash: "latest-blockhash" } }),
        }),
      },
    },
  });
}

export function mockWalletDiscovery(wallets: SolanaWalletInfo[]) {
  getRegisteredSolanaWallets.mockReturnValue(wallets);
  subscribeSolanaWallets.mockReturnValue(vi.fn());
}

export function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve;
    reject = nextReject;
  });

  return { promise, resolve, reject };
}

export function silenceConsole() {
  return {
    info: vi.spyOn(console, "info").mockImplementation(() => {}),
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
  };
}

type SolanaPluginOptions = Parameters<typeof createSolanaPlugin>[0];

export function mountSolanaPlugin(
  options?: SolanaPluginOptions,
  composables: { wallet?: boolean } = {},
) {
  const result: {
    solana?: ReturnType<typeof useSolana>;
    wallet?: ReturnType<typeof useWallet>;
  } = {};

  mount(
    defineComponent({
      setup() {
        result.solana = useSolana();

        if (composables.wallet) {
          result.wallet = useWallet();
        }

        return () => h("div");
      },
    }),
    {
      global: {
        plugins: [[createSolanaPlugin(options)]],
      },
    },
  );

  return result;
}

export function installSolanaPlugin(options: SolanaPluginOptions, app: App) {
  createSolanaPlugin(options).install(app);
}

const mockCore = vi.hoisted(() => ({
  adaptSolanaIosWallet: vi.fn(),
  createSolanaContext: vi.fn(),
  getSolanaIosWallets: vi.fn<() => SolanaWalletInfo[]>(() => []),
  getRegisteredSolanaWallets: vi.fn<() => SolanaWalletInfo[]>(),
  handleSolanaIosWalletCallback: vi.fn(),
  hasIosWalletCallbackParams: vi.fn(() => false),
  isSolanaIosBrowserWalletSupported: vi.fn(() => true),
  isSolanaIosWalletInfo: vi.fn(() => false),
  preloadIosWalletDeepLinks: vi.fn(async () => undefined),
  registerSolanaMobileWallet: vi.fn(),
  subscribeIosWalletStorageChanges: vi.fn(() => vi.fn()),
  subscribeSolanaWallets: vi.fn(),
}));

const adaptSolanaIosWallet: Mock = mockCore.adaptSolanaIosWallet;
const createSolanaContext: Mock = mockCore.createSolanaContext;
const getSolanaIosWallets: Mock = mockCore.getSolanaIosWallets;
const getRegisteredSolanaWallets: Mock = mockCore.getRegisteredSolanaWallets;
const handleSolanaIosWalletCallback: Mock = mockCore.handleSolanaIosWalletCallback;
const hasIosWalletCallbackParams: Mock = mockCore.hasIosWalletCallbackParams;
const isSolanaIosBrowserWalletSupported: Mock = mockCore.isSolanaIosBrowserWalletSupported;
const isSolanaIosWalletInfo: Mock = mockCore.isSolanaIosWalletInfo;
const preloadIosWalletDeepLinks: Mock = mockCore.preloadIosWalletDeepLinks;
const registerSolanaMobileWallet: Mock = mockCore.registerSolanaMobileWallet;
const subscribeIosWalletStorageChanges: Mock = mockCore.subscribeIosWalletStorageChanges;
const subscribeSolanaWallets: Mock = mockCore.subscribeSolanaWallets;

vi.mock("@vue-solana/core/rpc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vue-solana/core/rpc")>();

  return {
    ...actual,
    createSolanaContext: mockCore.createSolanaContext,
  };
});

vi.mock("@vue-solana/core/wallet-standard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vue-solana/core/wallet-standard")>();

  return {
    ...actual,
    getRegisteredSolanaWallets: mockCore.getRegisteredSolanaWallets,
    subscribeSolanaWallets: mockCore.subscribeSolanaWallets,
  };
});

// The plugin gates the mobile-wallet dynamic import on this check, so it has to
// report support for the registration tests below to reach the mocked module.
vi.mock("@vue-solana/core/mobile-wallet-support", () => ({
  isSolanaMobileWalletSupported: () => true,
}));

vi.mock("@vue-solana/core/mobile-wallet", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vue-solana/core/mobile-wallet")>();

  return {
    ...actual,
    registerSolanaMobileWallet: mockCore.registerSolanaMobileWallet,
  };
});

vi.mock("@vue-solana/core/ios-wallet-discovery", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vue-solana/core/ios-wallet-discovery")>();

  return {
    ...actual,
    adaptSolanaIosWallet: mockCore.adaptSolanaIosWallet,
    getSolanaIosWallets: mockCore.getSolanaIosWallets,
    hasIosWalletCallbackParams: mockCore.hasIosWalletCallbackParams,
    isSolanaIosBrowserWalletSupported: mockCore.isSolanaIosBrowserWalletSupported,
    isSolanaIosWalletInfo: mockCore.isSolanaIosWalletInfo,
    preloadIosWalletDeepLinks: mockCore.preloadIosWalletDeepLinks,
    subscribeIosWalletStorageChanges: mockCore.subscribeIosWalletStorageChanges,
  };
});

// Loaded with `import()` only when a callback URL is present, so the mock is
// needed for the gated plugin bootstrap tests.
vi.mock("@vue-solana/core/ios-wallet", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vue-solana/core/ios-wallet")>();

  return {
    ...actual,
    handleSolanaIosWalletCallback: mockCore.handleSolanaIosWalletCallback,
  };
});

export function installPluginTestHooks() {
  beforeEach(() => {
    mockWalletDiscovery([]);
    getSolanaIosWallets.mockReturnValue([]);
    hasIosWalletCallbackParams.mockReturnValue(false);
    isSolanaIosBrowserWalletSupported.mockReturnValue(true);
    isSolanaIosWalletInfo.mockReturnValue(false);
    preloadIosWalletDeepLinks.mockResolvedValue(undefined);
    subscribeIosWalletStorageChanges.mockImplementation(() => vi.fn());
  });

  afterEach(async () => {
    if (vi.isFakeTimers()) {
      await vi.runOnlyPendingTimersAsync();
    } else {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }

    vi.useRealTimers();
    vi.restoreAllMocks();
    createSolanaContext.mockReset();
    adaptSolanaIosWallet.mockReset();
    getSolanaIosWallets.mockReset();
    getSolanaIosWallets.mockReturnValue([]);
    getRegisteredSolanaWallets.mockReset();
    handleSolanaIosWalletCallback.mockReset();
    hasIosWalletCallbackParams.mockReset();
    hasIosWalletCallbackParams.mockReturnValue(false);
    isSolanaIosBrowserWalletSupported.mockReset();
    isSolanaIosBrowserWalletSupported.mockReturnValue(true);
    isSolanaIosWalletInfo.mockReset();
    isSolanaIosWalletInfo.mockReturnValue(false);
    preloadIosWalletDeepLinks.mockReset();
    preloadIosWalletDeepLinks.mockResolvedValue(undefined);
    registerSolanaMobileWallet.mockReset();
    subscribeIosWalletStorageChanges.mockReset();
    subscribeIosWalletStorageChanges.mockImplementation(() => vi.fn());
    subscribeSolanaWallets.mockReset();
    mockWalletDiscovery([]);
    window.localStorage.clear();
  });
}

export {
  adaptSolanaIosWallet,
  createSolanaContext,
  getSolanaIosWallets,
  getRegisteredSolanaWallets,
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  isSolanaIosBrowserWalletSupported,
  isSolanaIosWalletInfo,
  preloadIosWalletDeepLinks,
  registerSolanaMobileWallet,
  subscribeIosWalletStorageChanges,
  subscribeSolanaWallets,
};
