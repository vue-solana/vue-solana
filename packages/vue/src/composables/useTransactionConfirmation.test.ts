import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import type { SolanaError } from "@vue-solana/core/errors";
import type { Signature } from "@vue-solana/core/kit";
import type { ConfirmTransactionOptions } from "@vue-solana/core/types";
import { createMockSolanaContext, mountWithSolana } from "../../test-utils";
import { useTransactionConfirmation } from "./useTransactionConfirmation";

const SIGNATURE = "signature" as Signature;
const OLD_SIGNATURE = "old-signature" as Signature;
const NEW_SIGNATURE = "new-signature" as Signature;

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (cause: unknown) => void;
}

type TransactionConfirmationComposable = ReturnType<typeof useTransactionConfirmation>;

const CONFIRMED_STATUS = {
  slot: 1n,
  confirmations: null,
  err: null,
  confirmationStatus: "confirmed",
};

const PROCESSED_STATUS = {
  slot: 1n,
  confirmations: null,
  err: null,
  confirmationStatus: "processed",
};

const FINALIZED_STATUS = {
  slot: 1n,
  confirmations: null,
  err: null,
  confirmationStatus: "finalized",
};

describe("useTransactionConfirmation", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("tracks confirmation progress and result", async () => {
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [CONFIRMED_STATUS] }),
    }));
    const result = mountTransactionConfirmation(getSignatureStatuses);

    const confirmation = result.confirm(SIGNATURE);

    expect(result.status.value).toBe("confirming");
    await expect(confirmation).resolves.toMatchObject({
      signature: "signature",
      commitment: "confirmed",
    });
    expect(result.status.value).toBe("confirmed");
    expect(result.signature.value).toBe("signature");
    expect(result.confirmation.value?.commitment).toBe("confirmed");
    expect(getSignatureStatuses).toHaveBeenCalledWith(
      ["signature"],
      expect.objectContaining({ searchTransactionHistory: false }),
    );
  });

  it("marks finalized when finalized commitment is requested", async () => {
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [FINALIZED_STATUS] }),
    }));
    const result = mountTransactionConfirmation(getSignatureStatuses, { commitment: "finalized" });

    await result.confirm(SIGNATURE);

    expect(result.status.value).toBe("finalized");
    expect(getSignatureStatuses).toHaveBeenCalledWith(
      ["signature"],
      expect.objectContaining({ searchTransactionHistory: false }),
    );
  });

  it("marks processed when processed commitment is requested", async () => {
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [PROCESSED_STATUS] }),
    }));
    const result = mountTransactionConfirmation(getSignatureStatuses, { commitment: "processed" });

    await result.confirm(SIGNATURE);

    expect(result.status.value).toBe("processed");
    expect(getSignatureStatuses).toHaveBeenCalledWith(
      ["signature"],
      expect.objectContaining({ searchTransactionHistory: false }),
    );
  });

  it("ignores an older confirmation that resolves after a newer confirmation", async () => {
    const firstConfirmation = createDeferred<{ value: (typeof CONFIRMED_STATUS)[] }>();
    const secondConfirmation = createDeferred<{ value: (typeof CONFIRMED_STATUS)[] }>();
    const getSignatureStatuses = vi
      .fn()
      .mockReturnValueOnce({ send: () => firstConfirmation.promise })
      .mockReturnValueOnce({ send: () => secondConfirmation.promise });
    const result = mountTransactionConfirmation(getSignatureStatuses);

    const first = result.confirm(OLD_SIGNATURE);
    const second = result.confirm(NEW_SIGNATURE, { commitment: "finalized" });

    secondConfirmation.resolve({ value: [FINALIZED_STATUS] });
    await expect(second).resolves.toMatchObject({ signature: "new-signature" });
    expect(result.signature.value).toBe("new-signature");
    expect(result.status.value).toBe("finalized");

    firstConfirmation.resolve({ value: [CONFIRMED_STATUS] });
    await expect(first).resolves.toMatchObject({ signature: "old-signature" });
    expect(result.signature.value).toBe("new-signature");
    expect(result.status.value).toBe("finalized");
    expect(result.confirmation.value?.signature).toBe("new-signature");
  });

  it("ignores an older confirmation that rejects after a newer confirmation", async () => {
    const firstConfirmation = createDeferred<{ value: (typeof CONFIRMED_STATUS)[] }>();
    const secondConfirmation = createDeferred<{ value: (typeof CONFIRMED_STATUS)[] }>();
    const staleFailure = new Error("stale confirmation failed");
    const getSignatureStatuses = vi
      .fn()
      .mockReturnValueOnce({ send: () => firstConfirmation.promise })
      .mockReturnValueOnce({ send: () => secondConfirmation.promise });
    const result = mountTransactionConfirmation(getSignatureStatuses);

    const first = result.confirm(OLD_SIGNATURE);
    const second = result.confirm(NEW_SIGNATURE);

    secondConfirmation.resolve({ value: [CONFIRMED_STATUS] });
    await expect(second).resolves.toMatchObject({ signature: "new-signature" });

    firstConfirmation.reject(staleFailure);
    await expect(first).rejects.toThrow("stale confirmation failed");
    expect(result.signature.value).toBe("new-signature");
    expect(result.status.value).toBe("confirmed");
    expect(result.error.value).toBeNull();
  });

  it("preserves the submitted signature when confirmation times out", async () => {
    vi.useFakeTimers();
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [PROCESSED_STATUS] }),
    }));
    const result = mountTransactionConfirmation(getSignatureStatuses, { timeoutMs: 10 });

    const rejection = result.confirm(SIGNATURE).catch((cause: unknown) => cause);

    await vi.advanceTimersByTimeAsync(1500);
    await expect(rejection).resolves.toMatchObject({
      message: "Timed out waiting for transaction signature to reach confirmed commitment.",
    });
    expect(result.signature.value).toBe("signature");
    expect(result.status.value).toBe("error");
    expect(result.loading.value).toBe(false);
    expect((result.error.value as SolanaError | null)?.code).toBe("TRANSACTION_TIMEOUT");
  });

  it("normalizes confirmation failures", async () => {
    const failure = new Error("confirmation RPC failed");
    const getSignatureStatuses = vi.fn(() => ({ send: vi.fn().mockRejectedValue(failure) }));
    const result = mountTransactionConfirmation(getSignatureStatuses);

    await expect(result.confirm(SIGNATURE)).rejects.toThrow("confirmation RPC failed");
    expect(result.status.value).toBe("error");
    expect(result.error.value?.code).toBe("RPC_FAILURE");
    expect(result.error.value?.cause).toBe(failure);
  });

  it("clears every settled field on reset", async () => {
    const failure = new Error("confirmation RPC failed");
    const getSignatureStatuses = vi
      .fn()
      .mockReturnValueOnce({ send: vi.fn().mockResolvedValue({ value: [CONFIRMED_STATUS] }) })
      .mockReturnValue({ send: vi.fn().mockRejectedValue(failure) });
    const result = mountTransactionConfirmation(getSignatureStatuses);

    await result.confirm(SIGNATURE);

    expect(result.status.value).toBe("confirmed");

    await expect(result.confirm(NEW_SIGNATURE)).rejects.toThrow("confirmation RPC failed");

    expect(result.status.value).toBe("error");
    expect(result.error.value?.code).toBe("RPC_FAILURE");

    result.reset();

    expect(result.status.value).toBe("idle");
    expect(result.error.value).toBeNull();
    expect(result.loading.value).toBe(false);
    expect(result.signature.value).toBeNull();
    expect(result.confirmation.value).toBeNull();
  });

  // `reset` bumps `useExecution`'s execution id, so a confirmation that is
  // still polling when the user resets must not resurrect the state it cleared.
  it("does not write state for a confirmation that settles after reset", async () => {
    const pendingConfirmation = createDeferred<{ value: (typeof CONFIRMED_STATUS)[] }>();
    const getSignatureStatuses = vi.fn(() => ({ send: () => pendingConfirmation.promise }));
    const result = mountTransactionConfirmation(getSignatureStatuses);

    const confirmation = result.confirm(SIGNATURE);

    expect(result.status.value).toBe("confirming");

    result.reset();

    pendingConfirmation.resolve({ value: [CONFIRMED_STATUS] });
    await confirmation;

    expect(result.status.value).toBe("idle");
    expect(result.signature.value).toBeNull();
    expect(result.confirmation.value).toBeNull();
  });
});

function mountTransactionConfirmation(
  getSignatureStatuses: unknown,
  options?: ConfirmTransactionOptions & { subscribe?: boolean },
): TransactionConfirmationComposable {
  const context = createMockSolanaContext({
    client: { rpc: { getSignatureStatuses } } as ReturnType<
      typeof createMockSolanaContext
    >["client"],
  });
  let result: TransactionConfirmationComposable | undefined;

  mountWithSolana(
    defineComponent({
      setup() {
        result = useTransactionConfirmation(options);

        return () => h("div");
      },
    }),
    context,
  );

  if (!result) {
    throw new Error("useTransactionConfirmation test component did not mount.");
  }

  return result;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: Deferred<T>["resolve"];
  let reject!: Deferred<T>["reject"];
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, resolve, reject };
}

describe("useTransactionConfirmation with subscribe", () => {
  it("never calls signatureNotifications on the default polling path", async () => {
    const signatureNotifications = vi.fn();
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [CONFIRMED_STATUS] }),
    }));
    const result = mountLiveTransactionConfirmation({
      rpc: { getSignatureStatuses },
      rpcSubscriptions: { signatureNotifications },
    });

    await result.composable.confirm(SIGNATURE);

    expect(signatureNotifications).not.toHaveBeenCalled();
    expect(result.composable.status.value).toBe("confirmed");
  });

  it("uses the live websocket helper when subscribe is true", async () => {
    const signatureNotifications = vi.fn(() => ({
      subscribe: vi.fn(({ abortSignal }: { abortSignal: AbortSignal }) => ({
        async *[Symbol.asyncIterator]() {
          const notification = {
            context: { slot: 55n },
            value: { err: null },
          };
          yield notification;
          await new Promise<void>((resolve) => {
            if (abortSignal.aborted) return resolve();
            abortSignal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
      })),
    }));
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [null] }),
    }));
    const result = mountLiveTransactionConfirmation(
      {
        rpc: { getSignatureStatuses },
        rpcSubscriptions: { signatureNotifications },
      },
      { subscribe: true },
    );

    await expect(result.composable.confirm(SIGNATURE)).resolves.toMatchObject({
      signature: SIGNATURE,
      commitment: "confirmed",
      status: { slot: 55n, confirmationStatus: "confirmed" },
    });
    expect(signatureNotifications).toHaveBeenCalledWith(SIGNATURE, { commitment: "confirmed" });
    expect(result.composable.status.value).toBe("confirmed");
  });

  it("aborts an in-flight live confirmation when superseded", async () => {
    const abortSignals: AbortSignal[] = [];
    const signatureNotifications = vi.fn(() => ({
      subscribe: vi.fn(({ abortSignal }: { abortSignal: AbortSignal }) => {
        abortSignals.push(abortSignal);
        return neverAsyncIterable();
      }),
    }));
    const result = mountLiveTransactionConfirmation(
      {
        rpc: {
          getSignatureStatuses: vi.fn(() => ({
            send: vi.fn().mockResolvedValue({ value: [null] }),
          })),
        },
        rpcSubscriptions: { signatureNotifications },
      },
      { subscribe: true, timeoutMs: 60_000 },
    );

    const first = result.composable.confirm(OLD_SIGNATURE);
    const second = result.composable.confirm(NEW_SIGNATURE, {
      timeoutMs: 5_000,
    });

    expect(abortSignals[0]?.aborted).toBe(true);
    expect(abortSignals[1]?.aborted).toBe(false);

    await expect(first).rejects.toMatchObject({ name: "AbortError" });

    result.wrapper.unmount();
    expect(abortSignals[1]?.aborted).toBe(true);
    await expect(second).rejects.toMatchObject({ name: "AbortError" });
  });

  it("aborts an in-flight live confirmation on component unmount", async () => {
    let capturedSignal: AbortSignal | undefined;
    const result = mountLiveTransactionConfirmation(
      {
        rpc: {
          getSignatureStatuses: vi.fn(() => ({
            send: vi.fn().mockResolvedValue({ value: [null] }),
          })),
        },
        rpcSubscriptions: {
          signatureNotifications: vi.fn(() => ({
            subscribe: vi.fn(({ abortSignal }: { abortSignal: AbortSignal }) => {
              capturedSignal = abortSignal;
              return neverAsyncIterable();
            }),
          })),
        },
      },
      { subscribe: true, timeoutMs: 60_000 },
    );

    const pending = result.composable.confirm(SIGNATURE);

    result.wrapper.unmount();

    expect(capturedSignal?.aborted).toBe(true);
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("reports a capability error at setup when rpcSubscriptions is missing", () => {
    expect(() =>
      mountTransactionConfirmation(
        vi.fn(() => ({ send: vi.fn().mockResolvedValue({ value: [CONFIRMED_STATUS] }) })),
        { subscribe: true },
      ),
    ).toThrow(/subscribe: false/);
  });
});

function neverAsyncIterable(): AsyncIterable<unknown> {
  return {
    [Symbol.asyncIterator]() {
      return {
        next: () => new Promise<IteratorResult<unknown>>(() => {}),
      };
    },
  };
}

function mountLiveTransactionConfirmation(
  clientOverrides: { rpc?: Record<string, unknown>; rpcSubscriptions?: Record<string, unknown> },
  options?: ConfirmTransactionOptions & { subscribe?: boolean },
) {
  const context = createMockSolanaContext({
    client: {
      rpc: clientOverrides.rpc ?? {},
      rpcSubscriptions: clientOverrides.rpcSubscriptions ?? {},
    } as ReturnType<typeof createMockSolanaContext>["client"],
  });
  let result: TransactionConfirmationComposable | undefined;

  const wrapper = mountWithSolana(
    defineComponent({
      setup() {
        result = useTransactionConfirmation(options);

        return () => h("div");
      },
    }),
    context,
  );

  if (!result) {
    throw new Error("useTransactionConfirmation live test component did not mount.");
  }

  return { composable: result, wrapper };
}
