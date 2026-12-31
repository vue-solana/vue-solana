import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, shallowRef } from "vue";
import type { SolanaTransaction, SolanaWallet } from "@vue-solana/core/types";
import {
  AccountRole,
  addSignersToTransactionMessage,
  address,
  appendTransactionMessageInstruction,
  assertIsTransactionWithinSizeLimit,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  generateKeyPairSigner,
  getAddressEncoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  signBytes,
  verifySignature,
  type Address,
  type Blockhash,
  type ReadonlyUint8Array,
  type SignatureBytes,
  type TransactionMessage,
  type TransactionMessageWithFeePayer,
  type TransactionModifyingSigner,
  type TransactionPartialSigner,
  type TransactionSigner,
} from "@vue-solana/core/kit";
import { createMockSolanaContext, mountWithSolana } from "../../test-utils";
import { useSignTransactionMessageWithSigners } from "./useSignTransactionMessageWithSigners";
import { useWalletAccountTransactionSigner } from "./useWalletAccountTransactionSigner";

// Real Ed25519 keypair for the mock wallet so core's client-side signature
// verification (`assertWalletSignature`) runs against genuine signatures.
const WALLET_ADDRESS = address("2V3BBaV8CMWTTnuWdXTzFahia17RxD6Mbywh9XZzEfWr");
const WALLET_PRIVATE_KEY_PKCS8_HEX =
  "302e020100300506032b657004220420be69d7637492b0b0c3d0442c44682300c2e352219f64a5899ba91657462a0a3c";
const BLOCKHASH = "11111111111111111111111111111111" as Blockhash;
const SECOND_BLOCKHASH = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" as Blockhash;
const MEMO_PROGRAM = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

type HookReturn = ReturnType<typeof useSignTransactionMessageWithSigners>;

let walletPrivateKeyPromise: Promise<CryptoKey> | undefined;

function getWalletPrivateKey(): Promise<CryptoKey> {
  walletPrivateKeyPromise ??= (() => {
    const hex = WALLET_PRIVATE_KEY_PKCS8_HEX;
    const bytes = new Uint8Array(hex.length / 2);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    }
    return crypto.subtle.importKey("pkcs8", bytes as unknown as BufferSource, "Ed25519", false, [
      "sign",
    ]);
  })();
  return walletPrivateKeyPromise;
}

async function verifyAddressSignature(
  signerAddress: Address,
  signature: SignatureBytes | null | undefined,
  messageBytes: ReadonlyUint8Array,
): Promise<boolean> {
  if (!signature) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    getAddressEncoder().encode(signerAddress) as unknown as BufferSource,
    "Ed25519",
    true,
    ["verify"],
  );
  return verifySignature(key, signature, messageBytes);
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (cause?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (cause?: unknown) => void;
  const promise = new Promise<T>((next, fail) => {
    resolve = next;
    reject = fail;
  });
  return { promise, resolve, reject };
}

async function signWireBytes(
  wireBytes: ReadonlyUint8Array,
  signerAddress: Address = WALLET_ADDRESS,
  privateKey?: CryptoKey,
): Promise<SolanaTransaction> {
  const decoded = getTransactionDecoder().decode(wireBytes);
  const key = privateKey ?? (await getWalletPrivateKey());
  const signature = await signBytes(key, decoded.messageBytes);
  const compiled = getCompiledTransactionMessageDecoder().decode(decoded.messageBytes);
  const requiredAddresses = compiled.staticAccounts.slice(0, compiled.header.numSignerAccounts);
  const signatures: Record<string, SignatureBytes | null> = {};

  for (const requiredAddress of requiredAddresses) {
    signatures[requiredAddress] =
      requiredAddress === signerAddress ? signature : (decoded.signatures[requiredAddress] ?? null);
  }

  return getTransactionEncoder().encode({ ...decoded, signatures });
}

function createWallet(overrides: Partial<SolanaWallet> = {}): SolanaWallet {
  const publicKey = overrides.publicKey === undefined ? WALLET_ADDRESS : overrides.publicKey;
  return {
    publicKey,
    connected: true,
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
    signAndSendTransaction: vi.fn(async () => ({ signature: "should-not-be-called" })),
    signTransaction: vi.fn(async (bytes: SolanaTransaction) =>
      signWireBytes(bytes, publicKey ?? WALLET_ADDRESS),
    ),
    ...overrides,
  } as SolanaWallet;
}

function createMessage(
  options: {
    extraSigner?: AddressLike;
  } = {},
): TransactionMessage & TransactionMessageWithFeePayer {
  const accounts = options.extraSigner
    ? [{ address: options.extraSigner, role: AccountRole.READONLY_SIGNER }]
    : [];

  return pipe(
    createTransactionMessage({ version: 0 }),
    (message) => setTransactionMessageFeePayer(WALLET_ADDRESS, message),
    (message) =>
      setTransactionMessageLifetimeUsingBlockhash(
        { blockhash: BLOCKHASH, lastValidBlockHeight: 100n },
        message,
      ),
    (message) =>
      appendTransactionMessageInstruction(
        {
          programAddress: MEMO_PROGRAM,
          accounts,
          data: new Uint8Array([1, 2, 3]),
        },
        message,
      ),
  );
}

type AddressLike = ReturnType<typeof address>;

function mountHook(options: {
  wallet?: SolanaWallet | null;
  payer?: TransactionSigner;
  identity?: TransactionSigner;
  sendTransaction?: ReturnType<typeof vi.fn>;
}): HookReturn & { wrapper: ReturnType<typeof mountWithSolana> } {
  const walletRef = shallowRef<SolanaWallet | null>(
    options.wallet === undefined ? createWallet() : options.wallet,
  );
  const sendTransaction = options.sendTransaction ?? vi.fn();
  const context = createMockSolanaContext({
    wallet: walletRef,
    client: {
      rpc: { sendTransaction },
      ...(options.payer ? { payer: options.payer } : {}),
      ...(options.identity ? { identity: options.identity } : {}),
    } as never,
  });

  let hook!: HookReturn;
  const wrapper = mountWithSolana(
    defineComponent({
      setup() {
        hook = useSignTransactionMessageWithSigners();
        return () => h("div");
      },
    }),
    context,
  );

  return Object.assign(hook, { wrapper });
}

describe("useSignTransactionMessageWithSigners", () => {
  it("signs a message with a wallet-account signer attached to an account meta", async () => {
    const wallet = createWallet();
    const sendTransaction = vi.fn();
    let walletAccountSigner!: TransactionSigner;
    let hook!: HookReturn;
    const context = createMockSolanaContext({
      wallet: shallowRef(wallet),
      client: { rpc: { sendTransaction } } as never,
    });

    const wrapper = mountWithSolana(
      defineComponent({
        setup() {
          walletAccountSigner = useWalletAccountTransactionSigner(
            wallet.publicKey!,
            "solana:devnet",
          );
          hook = useSignTransactionMessageWithSigners();
          return () => h("div");
        },
      }),
      context,
    );

    const messageWithSigner = addSignersToTransactionMessage(
      [walletAccountSigner],
      createMessage(),
    );

    const transaction = await hook.sign(messageWithSigner);

    expect(wallet.signTransaction).toHaveBeenCalledTimes(1);
    expect(transaction.signatures[WALLET_ADDRESS]).toBeTruthy();
    expect(hook.signedTransaction.value).toBe(transaction);
    expect(hook.status.value).toBe("signed");
    expect(hook.error.value).toBeNull();
    expect(sendTransaction).not.toHaveBeenCalled();
    expect(wallet.signAndSendTransaction).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("combines extraSigners and client.payer so multiple signatures are present", async () => {
    const coSigner = await generateKeyPairSigner();
    const payerSigner = await generateKeyPairSigner();
    const wallet = createWallet();
    const sendTransaction = vi.fn();

    const message = pipe(createMessage({ extraSigner: coSigner.address }), (next) =>
      setTransactionMessageFeePayer(payerSigner.address, next),
    );

    const result = mountHook({ wallet, payer: payerSigner, sendTransaction });
    const signed = await result.sign(message, [coSigner]);

    expect(Object.keys(signed.signatures)).toEqual(
      expect.arrayContaining([coSigner.address, payerSigner.address]),
    );
    expect(signed.signatures[coSigner.address]).toBeTruthy();
    expect(signed.signatures[payerSigner.address]).toBeTruthy();
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    expect(sendTransaction).not.toHaveBeenCalled();
    result.wrapper.unmount();
  });

  it("accepts createNoopSigner() as a placeholder for an external co-signer", async () => {
    const wallet = createWallet();
    const externalAddress = address("Vote111111111111111111111111111111111111111");
    const noopSigner = createNoopSigner(externalAddress);
    const result = mountHook({ wallet });

    const signed = await result.sign(createMessage({ extraSigner: externalAddress }), [noopSigner]);

    expect(signed.signatures[WALLET_ADDRESS]).toBeTruthy();
    expect(signed.signatures[externalAddress]).toBeNull();
    // The partially signed transaction can still be serialized for a co-signer.
    expect(getTransactionEncoder().encode(signed).length).toBeGreaterThan(0);
    expect(result.status.value).toBe("signed");
    result.wrapper.unmount();
  });

  it("never submits through client.rpc.sendTransaction or wallet.signAndSendTransaction", async () => {
    const wallet = createWallet();
    const sendTransaction = vi.fn();
    const result = mountHook({ wallet, sendTransaction });

    await result.sign(createMessage());

    expect(sendTransaction).not.toHaveBeenCalled();
    expect(wallet.signAndSendTransaction).not.toHaveBeenCalled();
    expect(wallet.signTransaction).toHaveBeenCalledTimes(1);
    result.wrapper.unmount();
  });

  it("rejects malformed messages with INVALID_INPUT", async () => {
    const result = mountHook({});

    await expect(result.sign(null as unknown as TransactionMessage)).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(result.status.value).toBe("error");
    expect(result.error.value?.code).toBe("INVALID_INPUT");
    result.wrapper.unmount();
  });

  it("rejects with INVALID_INPUT when an account meta has no covering signer", async () => {
    const wallet = createWallet();
    const missingSigner = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
    const result = mountHook({ wallet });

    await expect(result.sign(createMessage({ extraSigner: missingSigner }))).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(result.error.value?.code).toBe("INVALID_INPUT");
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    result.wrapper.unmount();
  });

  it("rejects with NO_WALLET_SELECTED when signing needs a wallet and none is selected", async () => {
    const result = mountHook({ wallet: null });

    await expect(result.sign(createMessage())).rejects.toMatchObject({
      code: "NO_WALLET_SELECTED",
    });
    result.wrapper.unmount();
  });

  it("rejects with WALLET_NOT_CONNECTED for a disconnected wallet", async () => {
    const wallet = createWallet({ connected: false });
    const result = mountHook({ wallet });

    await expect(result.sign(createMessage())).rejects.toMatchObject({
      code: "WALLET_NOT_CONNECTED",
    });
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    result.wrapper.unmount();
  });

  it("rejects with WALLET_FEATURE_UNSUPPORTED when the wallet cannot sign transactions", async () => {
    const wallet = createWallet({ signTransaction: undefined });
    const result = mountHook({ wallet });

    await expect(result.sign(createMessage())).rejects.toMatchObject({
      code: "WALLET_FEATURE_UNSUPPORTED",
    });
    result.wrapper.unmount();
  });

  it("rejects with INVALID_INPUT when a signer built for another account signs for it", async () => {
    const otherAddress = address("11111111111111111111111111111112");
    const wallet = createWallet();
    let otherAccountSigner!: TransactionSigner;

    const context = createMockSolanaContext({ wallet: shallowRef(wallet) });
    const setupWrapper = mountWithSolana(
      defineComponent({
        setup() {
          otherAccountSigner = useWalletAccountTransactionSigner(otherAddress, "solana:devnet");
          return () => h("div");
        },
      }),
      context,
    );

    const message = createMessage({ extraSigner: otherAddress });
    const result = mountHook({ wallet });

    await expect(result.sign(message, [otherAccountSigner])).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    setupWrapper.unmount();
    result.wrapper.unmount();
  });

  it("normalizes wallet rejections and wraps other wallet failures in WALLET_FAILURE", async () => {
    const rejected = createWallet({
      signTransaction: vi.fn(async () => {
        throw new Error("User rejected the request");
      }),
    });
    const rejectingResult = mountHook({ wallet: rejected });
    await expect(rejectingResult.sign(createMessage())).rejects.toMatchObject({
      code: "USER_REJECTED",
    });
    rejectingResult.wrapper.unmount();

    const failing = createWallet({
      signTransaction: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    const failingResult = mountHook({ wallet: failing });
    await expect(failingResult.sign(createMessage())).rejects.toMatchObject({
      code: "WALLET_FAILURE",
    });
    expect(failingResult.error.value?.code).toBe("WALLET_FAILURE");
    failingResult.wrapper.unmount();
  });

  it("aborts a superseded sign() call, rejects it with AbortError, and keeps only the newest result", async () => {
    const wireBytes = getTransactionEncoder().encode(compileTransaction(createMessage()));
    const firstDeferred = createDeferred<SolanaTransaction>();
    const secondDeferred = createDeferred<SolanaTransaction>();
    const wallet = createWallet({
      signTransaction: vi
        .fn()
        .mockImplementationOnce(() => firstDeferred.promise)
        .mockImplementationOnce(() => secondDeferred.promise),
    });
    const result = mountHook({ wallet });

    const firstOutcome = result.sign(createMessage()).then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    );
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(1));

    const second = result.sign(createMessage());
    expect(result.status.value).toBe("signing");
    expect(result.loading.value).toBe(true);
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(2));

    secondDeferred.resolve(await signWireBytes(wireBytes, WALLET_ADDRESS));
    const secondTransaction = await second;
    expect(result.signedTransaction.value).toBe(secondTransaction);
    expect(result.status.value).toBe("signed");
    expect(result.loading.value).toBe(false);

    // Settling the superseded wallet prompt must reject with AbortError, not
    // resolve late and not overwrite newer state.
    firstDeferred.resolve(await signWireBytes(wireBytes, WALLET_ADDRESS));
    const firstResult = await firstOutcome;
    expect(firstResult.ok).toBe(false);
    if (!firstResult.ok) {
      expect(firstResult.error).toMatchObject({ name: "AbortError" });
      expect((firstResult.error as { code?: unknown }).code).toBeUndefined();
    }

    expect(result.signedTransaction.value).toBe(secondTransaction);
    expect(result.status.value).toBe("signed");
    expect(result.error.value).toBeNull();
    result.wrapper.unmount();
  });

  it("cleans up state on reset and does not write state after unmount, rejecting pending calls with AbortError", async () => {
    const firstDeferred = createDeferred<SolanaTransaction>();
    const secondDeferred = createDeferred<SolanaTransaction>();
    const wireBytes = getTransactionEncoder().encode(compileTransaction(createMessage()));
    const wallet = createWallet({
      signTransaction: vi
        .fn()
        .mockImplementationOnce(() => firstDeferred.promise)
        .mockImplementationOnce(() => secondDeferred.promise),
    });
    const result = mountHook({ wallet });

    const pendingOutcome = result.sign(createMessage()).then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error }),
    );
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(1));
    expect(result.status.value).toBe("signing");
    result.reset();
    expect(result.status.value).toBe("idle");
    expect(result.error.value).toBeNull();
    expect(result.signedTransaction.value).toBeNull();

    firstDeferred.resolve(await signWireBytes(wireBytes, WALLET_ADDRESS));
    const firstSettled = await pendingOutcome;
    expect(firstSettled.ok).toBe(false);
    if (!firstSettled.ok) {
      expect(firstSettled.error).toMatchObject({ name: "AbortError" });
    }
    expect(result.signedTransaction.value).toBeNull();
    expect(result.status.value).toBe("idle");
    expect(result.error.value).toBeNull();

    const secondOutcome = result.sign(createMessage()).then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error }),
    );
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(2));
    expect(result.status.value).toBe("signing");

    result.wrapper.unmount();
    secondDeferred.resolve(await signWireBytes(wireBytes, WALLET_ADDRESS));
    const secondSettled = await secondOutcome;
    expect(secondSettled.ok).toBe(false);
    if (!secondSettled.ok) {
      expect(secondSettled.error).toMatchObject({ name: "AbortError" });
    }

    // Same status contract as useExecution after unmount: refs that unmount
    // leaves alone stay put, error is never set, and signedTransaction is cleared.
    expect(result.status.value).toBe("signing");
    expect(result.error.value).toBeNull();
    expect(result.signedTransaction.value).toBeNull();
  });

  it("reset() clears a completed signedTransaction", async () => {
    const result = mountHook({});
    await result.sign(createMessage());
    expect(result.signedTransaction.value).not.toBeNull();

    result.reset();
    expect(result.signedTransaction.value).toBeNull();
    expect(result.status.value).toBe("idle");
    expect(result.error.value).toBeNull();
    result.wrapper.unmount();
  });

  it("signs with extraSigners alone when no wallet is selected", async () => {
    const coSigner = await generateKeyPairSigner();
    const result = mountHook({ wallet: null });

    const message = pipe(createMessage({ extraSigner: coSigner.address }), (next) =>
      setTransactionMessageFeePayer(coSigner.address, next),
    );
    const signed = await result.sign(message, [coSigner]);

    expect(signed.signatures[coSigner.address]).toBeTruthy();
    expect(signed.signatures[WALLET_ADDRESS]).toBeUndefined();
    expect(result.status.value).toBe("signed");
    result.wrapper.unmount();
  });

  it("uses client.payer as fee-payer fallback when the message has no fee payer, and merges client.identity", async () => {
    const payerSigner = await generateKeyPairSigner();
    const identitySigner = await generateKeyPairSigner();
    // Build a message without a fee payer (only possible via cast since the type requires one).
    const base = createMessage({ extraSigner: identitySigner.address });
    const withoutFeePayer = { ...base, feePayer: undefined } as unknown as TransactionMessage;

    const result = mountHook({ wallet: null, payer: payerSigner, identity: identitySigner });
    const signed = await result.sign(withoutFeePayer, []);

    expect(signed.signatures[payerSigner.address]).toBeTruthy();
    expect(signed.signatures[identitySigner.address]).toBeTruthy();
    result.wrapper.unmount();
  });

  it("uses client.identity when client.payer is absent", async () => {
    const identitySigner = await generateKeyPairSigner();
    const result = mountHook({ wallet: null, identity: identitySigner });

    const message = pipe(createMessage(), (next) =>
      setTransactionMessageFeePayer(identitySigner.address, next),
    );
    const signed = await result.sign(message);

    expect(signed.signatures[identitySigner.address]).toBeTruthy();
    expect(result.status.value).toBe("signed");
    result.wrapper.unmount();
  });

  it("keeps a pre-attached fee-payer signer instead of replacing it with client.payer", async () => {
    const feePayerSigner = await generateKeyPairSigner();
    const otherSigner = await generateKeyPairSigner();
    const payerSignSpy = vi.fn(otherSigner.signTransactions);
    const trackingPayer: TransactionSigner = {
      address: otherSigner.address,
      signTransactions: payerSignSpy,
    };
    const message = pipe(
      createMessage(),
      (next) => setTransactionMessageFeePayer(feePayerSigner.address, next),
      (next) => addSignersToTransactionMessage([feePayerSigner], next),
    );

    const result = mountHook({ wallet: null, payer: trackingPayer });
    const signed = await result.sign(message);

    expect(signed.signatures[feePayerSigner.address]).toBeTruthy();
    expect(payerSignSpy).not.toHaveBeenCalled();
    result.wrapper.unmount();
  });

  it("aborts the prior AbortSignal on supersede, reset, and unmount and rejects with AbortError without error state", async () => {
    const signals: AbortSignal[] = [];
    const hangingSigner: TransactionSigner = {
      address: address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"),
      signTransactions: (_transactions, config) =>
        new Promise((_, reject) => {
          const signal = config?.abortSignal;
          if (!signal) return;
          signals.push(signal);
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        }),
    };
    const result = mountHook({ wallet: null });
    const message = pipe(createMessage({ extraSigner: hangingSigner.address }), (next) =>
      setTransactionMessageFeePayer(hangingSigner.address, next),
    );

    const rejections: Promise<unknown>[] = [];
    const track = () => {
      rejections.push(
        result.sign(message, [hangingSigner]).then(
          () => {
            throw new Error("Expected sign() to reject");
          },
          (error: unknown) => error,
        ),
      );
    };

    // Supersede.
    track();
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    track();
    await vi.waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Reset.
    result.reset();
    expect(signals[1]?.aborted).toBe(true);

    // Unmount.
    track();
    await vi.waitFor(() => expect(signals).toHaveLength(3));
    result.wrapper.unmount();
    expect(signals[2]?.aborted).toBe(true);

    for (const rejection of rejections) {
      const error = await rejection;
      expect(error).toMatchObject({ name: "AbortError" });
      expect((error as { code?: unknown }).code).toBeUndefined();
    }
    expect(result.error.value).toBeNull();
    expect(result.signedTransaction.value).toBeNull();
  });

  it("rejects malformed extraSigners entries with INVALID_INPUT before prompting the wallet", async () => {
    const wallet = createWallet();
    const result = mountHook({ wallet });

    await expect(
      result.sign(createMessage(), [{ address: WALLET_ADDRESS } as unknown as TransactionSigner]),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(
      result.sign(createMessage(), [null as unknown as TransactionSigner]),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    result.wrapper.unmount();
  });

  it("keeps wallet messageBytes rewrites paired with their signature and signs pool co-signers added by the wallet over the final bytes", async () => {
    const coSigner = await generateKeyPairSigner();
    const wallet = createWallet({
      signTransaction: vi.fn(async () => {
        const rewritten = appendTransactionMessageInstruction(
          {
            programAddress: MEMO_PROGRAM,
            accounts: [{ address: coSigner.address, role: AccountRole.READONLY_SIGNER }],
            data: new Uint8Array([9, 9]),
          },
          pipe(
            createTransactionMessage({ version: 0 }),
            (message) => setTransactionMessageFeePayer(WALLET_ADDRESS, message),
            (message) =>
              setTransactionMessageLifetimeUsingBlockhash(
                { blockhash: BLOCKHASH, lastValidBlockHeight: 100n },
                message,
              ),
          ),
        );
        const compiled = compileTransaction(rewritten);
        const walletSignature = await signBytes(await getWalletPrivateKey(), compiled.messageBytes);
        const signatures: Record<string, SignatureBytes | null> = {};
        for (const key of Object.keys(compiled.signatures)) {
          signatures[key] = key === WALLET_ADDRESS ? walletSignature : null;
        }
        return getTransactionEncoder().encode({ ...compiled, signatures });
      }),
    });
    const result = mountHook({ wallet });

    // The original message does not even list coSigner; the wallet's rewrite adds
    // it as a required signer, and pool resolution must find coSigner in extraSigners.
    const signed = await result.sign(createMessage(), [coSigner]);

    expect(wallet.signTransaction).toHaveBeenCalledTimes(1);
    const compiled = getCompiledTransactionMessageDecoder().decode(signed.messageBytes);
    const expectedKeys = compiled.staticAccounts.slice(0, compiled.header.numSignerAccounts);
    expect(expectedKeys).toEqual([WALLET_ADDRESS, coSigner.address]);
    expect(Object.keys(signed.signatures)).toEqual(expectedKeys);

    expect(
      await verifyAddressSignature(
        WALLET_ADDRESS,
        signed.signatures[WALLET_ADDRESS],
        signed.messageBytes,
      ),
    ).toBe(true);
    expect(
      await verifyAddressSignature(
        coSigner.address,
        signed.signatures[coSigner.address],
        signed.messageBytes,
      ),
    ).toBe(true);

    const wire = getTransactionEncoder().encode(signed);
    const roundTrip = getTransactionDecoder().decode(wire);
    expect(Object.keys(roundTrip.signatures)).toEqual(expectedKeys);
    expect(roundTrip.signatures).toEqual(signed.signatures);
    expect(result.status.value).toBe("signed");
    result.wrapper.unmount();
  });

  it("strips extra keys from partial signer dictionaries and preserves message slot order under out-of-order completion", async () => {
    const signerA = await generateKeyPairSigner();
    const signerB = await generateKeyPairSigner();
    const stranger = await generateKeyPairSigner();
    const bGate = createDeferred<void>();
    const aDone = createDeferred<void>();

    const aSigner: TransactionPartialSigner = {
      address: signerA.address,
      async signTransactions(transactions, config) {
        const [dict] = await signerA.signTransactions(transactions, config);
        aDone.resolve();
        return [
          {
            ...dict,
            [stranger.address]: new Uint8Array(64).fill(3) as SignatureBytes,
          },
        ];
      },
    };
    const bSigner: TransactionPartialSigner = {
      address: signerB.address,
      async signTransactions(transactions, config) {
        await bGate.promise;
        const [dict] = await signerB.signTransactions(transactions, config);
        return [
          {
            [stranger.address]: new Uint8Array(64).fill(4) as SignatureBytes,
            ...dict,
          },
        ];
      },
    };

    const message = pipe(createMessage({ extraSigner: signerB.address }), (next) =>
      setTransactionMessageFeePayer(signerA.address, next),
    );
    // Pass signers in reverse address-slot order; message order must still win.
    const result = mountHook({ wallet: null });
    const pending = result.sign(message, [bSigner, aSigner]);

    await aDone.promise;
    bGate.resolve();
    const signed = await pending;

    const expectedOrder = [signerA.address, signerB.address];
    expect(Object.keys(signed.signatures)).toEqual(expectedOrder);

    // Extra dictionary keys would break this decode or shift slot 0/1.
    const roundTrip = getTransactionDecoder().decode(getTransactionEncoder().encode(signed));
    expect(Object.keys(roundTrip.signatures)).toEqual(expectedOrder);
    expect(roundTrip.signatures[signerA.address]).toEqual(signed.signatures[signerA.address]);
    expect(roundTrip.signatures[signerB.address]).toEqual(signed.signatures[signerB.address]);
    expect(
      await verifyAddressSignature(
        signerA.address,
        signed.signatures[signerA.address],
        signed.messageBytes,
      ),
    ).toBe(true);
    expect(
      await verifyAddressSignature(
        signerB.address,
        signed.signatures[signerB.address],
        signed.messageBytes,
      ),
    ).toBe(true);
    result.wrapper.unmount();
  });

  it("ignores sending-only extraSigners that share an address with client.payer (Case B)", async () => {
    const payerSigner = await generateKeyPairSigner();
    const signAndSendSpy = vi.fn(async () => ["should-not-send"]);
    const sendingOnly = {
      address: payerSigner.address,
      signAndSendTransactions: signAndSendSpy,
    } as unknown as TransactionSigner;

    const message = pipe(createMessage(), (next) =>
      setTransactionMessageFeePayer(payerSigner.address, next),
    );
    const result = mountHook({ wallet: null, payer: payerSigner });

    const signed = await result.sign(message, [sendingOnly]);

    expect(signAndSendSpy).not.toHaveBeenCalled();
    expect(signed.signatures[payerSigner.address]).toBeTruthy();
    expect(
      await verifyAddressSignature(
        payerSigner.address,
        signed.signatures[payerSigner.address],
        signed.messageBytes,
      ),
    ).toBe(true);
    expect(result.status.value).toBe("signed");
    result.wrapper.unmount();
  });

  it("does not fail when a selected disconnected or non-signing wallet is covered by client.payer or extraSigners (Case A)", async () => {
    const payerSigner = await generateKeyPairSigner();

    // 1. Disconnected selected wallet whose own address is not required.
    const disconnected = createWallet({ connected: false });
    const payerCovered = pipe(createMessage(), (next) =>
      setTransactionMessageFeePayer(payerSigner.address, next),
    );
    const caseOne = mountHook({ wallet: disconnected, payer: payerSigner });
    await expect(caseOne.sign(payerCovered)).resolves.toBeTruthy();
    expect(disconnected.signTransaction).not.toHaveBeenCalled();
    expect(caseOne.status.value).toBe("signed");
    caseOne.wrapper.unmount();

    // 2. Disconnected selected wallet whose own address IS required, covered by extraSigners.
    const walletAddressPartial: TransactionPartialSigner = {
      address: WALLET_ADDRESS,
      async signTransactions(transactions) {
        const key = await getWalletPrivateKey();
        return Promise.all(
          transactions.map(async (tx) => ({
            [WALLET_ADDRESS]: await signBytes(key, tx.messageBytes),
          })),
        );
      },
    };
    const extraCovered = mountHook({ wallet: disconnected });
    const signedTwo = await extraCovered.sign(createMessage(), [walletAddressPartial]);
    expect(disconnected.signTransaction).not.toHaveBeenCalled();
    expect(
      await verifyAddressSignature(
        WALLET_ADDRESS,
        signedTwo.signatures[WALLET_ADDRESS],
        signedTwo.messageBytes,
      ),
    ).toBe(true);
    extraCovered.wrapper.unmount();

    // 3. Real selectWallet() pre-connect state: non-null adapter, publicKey null, connected false.
    const noAccountYet = createWallet({ connected: false, publicKey: null });
    const nullAccount = mountHook({ wallet: noAccountYet, payer: payerSigner });
    await expect(nullAccount.sign(payerCovered)).resolves.toBeTruthy();
    expect(nullAccount.status.value).toBe("signed");
    nullAccount.wrapper.unmount();

    // 4. Connected wallet lacking signTransaction, covered by client.payer.
    const nonSigning = createWallet({ signTransaction: undefined });
    const nonSigningResult = mountHook({ wallet: nonSigning, payer: payerSigner });
    await expect(nonSigningResult.sign(payerCovered)).resolves.toBeTruthy();
    expect(nonSigningResult.status.value).toBe("signed");
    nonSigningResult.wrapper.unmount();
  });

  it("resolves required signers added by a modifying signer (D1) and rejects uncovered additions explicitly", async () => {
    const modKey = await generateKeyPairSigner();
    const zKey = await generateKeyPairSigner();
    const buildModifiedTx = async () => {
      const message = appendTransactionMessageInstruction(
        {
          programAddress: MEMO_PROGRAM,
          accounts: [{ address: zKey.address, role: AccountRole.READONLY_SIGNER }],
          data: new Uint8Array([7]),
        },
        pipe(
          createTransactionMessage({ version: 0 }),
          (next) => setTransactionMessageFeePayer(modKey.address, next),
          (next) =>
            setTransactionMessageLifetimeUsingBlockhash(
              { blockhash: BLOCKHASH, lastValidBlockHeight: 100n },
              next,
            ),
        ),
      );
      const compiled = compileTransaction(message);
      assertIsTransactionWithinSizeLimit(compiled);
      const [dict] = await modKey.signTransactions([compiled]);
      return {
        ...compiled,
        signatures: { ...compiled.signatures, ...dict },
      };
    };
    const modifier: TransactionModifyingSigner = {
      address: modKey.address,
      modifyAndSignTransactions: async () => [await buildModifiedTx()],
    };
    const initialMessage = pipe(createMessage(), (next) =>
      setTransactionMessageFeePayer(modKey.address, next),
    );

    // D1a: added signer Z covered by extraSigners.
    const covered = mountHook({ wallet: createWallet() });
    const signed = await covered.sign(initialMessage, [modifier, zKey]);
    expect(Object.keys(signed.signatures)).toEqual([modKey.address, zKey.address]);
    expect(
      await verifyAddressSignature(
        zKey.address,
        signed.signatures[zKey.address],
        signed.messageBytes,
      ),
    ).toBe(true);
    expect(
      await verifyAddressSignature(
        modKey.address,
        signed.signatures[modKey.address],
        signed.messageBytes,
      ),
    ).toBe(true);
    covered.wrapper.unmount();

    // D1b: Z uncovered with no wallet selected -> NO_WALLET_SELECTED, never "signed".
    const noWallet = mountHook({ wallet: null });
    await expect(noWallet.sign(initialMessage, [modifier])).rejects.toMatchObject({
      code: "NO_WALLET_SELECTED",
    });
    expect(noWallet.status.value).toBe("error");
    expect(noWallet.signedTransaction.value).toBeNull();
    noWallet.wrapper.unmount();

    // D1c: Z uncovered with an unrelated wallet selected -> INVALID_INPUT, wallet not prompted.
    const wallet = createWallet();
    const uncovered = mountHook({ wallet });
    await expect(uncovered.sign(initialMessage, [modifier])).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(uncovered.error.value?.message).toContain(zKey.address);
    expect(uncovered.status.value).toBe("error");
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    uncovered.wrapper.unmount();

    // D1d: Z covered by createNoopSigner() -> stays null with status "signed".
    const noopCovered = mountHook({ wallet: createWallet() });
    const partialSigned = await noopCovered.sign(initialMessage, [
      modifier,
      createNoopSigner(zKey.address),
    ]);
    expect(partialSigned.signatures[zKey.address]).toBeNull();
    expect(partialSigned.signatures[modKey.address]).toBeTruthy();
    expect(noopCovered.status.value).toBe("signed");
    noopCovered.wrapper.unmount();
  });

  it("skips the wallet when a modifying signer removes the wallet's signer requirement (D2)", async () => {
    const modKey = await generateKeyPairSigner();
    const wallet = createWallet();
    const modifier: TransactionModifyingSigner = {
      address: modKey.address,
      async modifyAndSignTransactions() {
        const message = pipe(
          createTransactionMessage({ version: 0 }),
          (next) => setTransactionMessageFeePayer(modKey.address, next),
          (next) =>
            setTransactionMessageLifetimeUsingBlockhash(
              { blockhash: SECOND_BLOCKHASH, lastValidBlockHeight: 100n },
              next,
            ),
          (next) =>
            appendTransactionMessageInstruction(
              {
                programAddress: MEMO_PROGRAM,
                data: new Uint8Array([42]),
              },
              next,
            ),
        );
        const compiled = compileTransaction(message);
        assertIsTransactionWithinSizeLimit(compiled);
        const [dict] = await modKey.signTransactions([compiled]);
        return [
          {
            ...compiled,
            signatures: { ...compiled.signatures, ...dict },
          },
        ];
      },
    };

    const initial = createMessage({ extraSigner: modKey.address });
    const result = mountHook({ wallet });
    const signed = await result.sign(initial, [modifier]);

    expect(wallet.signTransaction).not.toHaveBeenCalled();
    expect(signed.signatures[WALLET_ADDRESS]).toBeUndefined();
    expect(Object.keys(signed.signatures)).toEqual([modKey.address]);
    expect(
      await verifyAddressSignature(
        modKey.address,
        signed.signatures[modKey.address],
        signed.messageBytes,
      ),
    ).toBe(true);
    expect(result.status.value).toBe("signed");
    result.wrapper.unmount();
  });

  it("rejects with INVALID_INPUT when a non-noop partial signer omits its own signature or returns an invalid one", async () => {
    const badAddress = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
    const otherAddress = address("Vote111111111111111111111111111111111111111");
    const cases: unknown[] = [
      [{}],
      [{ [otherAddress]: new Uint8Array(64).fill(8) }],
      [{ [badAddress]: new Uint8Array(64) }],
      [{ [badAddress]: new Uint8Array(12).fill(5) }],
    ];

    for (const dictionaryList of cases) {
      const brokenSigner: TransactionPartialSigner = {
        address: badAddress,
        signTransactions: vi.fn(async () => dictionaryList as never),
      };
      const message = pipe(createMessage(), (next) =>
        setTransactionMessageFeePayer(badAddress, next),
      );
      const result = mountHook({ wallet: null });

      await expect(result.sign(message, [brokenSigner])).rejects.toMatchObject({
        code: "INVALID_INPUT",
      });
      expect(result.status.value).toBe("error");
      expect(result.error.value?.code).toBe("INVALID_INPUT");
      expect(result.signedTransaction.value).toBeNull();
      expect(brokenSigner.signTransactions).toHaveBeenCalledTimes(1);
      result.wrapper.unmount();
    }
  });

  it("maps unexpected non-wallet signer failures to INVALID_INPUT (not WALLET_FAILURE)", async () => {
    const boomAddress = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
    const failingPartial: TransactionPartialSigner = {
      address: boomAddress,
      signTransactions: vi.fn(async () => {
        throw new Error("custom signer exploded");
      }),
    };
    const message = pipe(createMessage(), (next) =>
      setTransactionMessageFeePayer(boomAddress, next),
    );
    const result = mountHook({ wallet: null });

    await expect(result.sign(message, [failingPartial])).rejects.toMatchObject({
      code: "INVALID_INPUT",
      message: "custom signer exploded",
    });
    expect(result.error.value?.code).toBe("INVALID_INPUT");
    result.wrapper.unmount();

    // Empty modifying-signer results are also INVALID_INPUT.
    const emptyModifier: TransactionModifyingSigner = {
      address: boomAddress,
      modifyAndSignTransactions: vi.fn(async () => []),
    };
    const modResult = mountHook({ wallet: null });
    await expect(modResult.sign(message, [emptyModifier])).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(modResult.error.value?.code).toBe("INVALID_INPUT");
    modResult.wrapper.unmount();
  });

  it("rejects a superseded wallet prompt with AbortError even when it later rejects with user rejection", async () => {
    const promptDeferred = createDeferred<SolanaTransaction>();
    const wallet = createWallet({
      signTransaction: vi
        .fn()
        .mockImplementationOnce(() => promptDeferred.promise)
        .mockImplementationOnce((bytes: Uint8Array) => signWireBytes(bytes)),
    });
    const result = mountHook({ wallet });

    const firstError = result.sign(createMessage()).catch((error: unknown) => error);
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(1));

    const secondTransaction = await result.sign(createMessage());
    expect(result.status.value).toBe("signed");

    promptDeferred.reject(new Error("User rejected the request"));
    const firstErrorValue = await firstError;

    expect(firstErrorValue).toMatchObject({ name: "AbortError" });
    expect((firstErrorValue as { code?: unknown }).code).toBeUndefined();
    expect(result.signedTransaction.value).toBe(secondTransaction);
    expect(result.status.value).toBe("signed");
    expect(result.error.value).toBeNull();
    result.wrapper.unmount();
  });

  it("honours a caller-provided options.abortSignal without writing error state even if the signer resolves late", async () => {
    const customAddress = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
    const signerDeferred = createDeferred<Record<string, SignatureBytes>[]>();
    const customSigner: TransactionPartialSigner = {
      address: customAddress,
      // Intentionally ignores abortSignal to verify our post-await guard.
      signTransactions: vi.fn(() => signerDeferred.promise),
    };
    const message = pipe(createMessage(), (next) =>
      setTransactionMessageFeePayer(customAddress, next),
    );
    const result = mountHook({ wallet: null });
    const callerController = new AbortController();

    const outcome = result
      .sign(message, [customSigner], { abortSignal: callerController.signal })
      .catch((error: unknown) => error);

    await vi.waitFor(() => expect(customSigner.signTransactions).toHaveBeenCalledTimes(1));
    callerController.abort();
    signerDeferred.resolve([{ [customAddress]: new Uint8Array(64).fill(6) as SignatureBytes }]);

    const error = await outcome;
    expect(error).toMatchObject({ name: "AbortError" });
    expect(result.error.value).toBeNull();
    expect(result.status.value).toBe("idle");
    expect(result.signedTransaction.value).toBeNull();
    result.wrapper.unmount();
  });
});
