import { describe, expect, it, vi } from "vitest";
import type { SolanaWalletInfo } from "@vue-solana/core/types";
import {
  adaptSolanaIosWallet,
  getRegisteredSolanaWallets,
  getSolanaIosWallets,
  handleSolanaIosWalletCallback,
  hasIosWalletCallbackParams,
  installPluginTestHooks,
  isSolanaIosBrowserWalletSupported,
  isSolanaIosWalletInfo,
  mockSolanaContext,
  mockWalletDiscovery,
  mountSolanaPlugin,
  preloadIosWalletDeepLinks,
  registerSolanaMobileWallet,
  silenceConsole,
  subscribeIosWalletStorageChanges,
} from "./plugin.test-utils";

describe("createSolanaPlugin wallet discovery", () => {
  installPluginTestHooks();

  it("registers mobile wallets after the initial wallet discovery refresh", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { solana } = mountSolanaPlugin();

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(registerSolanaMobileWallet).toHaveBeenCalledWith({ chains: ["solana:devnet"] });
    });

    expect(getRegisteredSolanaWallets.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("preloads the iOS deep-link chunk during bootstrap on iOS", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { solana } = mountSolanaPlugin({ mobileWallet: false });

    expect(preloadIosWalletDeepLinks).not.toHaveBeenCalled();

    await new Promise((resolve) => window.setTimeout(resolve, 0));
    solana?.refreshWallets();

    expect(preloadIosWalletDeepLinks).toHaveBeenCalledOnce();
  });

  it("passes mobile wallet options through registration", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { solana } = mountSolanaPlugin({
      mobileWallet: {
        appIdentity: { name: "Test App", uri: "https://example.com" },
        chains: ["solana:mainnet"],
        remoteHostAuthority: "example.com",
      },
    });

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(registerSolanaMobileWallet).toHaveBeenCalledWith({
        chains: ["solana:mainnet"],
        appIdentity: { name: "Test App", uri: "https://example.com" },
        remoteHostAuthority: "example.com",
      });
    });
  });

  it("skips mobile wallet registration when disabled", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { solana } = mountSolanaPlugin({ mobileWallet: false });

    solana?.refreshWallets();

    expect(registerSolanaMobileWallet).not.toHaveBeenCalled();
    expect(getRegisteredSolanaWallets).toHaveBeenCalledOnce();
  });

  it("does not fail wallet refresh when mobile wallet registration throws", async () => {
    silenceConsole();
    const registrationError = new Error("mobile registration failed");
    mockSolanaContext();
    mockWalletDiscovery([]);
    registerSolanaMobileWallet.mockImplementation(() => {
      throw registrationError;
    });
    const { solana } = mountSolanaPlugin();

    expect(() => solana?.refreshWallets()).not.toThrow();

    await vi.waitFor(() => {
      expect(solana?.error.value?.code).toBe("WALLET_FAILURE");
    });
  });

  it("discovers and adapts iOS deep-link wallets through the unified wallet list", async () => {
    silenceConsole();
    mockSolanaContext();
    const iosWalletInfo = {
      name: "Phantom",
      icon: "https://phantom.app/img/phantom-logo.svg",
      chains: ["solana:devnet"],
      platform: "mobile",
      source: "deep-link",
      accounts: [],
      wallet: { id: "phantom" },
    } satisfies SolanaWalletInfo;
    const adaptedWallet = {
      publicKey: null,
      connected: false,
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
    mockWalletDiscovery([]);
    getSolanaIosWallets.mockReturnValue([iosWalletInfo]);
    hasIosWalletCallbackParams.mockReturnValue(true);
    isSolanaIosWalletInfo.mockReturnValue(true);
    adaptSolanaIosWallet.mockReturnValue(adaptedWallet);
    const { solana, wallet } = mountSolanaPlugin(
      {
        mobileWallet: false,
        iosWallet: { redirectUrl: "https://example.com/cb" },
      },
      { wallet: true },
    );

    solana?.refreshWallets();
    solana?.selectWallet(iosWalletInfo);

    await vi.waitFor(() => {
      expect(handleSolanaIosWalletCallback).toHaveBeenCalledWith({
        clearUrl: true,
        storage: undefined,
      });
    });
    expect(getSolanaIosWallets).toHaveBeenCalledWith({
      chains: ["solana:devnet"],
      cluster: "devnet",
      redirectUrl: "https://example.com/cb",
    });
    expect(adaptSolanaIosWallet).toHaveBeenCalledWith(
      iosWalletInfo,
      expect.objectContaining({
        chain: "solana:devnet",
        cluster: "devnet",
        redirectUrl: "https://example.com/cb",
      }),
    );
    expect(wallet?.wallet.value).toBe(adaptedWallet);
  });

  it("rebuilds discovery when a callback resolves after a raced refresh", async () => {
    vi.useFakeTimers();
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    hasIosWalletCallbackParams.mockReturnValue(true);
    const { solana } = mountSolanaPlugin({ mobileWallet: false });

    // Both refreshes and the bootstrap refresh run while the lazy callback
    // import is pending, before the callback session exists.
    solana?.refreshWallets();
    solana?.refreshWallets();
    const afterRace = getRegisteredSolanaWallets.mock.calls.length;

    await vi.advanceTimersByTimeAsync(0);

    expect(handleSolanaIosWalletCallback).toHaveBeenCalledWith({
      clearUrl: true,
      storage: undefined,
    });
    // Bootstrap plus one post-callback refresh; the buggy generation guard
    // suppressed the latter and left discovery stale.
    expect(getRegisteredSolanaWallets.mock.calls.length).toBe(afterRace + 2);
  });

  it("retries iOS callback intake after a failed import", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    hasIosWalletCallbackParams.mockReturnValue(true);
    const callbackError = new Error("callback chunk failed");
    handleSolanaIosWalletCallback.mockImplementationOnce(() => {
      throw callbackError;
    });
    const { solana } = mountSolanaPlugin({ mobileWallet: false });

    await new Promise((resolve) => window.setTimeout(resolve, 0));
    await vi.waitFor(() => {
      expect(solana?.error.value?.code).toBe("WALLET_FAILURE");
    });
    expect(handleSolanaIosWalletCallback).toHaveBeenCalledTimes(1);

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(handleSolanaIosWalletCallback).toHaveBeenCalledTimes(2);
    });
  });

  it("refreshes discovery when another tab stores an iOS wallet session", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { solana } = mountSolanaPlugin({ mobileWallet: false });

    await new Promise((resolve) => window.setTimeout(resolve, 0));
    expect(solana).toBeDefined();
    const onChange = subscribeIosWalletStorageChanges.mock.calls[0]?.[0] as
      | ((walletId: string | null) => void)
      | undefined;
    expect(onChange).toBeTypeOf("function");
    const refreshesBefore = getRegisteredSolanaWallets.mock.calls.length;

    onChange?.("phantom");

    expect(getRegisteredSolanaWallets.mock.calls.length).toBe(refreshesBefore + 1);
  });

  it("does not import the iOS callback module without wallet response params", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { solana } = mountSolanaPlugin({ mobileWallet: false });

    solana?.refreshWallets();
    await new Promise((resolve) => window.setTimeout(resolve, 0));

    expect(handleSolanaIosWalletCallback).not.toHaveBeenCalled();
  });

  it.each([
    { name: "iOS wallets are disabled", options: { iosWallet: false as const }, supported: true },
    {
      name: "the browser is not iOS",
      options: { iosWallet: { redirectUrl: "https://example.com/cb" } },
      supported: false,
    },
  ])("gates the callback import when $name", async ({ options, supported }) => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    hasIosWalletCallbackParams.mockReturnValue(true);
    isSolanaIosBrowserWalletSupported.mockReturnValue(supported);
    const { solana } = mountSolanaPlugin({ ...options, mobileWallet: false });

    solana?.refreshWallets();
    await new Promise((resolve) => window.setTimeout(resolve, 0));

    expect(handleSolanaIosWalletCallback).not.toHaveBeenCalled();
    expect(preloadIosWalletDeepLinks).not.toHaveBeenCalled();
  });

  it("skips callback auto-handling when iosWallet.autoHandleCallback is false", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    hasIosWalletCallbackParams.mockReturnValue(true);
    isSolanaIosBrowserWalletSupported.mockReturnValue(true);
    const { solana } = mountSolanaPlugin({
      iosWallet: { autoHandleCallback: false },
      mobileWallet: false,
    });

    solana?.refreshWallets();
    await new Promise((resolve) => window.setTimeout(resolve, 0));

    expect(handleSolanaIosWalletCallback).not.toHaveBeenCalled();
  });
});
