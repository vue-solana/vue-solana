// @vitest-environment node
import {
  address,
  getBase64Decoder,
  type Address,
  type ReactiveActionState,
  type ReactiveState,
  type ReadonlyUint8Array,
  type SolanaRpcResponse,
} from "@vue-solana/core/kit";
import type { ProgramAccountInput } from "@vue-solana/core/program-client";
import { describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { MissingClientCapabilityError } from "./useClientCapability";
import { useProgramAccount } from "./useProgramAccount";

const ACCOUNT = address("9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin");
const PROGRAM = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const codec = {
  decode: (bytes: ReadonlyUint8Array | Uint8Array) => ({ count: bytes[0] ?? 0 }),
};

const { clientMock } = vi.hoisted(() => ({
  clientMock: { rpc: {}, rpcSubscriptions: {} } as Record<string, unknown>,
}));

vi.mock("./useSolanaClient", () => ({
  useSolanaClient: () => ({ client: clientMock, rpc: clientMock.rpc }),
}));

type AccountValue = {
  data: readonly [string, "base64"];
  owner: Address;
  lamports: bigint;
};

function response(count: number, slot = 7): SolanaRpcResponse<AccountValue | null> {
  return {
    context: { slot: BigInt(slot) },
    value: {
      data: [getBase64Decoder().decode(new Uint8Array([count])), "base64"],
      owner: PROGRAM,
      lamports: 1_000n,
    },
  };
}

function setupInScope<TResult>(setup: () => TResult) {
  let result: TResult | undefined;
  const scope = effectScope();
  scope.run(() => {
    result = setup();
  });
  if (!result) {
    throw new Error("setup did not initialize a result");
  }
  return { result, scope };
}

function installLiveSources(initial: SolanaRpcResponse<AccountValue | null>) {
  const actionListeners = new Set<() => void>();
  const streamListeners = new Set<() => void>();
  let actionState: ReactiveActionState<SolanaRpcResponse<AccountValue | null>> = {
    data: undefined,
    error: undefined,
    status: "idle",
  };
  let streamState: ReactiveState<SolanaRpcResponse<AccountValue | null>> = {
    data: undefined,
    error: undefined,
    status: "idle",
  };
  let resets = 0;

  const actionStore = {
    dispatch: () => {
      actionState = { data: initial, error: undefined, status: "success" };
      actionListeners.forEach((listener) => listener());
      return Promise.resolve(initial);
    },
    dispatchAsync: () => Promise.reject(new Error("unused")),
    getState: () => actionState,
    reset: () => {
      actionState = { data: undefined, error: undefined, status: "idle" };
      actionListeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      actionListeners.add(listener);
      return () => actionListeners.delete(listener);
    },
    withSignal: () => actionStore,
  };

  const streamStore = {
    connect: () => undefined,
    getState: () => streamState,
    reset: () => {
      resets += 1;
      streamState = { data: undefined, error: undefined, status: "idle" };
      streamListeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      streamListeners.add(listener);
      return () => streamListeners.delete(listener);
    },
    withSignal: () => streamStore,
  };

  clientMock.rpc = {
    getAccountInfo: vi.fn(() => ({
      reactiveStore: () => actionStore,
      send: () => Promise.resolve(initial),
    })),
  };
  clientMock.rpcSubscriptions = {
    accountNotifications: vi.fn(() => ({ reactiveStore: () => streamStore })),
  };

  return {
    notify: (next: SolanaRpcResponse<AccountValue | null>) => {
      streamState = { data: next, error: undefined, status: "loaded" };
      streamListeners.forEach((listener) => listener());
    },
    resetCount: () => resets,
    streamListeners: () => streamListeners.size,
  };
}

describe("useProgramAccount", () => {
  it("decodes an account and follows notification updates", async () => {
    const sources = installLiveSources(response(3));
    const { result, scope } = setupInScope(() =>
      useProgramAccount({ address: ACCOUNT, codec, programId: PROGRAM }),
    );

    await vi.waitFor(() => expect(result.data.value?.data).toEqual({ count: 3 }));
    expect(result.data.value).toMatchObject({ address: ACCOUNT, slot: 7, exists: true });
    expect(result.status.value).toBe("loaded");

    sources.notify(response(9, 8));
    expect(result.data.value?.data).toEqual({ count: 9 });
    expect(result.data.value?.slot).toBe(8);

    expect(sources.streamListeners()).toBe(1);
    scope.stop();
    expect(sources.streamListeners()).toBe(0);
  });

  it("supports a one-shot fetch without subscriptions", async () => {
    clientMock.rpc = {
      getAccountInfo: vi.fn(() => ({ send: () => Promise.resolve(response(5)) })),
    };
    delete clientMock.rpcSubscriptions;
    const input = ref<ProgramAccountInput<{ count: number }> | null>({
      address: ACCOUNT,
      codec,
    });
    const { result } = setupInScope(() => useProgramAccount(input, { subscribe: false }));

    await vi.waitFor(() => expect(result.data.value?.data).toEqual({ count: 5 }));
    expect(result.status.value).toBe("loaded");

    input.value = null;
    await nextTick();
    expect(result.data.value).toBeUndefined();
    expect(result.status.value).toBe("disabled");
  });

  it("refresh() keeps getAbortSignal on the one-shot path", async () => {
    const factory = vi.fn(() => undefined);
    clientMock.rpc = {
      getAccountInfo: vi.fn(() => ({ send: () => Promise.resolve(response(5)) })),
    };
    delete clientMock.rpcSubscriptions;
    const { result } = setupInScope(() =>
      useProgramAccount({ address: ACCOUNT, codec }, { subscribe: false, getAbortSignal: factory }),
    );

    await vi.waitFor(() => expect(result.data.value?.data).toEqual({ count: 5 }));
    expect(factory).toHaveBeenCalledTimes(1);

    await result.refresh();
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("refresh() keeps getAbortSignal on the live path", async () => {
    const factory = vi.fn(() => undefined);
    installLiveSources(response(3));
    const { result } = setupInScope(() =>
      useProgramAccount(
        { address: ACCOUNT, codec, programId: PROGRAM },
        { getAbortSignal: factory },
      ),
    );

    await vi.waitFor(() => expect(result.data.value?.data).toEqual({ count: 3 }));
    expect(factory).toHaveBeenCalledTimes(1);

    result.refresh();
    await vi.waitFor(() => expect(factory).toHaveBeenCalledTimes(2));
  });

  it("fails fast when the account RPC method is missing", () => {
    clientMock.rpc = {};
    clientMock.rpcSubscriptions = { accountNotifications: vi.fn() };
    expect(() => setupInScope(() => useProgramAccount({ address: ACCOUNT, codec }))).toThrow(
      MissingClientCapabilityError,
    );
  });

  it("fails fast when the account subscription method is missing", () => {
    clientMock.rpc = { getAccountInfo: vi.fn() };
    clientMock.rpcSubscriptions = {};
    expect(() => setupInScope(() => useProgramAccount({ address: ACCOUNT, codec }))).toThrow(
      MissingClientCapabilityError,
    );
  });
});
