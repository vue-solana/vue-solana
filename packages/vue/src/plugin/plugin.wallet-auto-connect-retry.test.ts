import { describe, expect, it, vi } from "vitest";
import { createSolanaError } from "@vue-solana/core/errors";
import {
  createDeferred,
  getConnectFeature,
  installPluginTestHooks,
  mockStandardWalletDiscovery,
  mountSolanaPlugin,
  silenceConsole,
} from "./plugin.test-utils";

const STORAGE_KEY = "vue-solana:selected-wallet";

/**
 * The plugin attempts an auto-connect once during boot. A browser extension
 * that is still injecting (or a wallet that is locked at that instant) burns
 * that attempt, so the app needs a way to retry the same silent restore after
 * discovery settles.
 */
describe("createSolanaPlugin auto-connect retry", () => {
  installPluginTestHooks();

  it("does nothing when no wallet was selected before", async () => {
    silenceConsole();
    const { standardWallet } = mockStandardWalletDiscovery();
    const { wallet } = mountSolanaPlugin({ mobileWallet: false }, { wallet: true });

    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);
    expect(getConnectFeature(standardWallet).connect).not.toHaveBeenCalled();
  });

  it("waits for an in-flight boot attempt before retrying", async () => {
    silenceConsole();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: "Test Wallet", connected: true }),
    );
    const { standardWallet } = mockStandardWalletDiscovery();
    const bootAttempt = createDeferred<{ accounts: readonly unknown[] }>();
    const connect = getConnectFeature(standardWallet).connect;
    connect.mockReturnValueOnce(bootAttempt.promise);
    const { solana, wallet } = mountSolanaPlugin({ mobileWallet: false }, { wallet: true });

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(connect).toHaveBeenCalledOnce();
    });

    // The retry is fired while the boot connect is still pending. It must wait
    // for that outcome instead of giving up on `connecting`.
    const retry = wallet?.retryAutoConnect();
    const lateRetry = wallet?.retryAutoConnect();

    bootAttempt.reject(new Error("extension is still injecting"));

    await expect(Promise.all([retry, lateRetry])).resolves.toEqual([true, true]);

    expect(connect).toHaveBeenCalledTimes(2);
    expect(connect).toHaveBeenLastCalledWith({ silent: true });
    expect(wallet?.connected.value).toBe(true);
  });

  it("shares one attempt between concurrent calls", async () => {
    silenceConsole();
    const { standardWallet, walletInfo } = mockStandardWalletDiscovery();
    const connection = createDeferred<{ accounts: readonly unknown[] }>();
    const connect = getConnectFeature(standardWallet).connect;
    connect.mockReturnValue(connection.promise);
    const { solana, wallet } = mountSolanaPlugin(
      { autoConnect: true, mobileWallet: false },
      { wallet: true },
    );

    solana?.refreshWallets();
    solana?.selectWallet(walletInfo);

    const first = wallet?.retryAutoConnect();
    const second = wallet?.retryAutoConnect();

    expect(connect).toHaveBeenCalledOnce();

    connection.resolve({ accounts: [walletInfo.accounts[0]!] });

    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(connect).toHaveBeenCalledOnce();
    expect(connect).toHaveBeenCalledWith({ silent: true });
  });

  it("stops retrying after the user disconnects", async () => {
    silenceConsole();
    const { standardWallet, walletInfo } = mockStandardWalletDiscovery();
    const connect = getConnectFeature(standardWallet).connect;
    const { solana, wallet } = mountSolanaPlugin(
      { autoConnect: true, mobileWallet: false },
      { wallet: true },
    );

    solana?.refreshWallets();
    solana?.selectWallet(walletInfo);
    await wallet?.connect();
    await wallet?.disconnect();

    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);
    expect(connect).toHaveBeenCalledOnce();

    // Selecting the wallet again is an explicit intent to use it, so the
    // recovery action is allowed to try again.
    solana?.selectWallet(walletInfo);
    await expect(wallet?.retryAutoConnect()).resolves.toBe(true);
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it("stops retrying after a silent connect is rejected as USER_REJECTED", async () => {
    silenceConsole();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: "Test Wallet", connected: true }),
    );
    const { standardWallet } = mockStandardWalletDiscovery();
    const connect = getConnectFeature(standardWallet).connect;
    connect.mockRejectedValue(createSolanaError("USER_REJECTED", "User rejected the connection"));
    const { solana, wallet } = mountSolanaPlugin({ mobileWallet: false }, { wallet: true });

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(connect).toHaveBeenCalledOnce();
    });

    // The boot attempt already saw the rejection, so the retry does not ask
    // again for the rest of the session.
    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);
    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);

    expect(connect).toHaveBeenCalledOnce();
  });

  it("stops retrying after a WalletStandardError silent rejection", async () => {
    silenceConsole();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: "Test Wallet", connected: true }),
    );
    const { standardWallet } = mockStandardWalletDiscovery();
    const connect = getConnectFeature(standardWallet).connect;
    connect.mockRejectedValue(
      Object.assign(new Error("Demande refusée par l'utilisateur"), {
        name: "WalletStandardError",
        context: { __code: 4001000 },
      }),
    );
    const { solana, wallet } = mountSolanaPlugin({ mobileWallet: false }, { wallet: true });

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(connect).toHaveBeenCalledOnce();
    });

    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);
    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);

    expect(connect).toHaveBeenCalledOnce();
  });

  it("stops retrying when a silent restore reports no prior authorization", async () => {
    silenceConsole();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: "Test Wallet", connected: true }),
    );
    const { standardWallet } = mockStandardWalletDiscovery();
    const connect = getConnectFeature(standardWallet).connect;
    // Wallet Standard allows a silent connect to succeed without an account
    // when the wallet has nothing to restore.
    connect.mockResolvedValue({ accounts: [] });
    const { solana, wallet } = mountSolanaPlugin(
      { autoConnect: true, mobileWallet: false },
      { wallet: true },
    );

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(connect).toHaveBeenCalledOnce();
    });

    // With `autoConnect` the persisted "left connected" flag would no longer
    // gate the retry, so the suppression from the empty restore is what keeps
    // the action from asking the wallet again on every discovery event.
    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);
    await expect(wallet?.retryAutoConnect()).resolves.toBe(false);

    expect(connect).toHaveBeenCalledOnce();
  });

  it("retries after a transient boot failure that is not USER_REJECTED", async () => {
    silenceConsole();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ name: "Test Wallet", connected: true }),
    );
    const { standardWallet } = mockStandardWalletDiscovery();
    const connect = getConnectFeature(standardWallet).connect;
    connect.mockRejectedValueOnce(new Error("extension is still injecting"));
    const { solana, wallet } = mountSolanaPlugin({ mobileWallet: false }, { wallet: true });

    solana?.refreshWallets();

    await vi.waitFor(() => {
      expect(connect).toHaveBeenCalledOnce();
    });

    await expect(wallet?.retryAutoConnect()).resolves.toBe(true);

    expect(connect).toHaveBeenCalledTimes(2);
    expect(connect).toHaveBeenLastCalledWith({ silent: true });
    expect(wallet?.connected.value).toBe(true);
    // The recovery action reports through its return value only.
    expect(solana?.error.value).toBeNull();
  });
});
