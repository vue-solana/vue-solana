import { afterEach, describe, expect, it, vi } from "vitest";
import { hasIosWalletCallbackParams } from "./browser";
import { adaptSolanaIosWallet, getSolanaIosWallets } from "./adapter";
import { handleSolanaIosWalletCallback } from "./callback";
import {
  dispatchStorageEvent,
  mockIosNavigator,
  PHANTOM_PENDING_KEY,
  PHANTOM_SESSION_KEY,
  resetIosWalletTestEnvironment,
  setEncryptedConnectCallbackUrl,
  VALID_IOS_PUBLIC_KEY,
} from "./test-utils";

const REDIRECT_URL = "https://example.com/callback";

function validSession() {
  return JSON.stringify({
    walletId: "phantom",
    publicKey: VALID_IOS_PUBLIC_KEY,
    session: "session-token",
    dappEncryptionPublicKey: "dapp-public-key",
    dappEncryptionSecretKey: "dapp-secret-key",
    walletEncryptionPublicKey: "wallet-public-key",
    sharedSecret: "shared-secret",
  });
}

/**
 * Phase 0 reproduction for the reported return-tab flow. These tests lock the
 * current contract before any callback-handling or silent-connect change:
 * callback intake stores one shared session, silent restore never launches a
 * deep link, and a session written by another tab settles through storage.
 */
describe("iOS wallet callback feedback", () => {
  afterEach(resetIosWalletTestEnvironment);

  it("consumes a callback, then mirrors the stored session on a silent connect", async () => {
    mockIosNavigator();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: REDIRECT_URL });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: REDIRECT_URL });

    void wallet.connect();
    await vi.waitFor(() => expect(localStorage.getItem(PHANTOM_PENDING_KEY)).toBeTruthy());

    setEncryptedConnectCallbackUrl({ publicKey: VALID_IOS_PUBLIC_KEY });
    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(true);

    expect(handleSolanaIosWalletCallback({ clearUrl: true })).toEqual({
      walletId: "phantom",
      method: "connect",
      publicKey: VALID_IOS_PUBLIC_KEY,
    });
    expect(localStorage.getItem(PHANTOM_PENDING_KEY)).toBeNull();
    expect(localStorage.getItem(PHANTOM_SESSION_KEY)).toContain("session-token");
    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(false);

    const launchesAfterCallback = assign.mock.calls.length;

    await expect(wallet.connect({ silent: true })).resolves.toBeUndefined();

    expect(assign).toHaveBeenCalledTimes(launchesAfterCallback);
    expect(wallet.connected).toBe(true);
    expect(wallet.publicKey).toBe(VALID_IOS_PUBLIC_KEY);
  });

  it("keeps a silent connect restore-only when there is no session or callback", async () => {
    mockIosNavigator();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: REDIRECT_URL });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: REDIRECT_URL });

    await expect(wallet.connect({ silent: true })).resolves.toBeUndefined();

    expect(assign).not.toHaveBeenCalled();
    expect(wallet.connected).toBe(false);
    expect(wallet.publicKey).toBeNull();
    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(false);
  });

  it("restores a callback already in the URL on silent connect without launching", async () => {
    mockIosNavigator();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: REDIRECT_URL });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: REDIRECT_URL });

    // A handoff launched in this or another tab left a pending request. The
    // return tab has the callback URL but no user gesture to launch a link.
    const launched = wallet.connect();
    await vi.waitFor(() => expect(localStorage.getItem(PHANTOM_PENDING_KEY)).toBeTruthy());
    setEncryptedConnectCallbackUrl({ publicKey: VALID_IOS_PUBLIC_KEY });

    await expect(wallet.connect({ silent: true })).resolves.toBeUndefined();

    expect(assign).toHaveBeenCalledTimes(1);
    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(false);
    expect(localStorage.getItem(PHANTOM_PENDING_KEY)).toBeNull();
    expect(localStorage.getItem(PHANTOM_SESSION_KEY)).toContain("session-token");
    expect(wallet.connected).toBe(true);
    expect(wallet.publicKey).toBe(VALID_IOS_PUBLIC_KEY);

    // Settle the original launch through the same shared-session write a
    // different tab would see, so no ten-minute wait outlives the test.
    dispatchStorageEvent(PHANTOM_SESSION_KEY);
    await expect(launched).resolves.toBeUndefined();
  });

  it("settles a launch from another tab without callback params or a second launch", async () => {
    mockIosNavigator();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: REDIRECT_URL });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: REDIRECT_URL });

    const connection = wallet.connect();

    await vi.waitFor(() => expect(localStorage.getItem(PHANTOM_PENDING_KEY)).toBeTruthy());
    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(false);

    // The return tab decrypted the callback and wrote the shared session. This
    // tab only sees the storage event and must not read or clear URL params.
    localStorage.setItem(PHANTOM_SESSION_KEY, validSession());
    dispatchStorageEvent(PHANTOM_SESSION_KEY);

    await expect(connection).resolves.toBeUndefined();
    expect(wallet.connected).toBe(true);
    expect(wallet.publicKey).toBe(VALID_IOS_PUBLIC_KEY);

    const launchesAfterHandoff = assign.mock.calls.length;

    await expect(wallet.connect({ silent: true })).resolves.toBeUndefined();

    expect(hasIosWalletCallbackParams(new URL(window.location.href))).toBe(false);
    expect(assign).toHaveBeenCalledTimes(launchesAfterHandoff);
    expect(wallet.connected).toBe(true);
  });
});
