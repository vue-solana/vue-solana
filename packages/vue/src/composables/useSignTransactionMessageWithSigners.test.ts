import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, shallowRef } from "vue";
import type { SolanaTransaction, SolanaWallet } from "@vue-solana/core/types";
import {
  AccountRole,
  addSignersToTransactionMessage,
  address,
  appendTransactionMessageInstruction,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  generateKeyPairSigner,
  getTransactionDecoder,
  getTransactionEncoder,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Blockhash,
  type TransactionMessage,
  type TransactionMessageWithFeePayer,
  type TransactionSigner,
  type SignatureBytes,
} from "@vue-solana/core/kit";
import { createMockSolanaContext, mountWithSolana } from "../../test-utils";
import { useSignTransactionMessageWithSigners } from "./useSignTransactionMessageWithSigners";
import { useWalletAccountTransactionSigner } from "./useWalletAccountTransactionSigner";

const WALLET_ADDRESS = address("9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin");
const BLOCKHASH = "11111111111111111111111111111111" as Blockhash;
const MEMO_PROGRAM = address("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

type HookReturn = ReturnType<typeof useSignTransactionMessageWithSigners>;

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

function signWireBytes(
  wireBytes: SolanaTransaction,
  signerAddress: string,
  fill = 7,
): SolanaTransaction {
  const decoded = getTransactionDecoder().decode(wireBytes);
  return getTransactionEncoder().encode({
    ...decoded,
    signatures: {
      ...decoded.signatures,
      [signerAddress]: new Uint8Array(64).fill(fill) as SignatureBytes,
    },
  });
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

  it("aborts a superseded sign() call and keeps only the newest result", async () => {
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

    secondDeferred.resolve(signWireBytes(wireBytes, WALLET_ADDRESS, 2));
    const secondTransaction = await second;
    expect(result.signedTransaction.value).toBe(secondTransaction);
    expect(result.status.value).toBe("signed");
    expect(result.loading.value).toBe(false);

    // Settling the superseded wallet prompt must not overwrite newer state.
    firstDeferred.resolve(signWireBytes(wireBytes, WALLET_ADDRESS, 1));
    const firstResult = await firstOutcome;
    expect(firstResult.ok).toBe(false);

    expect(result.signedTransaction.value).toBe(secondTransaction);
    expect(result.status.value).toBe("signed");
    expect(result.error.value).toBeNull();
    result.wrapper.unmount();
  });

  it("cleans up state on reset and does not write state after unmount", async () => {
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
      () => "resolved",
      () => "rejected",
    );
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(1));
    expect(result.status.value).toBe("signing");
    result.reset();
    expect(result.status.value).toBe("idle");
    expect(result.error.value).toBeNull();
    expect(result.signedTransaction.value).toBeNull();

    firstDeferred.resolve(signWireBytes(wireBytes, WALLET_ADDRESS));
    await pendingOutcome;
    expect(result.signedTransaction.value).toBeNull();
    expect(result.status.value).toBe("idle");

    const secondOutcome = result.sign(createMessage()).then(
      () => "resolved",
      () => "rejected",
    );
    await vi.waitFor(() => expect(wallet.signTransaction).toHaveBeenCalledTimes(2));
    expect(result.status.value).toBe("signing");

    result.wrapper.unmount();
    secondDeferred.resolve(signWireBytes(wireBytes, WALLET_ADDRESS));
    await secondOutcome;

    // Same contract as useExecution: refs are not written after unmount, so
    // status stays at its last busy value and signedTransaction stays null.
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

  it("aborts the prior AbortSignal on supersede, reset, and unmount", async () => {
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

    // Supersede.
    void result.sign(message, [hangingSigner]).catch(() => {});
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    void result.sign(message, [hangingSigner]).catch(() => {});
    await vi.waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Reset.
    result.reset();
    expect(signals[1]?.aborted).toBe(true);

    // Unmount.
    void result.sign(message, [hangingSigner]).catch(() => {});
    await vi.waitFor(() => expect(signals).toHaveLength(3));
    result.wrapper.unmount();
    expect(signals[2]?.aborted).toBe(true);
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
});
