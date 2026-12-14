import { afterEach, describe, expect, it, vi } from "vitest";
import { getBase58Decoder } from "@solana/kit";
import { adaptSolanaIosWallet, getSolanaIosWallets } from "./adapter";
import { handleSolanaIosWalletCallback } from "./callback";
import {
  mockIosNavigator,
  resetIosWalletTestEnvironment,
  setEncryptedConnectCallbackUrl,
  setEncryptedSignAllTransactionsCallbackUrl,
} from "./test-utils";

const phantomPendingKey = "vue-solana:ios-wallet:pending:phantom";
const phantomSessionKey = "vue-solana:ios-wallet:session:phantom";
const phantomFailureKey = "vue-solana:ios-wallet:failure:phantom";

describe("iOS wallet callbacks", () => {
  afterEach(resetIosWalletTestEnvironment);

  it("validates and stores iOS connect callbacks", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();

    setEncryptedConnectCallbackUrl({ publicKey: "11111111111111111111111111111111" });

    const result = handleSolanaIosWalletCallback({ clearUrl: true });

    expect(result).toEqual({
      walletId: "phantom",
      method: "connect",
      publicKey: "11111111111111111111111111111111",
    });
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
    expect(localStorage.getItem(phantomSessionKey)).toContain("session-token");
    expect(window.location.search).toBe("");
  });

  it("completes a callback that arrives in a context with the shared pending request", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();

    // Simulate the wallet response reloading the page in a new tab: this
    // context never ran `connect()`, it only sees the shared storage.
    const pending = localStorage.getItem(phantomPendingKey);
    expect(pending).toBeTruthy();

    setEncryptedConnectCallbackUrl({ publicKey: "11111111111111111111111111111111" });

    expect(handleSolanaIosWalletCallback({ clearUrl: true })).toEqual({
      walletId: "phantom",
      method: "connect",
      publicKey: "11111111111111111111111111111111",
    });
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
    expect(getSolanaIosWallets()[0]?.accounts).toHaveLength(1);
  });

  it("rejects callbacks without pending state as WALLET_FAILURE", () => {
    history.replaceState(null, "", "/?nonce=nonce&data=data");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({
        code: "WALLET_FAILURE",
        message: "Received an iOS wallet callback without a pending request",
      }),
    );
  });

  it("rejects a callback that names a wallet with no pending request, without touching another wallet's request", () => {
    localStorage.setItem(
      "vue-solana:ios-wallet:pending:solflare",
      JSON.stringify({
        id: "request-id",
        walletId: "solflare",
        method: "connect",
        dappEncryptionPublicKey: "dapp-public-key",
        dappEncryptionSecretKey: "dapp-secret-key",
        redirectUrl: "https://example.com/callback",
        createdAt: Date.now(),
      }),
    );
    history.replaceState(null, "", "/?phantom_encryption_public_key=key&nonce=nonce&data=data");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({
        code: "WALLET_FAILURE",
        message: "Received an iOS wallet callback without a pending request",
      }),
    );
    expect(localStorage.getItem("vue-solana:ios-wallet:pending:solflare")).toBeTruthy();
  });

  it("rejects wallet-reported callback errors as WALLET_FAILURE", () => {
    history.replaceState(null, "", "/?errorCode=WALLET_ERROR&errorMessage=The+wallet+failed");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({ code: "WALLET_FAILURE", message: "The wallet failed" }),
    );
  });

  it("maps a wallet-reported user rejection to USER_REJECTED", () => {
    history.replaceState(
      null,
      "",
      "/?errorCode=USER_REJECTED&errorMessage=User+rejected+the+request",
    );

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({ code: "USER_REJECTED" }),
    );
  });

  it("clears the lone pending request on a wallet error response", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();

    history.replaceState(null, "", "/?errorCode=4001&errorMessage=User+rejected");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({ code: "USER_REJECTED" }),
    );
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
    // The tab that launched the link never sees this callback; the record tells
    // it why the handoff failed instead of leaving it to time out.
    expect(JSON.parse(localStorage.getItem(phantomFailureKey)!)).toMatchObject({
      walletId: "phantom",
      code: "USER_REJECTED",
      message: "User rejected",
    });
  });

  it("records a callback failure for the launching context", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();

    history.replaceState(null, "", "/?nonce=nonce&data=not-encrypted");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({ code: "INVALID_INPUT" }),
    );
    expect(JSON.parse(localStorage.getItem(phantomFailureKey)!)).toMatchObject({
      walletId: "phantom",
      code: "INVALID_INPUT",
    });
  });

  it("clears a stale handoff failure when a connect succeeds", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();

    localStorage.setItem(
      phantomFailureKey,
      JSON.stringify({
        walletId: "phantom",
        code: "WALLET_FAILURE",
        message: "stale",
        createdAt: 1,
      }),
    );
    setEncryptedConnectCallbackUrl({ publicKey: "11111111111111111111111111111111" });

    expect(handleSolanaIosWalletCallback()).toMatchObject({ method: "connect" });
    expect(localStorage.getItem(phantomFailureKey)).toBeNull();
  });

  it("rejects expired callbacks and clears pending state", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();

    const pending = JSON.parse(localStorage.getItem(phantomPendingKey)!) as {
      createdAt: number;
    };
    localStorage.setItem(phantomPendingKey, JSON.stringify({ ...pending, createdAt: 0 }));
    history.replaceState(null, "", "/?nonce=nonce&data=data");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({
        code: "REDIRECT_TIMEOUT",
        message: "Received an expired iOS wallet callback",
      }),
    );
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
  });

  it("rejects incomplete callbacks and clears pending state", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();
    history.replaceState(null, "", "/?phantom_encryption_public_key=key&nonce=nonce");

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({
        code: "INVALID_INPUT",
        message: "Received an incomplete iOS wallet callback",
      }),
    );
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
  });

  it("rejects connect callbacks with invalid public keys and does not store a session", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, { redirectUrl: "https://example.com/callback" });

    void wallet.connect();
    await waitForPendingRequest();
    setEncryptedConnectCallbackUrl({ publicKey: "not-a-public-key" });

    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({
        code: "DECRYPTION_FAILED",
        message: "iOS wallet callback returned an invalid public_key",
      }),
    );
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();
    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
  });

  it("reads and writes the pending request and session in session storage mode", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({
      redirectUrl: "https://example.com/callback",
      storage: "session",
    });
    const wallet = adaptSolanaIosWallet(phantom!, {
      redirectUrl: "https://example.com/callback",
      storage: "session",
    });

    void wallet.connect();

    await vi.waitFor(() => expect(sessionStorage.getItem(phantomPendingKey)).toBeTruthy());
    expect(localStorage.getItem(phantomPendingKey)).toBeNull();

    const pending = JSON.parse(sessionStorage.getItem(phantomPendingKey)!) as {
      dappEncryptionSecretKey: string;
    };
    expect(pending.dappEncryptionSecretKey).toEqual(expect.any(String));

    setEncryptedConnectCallbackUrl({
      publicKey: "11111111111111111111111111111111",
      storage: sessionStorage,
    });

    expect(handleSolanaIosWalletCallback({ storage: "session" })).toEqual({
      walletId: "phantom",
      method: "connect",
      publicKey: "11111111111111111111111111111111",
    });
    expect(sessionStorage.getItem(phantomPendingKey)).toBeNull();
    expect(sessionStorage.getItem(phantomSessionKey)).toContain("session-token");
    // The session mode reads and writes only sessionStorage, never localStorage.
    expect(localStorage.getItem(phantomSessionKey)).toBeNull();
  });

  it("does not find a session-mode callback when read from local storage mode", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({
      redirectUrl: "https://example.com/callback",
      storage: "session",
    });
    const wallet = adaptSolanaIosWallet(phantom!, {
      redirectUrl: "https://example.com/callback",
      storage: "session",
    });

    void wallet.connect();
    await vi.waitFor(() => expect(sessionStorage.getItem(phantomPendingKey)).toBeTruthy());

    setEncryptedConnectCallbackUrl({
      publicKey: "11111111111111111111111111111111",
      storage: sessionStorage,
    });

    // A misconfigured callback read (default `storage: "local"`) cannot decrypt
    // a request that lives in sessionStorage: it reports a missing request and
    // leaves the session-mode pending request intact for the correct reader.
    expect(() => handleSolanaIosWalletCallback()).toThrow(
      expect.objectContaining({
        code: "WALLET_FAILURE",
        message: "Received an iOS wallet callback without a pending request",
      }),
    );
    expect(sessionStorage.getItem(phantomPendingKey)).toBeTruthy();
  });

  it.each([
    {
      requestedTransactionCount: 2,
      transactions: [getBase58Decoder().decode(new Uint8Array([1, 2, 3]))],
    },
    {
      requestedTransactionCount: 1,
      transactions: [
        getBase58Decoder().decode(new Uint8Array([1, 2, 3])),
        getBase58Decoder().decode(new Uint8Array([4, 5, 6])),
      ],
    },
  ])(
    "rejects signAllTransactions callbacks with $transactions.length signed transactions for $requestedTransactionCount requested",
    ({ requestedTransactionCount, transactions }) => {
      setEncryptedSignAllTransactionsCallbackUrl({
        requestedTransactionCount,
        transactions,
      });

      expect(() => handleSolanaIosWalletCallback()).toThrow(
        expect.objectContaining({
          code: "WALLET_FAILURE",
          message: `iOS wallet returned ${transactions.length} signed transactions for ${requestedTransactionCount} requested transactions`,
        }),
      );
      expect(localStorage.getItem(phantomPendingKey)).toBeNull();
    },
  );
});

async function waitForPendingRequest() {
  await vi.waitFor(() =>
    expect(localStorage.getItem("vue-solana:ios-wallet:pending:phantom")).toBeTruthy(),
  );
}
