import { describe, expect, it, vi } from "vitest";
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  assertIsTransactionWithinSizeLimit,
  compileTransaction,
  createTransactionMessage,
  getTransactionDecoder,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Blockhash,
  type Transaction,
  type TransactionWithinSizeLimit,
  type TransactionWithLifetime,
} from "./kit";
import type { SolanaTransaction, SolanaWallet } from "./types";
import {
  assertWalletCanSign,
  assertWalletCanSignAndSendTransactions,
  assertWalletCanSignIn,
  assertWalletCanSignMessage,
  assertWalletCanSignTransactions,
  assertWalletConnected,
  createNoWalletSelectedError,
  isWalletConnected,
  resolveWalletTransactionSigner,
  SolanaWalletError,
} from "./wallet";

const publicKey = "11111111111111111111111111111111" as Address;

describe("wallet helpers", () => {
  it("detects connected wallets", () => {
    expect(isWalletConnected(null)).toBe(false);
    expect(isWalletConnected({ connected: false, publicKey })).toBe(false);
    expect(isWalletConnected({ connected: true, publicKey: null })).toBe(false);
    expect(isWalletConnected({ connected: true, publicKey })).toBe(true);
  });

  it("throws when a wallet is not connected", () => {
    expect(() => assertWalletConnected(null)).toThrow("Solana wallet is not connected");
    expect(() => assertWalletConnected({ connected: false, publicKey } as SolanaWallet)).toThrow(
      "Solana wallet is not connected",
    );

    try {
      assertWalletConnected(null);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_NOT_CONNECTED");
    }
  });

  it("throws when a connected wallet cannot sign transactions", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;

    expect(() => assertWalletCanSign(wallet)).toThrow(
      "Solana wallet does not support signTransaction",
    );

    try {
      assertWalletCanSign(wallet);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_FEATURE_UNSUPPORTED");
      expect((error as SolanaWalletError).feature).toBe("signTransaction");
    }
  });

  it("accepts a connected wallet that can sign transactions", () => {
    const wallet = {
      connected: true,
      publicKey,
      signTransaction: async (transaction) => transaction,
    } as SolanaWallet;

    expect(() => assertWalletCanSign(wallet)).not.toThrow();
  });

  it("throws when a connected wallet cannot sign messages", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;

    expect(() => assertWalletCanSignMessage(wallet)).toThrow(
      "Solana wallet does not support signMessage",
    );

    try {
      assertWalletCanSignMessage(wallet);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_FEATURE_UNSUPPORTED");
      expect((error as SolanaWalletError).feature).toBe("signMessage");
    }
  });

  it("throws a connection error before checking message signing support", () => {
    const wallet = {
      connected: false,
      publicKey,
      connect: async () => {},
      disconnect: async () => {},
      signMessage: async (message) => ({ signedMessage: message, signature: new Uint8Array() }),
    } as SolanaWallet;

    expect(() => assertWalletCanSignMessage(wallet)).toThrow("Solana wallet is not connected");

    try {
      assertWalletCanSignMessage(wallet);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_NOT_CONNECTED");
    }
  });

  it("accepts a connected wallet that can sign messages", () => {
    const wallet = {
      connected: true,
      publicKey,
      signMessage: async (message) => ({ signedMessage: message, signature: new Uint8Array() }),
    } as SolanaWallet;

    expect(() => assertWalletCanSignMessage(wallet)).not.toThrow();
  });

  it("throws when a connected wallet cannot sign in", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;

    expect(() => assertWalletCanSignIn(wallet)).toThrow(
      "Solana wallet does not support signIn (Sign In With Solana)",
    );

    try {
      assertWalletCanSignIn(wallet);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_FEATURE_UNSUPPORTED");
      expect((error as SolanaWalletError).feature).toBe("signIn");
    }
  });

  it("accepts a connected wallet that can sign in", () => {
    const wallet = {
      connected: true,
      publicKey,
      signIn: async () => ({
        account: { address: publicKey, publicKey: new Uint8Array(), chains: ["solana:devnet"] },
        signedMessage: new Uint8Array(),
        signature: new Uint8Array(),
        signatureType: "ed25519",
      }),
    } as SolanaWallet;

    expect(() => assertWalletCanSignIn(wallet)).not.toThrow();
  });

  it("throws when a connected wallet cannot sign batches of transactions", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;

    expect(() => assertWalletCanSignTransactions(wallet)).toThrow(
      "Solana wallet does not support signTransactions",
    );

    try {
      assertWalletCanSignTransactions(wallet);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_FEATURE_UNSUPPORTED");
      expect((error as SolanaWalletError).feature).toBe("signTransactions");
    }
  });

  it("accepts a connected wallet that exposes a batch signTransactions method", () => {
    const wallet = {
      connected: true,
      publicKey,
      signTransactions: async (transactions) => transactions,
    } as SolanaWallet;

    expect(() => assertWalletCanSignTransactions(wallet)).not.toThrow();
  });

  it("accepts a connected wallet that only exposes signAllTransactions", () => {
    const wallet = {
      connected: true,
      publicKey,
      signAllTransactions: async (transactions) => transactions,
    } as SolanaWallet;

    expect(() => assertWalletCanSignTransactions(wallet)).not.toThrow();
  });

  it("throws when a connected wallet cannot sign and send batches of transactions", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;

    expect(() => assertWalletCanSignAndSendTransactions(wallet)).toThrow(
      "Solana wallet does not support signAndSendTransactions",
    );

    try {
      assertWalletCanSignAndSendTransactions(wallet);
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaWalletError);
      expect((error as SolanaWalletError).code).toBe("WALLET_FEATURE_UNSUPPORTED");
      expect((error as SolanaWalletError).feature).toBe("signAndSendTransactions");
    }
  });

  it("accepts a connected wallet that exposes a batch signAndSendTransactions method", () => {
    const wallet = {
      connected: true,
      publicKey,
      connect: async () => {},
      disconnect: async () => {},
      signAndSendTransactions: async () => [],
    } as SolanaWallet;

    expect(() => assertWalletCanSignAndSendTransactions(wallet)).not.toThrow();
  });

  it("accepts a connected wallet that only exposes signAndSendTransaction", () => {
    const wallet = {
      connected: true,
      publicKey,
      connect: async () => {},
      disconnect: async () => {},
      signAndSendTransaction: async () => ({ signature: "" }),
    } as SolanaWallet;

    expect(() => assertWalletCanSignAndSendTransactions(wallet)).not.toThrow();
  });

  it("creates no-wallet-selected errors with a stable code", () => {
    const cause = new Error("missing selection");
    const error = createNoWalletSelectedError(cause);

    expect(error).toBeInstanceOf(SolanaWalletError);
    expect(error.code).toBe("NO_WALLET_SELECTED");
    expect(error.cause).toBe(cause);
  });
});

describe("resolveWalletTransactionSigner", () => {
  function buildTransaction(extraSigner?: Address) {
    const message = appendTransactionMessageInstruction(
      {
        programAddress: address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"),
        accounts: extraSigner ? [{ address: extraSigner, role: AccountRole.READONLY_SIGNER }] : [],
        data: new Uint8Array([1]),
      },
      pipe(
        createTransactionMessage({ version: 0 }),
        (next) => setTransactionMessageFeePayer(address(publicKey), next),
        (next) =>
          setTransactionMessageLifetimeUsingBlockhash(
            {
              blockhash: "11111111111111111111111111111111" as Blockhash,
              lastValidBlockHeight: 100n,
            },
            next,
          ),
      ),
    );
    const transaction = compileTransaction(message);
    assertIsTransactionWithinSizeLimit(transaction);
    return transaction as Transaction & TransactionWithinSizeLimit & TransactionWithLifetime;
  }

  function signForWallet(
    wireBytes: Uint8Array,
    signerAddress: string,
    fill = 7,
  ): SolanaTransaction {
    const decoded = getTransactionDecoder().decode(wireBytes);
    return getTransactionEncoder().encode({
      ...decoded,
      signatures: {
        ...decoded.signatures,
        [signerAddress]: new Uint8Array(64).fill(fill),
      },
    });
  }

  it("exposes the wallet address and delegates wire bytes to signTransaction", async () => {
    const otherSigner = address("Vote111111111111111111111111111111111111111");
    const signatureBytes = new Uint8Array(64).fill(7);
    const signTransaction = vi.fn(async (wireBytes: Uint8Array) => {
      const decoded = getTransactionDecoder().decode(wireBytes);
      // The wallet signs for both required signer accounts; our signer must
      // return only its own account's signature dictionary.
      return getTransactionEncoder().encode({
        ...decoded,
        signatures: {
          ...decoded.signatures,
          [publicKey]: signatureBytes,
          [otherSigner]: new Uint8Array(64).fill(9),
        },
      });
    });
    const wallet = { connected: true, publicKey, signTransaction } as unknown as SolanaWallet;

    const signer = resolveWalletTransactionSigner(wallet);
    expect(signer.address).toBe(publicKey);

    const transaction = buildTransaction(otherSigner);
    const result = await signer.signTransactions([transaction]);

    expect(signTransaction).toHaveBeenCalledTimes(1);
    expect(signTransaction.mock.calls[0]?.[0]).toEqual(getTransactionEncoder().encode(transaction));
    expect(result).toHaveLength(1);
    expect(Object.keys(result[0]!)).toEqual([publicKey]);
    expect(result[0]?.[publicKey]).toEqual(signatureBytes);
  });

  it("returns an empty list without calling the wallet for an empty batch", async () => {
    const signTransaction = vi.fn();
    const wallet = { connected: true, publicKey, signTransaction } as unknown as SolanaWallet;
    const signer = resolveWalletTransactionSigner(wallet);

    await expect(signer.signTransactions([])).resolves.toEqual([]);
    expect(signTransaction).not.toHaveBeenCalled();
  });

  it("throws WALLET_NOT_CONNECTED when the wallet is disconnected or has no account", () => {
    for (const wallet of [
      { connected: false, publicKey } as SolanaWallet,
      { connected: true, publicKey: null } as unknown as SolanaWallet,
      null as unknown as SolanaWallet,
    ]) {
      expect(() => resolveWalletTransactionSigner(wallet)).toThrowError(
        expect.objectContaining({ code: "WALLET_NOT_CONNECTED" }),
      );
    }
  });

  it("rejects in-flight signing with WALLET_NOT_CONNECTED if the wallet disconnects", async () => {
    const signTransaction = vi.fn(async (bytes: Uint8Array) => {
      wallet.connected = false;
      return bytes;
    });
    const wallet = {
      connected: true,
      publicKey,
      signTransaction,
    } as unknown as SolanaWallet & { connected: boolean };
    const signer = resolveWalletTransactionSigner(wallet);

    await expect(signer.signTransactions([buildTransaction()])).rejects.toMatchObject({
      code: "WALLET_NOT_CONNECTED",
    });
  });

  it("throws WALLET_FEATURE_UNSUPPORTED when the wallet cannot sign transactions", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;
    expect(() => resolveWalletTransactionSigner(wallet)).toThrowError(
      expect.objectContaining({ code: "WALLET_FEATURE_UNSUPPORTED" }),
    );
  });

  it("throws INVALID_INPUT when the connected account changes after creation", async () => {
    const wallet = {
      connected: true,
      publicKey,
      signTransaction: vi.fn(async (bytes: Uint8Array) => signForWallet(bytes, publicKey)),
    } as unknown as SolanaWallet;
    const signer = resolveWalletTransactionSigner(wallet);

    wallet.publicKey = "Vote111111111111111111111111111111111111111" as Address;

    await expect(signer.signTransactions([buildTransaction()])).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(wallet.signTransaction).not.toHaveBeenCalled();
  });

  it("normalizes rejections to USER_REJECTED and other wallet errors to WALLET_FAILURE", async () => {
    const rejecting = {
      connected: true,
      publicKey,
      signTransaction: vi.fn(async () => {
        throw new Error("User rejected the request");
      }),
    } as unknown as SolanaWallet;
    await expect(
      resolveWalletTransactionSigner(rejecting).signTransactions([buildTransaction()]),
    ).rejects.toMatchObject({ code: "USER_REJECTED" });

    const failing = {
      connected: true,
      publicKey,
      signTransaction: vi.fn(async () => {
        throw new Error("wallet exploded");
      }),
    } as unknown as SolanaWallet;
    await expect(
      resolveWalletTransactionSigner(failing).signTransactions([buildTransaction()]),
    ).rejects.toMatchObject({ code: "WALLET_FAILURE" });
  });

  it("throws WALLET_FAILURE when the wallet output has no signature for the account", async () => {
    const wallet = {
      connected: true,
      publicKey,
      signTransaction: vi.fn(async (bytes: Uint8Array) => bytes),
    } as unknown as SolanaWallet;

    await expect(
      resolveWalletTransactionSigner(wallet).signTransactions([buildTransaction()]),
    ).rejects.toMatchObject({ code: "WALLET_FAILURE" });
  });

  it("honours a pre-aborted signal without prompting the wallet", async () => {
    const signTransaction = vi.fn();
    const wallet = { connected: true, publicKey, signTransaction } as unknown as SolanaWallet;
    const controller = new AbortController();
    controller.abort();

    await expect(
      resolveWalletTransactionSigner(wallet).signTransactions([buildTransaction()], {
        abortSignal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(signTransaction).not.toHaveBeenCalled();
  });
});
