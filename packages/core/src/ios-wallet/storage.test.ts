import { getBase58Decoder } from "@solana/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearPendingRequest,
  createPendingRequest,
  getOnlyPendingRequest,
  getPendingRequest,
  isPendingRequestExpired,
  storePendingRequest,
  sweepExpiredPendingRequests,
} from "./pending-request-storage";
import {
  getStoredIosWalletAccount,
  getStoredSession,
  removeStoredSession,
  storeSession,
  subscribeIosWalletStorageChanges,
  waitForIosWalletSession,
} from "./session-storage";
import { resetIosWalletTestEnvironment } from "./test-utils";
import type { IosWalletSession, PendingIosWalletRequest } from "./types";

// `bs58.decode` and Kit's `isAddress` agree on every real input, so a stored
// address that passes the read check but fails decoding cannot be built from
// real bytes. Toggle the failure through a hoisted flag instead; `encode`
// always passes through so the other tests in this file are unaffected.
const bs58Control = vi.hoisted(() => ({ failDecode: false }));

vi.mock("@solana/kit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@solana/kit")>();
  const actualEncoderFactory = actual.getBase58Encoder;

  return {
    ...actual,
    getBase58Encoder: () => ({
      encode: (...args: Parameters<ReturnType<typeof actual.getBase58Encoder>["encode"]>) => {
        if (bs58Control.failDecode) {
          throw new Error("Non-base58 character");
        }

        return actualEncoderFactory().encode(...args);
      },
    }),
  };
});

const phantomPendingKey = "vue-solana:ios-wallet:pending:phantom";
const phantomSessionKey = "vue-solana:ios-wallet:session:phantom";
const validPublicKey = "11111111111111111111111111111111";

describe("iOS wallet storage", () => {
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

  it("stores sessions in localStorage by default", () => {
    const session = createSession();

    storeSession(session);

    expect(getStoredSession("phantom")).toEqual(session);
    expect(localStorage.getItem(phantomSessionKey)).toBe(JSON.stringify(session));
    expect(sessionStorage.getItem(phantomSessionKey)).toBeNull();

    removeStoredSession("phantom");

    expect(getStoredSession("phantom")).toBeNull();
  });

  it("stores sessions in sessionStorage in session mode", () => {
    const session = createSession();

    storeSession(session, "session");

    expect(getStoredSession("phantom", "session")).toEqual(session);
    expect(sessionStorage.getItem(phantomSessionKey)).toBe(JSON.stringify(session));
    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
    expect(getStoredSession("phantom")).toBeNull();
  });

  it("removes malformed stored sessions", () => {
    localStorage.setItem(phantomSessionKey, "not-json");

    expect(getStoredSession("phantom")).toBeNull();
    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
  });

  it("removes stored sessions with invalid public keys", () => {
    localStorage.setItem(
      phantomSessionKey,
      JSON.stringify(createSession({ publicKey: "not-a-public-key" })),
    );

    expect(getStoredSession("phantom")).toBeNull();
    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
  });

  it("ignores a session stored under another wallet's key", () => {
    localStorage.setItem(
      phantomSessionKey,
      JSON.stringify(createSession({ walletId: "solflare" })),
    );

    expect(getStoredSession("phantom")).toBeNull();
    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
  });

  it("returns stored wallet-standard accounts for valid sessions", () => {
    storeSession(createSession());

    expect(getStoredIosWalletAccount("phantom", ["solana:devnet"])).toEqual([
      {
        address: validPublicKey,
        publicKey: new Uint8Array(32),
        chains: ["solana:devnet"],
      },
    ]);
  });

  it("purges sessions whose public key fails base58 decoding instead of throwing raw", () => {
    storeSession(createSession());

    bs58Control.failDecode = true;

    try {
      expect(getStoredIosWalletAccount("phantom", ["solana:devnet"])).toEqual([]);
    } finally {
      bs58Control.failDecode = false;
    }

    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
  });

  it("returns no accounts when no session is stored", () => {
    expect(getStoredIosWalletAccount("phantom", ["solana:devnet"])).toEqual([]);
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

    sweepExpiredPendingRequests();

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

    storeSession(createSession());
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

    storeSession(createSession());
    storePendingRequest(createPendingRequestValue());

    expect(getStoredSession("phantom")).toBeNull();
    expect(getPendingRequest("phantom")).toBeNull();
  });

  it("reports session writes made by another tab", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeIosWalletStorageChanges(onChange);

    try {
      storeSession(createSession());
      dispatchStorageEvent(phantomSessionKey);
      expect(onChange).toHaveBeenLastCalledWith("phantom");

      // Pending requests do not change connection state or discovery, so they
      // do not wake every other tab.
      dispatchStorageEvent(phantomPendingKey);
      expect(onChange).toHaveBeenCalledTimes(1);

      // The whole storage area clearing is reported as "everything".
      dispatchStorageEvent(null);
      expect(onChange).toHaveBeenLastCalledWith(null);

      // Keys this package does not own are ignored.
      dispatchStorageEvent("vue-solana:selected-wallet");
      expect(onChange).toHaveBeenCalledTimes(2);

      // A write to another storage area is not this mode's change.
      dispatchStorageEvent(phantomSessionKey, sessionStorage);
      expect(onChange).toHaveBeenCalledTimes(2);
    } finally {
      unsubscribe();
    }

    dispatchStorageEvent(phantomSessionKey);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("resolves a session wait when another context stores the session", async () => {
    const wait = waitForIosWalletSession("phantom");

    storeSession(createSession());
    dispatchStorageEvent(phantomSessionKey);

    await expect(wait).resolves.toBeUndefined();
  });

  it("rejects a session wait on timeout and abort", async () => {
    vi.useFakeTimers();

    const timeout = waitForIosWalletSession("phantom", { timeoutMs: 100 }).then(
      () => {
        throw new Error("Expected the session wait to reject.");
      },
      (cause: unknown) => cause,
    );

    await vi.advanceTimersByTimeAsync(100);

    await expect(timeout).resolves.toMatchObject({ code: "REDIRECT_TIMEOUT" });

    const controller = new AbortController();
    const aborted = waitForIosWalletSession("phantom", { signal: controller.signal });

    controller.abort();

    await expect(aborted).rejects.toMatchObject({ name: "AbortError" });
  });

  it("throws INVALID_INPUT for invalid session wait timeouts", () => {
    expect(() => waitForIosWalletSession("phantom", { timeoutMs: Number.NaN })).toThrowError(
      "Invalid redirect timeout",
    );
  });
});

function dispatchStorageEvent(key: string | null, storageArea: Storage = localStorage) {
  // `StorageEvent` construction is not available in every DOM test runtime, and
  // the handler only reads `key` and `storageArea`.
  const event = new Event("storage") as StorageEvent;
  Object.defineProperty(event, "key", { value: key });
  Object.defineProperty(event, "storageArea", { value: storageArea });
  window.dispatchEvent(event);
}

function createSession(overrides: Partial<IosWalletSession> = {}): IosWalletSession {
  return {
    walletId: "phantom",
    publicKey: validPublicKey,
    session: "session-token",
    dappEncryptionPublicKey: "dapp-public-key",
    dappEncryptionSecretKey: "dapp-secret-key",
    walletEncryptionPublicKey: "wallet-public-key",
    sharedSecret: "shared-secret",
    ...overrides,
  };
}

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
