import { address, getBase64Decoder, type Address } from "@solana/kit";
import { describe, expect, it, vi } from "vitest";
import { isSolanaError } from "./errors";
import type { SolanaClient } from "./kit";
import {
  decodeProgramAccountResponse,
  fetchProgramAccount,
  parseProgramEventLogs,
  subscribeProgramAccount,
  subscribeProgramEvents,
  type ProgramAccountSnapshot,
  type ProgramCodec,
} from "./program-client";

const ACCOUNT = address("9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin");
const PROGRAM = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const OTHER_PROGRAM = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const SIGNATURE = "5y3oT99mCVVkNk7VvpR9V8JFYStBmMQCiqzHqDgYrAmK" as const;

const codec: ProgramCodec<{ count: number }> = {
  decode: (bytes) => ({ count: bytes[0] ?? 0 }),
};

function accountResponse(owner: Address = PROGRAM, bytes = new Uint8Array([7, 8])) {
  return {
    context: { slot: 42n },
    value: {
      owner,
      lamports: 1_000n,
      data: [getBase64Decoder().decode(new Uint8Array(bytes)), "base64"] as const,
    },
  };
}

function logResponse(logs: string[]) {
  return { context: { slot: 9n }, value: { logs, signature: SIGNATURE, err: null } };
}

function iterable<T>(items: T[], signal?: AbortSignal): AsyncIterable<T> {
  return {
    async *[Symbol.asyncIterator]() {
      for (const item of items) {
        if (signal?.aborted) {
          return;
        }
        yield item;
      }

      if (signal && !signal.aborted) {
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
      }
    },
  };
}

function failingIterable<T>(error: Error): AsyncIterable<T> {
  return {
    [Symbol.asyncIterator]() {
      return { next: () => Promise.reject(error) };
    },
  };
}

function clientWithSubscriptions(
  accountNotifications: (...args: unknown[]) => {
    subscribe: (config: { abortSignal: AbortSignal }) => Promise<AsyncIterable<unknown>>;
  },
  logsNotifications?: (...args: unknown[]) => {
    subscribe: (config: { abortSignal: AbortSignal }) => Promise<AsyncIterable<unknown>>;
  },
): SolanaClient {
  return {
    rpc: {
      getAccountInfo: () => ({ send: () => Promise.resolve(accountResponse()) }),
    },
    rpcSubscriptions: { accountNotifications, logsNotifications },
  } as unknown as SolanaClient;
}

describe("program-client account decoding", () => {
  it("decodes data with slot/address/owner metadata", () => {
    expect(
      decodeProgramAccountResponse(accountResponse(), {
        address: ACCOUNT,
        codec,
        programId: PROGRAM,
      }),
    ).toEqual({
      address: ACCOUNT,
      data: { count: 7 },
      slot: 42,
      exists: true,
      owner: PROGRAM,
      lamports: 1_000n,
    });
  });

  it("reports a missing account without calling the codec", () => {
    const decode = vi.fn();
    expect(
      decodeProgramAccountResponse(
        { context: { slot: 3 }, value: null },
        { address: ACCOUNT, codec: { decode }, programId: PROGRAM },
      ),
    ).toEqual({ address: ACCOUNT, data: null, slot: 3, exists: false });
    expect(decode).not.toHaveBeenCalled();
  });

  it("normalizes owner and decode failures as RPC_FAILURE", () => {
    expect(() =>
      decodeProgramAccountResponse(accountResponse(OTHER_PROGRAM), {
        address: ACCOUNT,
        codec,
        programId: PROGRAM,
      }),
    ).toThrow(expect.objectContaining({ code: "RPC_FAILURE" }));

    expect(() =>
      decodeProgramAccountResponse(accountResponse(), {
        address: ACCOUNT,
        codec: {
          decode: () => {
            throw new Error("bad bytes");
          },
        },
      }),
    ).toThrow(
      expect.objectContaining({
        code: "RPC_FAILURE",
        message: "Could not decode program account data",
      }),
    );
  });

  it("rejects malformed inputs with INVALID_INPUT", () => {
    expect(() =>
      decodeProgramAccountResponse(accountResponse(), { address: "nope" as Address, codec }),
    ).toThrow(expect.objectContaining({ code: "INVALID_INPUT" }));
    expect(() =>
      decodeProgramAccountResponse(accountResponse(), {
        address: ACCOUNT,
        codec: {} as typeof codec,
      }),
    ).toThrow(expect.objectContaining({ code: "INVALID_INPUT" }));
  });
});

describe("program-client fetch", () => {
  it("fetches and decodes an account", async () => {
    const client = {
      rpc: { getAccountInfo: vi.fn(() => ({ send: () => Promise.resolve(accountResponse()) })) },
    } as unknown as SolanaClient;

    const result = await fetchProgramAccount(client, { address: ACCOUNT, codec });
    expect(result.data).toEqual({ count: 7 });
    expect(client.rpc.getAccountInfo).toHaveBeenCalledWith(ACCOUNT, {
      encoding: "base64",
      commitment: undefined,
    });
  });

  it("fails fast on a missing RPC method and normalizes transport errors", async () => {
    await expect(
      fetchProgramAccount({} as SolanaClient, { address: ACCOUNT, codec }),
    ).rejects.toThrow(
      expect.objectContaining({ code: "MISSING_CLIENT_CAPABILITY", feature: "rpc.getAccountInfo" }),
    );

    const client = {
      rpc: {
        getAccountInfo: () => ({
          send: () => Promise.reject(new Error("offline")),
        }),
      },
    } as unknown as SolanaClient;
    await expect(fetchProgramAccount(client, { address: ACCOUNT, codec })).rejects.toThrow(
      expect.objectContaining({ code: "RPC_FAILURE" }),
    );
  });

  it("forwards the abort signal and rethrows the abort reason", async () => {
    const controller = new AbortController();
    const reason = new Error("cancelled");
    controller.abort(reason);

    await expect(
      fetchProgramAccount(
        {} as SolanaClient,
        { address: ACCOUNT, codec },
        { abortSignal: controller.signal },
      ),
    ).rejects.toBe(reason);
  });
});

describe("program-client account subscriptions", () => {
  it("delivers decoded updates and aborts on unsubscribe", async () => {
    let streamSignal: AbortSignal | undefined;
    const client = clientWithSubscriptions(() => ({
      subscribe: (config: { abortSignal: AbortSignal }) => {
        streamSignal = config.abortSignal;
        return Promise.resolve(
          iterable(
            [accountResponse(), accountResponse(PROGRAM, new Uint8Array([9]))],
            streamSignal,
          ),
        );
      },
    }));

    const updates: ProgramAccountSnapshot<{ count: number }>[] = [];
    const unsubscribe = await subscribeProgramAccount(
      client,
      { address: ACCOUNT, codec },
      (next) => {
        updates.push(next);
      },
    );
    await vi.waitFor(() => expect(updates).toHaveLength(2));
    expect(updates.map((update) => update.data)).toEqual([{ count: 7 }, { count: 9 }]);

    unsubscribe();
    expect(streamSignal?.aborted).toBe(true);
  });

  it("reports late subscription errors through onError", async () => {
    const client = clientWithSubscriptions(() => ({
      subscribe: () => Promise.resolve(failingIterable(new Error("socket died"))),
    }));
    const onError = vi.fn<(error: unknown) => void>();

    await subscribeProgramAccount(client, { address: ACCOUNT, codec }, () => undefined, {
      onError,
    });
    await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
    const [firstCall] = onError.mock.calls;
    expect(firstCall?.[0]).toMatchObject({ code: "RPC_FAILURE" });
    expect(isSolanaError(firstCall?.[0])).toBe(true);
  });

  it("requires the subscription capability", async () => {
    await expect(
      subscribeProgramAccount({} as SolanaClient, { address: ACCOUNT, codec }, () => undefined),
    ).rejects.toThrow(expect.objectContaining({ code: "MISSING_CLIENT_CAPABILITY" }));
  });
});

describe("program-client events", () => {
  it("parses only data emitted by the requested program, including nested CPIs", () => {
    const logs = [
      `Program ${PROGRAM} invoke [1]`,
      "Program data: AQID",
      `Program ${OTHER_PROGRAM} invoke [2]`,
      "Program data: Bwg=",
      `Program ${OTHER_PROGRAM} success`,
      `Program ${PROGRAM} success`,
    ];

    expect(
      parseProgramEventLogs(logs, {
        programId: PROGRAM,
        codec: { decode: (bytes) => bytes[0] ?? 0 },
      }),
    ).toEqual([1]);
  });

  it("ignores user logs that contain success or failed", () => {
    const logs = [
      `Program ${PROGRAM} invoke [1]`,
      "Program log: success",
      "Program data: AQID",
      "Program log: failed to open file",
      `Program ${PROGRAM} success`,
    ];

    expect(
      parseProgramEventLogs(logs, {
        programId: PROGRAM,
        codec: { decode: (bytes) => bytes[0] ?? 0 },
      }),
    ).toEqual([1]);
  });

  it("normalizes malformed event bytes", () => {
    expect(() =>
      parseProgramEventLogs([`Program ${PROGRAM} invoke [1]`, "Program data: !!!"], {
        programId: PROGRAM,
        codec,
      }),
    ).toThrow(expect.objectContaining({ code: "RPC_FAILURE" }));
  });

  it("subscribes with a program mention filter and decodes event batches", async () => {
    let filter: unknown;
    const client = clientWithSubscriptions(
      () => ({ subscribe: () => Promise.resolve(iterable([])) }),
      (...args) => {
        filter = args[0];
        return {
          subscribe: () =>
            Promise.resolve(
              iterable([
                logResponse([
                  `Program ${PROGRAM} invoke [1]`,
                  "Program data: Bwg=",
                  `Program ${PROGRAM} success`,
                ]),
              ]),
            ),
        };
      },
    );
    const listener = vi.fn();

    const unsubscribe = await subscribeProgramEvents(
      client,
      { programId: PROGRAM, codec: { decode: (bytes) => bytes[0] ?? 0 } },
      listener,
    );
    await vi.waitFor(() => expect(listener).toHaveBeenCalledOnce());

    expect(filter).toEqual({ mentions: [PROGRAM] });
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ events: [7], signature: SIGNATURE, err: null }),
    );
    unsubscribe();
  });

  it("requires the logs subscription capability", async () => {
    await expect(
      subscribeProgramEvents({} as SolanaClient, { programId: PROGRAM, codec }, () => undefined),
    ).rejects.toThrow(expect.objectContaining({ code: "MISSING_CLIENT_CAPABILITY" }));
  });
});
