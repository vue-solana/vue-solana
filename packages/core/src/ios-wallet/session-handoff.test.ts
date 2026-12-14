import { afterEach, describe, expect, it, vi } from "vitest";
import { getSolanaIosWallets } from "./adapter";
import { handleSolanaIosWalletCallback } from "./callback";
import {
  clearHandoffFailure,
  getHandoffFailure,
  getPendingRequest,
  recordHandoffFailure,
  storePendingRequest,
  sweepExpiredIosWalletState,
} from "./pending-request-storage";
import {
  storeSession,
  subscribeIosWalletStorageChanges,
  waitForIosWalletSession,
} from "./session-storage";
import {
  PHANTOM_PENDING_KEY,
  PHANTOM_SESSION_KEY,
  VALID_IOS_PUBLIC_KEY,
  dispatchStorageEvent,
  resetIosWalletTestEnvironment,
} from "./test-utils";
import type { IosWalletSession, PendingIosWalletRequest } from "./types";
const phantomPendingKey = PHANTOM_PENDING_KEY;
const phantomSessionKey = PHANTOM_SESSION_KEY;
const validPublicKey = VALID_IOS_PUBLIC_KEY;

describe("iOS wallet session wait and handoff failures", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetIosWalletTestEnvironment();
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

  it("rejects an invalid storage mode instead of falling back to the shared area", () => {
    expect(() => getSolanaIosWallets({ storage: "sessionStorage" as never })).toThrowError(
      expect.objectContaining({ code: "INVALID_INPUT" }),
    );
    expect(() =>
      waitForIosWalletSession("phantom", { storage: "sessionStorage" as never }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_INPUT" }));
    expect(() =>
      handleSolanaIosWalletCallback({ storage: "sessionStorage" as never }),
    ).toThrowError(expect.objectContaining({ code: "INVALID_INPUT" }));
  });

  it("reports required storage write failures as a normalized wallet error", () => {
    const storageUnavailableWindow = Object.create(window) as Window;
    const throwingStorage = {
      getItem: () => null,
      setItem() {
        throw new DOMException("quota exceeded", "QuotaExceededError");
      },
      removeItem() {
        throw new DOMException("blocked", "SecurityError");
      },
      clear() {},
      key() {
        return null;
      },
      length: 0,
    } as unknown as Storage;
    Object.defineProperty(storageUnavailableWindow, "localStorage", {
      configurable: true,
      get: () => throwingStorage,
    });
    vi.stubGlobal("window", storageUnavailableWindow);

    expect(() => storeSession(createSession())).toThrowError(
      expect.objectContaining({ code: "WALLET_FAILURE" }),
    );
    expect(() => storePendingRequest(createPendingRequestValue())).toThrowError(
      expect.objectContaining({ code: "WALLET_FAILURE" }),
    );
    // Failure signaling is best-effort: callers still need the original error.
    expect(() => recordHandoffFailure("phantom", new Error("nope"))).not.toThrow();
  });

  it("records and clears handoff failures", () => {
    const error = recordHandoffFailure(
      "phantom",
      Object.assign(new Error("User rejected the request"), { code: 4001 }),
    );

    expect(error.code).toBe("USER_REJECTED");
    expect(getHandoffFailure("phantom")).toMatchObject({
      walletId: "phantom",
      code: "USER_REJECTED",
      message: "User rejected the request",
    });

    clearHandoffFailure("phantom");
    expect(getHandoffFailure("phantom")).toBeNull();
  });

  it("removes malformed handoff failures and sweeps expired ones", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    recordHandoffFailure("phantom", new Error("failed"));
    expect(getHandoffFailure("phantom")).toBeTruthy();

    vi.setSystemTime(20 * 60 * 1000);
    sweepExpiredIosWalletState();

    expect(getHandoffFailure("phantom")).toBeNull();

    localStorage.setItem("vue-solana:ios-wallet:failure:phantom", "not-json");
    expect(getHandoffFailure("phantom")).toBeNull();
    expect(localStorage.getItem("vue-solana:ios-wallet:failure:phantom")).toBeNull();
  });

  it("records a supersede failure when a new launch replaces an unexpired request", () => {
    const previous = createPendingRequestValue({ id: "first" });

    storePendingRequest(previous);
    storePendingRequest(createPendingRequestValue({ id: "second" }));

    expect(getHandoffFailure("phantom")).toMatchObject({
      walletId: "phantom",
      code: "WALLET_FAILURE",
      message: "A newer iOS wallet request replaced this handoff before it completed",
    });
    expect(getPendingRequest("phantom")?.id).toBe("second");
  });

  it("does not record a supersede failure for an expired or identical request", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);

    storePendingRequest(createPendingRequestValue({ id: "expired" }));
    vi.setSystemTime(20 * 60 * 1000);
    storePendingRequest(createPendingRequestValue({ id: "fresh", createdAt: Date.now() }));

    expect(getHandoffFailure("phantom")).toBeNull();

    // Re-storing the same request id (a retry of the same launch) is not a
    // supersede either.
    storePendingRequest(getPendingRequest("phantom")!);
    expect(getHandoffFailure("phantom")).toBeNull();
  });

  it("drops the legacy pending-request key on the next sweep", () => {
    sessionStorage.setItem("vue-solana:ios-wallet:pending", "{}");

    sweepExpiredIosWalletState();

    expect(sessionStorage.getItem("vue-solana:ios-wallet:pending")).toBeNull();
  });

  it("rejects a session wait with the failure another context recorded", async () => {
    const wait = waitForIosWalletSession("phantom").then(
      () => {
        throw new Error("Expected the session wait to reject.");
      },
      (cause: unknown) => cause,
    );

    recordHandoffFailure("phantom", new Error("User rejected the request"));

    dispatchStorageEvent("vue-solana:ios-wallet:failure:phantom");

    await expect(wait).resolves.toMatchObject({
      code: "USER_REJECTED",
      message: "User rejected the request",
    });
    expect(getHandoffFailure("phantom")).toBeNull();
  });

  it("rejects a session wait when the pending request disappears without a session", async () => {
    const wait = waitForIosWalletSession("phantom").then(
      () => {
        throw new Error("Expected the session wait to reject.");
      },
      (cause: unknown) => cause,
    );

    dispatchStorageEvent(phantomPendingKey);

    await expect(wait).resolves.toMatchObject({
      code: "WALLET_FAILURE",
      message: expect.stringContaining("without a session"),
    });
  });

  it("prefers a stored session over a recorded failure", async () => {
    storeSession(createSession());
    recordHandoffFailure("phantom", new Error("stale failure"));

    const wait = waitForIosWalletSession("phantom");

    dispatchStorageEvent(phantomSessionKey);

    await expect(wait).resolves.toBeUndefined();
  });

  it("ignores unrelated keys while waiting for a session", async () => {
    vi.useFakeTimers();

    let settled = false;
    const wait = waitForIosWalletSession("phantom").then(
      () => {
        throw new Error("Expected the session wait to reject.");
      },
      (cause: unknown) => {
        settled = true;
        return cause;
      },
    );

    dispatchStorageEvent("vue-solana:selected-wallet");
    // A pending write for another wallet does not concern this handoff.
    dispatchStorageEvent("vue-solana:ios-wallet:pending:solflare");
    await vi.advanceTimersByTimeAsync(0);

    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
    await expect(wait).resolves.toMatchObject({ code: "REDIRECT_TIMEOUT" });
  });
});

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
