import { address, type Address, type ReadonlyUint8Array } from "@vue-solana/core/kit";
import { describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { MissingClientCapabilityError } from "./useClientCapability";
import { useProgramEvents } from "./useProgramEvents";

const PROGRAM = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const SIGNATURE = "5y3oT99mCVVkNk7VvpR9V8JFYStBmMQCiqzHqDgYrAmK" as const;

const { clientMock } = vi.hoisted(() => ({
  clientMock: {} as Record<string, unknown>,
}));

vi.mock("./useSolanaClient", () => ({
  useSolanaClient: () => ({ client: clientMock, rpc: clientMock.rpc }),
}));

function logResponse(logs: string[]) {
  return { context: { slot: 1n }, value: { logs, signature: SIGNATURE, err: null } };
}

function iterable<T>(items: T[], signal: AbortSignal): AsyncIterable<T> {
  return {
    async *[Symbol.asyncIterator]() {
      for (const item of items) {
        if (signal.aborted) {
          return;
        }
        yield item;
      }

      if (!signal.aborted) {
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
      }
    },
  };
}

function installLogs(clientSignals: AbortSignal[], batches: string[][] = []) {
  const logsNotifications = vi.fn(() => ({
    subscribe: ({ abortSignal }: { abortSignal: AbortSignal }) => {
      clientSignals.push(abortSignal);
      return Promise.resolve(iterable(batches.map(logResponse), abortSignal));
    },
  }));
  clientMock.rpcSubscriptions = { logsNotifications };
  return logsNotifications;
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

const codec = {
  decode: (bytes: ReadonlyUint8Array | Uint8Array) => bytes[0] ?? 0,
};

describe("useProgramEvents", () => {
  it("decodes and bounds the most recent event batches", async () => {
    const signals: AbortSignal[] = [];
    installLogs(signals, [
      [`Program ${PROGRAM} invoke [1]`, "Program data: AQID", `Program ${PROGRAM} success`],
      [`Program ${PROGRAM} invoke [1]`, "Program data: Bwg=", `Program ${PROGRAM} success`],
    ]);
    const { result, scope } = setupInScope(() =>
      useProgramEvents({ programId: PROGRAM, codec }, { maxEvents: 1 }),
    );

    await vi.waitFor(() => expect(result.status.value).toBe("loaded"));
    await vi.waitFor(() => expect(result.data.value).toEqual([7]));
    expect(result.error.value).toBeNull();

    scope.stop();
    expect(signals[0]?.aborted).toBe(true);
  });

  it("tears down the old stream when the reactive input changes", async () => {
    const signals: AbortSignal[] = [];
    const logsNotifications = installLogs(signals);
    const program = ref<Address>(PROGRAM);
    const { result } = setupInScope(() =>
      useProgramEvents(() => ({ programId: program.value, codec })),
    );

    await vi.waitFor(() => expect(signals).toHaveLength(1));

    program.value = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
    await nextTick();

    await vi.waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0]?.aborted).toBe(true);
    expect(logsNotifications).toHaveBeenCalledTimes(2);
    expect(result.data.value).toEqual([]);
  });

  it("normalizes stream failures and rejects invalid options", async () => {
    clientMock.rpcSubscriptions = {
      logsNotifications: () => ({
        subscribe: () =>
          Promise.resolve({
            [Symbol.asyncIterator]() {
              return { next: () => Promise.reject(new Error("socket died")) };
            },
          }),
      }),
    };
    const { result } = setupInScope(() => useProgramEvents({ programId: PROGRAM, codec }));

    await vi.waitFor(() => expect(result.status.value).toBe("error"));
    expect(result.error.value).toMatchObject({ code: "RPC_FAILURE" });

    expect(() => setupInScope(() => useProgramEvents(null, { maxEvents: 0 }))).toThrowError(
      expect.objectContaining({ code: "INVALID_INPUT" }),
    );
  });

  it("fails fast without RPC subscriptions", () => {
    delete clientMock.rpcSubscriptions;
    expect(() => setupInScope(() => useProgramEvents({ programId: PROGRAM, codec }))).toThrow(
      MissingClientCapabilityError,
    );
  });
});
