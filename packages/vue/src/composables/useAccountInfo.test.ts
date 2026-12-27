import { flushPromises } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { MissingClientCapabilityError } from "./useClientCapability";
import {
  deferred,
  mountUseAccountInfo,
  systemProgram,
  wrappedSol,
} from "../../test-utils/useAccountInfo";

const ACCOUNT = {
  executable: false,
  lamports: 123,
  owner: systemProgram,
  space: 10,
  data: ["AQ==", "base64"],
};

describe("useAccountInfo", () => {
  it("loads and normalizes account info for an address string", async () => {
    const getAccountInfo = vi.fn(() => ({ send: vi.fn().mockResolvedValue({ value: ACCOUNT }) }));
    const { result } = mountUseAccountInfo(
      systemProgram,
      { commitment: "confirmed" },
      {
        rpc: { getAccountInfo },
      },
    );

    await flushPromises();

    expect(result.accountInfo.value).toEqual({
      executable: false,
      lamports: 123,
      owner: systemProgram,
      space: 10,
      data: new Uint8Array([1]),
    });
    expect(result.loading.value).toBe(false);
    expect(result.error.value).toBeNull();
    expect(getAccountInfo).toHaveBeenCalledWith(systemProgram, {
      encoding: "base64",
      commitment: "confirmed",
    });
  });

  it("leaves account info null when the account does not exist", async () => {
    const getAccountInfo = vi.fn(() => ({ send: vi.fn().mockResolvedValue({ value: null }) }));
    const { result } = mountUseAccountInfo(systemProgram, undefined, {
      rpc: { getAccountInfo },
    });

    await flushPromises();

    expect(result.accountInfo.value).toBeNull();
  });

  it("does not call RPC for null input", async () => {
    const getAccountInfo = vi.fn();
    const { result } = mountUseAccountInfo(null, undefined, { rpc: { getAccountInfo } });

    await flushPromises();

    expect(result.accountInfo.value).toBeNull();
    expect(getAccountInfo).not.toHaveBeenCalled();
  });

  it("stores invalid address errors without spamming RPC", async () => {
    const getAccountInfo = vi.fn();
    const { result } = mountUseAccountInfo("not-a-public-key", undefined, {
      rpc: { getAccountInfo },
    });

    await flushPromises();

    await expect(result.refresh()).rejects.toThrow();
    expect(result.error.value).toBeInstanceOf(Error);
    expect(result.error.value).toMatchObject({ code: "INVALID_ADDRESS" });
    expect(getAccountInfo).not.toHaveBeenCalled();
  });

  it("clears stale account info when a loaded address becomes invalid", async () => {
    const getAccountInfo = vi.fn(() => ({ send: vi.fn().mockResolvedValue({ value: ACCOUNT }) }));
    const address = ref(systemProgram);
    const { result } = mountUseAccountInfo(address, undefined, { rpc: { getAccountInfo } });

    await flushPromises();
    expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 }));

    address.value = "not-a-public-key";
    await flushPromises();

    expect(result.accountInfo.value).toBeNull();
    expect(result.error.value).toBeInstanceOf(Error);
    expect(result.error.value).toMatchObject({ code: "INVALID_ADDRESS" });
    expect(getAccountInfo).toHaveBeenCalledTimes(1);
  });

  // The stale-value fix in `useAddressRead`: an RPC failure on the re-read
  // nulls `accountInfo` instead of leaving the previous account up next to it.
  // `refresh()` rejecting is what makes this observable.
  it("drops a previously loaded account when a re-read fails", async () => {
    const failure = new Error("RPC failed");
    const getAccountInfo = vi
      .fn()
      .mockReturnValueOnce({ send: vi.fn().mockResolvedValue({ value: ACCOUNT }) })
      .mockReturnValue({ send: vi.fn().mockRejectedValue(failure) });
    const { result } = mountUseAccountInfo(systemProgram, undefined, { rpc: { getAccountInfo } });

    await flushPromises();

    expect(result.accountInfo.value).toMatchObject({ lamports: 123 });

    await expect(result.refresh()).rejects.toThrow("RPC failed");

    expect(result.accountInfo.value).toBeNull();
    expect(result.error.value).toMatchObject({ code: "RPC_FAILURE" });
  });

  it("keeps the newest account info when overlapping requests resolve out of order", async () => {
    const firstRequest = deferred<{ value: unknown }>();
    const secondRequest = deferred<{ value: unknown }>();
    const getAccountInfo = vi
      .fn()
      .mockReturnValueOnce({ send: () => firstRequest.promise })
      .mockReturnValueOnce({ send: () => secondRequest.promise });
    const address = ref(systemProgram);
    const { result } = mountUseAccountInfo(address, undefined, { rpc: { getAccountInfo } });

    await flushPromises();
    address.value = wrappedSol;
    await flushPromises();

    const newest = { ...ACCOUNT, lamports: 456 };
    secondRequest.resolve({ value: newest });
    await flushPromises();

    expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 456 }));

    firstRequest.resolve({ value: { ...ACCOUNT, lamports: 123 } });
    await flushPromises();

    expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 456 }));
    expect(getAccountInfo).toHaveBeenCalledTimes(2);
  });

  it("uses one-shot mode when subscribe is explicitly false", async () => {
    const getAccountInfo = vi.fn(() => ({ send: vi.fn().mockResolvedValue({ value: ACCOUNT }) }));
    const { result } = mountUseAccountInfo(
      systemProgram,
      { subscribe: false },
      {
        rpc: { getAccountInfo },
      },
    );

    await flushPromises();

    expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 }));
    expect(getAccountInfo).toHaveBeenCalledTimes(1);
  });

  it("subscribes to account notifications when subscribe is true", async () => {
    const { getAccountInfo, accountNotifications, stream, client } =
      createAccountSubscriptionClient({
        slot: 1n,
        value: ACCOUNT,
      });
    const { result } = mountUseAccountInfo(
      systemProgram,
      { subscribe: true, commitment: "confirmed" },
      client,
    );

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual({
        executable: false,
        lamports: 123,
        owner: systemProgram,
        space: 10,
        data: new Uint8Array([1]),
      }),
    );
    expect(result.loading.value).toBe(false);
    expect(result.error.value).toBeNull();
    expect(getAccountInfo).toHaveBeenCalledWith(systemProgram, {
      encoding: "base64",
      commitment: "confirmed",
    });
    expect(accountNotifications).toHaveBeenCalledWith(systemProgram, {
      encoding: "base64",
      commitment: "confirmed",
    });

    stream.notify({ ...ACCOUNT, lamports: 456n }, 2);
    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 456 })),
    );
  });

  it("ignores stale subscription updates in subscribe mode", async () => {
    const { getAccountInfo, accountNotifications, stream, client } =
      createAccountSubscriptionClient({
        slot: 5n,
        value: ACCOUNT,
      });
    const { result } = mountUseAccountInfo(systemProgram, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );

    stream.notify({ ...ACCOUNT, lamports: 456n }, 4);
    await flushPromises();
    expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 }));

    stream.notify({ ...ACCOUNT, lamports: 789n }, 6);
    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 789 })),
    );
    expect(getAccountInfo).toHaveBeenCalledTimes(1);
    expect(accountNotifications).toHaveBeenCalledTimes(1);
  });

  it("reports invalid address in subscribe mode without calling RPC", async () => {
    const getAccountInfo = vi.fn();
    const accountNotifications = vi.fn();
    const { result } = mountUseAccountInfo(
      "not-a-public-key",
      { subscribe: true },
      { rpc: { getAccountInfo }, rpcSubscriptions: { accountNotifications } },
    );

    await flushPromises();

    expect(result.accountInfo.value).toBeNull();
    expect(result.loading.value).toBe(false);
    expect(result.error.value).toMatchObject({ code: "INVALID_ADDRESS" });
    expect(getAccountInfo).not.toHaveBeenCalled();
    expect(accountNotifications).not.toHaveBeenCalled();
  });

  it("clears subscribe-mode state when address becomes empty", async () => {
    const { stream, client } = createAccountSubscriptionClient({ slot: 1n, value: ACCOUNT });
    const address = ref<string | null>(systemProgram);
    const { result } = mountUseAccountInfo(address, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );
    expect(stream.connectCount()).toBe(1);

    address.value = null;
    await flushPromises();

    expect(result.accountInfo.value).toBeNull();
    expect(result.error.value).toBeNull();
    expect(result.loading.value).toBe(false);
  });

  it("throws when subscribe mode is requested without accountNotifications", () => {
    expect(() =>
      mountUseAccountInfo(systemProgram, { subscribe: true }, { rpc: { getAccountInfo: vi.fn() } }),
    ).toThrow(MissingClientCapabilityError);
  });

  it("reconnects the subscription on refresh()", async () => {
    const { stream, client } = createAccountSubscriptionClient({
      slot: 1n,
      value: ACCOUNT,
    });
    const { result } = mountUseAccountInfo(systemProgram, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );
    expect(stream.connectCount()).toBe(1);

    await result.refresh();

    expect(stream.dispatchCount()).toBe(2);
    expect(stream.connectCount()).toBe(2);
  });

  it("tears down the subscription when its scope is disposed", async () => {
    const { stream, client } = createAccountSubscriptionClient({ slot: 1n, value: ACCOUNT });
    const { result, wrapper } = mountUseAccountInfo(systemProgram, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );
    expect(stream.listenerCount()).toBe(1);

    wrapper.unmount();
    expect(stream.listenerCount()).toBe(0);

    stream.notify({ ...ACCOUNT, lamports: 999n }, 2);
    expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 }));
  });

  it("reports subscription failures in subscribe mode", async () => {
    const { stream, client } = createAccountSubscriptionClient({ slot: 1n, value: ACCOUNT });
    const { result } = mountUseAccountInfo(systemProgram, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );

    stream.fail(new Error("websocket dropped"));
    await flushPromises();

    expect(result.loading.value).toBe(false);
    expect(result.error.value).toMatchObject({ code: "RPC_FAILURE" });
    expect(result.accountInfo.value).toBeNull();
  });

  it("refresh in subscribe mode awaits fetch, rejects on failure, and clears stale data", async () => {
    const { getAccountInfo, stream, client } = createAccountSubscriptionClient({
      slot: 1n,
      value: ACCOUNT,
    });
    const { result } = mountUseAccountInfo(systemProgram, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );

    getAccountInfo.mockImplementation(() => ({
      send: vi.fn().mockRejectedValue(new Error("boom")),
      reactiveStore: () => {
        throw new Error("refresh should not re-dispatch the live action store");
      },
    }));

    await expect(result.refresh()).rejects.toMatchObject({ code: "RPC_FAILURE" });
    expect(result.error.value).toMatchObject({ code: "RPC_FAILURE" });
    expect(result.accountInfo.value).toBeNull();
    expect(stream.connectCount()).toBe(2);
  });

  it("passes getAbortSignal to each live connection", async () => {
    const { client } = createAccountSubscriptionClient({ slot: 1n, value: ACCOUNT });
    const getAbortSignal = vi.fn(() => undefined);
    const { result } = mountUseAccountInfo(
      systemProgram,
      { subscribe: true, getAbortSignal },
      client,
    );

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );
    expect(getAbortSignal).toHaveBeenCalledTimes(1);

    await result.refresh();
    expect(getAbortSignal).toHaveBeenCalledTimes(2);
  });

  it("resubscribes when the watched address changes", async () => {
    const { getAccountInfo, accountNotifications, stream, client } =
      createAccountSubscriptionClient({ slot: 1n, value: ACCOUNT });
    const address = ref(systemProgram);
    const { result } = mountUseAccountInfo(address, { subscribe: true }, client);

    await vi.waitFor(() =>
      expect(result.accountInfo.value).toEqual(expect.objectContaining({ lamports: 123 })),
    );

    address.value = wrappedSol;
    await flushPromises();

    expect(getAccountInfo).toHaveBeenLastCalledWith(wrappedSol, {
      encoding: "base64",
      commitment: undefined,
    });
    expect(accountNotifications).toHaveBeenLastCalledWith(wrappedSol, {
      encoding: "base64",
      commitment: undefined,
    });
    expect(stream.connectCount()).toBe(2);
  });
});

function createAccountSubscriptionClient(initial: { slot: bigint; value: unknown }) {
  const actionListeners = new Set<() => void>();
  const streamListeners = new Set<() => void>();
  let actionState: {
    data: unknown;
    error: unknown;
    status: "idle" | "running" | "success" | "error";
  } = {
    data: undefined,
    error: undefined,
    status: "idle",
  };
  let streamState: {
    data: unknown;
    error: unknown;
    status: "idle" | "loading" | "loaded" | "error";
  } = {
    data: undefined,
    error: undefined,
    status: "idle",
  };
  let connects = 0;
  let dispatches = 0;

  const actionStore = {
    dispatch() {
      dispatches += 1;
      actionState = {
        data: { context: { slot: initial.slot }, value: initial.value },
        error: undefined,
        status: "success",
      };
      actionListeners.forEach((listener) => listener());
      return Promise.resolve(actionState.data);
    },
    dispatchAsync() {
      return Promise.reject(new Error("unused"));
    },
    getState() {
      return actionState;
    },
    reset() {
      actionState = { data: undefined, error: undefined, status: "idle" };
      actionListeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      actionListeners.add(listener);
      return () => actionListeners.delete(listener);
    },
    withSignal() {
      return actionStore;
    },
  };

  const streamStore = {
    connect() {
      connects += 1;
      streamState = { ...streamState, status: "loading" };
      streamListeners.forEach((listener) => listener());
    },
    getState() {
      return streamState;
    },
    reset() {
      streamState = { data: undefined, error: undefined, status: "idle" };
      streamListeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      streamListeners.add(listener);
      return () => streamListeners.delete(listener);
    },
    withSignal() {
      return streamStore;
    },
  };

  const getAccountInfo = vi.fn(() => ({
    reactiveStore: () => actionStore,
    send: () => Promise.resolve({ context: { slot: initial.slot }, value: initial.value }),
  }));

  const accountNotifications = vi.fn(() => ({ reactiveStore: () => streamStore }));

  const stream = {
    notify(value: unknown, slot: number) {
      streamState = {
        data: { context: { slot: BigInt(slot) }, value },
        error: undefined,
        status: "loaded",
      };
      streamListeners.forEach((listener) => listener());
    },
    fail(error: unknown) {
      streamState = { data: undefined, error, status: "error" };
      streamListeners.forEach((listener) => listener());
    },
    connectCount: () => connects,
    listenerCount: () => streamListeners.size,
    dispatchCount: () => dispatches,
  };

  const client = {
    rpc: { getAccountInfo },
    rpcSubscriptions: { accountNotifications },
  };

  return { getAccountInfo, accountNotifications, stream, client };
}
