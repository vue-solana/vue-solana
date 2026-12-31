import { describe, expect, it, vi } from "vitest";
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  assertIsTransactionWithinSizeLimit,
  compileTransaction,
  createTransactionMessage,
  generateKeyPairSigner,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  signBytes,
  type Address,
  type Blockhash,
  type SignatureBytes,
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
  const DEFAULT_BLOCKHASH = "11111111111111111111111111111111" as Blockhash;

  type TestKeyPairSigner = Awaited<ReturnType<typeof generateKeyPairSigner>>;

  function buildTransaction(
    extraSigner?: Address,
    feePayer: Address = publicKey,
    blockhash: Blockhash = DEFAULT_BLOCKHASH,
  ) {
    const message = appendTransactionMessageInstruction(
      {
        programAddress: address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"),
        accounts: extraSigner ? [{ address: extraSigner, role: AccountRole.READONLY_SIGNER }] : [],
        data: new Uint8Array([1]),
      },
      pipe(
        createTransactionMessage({ version: 0 }),
        (next) => setTransactionMessageFeePayer(feePayer, next),
        (next) =>
          setTransactionMessageLifetimeUsingBlockhash(
            { blockhash, lastValidBlockHeight: 100n },
            next,
          ),
      ),
    );
    const transaction = compileTransaction(message);
    assertIsTransactionWithinSizeLimit(transaction);
    return transaction as Transaction & TransactionWithinSizeLimit & TransactionWithLifetime;
  }

  async function signWireFor(
    keyPairSigner: TestKeyPairSigner,
    wireBytes: SolanaTransaction,
    rewriteMessageBytes?: (
      originalMessageBytes: Transaction["messageBytes"],
    ) => Transaction["messageBytes"],
  ): Promise<SolanaTransaction> {
    const decoded = getTransactionDecoder().decode(wireBytes);
    const messageBytes = rewriteMessageBytes
      ? rewriteMessageBytes(decoded.messageBytes)
      : decoded.messageBytes;
    const signature = await signBytes(keyPairSigner.keyPair.privateKey, messageBytes);
    const compiled = getCompiledTransactionMessageDecoder().decode(messageBytes);
    const signerAddresses = compiled.staticAccounts.slice(0, compiled.header.numSignerAccounts);
    const signatures: Record<string, SignatureBytes | null> = {};

    for (const signerAddress of signerAddresses) {
      signatures[signerAddress] =
        signerAddress === keyPairSigner.address
          ? signature
          : (decoded.signatures[signerAddress] ?? null);
    }

    return getTransactionEncoder().encode({
      ...decoded,
      messageBytes,
      signatures,
    });
  }

  function createSigningWallet(
    keyPairSigner: TestKeyPairSigner,
    onSign?: (
      wireBytes: SolanaTransaction,
    ) => Promise<SolanaTransaction | Uint8Array> | SolanaTransaction | Uint8Array,
  ) {
    const signTransaction = vi.fn(async (wireBytes: SolanaTransaction) =>
      onSign ? onSign(wireBytes) : signWireFor(keyPairSigner, wireBytes),
    );
    const wallet = {
      publicKey: keyPairSigner.address,
      connected: true,
      connect: vi.fn(async () => {}),
      disconnect: vi.fn(async () => {}),
      signTransaction,
    } as unknown as SolanaWallet;
    return { wallet, signTransaction };
  }

  it("is a modifying signer that returns the wallet-signed transaction with intact bytes, signature, and lifetime", async () => {
    const keyPair = await generateKeyPairSigner();
    const otherKeyPair = await generateKeyPairSigner();
    const { wallet, signTransaction } = createSigningWallet(keyPair);
    const signer = resolveWalletTransactionSigner(wallet);

    expect(signer.address).toBe(keyPair.address);
    expect("modifyAndSignTransactions" in signer).toBe(true);

    const transaction = buildTransaction(otherKeyPair.address, keyPair.address);
    const result = await signer.modifyAndSignTransactions([transaction]);

    expect(signTransaction).toHaveBeenCalledTimes(1);
    expect(signTransaction.mock.calls[0]?.[0]).toEqual(getTransactionEncoder().encode(transaction));
    expect(result).toHaveLength(1);
    expect(result[0]?.messageBytes).toEqual(transaction.messageBytes);
    expect(result[0]?.lifetimeConstraint).toEqual(transaction.lifetimeConstraint);
    expect(Object.keys(result[0]!.signatures)).toEqual([keyPair.address, otherKeyPair.address]);
    expect(result[0]?.signatures[keyPair.address]).toBeTruthy();
    expect(result[0]?.signatures[otherKeyPair.address]).toBeNull();

    // Round-trips through Kit's wire codec without losing signature slot order.
    const roundTrip = getTransactionDecoder().decode(getTransactionEncoder().encode(result[0]!));
    expect(roundTrip.signatures[keyPair.address]).toEqual(result[0]?.signatures[keyPair.address]);
    expect(roundTrip.messageBytes).toEqual(transaction.messageBytes);
  });

  function buildRawMessage(
    feePayer: Address,
    blockhash: Blockhash,
    memoData: number[],
    extraSigner?: Address,
  ): Transaction["messageBytes"] {
    return compileTransaction(
      appendTransactionMessageInstruction(
        {
          programAddress: address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"),
          accounts: extraSigner
            ? [{ address: extraSigner, role: AccountRole.READONLY_SIGNER }]
            : [],
          data: new Uint8Array(memoData),
        },
        pipe(
          createTransactionMessage({ version: 0 }),
          (next) => setTransactionMessageFeePayer(feePayer, next),
          (next) =>
            setTransactionMessageLifetimeUsingBlockhash(
              { blockhash, lastValidBlockHeight: 500n },
              next,
            ),
        ),
      ),
    ).messageBytes;
  }

  it("preserves wallet messageBytes rewrites so the signature matches the returned bytes", async () => {
    const keyPair = await generateKeyPairSigner();
    const rewrittenBlockhash = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" as Blockhash;
    const rewrittenPayer = address("Vote111111111111111111111111111111111111111");

    const { wallet } = createSigningWallet(keyPair, (wireBytes) =>
      signWireFor(keyPair, wireBytes, () =>
        buildRawMessage(rewrittenPayer, rewrittenBlockhash, [99], keyPair.address),
      ),
    );
    const signer = resolveWalletTransactionSigner(wallet);
    const original = buildTransaction(undefined, keyPair.address);

    const [signed] = await signer.modifyAndSignTransactions([original]);
    expect(signed).toBeDefined();
    expect(signed!.messageBytes).toEqual(
      buildRawMessage(rewrittenPayer, rewrittenBlockhash, [99], keyPair.address),
    );
    expect(signed!.signatures[keyPair.address]).toBeTruthy();
    // Lifetime was rewritten to a new blockhash, so lifetimeConstraint is re-derived.
    expect("blockhash" in signed!.lifetimeConstraint && signed!.lifetimeConstraint.blockhash).toBe(
      rewrittenBlockhash,
    );
    expect(getTransactionEncoder().encode(signed!).length).toBeGreaterThan(0);
  });

  it("keeps the original lifetimeConstraint when a wallet rewrite keeps the same lifetime token", async () => {
    const keyPair = await generateKeyPairSigner();
    const original = buildTransaction(undefined, keyPair.address);
    const { wallet } = createSigningWallet(keyPair, (wireBytes) =>
      signWireFor(keyPair, wireBytes, () =>
        buildRawMessage(keyPair.address, DEFAULT_BLOCKHASH, [2, 3, 4]),
      ),
    );
    const signer = resolveWalletTransactionSigner(wallet);

    const [signed] = await signer.modifyAndSignTransactions([original]);
    expect(signed).toBeDefined();
    expect(signed!.messageBytes).not.toEqual(original.messageBytes);
    expect(signed!.lifetimeConstraint).toEqual(original.lifetimeConstraint);
  });

  it("signs multiple transactions sequentially, one wallet call per transaction", async () => {
    const keyPair = await generateKeyPairSigner();
    const { wallet, signTransaction } = createSigningWallet(keyPair);
    const signer = resolveWalletTransactionSigner(wallet);
    const secondBlockhash = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" as Blockhash;
    const tx1 = buildTransaction(undefined, keyPair.address);
    const tx2 = buildTransaction(undefined, keyPair.address, secondBlockhash);

    const result = await signer.modifyAndSignTransactions([tx1, tx2]);

    expect(signTransaction).toHaveBeenCalledTimes(2);
    expect(signTransaction.mock.calls[0]?.[0]).toEqual(getTransactionEncoder().encode(tx1));
    expect(signTransaction.mock.calls[1]?.[0]).toEqual(getTransactionEncoder().encode(tx2));
    expect(result).toHaveLength(2);
    expect(result[0]?.signatures[keyPair.address]).toBeTruthy();
    expect(result[1]?.signatures[keyPair.address]).toBeTruthy();
    expect(result[0]?.signatures[keyPair.address]).not.toEqual(
      result[1]?.signatures[keyPair.address],
    );
  });

  it("returns an empty list without calling the wallet for an empty batch", async () => {
    const signTransaction = vi.fn();
    const wallet = { connected: true, publicKey, signTransaction } as unknown as SolanaWallet;
    const signer = resolveWalletTransactionSigner(wallet);

    await expect(signer.modifyAndSignTransactions([])).resolves.toEqual([]);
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
    const keyPair = await generateKeyPairSigner();
    const { wallet } = createSigningWallet(keyPair, async (bytes) => {
      wallet.connected = false;
      return signWireFor(keyPair, bytes);
    });
    const signer = resolveWalletTransactionSigner(wallet);

    await expect(
      signer.modifyAndSignTransactions([buildTransaction(undefined, keyPair.address)]),
    ).rejects.toMatchObject({
      code: "WALLET_NOT_CONNECTED",
    });
  });

  it("throws WALLET_FEATURE_UNSUPPORTED when the wallet cannot sign transactions", () => {
    const wallet = { connected: true, publicKey } as SolanaWallet;
    expect(() => resolveWalletTransactionSigner(wallet)).toThrowError(
      expect.objectContaining({ code: "WALLET_FEATURE_UNSUPPORTED" }),
    );
  });

  it("throws INVALID_INPUT when the connected account changes before signing", async () => {
    const keyPair = await generateKeyPairSigner();
    const { wallet, signTransaction } = createSigningWallet(keyPair);
    const signer = resolveWalletTransactionSigner(wallet);

    wallet.publicKey = "Vote111111111111111111111111111111111111111" as Address;

    await expect(
      signer.modifyAndSignTransactions([buildTransaction(undefined, keyPair.address)]),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(signTransaction).not.toHaveBeenCalled();
  });

  it("throws INVALID_INPUT when the wallet switches accounts while the prompt is open", async () => {
    const keyPair = await generateKeyPairSigner();
    const { wallet } = createSigningWallet(keyPair, async (bytes) => {
      const signed = await signWireFor(keyPair, bytes);
      wallet.publicKey = address("Vote111111111111111111111111111111111111111");
      return signed;
    });
    const signer = resolveWalletTransactionSigner(wallet);

    await expect(
      signer.modifyAndSignTransactions([buildTransaction(undefined, keyPair.address)]),
    ).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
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
      resolveWalletTransactionSigner(rejecting).modifyAndSignTransactions([buildTransaction()]),
    ).rejects.toMatchObject({ code: "USER_REJECTED" });

    const failing = {
      connected: true,
      publicKey,
      signTransaction: vi.fn(async () => {
        throw new Error("wallet exploded");
      }),
    } as unknown as SolanaWallet;
    await expect(
      resolveWalletTransactionSigner(failing).modifyAndSignTransactions([buildTransaction()]),
    ).rejects.toMatchObject({ code: "WALLET_FAILURE" });
  });

  it("throws WALLET_FAILURE when the wallet output has no signature or an all-zero signature for the account", async () => {
    const keyPair = await generateKeyPairSigner();
    const unsigned = createSigningWallet(keyPair, async (bytes) => bytes);
    await expect(
      resolveWalletTransactionSigner(unsigned.wallet).modifyAndSignTransactions([
        buildTransaction(undefined, keyPair.address),
      ]),
    ).rejects.toMatchObject({ code: "WALLET_FAILURE" });

    const zeroSignature = createSigningWallet(keyPair, (bytes) => {
      const decoded = getTransactionDecoder().decode(bytes);
      return getTransactionEncoder().encode({
        ...decoded,
        signatures: {
          ...decoded.signatures,
          [keyPair.address]: new Uint8Array(64) as SignatureBytes,
        },
      });
    });
    await expect(
      resolveWalletTransactionSigner(zeroSignature.wallet).modifyAndSignTransactions([
        buildTransaction(undefined, keyPair.address),
      ]),
    ).rejects.toMatchObject({ code: "WALLET_FAILURE" });
  });

  it("throws WALLET_FAILURE when the wallet returns malformed wire bytes", async () => {
    const wallet = {
      connected: true,
      publicKey,
      signTransaction: vi.fn(async () => new Uint8Array([1, 2, 3, 4])),
    } as unknown as SolanaWallet;

    await expect(
      resolveWalletTransactionSigner(wallet).modifyAndSignTransactions([buildTransaction()]),
    ).rejects.toMatchObject({ code: "WALLET_FAILURE" });
  });

  it("throws INVALID_SIGNATURE when the wallet signature does not verify over the final message bytes", async () => {
    const keyPair = await generateKeyPairSigner();
    const { wallet } = createSigningWallet(keyPair, (bytes) => {
      const decoded = getTransactionDecoder().decode(bytes);
      return getTransactionEncoder().encode({
        ...decoded,
        signatures: {
          ...decoded.signatures,
          [keyPair.address]: new Uint8Array(64).fill(7) as SignatureBytes,
        },
      });
    });

    await expect(
      resolveWalletTransactionSigner(wallet).modifyAndSignTransactions([
        buildTransaction(undefined, keyPair.address),
      ]),
    ).rejects.toMatchObject({ code: "INVALID_SIGNATURE" });
  });

  it("honours a pre-aborted signal without prompting the wallet", async () => {
    const signTransaction = vi.fn();
    const wallet = { connected: true, publicKey, signTransaction } as unknown as SolanaWallet;
    const controller = new AbortController();
    controller.abort();

    await expect(
      resolveWalletTransactionSigner(wallet).modifyAndSignTransactions([buildTransaction()], {
        abortSignal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(signTransaction).not.toHaveBeenCalled();
  });

  it("rejects with AbortError when aborted mid-prompt, even if the wallet later resolves or rejects", async () => {
    const keyPair = await generateKeyPairSigner();
    let resolvePrompt!: (bytes: SolanaTransaction) => void;
    let rejectPrompt!: (cause: unknown) => void;
    let call = 0;
    const { wallet } = createSigningWallet(
      keyPair,
      (bytes) =>
        new Promise<SolanaTransaction>((resolve, reject) => {
          call += 1;
          if (call === 1) {
            resolvePrompt = (signed) => resolve(signed);
            void bytes;
          } else {
            rejectPrompt = reject;
          }
        }),
    );
    const signer = resolveWalletTransactionSigner(wallet);

    // Late resolution after abort.
    const firstController = new AbortController();
    const firstPromise = signer.modifyAndSignTransactions(
      [buildTransaction(undefined, keyPair.address)],
      { abortSignal: firstController.signal },
    );
    await vi.waitFor(() => expect(call).toBe(1));
    firstController.abort();
    resolvePrompt(
      await signWireFor(
        keyPair,
        getTransactionEncoder().encode(buildTransaction(undefined, keyPair.address)),
      ),
    );
    await expect(firstPromise).rejects.toMatchObject({ name: "AbortError" });

    // Late rejection with a user-rejection error after abort: abort wins.
    const secondController = new AbortController();
    const secondPromise = signer.modifyAndSignTransactions(
      [buildTransaction(undefined, keyPair.address)],
      { abortSignal: secondController.signal },
    );
    await vi.waitFor(() => expect(call).toBe(2));
    secondController.abort();
    rejectPrompt(new Error("User rejected the request"));
    await expect(secondPromise).rejects.toMatchObject({ name: "AbortError" });
  });
});
