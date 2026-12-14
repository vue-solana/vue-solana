import { getBase58Decoder } from "@solana/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearPendingRequest,
  createPendingRequest,
  getOnlyPendingRequest,
  getPendingRequest,
  isPendingRequestExpired,
  storePendingRequest,
  sweepExpiredIosWalletState,
} from "./pending-request-storage";
import { getStoredSession, storeSession } from "./session-storage";
import { PHANTOM_PENDING_KEY, resetIosWalletTestEnvironment } from "./test-utils";
import type { PendingIosWalletRequest } from "./types";

const phantomPendingKey = PHANTOM_PENDING_KEY;

describe("iOS wallet pending request storage", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetIosWalletTestEnvironment();
  });

  it("creates pending requests with encoded keys, redirect URL, timestamp, and transaction count", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const request = createPendingRequest(
      "phantom",
      "signAllTransactions",
      {
        publicKey: new Uint8Array([1, 2, 3]),
        secretKey: new Uint8Array([4, 5, 6]),
      },
      "https://example.com/callback",
      2,
    );

    expect(request).toMatchObject({
      walletId: "phantom",
      method: "signAllTransactions",
      dappEncryptionPublicKey: getBase58Decoder().decode(new Uint8Array([1, 2, 3])),
      dappEncryptionSecretKey: getBase58Decoder().decode(new Uint8Array([4, 5, 6])),
      redirectUrl: "https://example.com/callback",
      createdAt: Date.parse("2026-01-01T00:00:00.000Z"),
      requestedTransactionCount: 2,
    });
    expect(request.id).toEqual(expect.any(String));
  });

  it("uses the current page URL as the default pending request redirect URL without callback params", () => {
    history.replaceState(
      null,
      "",
      "/?data=encrypted&nonce=nonce&wallet_encryption_public_key=key&keep=this",
    );

    const request = createPendingRequest("phantom", "connect", {
      publicKey: new Uint8Array([1]),
      secretKey: new Uint8Array([2]),
    });

    expect(request.redirectUrl).toBe("http://localhost:3000/?keep=this");
  });

  it("stores pending requests under a per-wallet key", () => {
    const phantom = createPendingRequestValue();
    const solflare = createPendingRequestValue({ walletId: "solflare" });

    storePendingRequest(phantom);
    storePendingRequest(solflare);

    expect(getPendingRequest("phantom")).toEqual(phantom);
    expect(getPendingRequest("solflare")).toEqual(solflare);
    expect(localStorage.getItem(phantomPendingKey)).toBe(JSON.stringify(phantom));
    // Two tabs connecting to different wallets must not overwrite each other.
    expect(localStorage.getItem("vue-solana:ios-wallet:pending:solflare")).toBe(
      JSON.stringify(solflare),
    );

    clearPendingRequest("phantom");

    expect(getPendingRequest("phantom")).toBeNull();
    expect(getPendingRequest("solflare")).toEqual(solflare);
  });

  it("removes malformed pending requests", () => {
    localStorage.setItem(phantomPendingKey, "not-json");

    expect(getPendingRequest("phantom")).toBeNull();
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
  });

  it("ignores a pending request stored under another wallet's key", () => {
    localStorage.setItem(
      phantomPendingKey,
      JSON.stringify(createPendingRequestValue({ walletId: "solflare" })),
    );

    expect(getPendingRequest("phantom")).toBeNull();
  });

  it("returns the only pending request and declines when several exist", () => {
    const phantom = createPendingRequestValue();

    storePendingRequest(phantom);
    expect(getOnlyPendingRequest()).toEqual(phantom);

    storePendingRequest(createPendingRequestValue({ walletId: "solflare" }));
    expect(getOnlyPendingRequest()).toBeNull();
  });

  it("sweeps expired pending requests", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    storePendingRequest(createPendingRequestValue());
    storePendingRequest(createPendingRequestValue({ walletId: "solflare" }));

    vi.setSystemTime(20 * 60 * 1000);
    // Write the fresh one directly: `storePendingRequest` sweeps first, which
    // would clear the expired entry before this test observes the sweep.
    localStorage.setItem(
      "vue-solana:ios-wallet:pending:solflare",
      JSON.stringify(createPendingRequestValue({ walletId: "solflare", createdAt: Date.now() })),
    );

    sweepExpiredIosWalletState();

    expect(getPendingRequest("phantom")).toBeNull();
    expect(getPendingRequest("solflare")?.walletId).toBe("solflare");
  });

  it("expires pending requests after ten minutes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(10 * 60 * 1000);

    expect(isPendingRequestExpired(createPendingRequestValue({ createdAt: 1 }))).toBe(false);
    expect(isPendingRequestExpired(createPendingRequestValue({ createdAt: -1 }))).toBe(true);
  });

  it("ignores storage writes and reads when window is unavailable", () => {
    vi.stubGlobal("window", undefined);

    storeSession({} as never);
    storePendingRequest(createPendingRequestValue());

    expect(getStoredSession("phantom")).toBeNull();
    expect(getPendingRequest("phantom")).toBeNull();
  });

  it("ignores storage writes and reads when localStorage is unavailable", () => {
    const storageUnavailableWindow = Object.create(window) as Window;
    Object.defineProperty(storageUnavailableWindow, "localStorage", {
      configurable: true,
      get() {
        throw new Error("storage unavailable");
      },
    });
    vi.stubGlobal("window", storageUnavailableWindow);

    storePendingRequest(createPendingRequestValue());

    expect(getPendingRequest("phantom")).toBeNull();
  });
});

function createPendingRequestValue(
  overrides: Partial<PendingIosWalletRequest> = {},
): PendingIosWalletRequest {
  return {
    id: "request-id",
    walletId: "phantom",
    method: "connect",
    dappEncryptionPublicKey: "dapp-public-key",
    dappEncryptionSecretKey: "dapp-secret-key",
    redirectUrl: "https://example.com/callback",
    createdAt: Date.now(),
    ...overrides,
  };
}
