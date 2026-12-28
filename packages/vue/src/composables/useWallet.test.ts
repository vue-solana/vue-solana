import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, shallowRef } from "vue";
import type { SolanaWallet } from "@vue-solana/core";
import { createSolanaError, type SolanaError } from "@vue-solana/core/errors";
import { createMockSolanaContext, mountWithSolana } from "../../test-utils";
import { useWallet } from "./useWallet";

const publicKey = "public-key" as SolanaWallet["publicKey"];

type WalletResult = ReturnType<typeof useWallet>;
type TestSolanaContext = ReturnType<typeof createMockSolanaContext>;

describe("useWallet", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exposes wallet state and actions", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wallet = {
      publicKey,
      connected: true,
      connecting: false,
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn().mockResolvedValue(undefined),
      signMessage: vi.fn(),
    } as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    expect(result.publicKey.value).toBe(publicKey);
    expect(result.connected.value).toBe(true);
    expect(result.connecting.value).toBe(false);
    expect(result.disconnecting.value).toBe(false);
    expect(result.loading.value).toBe(false);
    expect(result.canConnect.value).toBe(true);
    expect(result.canDisconnect.value).toBe(true);
    expect(result.canSignMessage.value).toBe(true);
    expect(result.canSignTransaction.value).toBe(false);
    expect(result.canSignAllTransactions.value).toBe(false);
    expect(result.canSignAndSendTransaction.value).toBe(false);
    expect(result.capabilities.value).toEqual({
      connect: true,
      disconnect: true,
      signMessage: true,
      signTransaction: false,
      signAllTransactions: false,
      signAndSendTransaction: false,
    });

    await result.connect();
    await result.disconnect();

    expect(wallet.connect).toHaveBeenCalledOnce();
    expect(wallet.disconnect).toHaveBeenCalledOnce();
  });

  it("refreshes computed state after a wallet mutates during disconnect", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    let connected = true;
    let currentPublicKey = publicKey;
    const wallet = {
      get publicKey() {
        return currentPublicKey;
      },
      get connected() {
        return connected;
      },
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn().mockImplementation(async () => {
        connected = false;
        currentPublicKey = null;
      }),
    } as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    expect(result.connected.value).toBe(true);

    await result.disconnect();

    expect(result.connected.value).toBe(false);
    expect(result.publicKey.value).toBeNull();
  });

  it("tracks disconnect loading state while disconnect is pending", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    let resolveDisconnect: (() => void) | undefined;
    const wallet = {
      publicKey,
      connected: true,
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveDisconnect = resolve;
          }),
      ),
    } as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    const disconnect = result.disconnect();

    expect(result.disconnecting.value).toBe(true);
    expect(result.loading.value).toBe(true);

    resolveDisconnect?.();
    await disconnect;

    expect(result.disconnecting.value).toBe(false);
    expect(result.loading.value).toBe(false);
  });

  it("sets and clears the active wallet", () => {
    const context = createMockSolanaContext();
    const wallet = {
      publicKey,
      connected: true,
      connect: vi.fn(),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const result = mountUseWallet(context);

    result.setWallet(wallet);
    expect(result.wallet.value).toBe(wallet);
    expect(result.connected.value).toBe(true);

    result.setWallet(null);
    expect(result.wallet.value).toBeNull();
    expect(result.connected.value).toBe(false);
  });

  it("delegates retryAutoConnect to the context", async () => {
    const retryAutoConnect = vi.fn().mockResolvedValue(true);
    const context = createMockSolanaContext({ retryAutoConnect });
    const result = mountUseWallet(context);

    await expect(result.retryAutoConnect()).resolves.toBe(true);
    expect(retryAutoConnect).toHaveBeenCalledOnce();
  });

  it("updates capability flags when the active wallet changes", () => {
    const context = createMockSolanaContext();
    const wallet = {
      publicKey,
      connected: true,
      connect: vi.fn(),
      disconnect: vi.fn(),
      signMessage: vi.fn(),
      signTransaction: vi.fn(),
      signAllTransactions: vi.fn(),
      signAndSendTransaction: vi.fn(),
    } as unknown as SolanaWallet;
    const result = mountUseWallet(context);

    expect(result.canSignMessage.value).toBe(false);

    result.setWallet(wallet);

    expect(result.capabilities.value).toEqual({
      connect: true,
      disconnect: true,
      signMessage: true,
      signTransaction: true,
      signAllTransactions: true,
      signAndSendTransaction: true,
    });
  });

  it("rejects connect when no wallet is configured and resolves disconnect", async () => {
    const result = mountUseWallet();

    await expect(result.connect()).rejects.toThrow("No Solana wallet is selected");
    await expect(result.disconnect()).resolves.toBeUndefined();
  });

  it("normalizes wallet connect rejections", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = { code: 4001, message: "User rejected connection" };
    const wallet = {
      publicKey: null,
      connected: false,
      connect: vi.fn().mockRejectedValue(cause),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    await expect(result.connect()).rejects.toMatchObject({
      code: "USER_REJECTED",
      cause,
    } satisfies Partial<SolanaError>);
  });

  it("normalizes WalletStandardError connect rejections", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = Object.assign(new Error("Demande refusée par l'utilisateur"), {
      name: "WalletStandardError",
      context: { __code: 4001000 },
    });
    const wallet = {
      publicKey: null,
      connected: false,
      connect: vi.fn().mockRejectedValue(cause),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    await expect(result.connect()).rejects.toMatchObject({
      code: "USER_REJECTED",
      message: "Demande refusée par l'utilisateur",
      cause,
    } satisfies Partial<SolanaError>);
  });

  it("rejects connect when the wallet resolves without connecting", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wallet = {
      publicKey: null,
      connected: false,
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    await expect(result.connect()).rejects.toMatchObject({
      code: "WALLET_NOT_CONNECTED",
    } satisfies Partial<SolanaError>);
  });

  it("ignores connect calls while a connect is pending", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    let resolveConnect: (() => void) | undefined;
    const wallet = {
      publicKey,
      connected: true,
      connect: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveConnect = resolve;
          }),
      ),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    const first = result.connect();
    const second = result.connect();

    expect(wallet.connect).toHaveBeenCalledOnce();

    resolveConnect?.();
    await first;
    await second;
  });

  it("normalizes wallet disconnect failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cause = new Error("disconnect transport failed");
    const wallet = {
      publicKey,
      connected: true,
      connect: vi.fn(),
      disconnect: vi.fn().mockRejectedValue(cause),
    } as unknown as SolanaWallet;
    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const result = mountUseWallet(context);

    await expect(result.disconnect()).rejects.toMatchObject({
      code: "WALLET_FAILURE",
      cause,
    } satisfies Partial<SolanaError>);
  });

  it("clears a stale wallet failure from the context error on a successful connect", async () => {
    const wallet = {
      publicKey,
      connected: false,
      connecting: false,
      connect: vi.fn(async () => {
        wallet.connected = true;
      }),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const walletError = createSolanaError("WALLET_FAILURE", "Failed to auto-connect Solana wallet");
    const context = createMockSolanaContext({
      wallet: shallowRef(wallet),
      error: ref(walletError),
    });
    const result = mountUseWallet(context);

    await result.connect();

    expect(context.error.value).toBeNull();
  });

  it("keeps a non-wallet context error after a successful connect", async () => {
    const wallet = {
      publicKey,
      connected: false,
      connecting: false,
      connect: vi.fn(async () => {
        wallet.connected = true;
      }),
      disconnect: vi.fn(),
    } as unknown as SolanaWallet;
    const rpcError = createSolanaError("RPC_FAILURE", "Unable to reach RPC");
    const context = createMockSolanaContext({
      wallet: shallowRef(wallet),
      error: ref(rpcError),
    });
    const result = mountUseWallet(context);

    await result.connect();

    expect(context.error.value).toBe(rpcError);
  });
});

function mountUseWallet(context?: TestSolanaContext): WalletResult {
  let result: WalletResult | undefined;

  mountWithSolana(
    defineComponent({
      setup() {
        result = useWallet();

        return () => h("div");
      },
    }),
    context,
  );

  if (!result) {
    throw new Error("useWallet did not mount.");
  }

  return result;
}
