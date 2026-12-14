import { afterEach, describe, expect, it, vi } from "vitest";
import { adaptSolanaIosWallet, getSolanaIosWallets } from "./adapter";
import { mockIosNavigator, mockNavigator, resetIosWalletTestEnvironment } from "./test-utils";

describe("iOS wallet adapter", () => {
  afterEach(resetIosWalletTestEnvironment);

  it("returns no wallets for unsupported browsers", () => {
    mockNavigator({
      userAgent:
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
      platform: "Linux armv8l",
      maxTouchPoints: 5,
    });

    expect(getSolanaIosWallets()).toEqual([]);
  });

  it("returns iOS fallback entries with documented capabilities", () => {
    mockIosNavigator();

    const wallets = getSolanaIosWallets({
      chains: ["solana:devnet"],
      redirectUrl: "https://example.com/callback",
    });

    expect(wallets.map((wallet) => wallet.name)).toEqual(["Phantom", "Solflare", "Backpack"]);
    expect(wallets[0]).toMatchObject({
      platform: "mobile",
      source: "deep-link",
      callbackUrl: "https://example.com/callback",
      capabilities: {
        connect: true,
        disconnect: true,
        signTransaction: true,
        signAllTransactions: true,
        signAndSendTransaction: false,
      },
    });
    expect(wallets[1]?.capabilities?.signAndSendTransaction).toBe(true);
    expect(wallets[2]?.capabilities?.signAndSendTransaction).toBe(true);
  });

  it("launches iOS connect links and records pending callback state", async () => {
    mockIosNavigator();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({
      cluster: "devnet",
      redirectUrl: "https://example.com/callback",
    });
    const wallet = adaptSolanaIosWallet(phantom!, {
      cluster: "devnet",
      redirectUrl: "https://example.com/callback",
      appIdentity: { name: "Test App", uri: "https://example.com" },
    });

    void wallet.connect();

    // The encrypted deep-link module is imported on demand, so the launch is
    // no longer synchronous with `connect()`.
    await vi.waitFor(() => expect(assign).toHaveBeenCalledOnce());

    const url = new URL(assign.mock.calls[0]?.[0] as string);

    expect(url.origin).toBe("https://phantom.app");
    expect(url.pathname).toBe("/ul/v1/connect");
    expect(url.searchParams.get("cluster")).toBe("devnet");
    expect(url.searchParams.get("app_url")).toBe("https://example.com");
    const redirectLink = new URL(url.searchParams.get("redirect_link")!);
    expect(`${redirectLink.origin}${redirectLink.pathname}`).toBe("https://example.com/callback");
    expect(redirectLink.searchParams.get("vue_solana_ios_request_id")).toBeTruthy();
    expect(localStorage.getItem("vue-solana:ios-wallet:pending:phantom")).toContain("phantom");
  });

  it("never launches the wallet for a silent connect", async () => {
    mockIosNavigator();
    const assign = vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, {
      redirectUrl: "https://example.com/callback",
    });

    await expect(wallet.connect({ silent: true })).resolves.toBeUndefined();

    expect(assign).not.toHaveBeenCalled();
    expect(wallet.connected).toBe(false);
  });

  it("reflects a session stored after the adapter was created", () => {
    mockIosNavigator();
    const [phantom] = getSolanaIosWallets();
    const onChange = vi.fn();
    const wallet = adaptSolanaIosWallet(phantom!, { onChange });

    expect(wallet.connected).toBe(false);
    expect(wallet.publicKey).toBeNull();

    localStorage.setItem(
      "vue-solana:ios-wallet:session:phantom",
      JSON.stringify({
        walletId: "phantom",
        publicKey: "11111111111111111111111111111111",
        session: "session-token",
        dappEncryptionPublicKey: "dapp-public-key",
        dappEncryptionSecretKey: "dapp-secret-key",
        walletEncryptionPublicKey: "wallet-public-key",
        sharedSecret: "shared-secret",
      }),
    );

    expect(wallet.connected).toBe(true);
    expect(wallet.publicKey).toBe("11111111111111111111111111111111");
  });

  it("ignores and removes stored sessions with invalid public keys", () => {
    mockIosNavigator();
    localStorage.setItem(
      "vue-solana:ios-wallet:session:phantom",
      JSON.stringify({
        walletId: "phantom",
        publicKey: "not-a-public-key",
        session: "session-token",
        dappEncryptionPublicKey: "dapp-public-key",
        dappEncryptionSecretKey: "dapp-secret-key",
        walletEncryptionPublicKey: "wallet-public-key",
        sharedSecret: "shared-secret",
      }),
    );

    const [phantom] = getSolanaIosWallets({ chains: ["solana:devnet"] });

    expect(phantom?.accounts).toEqual([]);
    expect(localStorage.getItem("vue-solana:ios-wallet:session:phantom")).toBeNull();
  });

  it("keeps state in sessionStorage when asked", async () => {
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

    await vi.waitFor(() =>
      expect(sessionStorage.getItem("vue-solana:ios-wallet:pending:phantom")).toBeTruthy(),
    );
    expect(localStorage.getItem("vue-solana:ios-wallet:pending:phantom")).toBeNull();
  });

  it("resolves connect when the wallet response lands in another tab", async () => {
    mockIosNavigator();
    vi.spyOn(window.location, "assign").mockImplementation(() => {});
    const [phantom] = getSolanaIosWallets({ redirectUrl: "https://example.com/callback" });
    const wallet = adaptSolanaIosWallet(phantom!, {
      redirectUrl: "https://example.com/callback",
    });

    const connection = wallet.connect();

    await vi.waitFor(() =>
      expect(localStorage.getItem("vue-solana:ios-wallet:pending:phantom")).toBeTruthy(),
    );

    // The returning tab decrypted the callback and stored the session; this tab
    // only ever sees the `storage` event.
    localStorage.setItem(
      "vue-solana:ios-wallet:session:phantom",
      JSON.stringify({
        walletId: "phantom",
        publicKey: "11111111111111111111111111111111",
        session: "session-token",
        dappEncryptionPublicKey: "dapp-public-key",
        dappEncryptionSecretKey: "dapp-secret-key",
        walletEncryptionPublicKey: "wallet-public-key",
        sharedSecret: "shared-secret",
      }),
    );
    const event = new Event("storage") as StorageEvent;
    Object.defineProperty(event, "key", {
      value: "vue-solana:ios-wallet:session:phantom",
    });
    Object.defineProperty(event, "storageArea", { value: localStorage });
    window.dispatchEvent(event);

    await expect(connection).resolves.toBeUndefined();
    expect(wallet.connected).toBe(true);
  });
});
