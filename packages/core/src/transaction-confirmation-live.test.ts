// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Signature } from "@solana/kit";
import { SolanaError } from "./errors";
import type { SolanaClient } from "./kit";
import { confirmTransactionSignatureLive } from "./transaction-confirmation-live";

const SIGNATURE = "signature" as Signature;

interface NotificationStream {
  iterable: AsyncIterable<unknown>;
  push: (value: unknown) => void;
  end: () => void;
  closed: () => boolean;
  bindAbort: (signal: AbortSignal) => void;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("confirmTransactionSignatureLive", () => {
  it("resolves immediately when the initial getSignatureStatuses seed already meets commitment", async () => {
    const client = createLiveClient({
      seedStatus: {
        slot: 10n,
        confirmations: 2n,
        err: null,
        confirmationStatus: "confirmed",
      },
    });

    await expect(confirmTransactionSignatureLive(client, SIGNATURE)).resolves.toEqual({
      signature: SIGNATURE,
      commitment: "confirmed",
      status: {
        slot: 10n,
        confirmations: 2n,
        err: null,
        confirmationStatus: "confirmed",
      },
    });
    expect(client.rpc.getSignatureStatuses).toHaveBeenCalledWith([SIGNATURE], {
      searchTransactionHistory: false,
    });
    expect(client.rpcSubscriptions.signatureNotifications).toHaveBeenCalledWith(SIGNATURE, {
      commitment: "confirmed",
    });
  });

  it("forwards searchTransactionHistory and commitment to the seed read and subscription", async () => {
    const client = createLiveClient({
      seedStatus: { slot: 20n, confirmations: null, err: null, confirmationStatus: "finalized" },
    });

    await expect(
      confirmTransactionSignatureLive(client, SIGNATURE, {
        commitment: "finalized",
        searchTransactionHistory: true,
      }),
    ).resolves.toMatchObject({ commitment: "finalized" });

    expect(client.rpc.getSignatureStatuses).toHaveBeenCalledWith([SIGNATURE], {
      searchTransactionHistory: true,
    });
    expect(client.rpcSubscriptions.signatureNotifications).toHaveBeenCalledWith(SIGNATURE, {
      commitment: "finalized",
    });
  });

  it("resolves when a websocket notification arrives at the requested commitment", async () => {
    const stream = createNotificationStream();
    const client = createLiveClient({ notificationStream: stream });

    const confirmation = confirmTransactionSignatureLive(client, SIGNATURE, {
      commitment: "finalized",
    });

    stream.push({ context: { slot: 42n }, value: { err: null } });

    await expect(confirmation).resolves.toEqual({
      signature: SIGNATURE,
      commitment: "finalized",
      status: {
        slot: 42n,
        confirmations: null,
        err: null,
        confirmationStatus: "finalized",
      },
    });
    expect(stream.closed()).toBe(true);
  });

  it("rejects with TRANSACTION_FAILED when a notification carries an error", async () => {
    const stream = createNotificationStream();
    const client = createLiveClient({ notificationStream: stream });
    const err = { InstructionError: [0, "Custom"] };

    const confirmation = confirmTransactionSignatureLive(client, SIGNATURE);
    stream.push({ context: { slot: 12n }, value: { err } });

    await expect(confirmation).rejects.toMatchObject({
      code: "TRANSACTION_FAILED",
      cause: err,
    });
    expect(stream.closed()).toBe(true);
  });

  it("rejects with TRANSACTION_NOT_FOUND when no status appears before the deadline", async () => {
    vi.useFakeTimers();
    const client = createLiveClient({ seedStatus: null });

    const promise = confirmTransactionSignatureLive(client, SIGNATURE, { timeoutMs: 10 });
    const rejection = expect(promise).rejects.toMatchObject({
      code: "TRANSACTION_NOT_FOUND",
    });

    await vi.runAllTimersAsync();
    await rejection;
  });

  it("rejects with TRANSACTION_TIMEOUT when a status appears but never reaches commitment", async () => {
    vi.useFakeTimers();
    const client = createLiveClient({
      seedStatus: { slot: 10n, confirmations: 0n, err: null, confirmationStatus: "processed" },
    });

    const promise = confirmTransactionSignatureLive(client, SIGNATURE, { timeoutMs: 10 });
    const rejection = expect(promise).rejects.toMatchObject({
      code: "TRANSACTION_TIMEOUT",
    });

    await vi.runAllTimersAsync();
    await rejection;
  });

  it("rejects with the signal reason when aborted mid-wait", async () => {
    vi.useFakeTimers();
    const stream = createNotificationStream();
    const client = createLiveClient({ notificationStream: stream });
    const controller = new AbortController();

    const promise = confirmTransactionSignatureLive(client, SIGNATURE, {
      timeoutMs: 60_000,
      abortSignal: controller.signal,
    });
    const rejection = expect(promise).rejects.toMatchObject({ name: "AbortError" });

    controller.abort();
    await vi.runAllTimersAsync();
    await rejection;
    expect(stream.closed()).toBe(true);
  });

  it("rejects with the caller-supplied abort reason and handles pre-aborted signals", async () => {
    const stream = createNotificationStream();
    const client = createLiveClient({ notificationStream: stream });
    const reason = new Error("stop");
    const controller = new AbortController();

    const promise = confirmTransactionSignatureLive(client, SIGNATURE, {
      abortSignal: controller.signal,
    });
    controller.abort(reason);
    await expect(promise).rejects.toBe(reason);
    expect(stream.closed()).toBe(true);

    const preAborted = new AbortController();
    preAborted.abort(reason);
    await expect(
      confirmTransactionSignatureLive(client, SIGNATURE, { abortSignal: preAborted.signal }),
    ).rejects.toBe(reason);
  });

  it("throws INVALID_INPUT for an invalid timeout without touching RPC", async () => {
    const client = createLiveClient();

    await expect(
      confirmTransactionSignatureLive(client, SIGNATURE, { timeoutMs: Number.NaN }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(client.rpc.getSignatureStatuses).not.toHaveBeenCalled();
    expect(client.rpcSubscriptions.signatureNotifications).not.toHaveBeenCalled();
  });

  it("rejects MISSING_CLIENT_CAPABILITY when rpcSubscriptions is absent", async () => {
    const client = {
      rpc: { getSignatureStatuses: vi.fn() },
    } as unknown as SolanaClient;

    await expect(confirmTransactionSignatureLive(client, SIGNATURE)).rejects.toMatchObject({
      code: "MISSING_CLIENT_CAPABILITY",
      message: expect.stringContaining("subscribe: false"),
    });
  });

  it("gates resolution on lastValidBlockHeight when supplied", async () => {
    const stream = createNotificationStream();
    const client = createLiveClient({
      notificationStream: stream,
      blockHeights: [100n, 105n],
    });

    const confirmation = confirmTransactionSignatureLive(client, SIGNATURE, {
      lastValidBlockHeight: 105n,
    });

    stream.push({ context: { slot: 42n }, value: { err: null } });

    await expect(confirmation).resolves.toMatchObject({
      signature: SIGNATURE,
      commitment: "confirmed",
    });
    expect(client.rpc.getBlockHeight).toHaveBeenCalledTimes(2);
  });

  it("rejects TRANSACTION_TIMEOUT when block height exceeds lastValidBlockHeight", async () => {
    const stream = createNotificationStream();
    const client = createLiveClient({
      notificationStream: stream,
      blockHeights: [106n],
    });

    const confirmation = confirmTransactionSignatureLive(client, SIGNATURE, {
      lastValidBlockHeight: 105n,
    });
    stream.push({ context: { slot: 42n }, value: { err: null } });

    await expect(confirmation).rejects.toBeInstanceOf(SolanaError);
    await expect(confirmation).rejects.toMatchObject({ code: "TRANSACTION_TIMEOUT" });
  });

  it("normalizes transport errors from the seed read to RPC_FAILURE", async () => {
    const client = createLiveClient({ seedError: new Error("RPC down") });

    await expect(confirmTransactionSignatureLive(client, SIGNATURE)).rejects.toMatchObject({
      code: "RPC_FAILURE",
      cause: expect.objectContaining({ message: "RPC down" }),
    });
  });
});

function createLiveClient(
  config: {
    seedStatus?: unknown;
    seedError?: unknown;
    notificationStream?: NotificationStream;
    blockHeights?: bigint[];
  } = {},
) {
  const stream = config.notificationStream ?? createNotificationStream();
  const seedSend = config.seedError
    ? vi.fn().mockRejectedValue(config.seedError)
    : vi.fn().mockResolvedValue({ value: [config.seedStatus ?? null] });
  const blockHeights = config.blockHeights ?? [];
  let blockHeightCalls = 0;

  return {
    rpc: {
      getSignatureStatuses: vi.fn(() => ({ send: seedSend })),
      getBlockHeight: vi.fn(() => ({
        send: vi.fn().mockImplementation(async () => {
          const value = blockHeights[blockHeightCalls] ?? blockHeights.at(-1) ?? 0n;
          blockHeightCalls += 1;
          return value;
        }),
      })),
    },
    rpcSubscriptions: {
      signatureNotifications: vi.fn(() => ({
        subscribe: vi.fn((subscribeConfig: { abortSignal: AbortSignal }) => {
          stream.bindAbort(subscribeConfig.abortSignal);
          return stream.iterable;
        }),
      })),
    },
  } as unknown as SolanaClient & {
    rpc: {
      getSignatureStatuses: ReturnType<typeof vi.fn>;
      getBlockHeight: ReturnType<typeof vi.fn>;
    };
    rpcSubscriptions: {
      signatureNotifications: ReturnType<typeof vi.fn>;
    };
  };
}

function createNotificationStream(): NotificationStream {
  const pending: unknown[] = [];
  const waiters: Array<(result: IteratorResult<unknown>) => void> = [];
  let done = false;
  let abortSignal: AbortSignal | undefined;

  const iterable: AsyncIterable<unknown> = {
    [Symbol.asyncIterator]() {
      return {
        next() {
          if (pending.length > 0) {
            return Promise.resolve({ value: pending.shift(), done: false });
          }

          if (done) {
            return Promise.resolve({ value: undefined, done: true });
          }

          return new Promise((resolve) => {
            waiters.push(resolve);
          });
        },
        async return() {
          done = true;
          while (waiters.length > 0) {
            waiters.shift()?.({ value: undefined, done: true });
          }
          return { value: undefined, done: true };
        },
      };
    },
  };

  return {
    iterable,
    push(value: unknown) {
      if (done) return;
      const waiter = waiters.shift();
      if (waiter) {
        waiter({ value, done: false });
      } else {
        pending.push(value);
      }
    },
    end() {
      done = true;
      while (waiters.length > 0) {
        waiters.shift()?.({ value: undefined, done: true });
      }
    },
    closed() {
      return done || Boolean(abortSignal?.aborted);
    },
    bindAbort(signal: AbortSignal) {
      abortSignal = signal;
      signal.addEventListener("abort", () => this.end(), { once: true });
    },
  };
}
