import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import type { SolanaError } from "@vue-solana/core/errors";
import { getBase58Decoder } from "@vue-solana/core/kit";
import {
  deferred,
  mountUseSignatureStatus,
  nextSignature,
  signature,
} from "../../test-utils/useSignatureStatus";

describe("useSignatureStatus", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("loads a signature status", async () => {
    const signatureStatus = {
      slot: 1,
      confirmations: 2,
      err: null,
      confirmationStatus: "confirmed",
    };
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [signatureStatus] }),
    }));
    const { result } = mountUseSignatureStatus(
      signature,
      { searchTransactionHistory: true },
      { rpc: { getSignatureStatuses } },
    );

    await flushPromises();

    expect(result.status.value).toEqual(signatureStatus);
    expect(result.loading.value).toBe(false);
    expect(result.error.value).toBeNull();
    expect(getSignatureStatuses).toHaveBeenCalledWith([signature], {
      searchTransactionHistory: true,
    });
  });

  it("forwards commitment and minContextSlot to getSignatureStatuses", async () => {
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [null] }),
    }));
    mountUseSignatureStatus(
      signature,
      { commitment: "confirmed", minContextSlot: 9n as never, searchTransactionHistory: false },
      { rpc: { getSignatureStatuses } },
    );

    await flushPromises();

    expect(getSignatureStatuses).toHaveBeenCalledWith([signature], {
      commitment: "confirmed",
      minContextSlot: 9n,
      searchTransactionHistory: false,
    });
  });

  it("stores invalid signature errors without calling or polling RPC", async () => {
    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    const getSignatureStatuses = vi.fn();
    const { result } = mountUseSignatureStatus(
      "not-a-signature",
      { pollIntervalMs: 1 },
      {
        rpc: { getSignatureStatuses },
      },
    );

    await flushPromises();
    await vi.advanceTimersByTimeAsync(5);

    expect(result.status.value).toBeNull();
    expect(result.error.value).toBeInstanceOf(Error);
    expect((result.error.value as SolanaError | null)?.code).toBe("RPC_FAILURE");
    expect(getSignatureStatuses).not.toHaveBeenCalled();
    expect(setTimeoutSpy).not.toHaveBeenCalled();
  });

  it("rejects signatures that do not decode to 64 bytes", async () => {
    const getSignatureStatuses = vi.fn();
    const { result } = mountUseSignatureStatus(
      getBase58Decoder().decode(new Uint8Array(63).fill(1)),
      undefined,
      {
        rpc: { getSignatureStatuses },
      },
    );

    await flushPromises();

    expect(result.status.value).toBeNull();
    expect(result.error.value).toBeInstanceOf(Error);
    expect((result.error.value as SolanaError | null)?.code).toBe("RPC_FAILURE");
    expect(getSignatureStatuses).not.toHaveBeenCalled();
  });

  it("clears stale signature status when a loaded signature becomes invalid", async () => {
    const signatureStatus = {
      slot: 1,
      confirmations: 2,
      err: null,
      confirmationStatus: "confirmed",
    };
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [signatureStatus] }),
    }));
    const signatureRef = ref(signature);
    const { result } = mountUseSignatureStatus(signatureRef, undefined, {
      rpc: { getSignatureStatuses },
    });

    await flushPromises();
    expect(result.status.value).toEqual(signatureStatus);

    signatureRef.value = "not-a-signature";
    await flushPromises();

    expect(result.status.value).toBeNull();
    expect(result.error.value).toBeInstanceOf(Error);
    expect((result.error.value as SolanaError | null)?.code).toBe("RPC_FAILURE");
    expect(getSignatureStatuses).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid poll intervals without creating a tight polling loop", async () => {
    vi.useFakeTimers();
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [null] }),
    }));
    const { result } = mountUseSignatureStatus(
      signature,
      { pollIntervalMs: -1 },
      {
        rpc: { getSignatureStatuses },
      },
    );

    await flushPromises();
    await vi.advanceTimersByTimeAsync(5);

    expect(result.error.value).toBeInstanceOf(Error);
    expect((result.error.value as SolanaError | null)?.code).toBe("INVALID_INPUT");
    expect(getSignatureStatuses).toHaveBeenCalledTimes(1);
  });

  it("normalizes RPC failures while refreshing signature status", async () => {
    const cause = new Error("status RPC failed");
    const getSignatureStatuses = vi.fn(() => ({ send: vi.fn().mockRejectedValue(cause) }));
    const { result } = mountUseSignatureStatus(signature, undefined, {
      rpc: { getSignatureStatuses },
    });

    await flushPromises();

    expect(result.status.value).toBeNull();
    expect((result.error.value as SolanaError | null)?.code).toBe("RPC_FAILURE");
    expect((result.error.value as SolanaError | null)?.cause).toBe(cause);
  });

  it("does not poll RPC for null input", async () => {
    const getSignatureStatuses = vi.fn();
    const { result } = mountUseSignatureStatus(null, undefined, { rpc: { getSignatureStatuses } });

    await flushPromises();

    expect(result.status.value).toBeNull();
    expect(getSignatureStatuses).not.toHaveBeenCalled();
  });

  it("keeps the newest signature status when overlapping requests resolve out of order", async () => {
    const firstRequest = deferred<unknown>();
    const secondRequest = deferred<unknown>();
    const getSignatureStatuses = vi
      .fn()
      .mockReturnValueOnce({ send: () => firstRequest.promise })
      .mockReturnValueOnce({ send: () => secondRequest.promise });
    const signatureRef = ref(signature);
    const { result } = mountUseSignatureStatus(signatureRef, undefined, {
      rpc: { getSignatureStatuses },
    });

    await flushPromises();
    signatureRef.value = nextSignature;
    await flushPromises();

    const newest = { slot: 2, confirmations: null, err: null, confirmationStatus: "finalized" };
    secondRequest.resolve({ value: [newest] });
    await flushPromises();

    expect(result.status.value).toEqual(newest);

    firstRequest.resolve({ value: [{ slot: 1, confirmations: 1, err: null }] });
    await flushPromises();

    expect(result.status.value).toEqual(newest);
  });

  it("polls when a poll interval is provided and stops on unmount", async () => {
    vi.useFakeTimers();
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [null] }),
    }));
    const { wrapper } = mountUseSignatureStatus(
      signature,
      { pollIntervalMs: 50 },
      {
        rpc: { getSignatureStatuses },
      },
    );

    await flushPromises();
    expect(getSignatureStatuses).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(50);
    expect(getSignatureStatuses).toHaveBeenCalledTimes(2);

    wrapper.unmount();
    await vi.advanceTimersByTimeAsync(50);
    expect(getSignatureStatuses).toHaveBeenCalledTimes(2);
  });

  it("restarts polling after manual stop when the input changes", async () => {
    vi.useFakeTimers();
    const getSignatureStatuses = vi.fn(() => ({
      send: vi.fn().mockResolvedValue({ value: [null] }),
    }));
    const signatureRef = ref(signature);
    const { result } = mountUseSignatureStatus(
      signatureRef,
      { pollIntervalMs: 50 },
      {
        rpc: { getSignatureStatuses },
      },
    );

    await flushPromises();
    result.stopPolling();

    signatureRef.value = nextSignature;
    await flushPromises();
    await vi.advanceTimersByTimeAsync(50);

    // A signature change is an explicit restart: it clears the manual stop,
    // so polling resumes for the new signature (initial + change + poll tick).
    expect(getSignatureStatuses).toHaveBeenCalledTimes(3);
  });

  it("never overlaps slow RPCs while polling", async () => {
    vi.useFakeTimers();
    const pending = deferred<{ value: [null] }>();
    const getSignatureStatuses = vi.fn(() => ({ send: () => pending.promise }));
    mountUseSignatureStatus(
      signature,
      { pollIntervalMs: 50 },
      {
        rpc: { getSignatureStatuses },
      },
    );

    await flushPromises();
    expect(getSignatureStatuses).toHaveBeenCalledTimes(1);

    // The next tick fires while the first request is still in flight. Chained
    // `setTimeout` schedules the following tick only after the current request
    // settles, so no second RPC starts until the pending one resolves.
    await vi.advanceTimersByTimeAsync(50);
    expect(getSignatureStatuses).toHaveBeenCalledTimes(1);

    pending.resolve({ value: [null] });
    await flushPromises();
    await vi.advanceTimersByTimeAsync(50);
    expect(getSignatureStatuses).toHaveBeenCalledTimes(2);
  });
});
