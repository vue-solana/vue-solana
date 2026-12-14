import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getStoredIosWalletAccount,
  getStoredSession,
  removeStoredSession,
  storeSession,
} from "./session-storage";
import {
  PHANTOM_SESSION_KEY,
  VALID_IOS_PUBLIC_KEY,
  resetIosWalletTestEnvironment,
} from "./test-utils";
import type { IosWalletSession } from "./types";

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

const phantomSessionKey = PHANTOM_SESSION_KEY;
const validPublicKey = VALID_IOS_PUBLIC_KEY;

describe("iOS wallet session storage", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetIosWalletTestEnvironment();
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
