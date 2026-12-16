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
  silenceConsole,
  subscribeIosWalletStorageChanges,
} from "./plugin.test-utils";

const PHANTOM_SESSION_KEY = "vue-solana:ios-wallet:session:phantom";
const SELECTED_WALLET_KEY = "vue-solana:selected-wallet";
const VALID_ADDRESS = "11111111111111111111111111111111";

const phantomWallet: SolanaWalletInfo = {
  name: "Phantom",
  icon: "https://phantom.app/img/phantom-logo.svg",
  chains: ["solana:devnet"],
  platform: "mobile",
  source: "deep-link",
  accounts: [],
  wallet: { id: "phantom" },
};

const iosAccount = {
  address: VALID_ADDRESS,
  publicKey: new Uint8Array(32),
  chains: ["solana:devnet"],
};

function sessionExists() {
  return localStorage.getItem(PHANTOM_SESSION_KEY) !== null;
}

function writeSession() {
  localStorage.setItem(
    PHANTOM_SESSION_KEY,
    JSON.stringify({
      walletId: "phantom",
      publicKey: VALID_ADDRESS,
      session: "session-token",
      dappEncryptionPublicKey: "dapp-public-key",
      dappEncryptionSecretKey: "dapp-secret-key",
      walletEncryptionPublicKey: "wallet-public-key",
      sharedSecret: "shared-secret",
    }),
  );
}

function persistConnectedPhantom() {
  localStorage.setItem(
    SELECTED_WALLET_KEY,
    JSON.stringify({ name: "Phantom", platform: "mobile", source: "deep-link", connected: true }),
  );
}

function readSelection() {
  const value = localStorage.getItem(SELECTED_WALLET_KEY);
  return value ? (JSON.parse(value) as Record<string, unknown>) : null;
}

function mockIosDiscovery({ restoreOnConnect = false } = {}) {
  // The registry replaces `connect`/`disconnect` on the adapter object with
  // decorators, so keep the underlying spies for assertions.
  const connect = vi.fn(async () => {
    if (restoreOnConnect) {
      writeSession();
    }
  });
  const disconnect = vi.fn(async () => {
    localStorage.removeItem(PHANTOM_SESSION_KEY);
  });
  const adapter = {
    get publicKey() {
      return sessionExists() ? VALID_ADDRESS : null;
    },
    get connected() {
      return sessionExists();
    },
    connect,
    disconnect,
  };

  adaptSolanaIosWallet.mockReturnValue(adapter);
  getSolanaIosWallets.mockImplementation(() => [
    {
      ...phantomWallet,
      accounts: sessionExists() ? [iosAccount] : [],
    },
  ]);
  isSolanaIosWalletInfo.mockImplementation(
    (walletInfo: SolanaWalletInfo) => walletInfo.wallet === phantomWallet.wallet,
  );

  return { adapter, connect, disconnect };
}

function getStorageChangeHandler() {
  const handler = subscribeIosWalletStorageChanges.mock.calls[0]?.[0] as
    | ((walletId: string | null) => void)
    | undefined;

  expect(handler).toBeTypeOf("function");
  return handler!;
}

/**
 * Phase 0 reproduction for the reported return-tab flow. The plugin tests own
 * the bootstrap/refresh ordering; the core tests own URL decryption and the
 * "silent never launches" guarantee.
 */
describe("createSolanaPlugin iOS callback feedback", () => {
  installPluginTestHooks();

  it("consumes callback params during bootstrap and restores the stored session", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { connect } = mockIosDiscovery();
    persistConnectedPhantom();
    hasIosWalletCallbackParams.mockReturnValue(true);
    isSolanaIosBrowserWalletSupported.mockReturnValue(true);
    handleSolanaIosWalletCallback.mockImplementation(() => {
      writeSession();
      return { walletId: "phantom", method: "connect", publicKey: VALID_ADDRESS };
    });

    const { wallet } = mountSolanaPlugin(
      { mobileWallet: false, iosWallet: { storage: "local" } },
      { wallet: true },
    );

    await vi.waitFor(() => {
      expect(handleSolanaIosWalletCallback).toHaveBeenCalledWith({
        clearUrl: true,
        storage: "local",
      });
    });
    // Bootstrap discovery plus the post-callback rebuild that sees the session.
    await vi.waitFor(() => expect(getRegisteredSolanaWallets).toHaveBeenCalledTimes(2));

    expect(localStorage.getItem(PHANTOM_SESSION_KEY)).toContain("session-token");
    expect(wallet?.connected.value).toBe(true);
    expect(wallet?.publicKey.value).toBe(VALID_ADDRESS);
    expect(connect).toHaveBeenCalledWith({ silent: true });
    expect(connect).not.toHaveBeenCalledWith();
  });

  it("reflects a session written by another tab without consuming a callback", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { connect } = mockIosDiscovery();
    persistConnectedPhantom();
    hasIosWalletCallbackParams.mockReturnValue(false);

    const { wallet } = mountSolanaPlugin(
      { mobileWallet: false, iosWallet: { storage: "local" } },
      { wallet: true },
    );

    await vi.waitFor(() => expect(connect).toHaveBeenCalledWith({ silent: true }));
    const onChange = getStorageChangeHandler();
    connect.mockClear();
    const refreshesBefore = getRegisteredSolanaWallets.mock.calls.length;

    writeSession();
    onChange("phantom");

    await vi.waitFor(() => expect(wallet?.connected.value).toBe(true));
    expect(wallet?.publicKey.value).toBe(VALID_ADDRESS);
    expect(getRegisteredSolanaWallets).toHaveBeenCalledTimes(refreshesBefore + 1);
    expect(handleSolanaIosWalletCallback).not.toHaveBeenCalled();
    expect(connect).not.toHaveBeenCalled();
  });

  it("restores a manually handled callback without launching a wallet", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { connect } = mockIosDiscovery();
    persistConnectedPhantom();
    hasIosWalletCallbackParams.mockReturnValue(true);
    isSolanaIosBrowserWalletSupported.mockReturnValue(true);

    const { solana, wallet } = mountSolanaPlugin(
      {
        iosWallet: { autoHandleCallback: false, storage: "local" },
        mobileWallet: false,
      },
      { wallet: true },
    );

    await new Promise((resolve) => window.setTimeout(resolve, 0));
    expect(handleSolanaIosWalletCallback).not.toHaveBeenCalled();
    expect(sessionExists()).toBe(false);
    expect(connect).toHaveBeenCalledWith({ silent: true });

    // The app owns callback intake on this route; the plugin must leave the
    // URL alone and still show the session once the app has stored it.
    handleSolanaIosWalletCallback.mockImplementation(() => {
      writeSession();
      return { walletId: "phantom", method: "connect", publicKey: VALID_ADDRESS };
    });
    handleSolanaIosWalletCallback({ clearUrl: true, storage: "local" });
    solana?.refreshWallets();

    await vi.waitFor(() => expect(wallet?.connected.value).toBe(true));
    expect(wallet?.publicKey.value).toBe(VALID_ADDRESS);
    expect(connect).not.toHaveBeenCalledWith();
    expect(handleSolanaIosWalletCallback).toHaveBeenCalledWith({
      clearUrl: true,
      storage: "local",
    });
  });

  it("keeps an explicit iOS disconnect suppressed across storage refreshes", async () => {
    silenceConsole();
    mockSolanaContext();
    mockWalletDiscovery([]);
    const { connect } = mockIosDiscovery({ restoreOnConnect: true });
    persistConnectedPhantom();
    writeSession();
    hasIosWalletCallbackParams.mockReturnValue(false);

    const { solana, wallet } = mountSolanaPlugin(
      { autoConnect: true, mobileWallet: false, iosWallet: { storage: "local" } },
      { wallet: true },
    );

    await vi.waitFor(() => expect(wallet?.connected.value).toBe(true));
    expect(connect).not.toHaveBeenCalled();
    const onChange = getStorageChangeHandler();

    await wallet?.disconnect();

    expect(localStorage.getItem(PHANTOM_SESSION_KEY)).toBeNull();
    expect(readSelection()).toEqual({
      name: "Phantom",
      platform: "mobile",
      source: "deep-link",
    });

    onChange("phantom");
    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);
    expect(connect).not.toHaveBeenCalled();

    // Selecting the wallet again is explicit intent and re-enables the action.
    solana?.selectWallet(phantomWallet);
    await expect(wallet?.retryAutoConnect()).resolves.toBe(true);
    expect(connect).toHaveBeenCalledWith({ silent: true });
  });
});
