import type { Address, Commitment, ReadonlyUint8Array, Signature } from "@solana/kit";
import { getBase64Encoder, isAddress } from "@solana/kit";
import { createSolanaError, normalizeSolanaError, type SolanaError } from "./errors";
import type { SolanaClient, SolanaRpcClient } from "./kit";

/**
 * The slice of a Codama/Kit generated account codec that the readers need.
 * A Kit `Codec`/`Decoder`, or a generated `getXDecoder()`, satisfies it directly.
 */
export interface ProgramCodec<TData> {
  readonly decode: (bytes: Uint8Array, offset?: number) => TData;
}

/** Account address + codec as supplied by a generated program client. */
export interface ProgramAccountInput<TData> {
  address: Address;
  codec: ProgramCodec<TData>;
  /** Expected account owner. When set, a mismatched account is an RPC failure. */
  programId?: Address;
}

/** A decoded account with the RPC envelope metadata apps need for cache keys. */
export interface ProgramAccountSnapshot<TData> {
  address: Address;
  data: TData | null;
  slot: number;
  exists: boolean;
  owner?: Address;
  lamports?: bigint;
}

/** Program id + event codec from a generated client. */
export interface ProgramEventInput<TEvent> {
  programId: Address;
  codec: ProgramCodec<TEvent>;
}

/** Decoded events for one log notification. */
export interface ProgramEventNotification<TEvent> {
  events: TEvent[];
  signature: Signature;
  err: unknown | null;
}

export interface ProgramClientReadOptions {
  commitment?: Commitment;
  abortSignal?: AbortSignal;
}

/** Subscription options add an error channel for failures after the first notification. */
export interface ProgramClientSubscribeOptions extends ProgramClientReadOptions {
  onError?: (error: SolanaError) => void;
}

type AccountInfoResponse = {
  context: { slot: bigint | number };
  value: {
    data: readonly [string, string] | Uint8Array | ReadonlyUint8Array;
    owner: Address;
    lamports: bigint;
  } | null;
};

type LogNotification = {
  value: {
    logs: readonly string[];
    signature: Signature;
    err: unknown | null;
  };
  context?: { slot: bigint | number };
};

function assertAddress(value: unknown, name: string): asserts value is Address {
  if (typeof value !== "string" || !isAddress(value)) {
    throw createSolanaError("INVALID_INPUT", `${name} must be a valid Solana address`);
  }
}

function assertCodec<TData>(
  codec: ProgramCodec<TData> | undefined,
): asserts codec is ProgramCodec<TData> {
  if (typeof codec?.decode !== "function") {
    throw createSolanaError("INVALID_INPUT", "codec must provide a decode(bytes) method");
  }
}

function assertAccountInput<TData>(input: ProgramAccountInput<TData> | null | undefined) {
  if (!input || typeof input !== "object") {
    throw createSolanaError("INVALID_INPUT", "A program account input is required");
  }
  assertAddress(input.address, "address");
  assertCodec(input.codec);
  if (input.programId !== undefined) {
    assertAddress(input.programId, "programId");
  }
}

function assertEventInput<TEvent>(input: ProgramEventInput<TEvent> | null | undefined) {
  if (!input || typeof input !== "object") {
    throw createSolanaError("INVALID_INPUT", "A program event input is required");
  }
  assertAddress(input.programId, "programId");
  assertCodec(input.codec);
}

function missingCapability(method: string): never {
  throw createSolanaError(
    "MISSING_CLIENT_CAPABILITY",
    `The client does not provide ${method}; use a client with RPC subscriptions`,
    { feature: method },
  );
}

function slotOf(value: bigint | number | undefined): number {
  return typeof value === "bigint" ? Number(value) : (value ?? 0);
}

/**
 * Decode one `getAccountInfo`/`accountNotifications` account value into typed
 * data plus address metadata. Pure and RPC-free, for composables that already
 * own the `SolanaRpcResponse` slot envelope.
 */
export function decodeProgramAccountValue<TData>(
  account: AccountInfoResponse["value"],
  input: ProgramAccountInput<TData>,
): Omit<ProgramAccountSnapshot<TData>, "slot"> {
  assertAccountInput(input);

  if (!account) {
    return { address: input.address, data: null, exists: false };
  }

  if (input.programId && account.owner !== input.programId) {
    throw createSolanaError(
      "RPC_FAILURE",
      `Account ${input.address} is owned by ${account.owner}, expected ${input.programId}`,
    );
  }

  try {
    const raw = account.data as unknown;
    let bytes: Uint8Array;

    if (Array.isArray(raw) && typeof raw[0] === "string") {
      bytes = Uint8Array.from(getBase64Encoder().encode(raw[0]));
    } else if (raw instanceof Uint8Array) {
      bytes = raw;
    } else {
      throw new Error("Unsupported program account data encoding");
    }

    return {
      address: input.address,
      data: input.codec.decode(bytes),
      exists: true,
      owner: account.owner,
      lamports: account.lamports,
    };
  } catch (cause) {
    throw normalizeSolanaError(cause, "RPC_FAILURE", "Could not decode program account data");
  }
}

/** Decode a full `getAccountInfo` response into a typed snapshot with its slot. */
export function decodeProgramAccountResponse<TData>(
  response: AccountInfoResponse,
  input: ProgramAccountInput<TData>,
): ProgramAccountSnapshot<TData> {
  return {
    ...decodeProgramAccountValue(response.value, input),
    slot: slotOf(response.context?.slot),
  };
}

/** Fetch and decode one generated-client account. */
export async function fetchProgramAccount<TData>(
  client: SolanaRpcClient,
  input: ProgramAccountInput<TData>,
  options: ProgramClientReadOptions = {},
): Promise<ProgramAccountSnapshot<TData>> {
  assertAccountInput(input);
  options.abortSignal?.throwIfAborted();

  const getAccountInfo = client.rpc?.getAccountInfo;

  if (typeof getAccountInfo !== "function") {
    missingCapability("rpc.getAccountInfo");
  }

  try {
    const request = getAccountInfo.call(client.rpc, input.address, {
      encoding: "base64",
      commitment: options.commitment,
    });
    const response = await (options.abortSignal
      ? request.send({ abortSignal: options.abortSignal })
      : request.send());

    options.abortSignal?.throwIfAborted();

    return decodeProgramAccountResponse(response as AccountInfoResponse, input);
  } catch (cause) {
    if (options.abortSignal?.aborted) {
      throw options.abortSignal.reason ?? cause;
    }

    throw normalizeSolanaError(cause, "RPC_FAILURE");
  }
}

/**
 * Subscribe to decoded updates for one generated-client account. The returned
 * function aborts the stream; a caller-provided signal also ends it.
 */
export async function subscribeProgramAccount<TData>(
  client: SolanaClient,
  input: ProgramAccountInput<TData>,
  listener: (account: ProgramAccountSnapshot<TData>) => void,
  options: ProgramClientSubscribeOptions = {},
): Promise<() => void> {
  assertAccountInput(input);
  if (typeof listener !== "function") {
    throw createSolanaError("INVALID_INPUT", "A listener function is required");
  }
  options.abortSignal?.throwIfAborted();

  const accountNotifications = client.rpcSubscriptions?.accountNotifications;

  if (typeof accountNotifications !== "function") {
    missingCapability("rpcSubscriptions.accountNotifications");
  }

  return listenToNotifications(
    client.rpcSubscriptions,
    (subscriptions) =>
      accountNotifications.call(subscriptions, input.address, {
        encoding: "base64",
        commitment: options.commitment,
      }) as unknown as {
        subscribe: (config: {
          abortSignal: AbortSignal;
        }) => Promise<AsyncIterable<AccountInfoResponse>>;
      },
    (notification: AccountInfoResponse) => {
      listener(decodeProgramAccountResponse(notification, input));
    },
    options,
  );
}

const PROGRAM_INVOKE = /^Program ([1-9A-HJ-NP-Za-km-z]+) invoke \[(\d+)\]$/;
const PROGRAM_CLOSE = /^Program ([1-9A-HJ-NP-Za-km-z]+) (success|failed(?::.*)?)$/;
const PROGRAM_DATA = /^Program data: (\S+)$/;

/**
 * Decode `Program data:` lines for a program from a `logsNotifications` value.
 * Lines from nested programs are ignored; the codec owns discriminator checks.
 */
export function parseProgramEventLogs<TEvent>(
  logs: readonly string[],
  input: ProgramEventInput<TEvent>,
): TEvent[] {
  assertEventInput(input);
  const events: TEvent[] = [];
  const stack: string[] = [];

  for (const line of logs) {
    const invoke = PROGRAM_INVOKE.exec(line);

    if (invoke) {
      stack[Number(invoke[2]) - 1] = invoke[1] ?? "";
      stack.length = Number(invoke[2]);
      continue;
    }

    // Each invoke line opens a frame (including nested CPIs); only a matching
    // runtime success/failed line closes it. User `Program log:` lines can
    // contain words such as "success" and must not pop the stack.
    const close = PROGRAM_CLOSE.exec(line);

    if (close && close[1] === stack.at(-1)) {
      stack.pop();
      continue;
    }

    const data = PROGRAM_DATA.exec(line);

    if (data && stack.at(-1) === input.programId) {
      try {
        events.push(input.codec.decode(Uint8Array.from(getBase64Encoder().encode(data[1] ?? ""))));
      } catch (cause) {
        throw normalizeSolanaError(cause, "RPC_FAILURE", "Could not decode program event data");
      }
    }
  }

  return events;
}

/** Subscribe to decoded program events via `logsNotifications`. */
export async function subscribeProgramEvents<TEvent>(
  client: SolanaClient,
  input: ProgramEventInput<TEvent>,
  listener: (notification: ProgramEventNotification<TEvent>) => void,
  options: ProgramClientSubscribeOptions = {},
): Promise<() => void> {
  assertEventInput(input);
  if (typeof listener !== "function") {
    throw createSolanaError("INVALID_INPUT", "A listener function is required");
  }
  options.abortSignal?.throwIfAborted();

  const logsNotifications = client.rpcSubscriptions?.logsNotifications;

  if (typeof logsNotifications !== "function") {
    missingCapability("rpcSubscriptions.logsNotifications");
  }

  return listenToNotifications(
    client.rpcSubscriptions,
    (subscriptions) =>
      logsNotifications.call(
        subscriptions,
        { mentions: [input.programId] },
        {
          commitment: options.commitment,
        },
      ) as unknown as {
        subscribe: (config: {
          abortSignal: AbortSignal;
        }) => Promise<AsyncIterable<LogNotification>>;
      },
    (notification: LogNotification) => {
      options.abortSignal?.throwIfAborted();
      const events = parseProgramEventLogs(notification.value.logs, input);

      if (events.length > 0) {
        listener({
          events,
          signature: notification.value.signature,
          err: notification.value.err,
        });
      }
    },
    options,
  );
}

async function listenToNotifications<TNotification>(
  subscriptions: NonNullable<SolanaClient["rpcSubscriptions"]>,
  request: (source: NonNullable<SolanaClient["rpcSubscriptions"]>) => {
    subscribe: (config: { abortSignal: AbortSignal }) => Promise<AsyncIterable<TNotification>>;
  },
  onNotification: (notification: TNotification) => void,
  options: ProgramClientSubscribeOptions,
): Promise<() => void> {
  const controller = new AbortController();
  const abortSignal = options.abortSignal
    ? AbortSignal.any([controller.signal, options.abortSignal])
    : controller.signal;

  try {
    const notifications = await request(subscriptions).subscribe({ abortSignal });

    void (async () => {
      try {
        for await (const notification of notifications) {
          if (abortSignal.aborted) {
            break;
          }

          onNotification(notification);
        }
      } catch (cause) {
        if (!abortSignal.aborted && !isAbortError(cause)) {
          options.onError?.(normalizeSolanaError(cause, "RPC_FAILURE"));
        }
      }
    })();

    return () => controller.abort();
  } catch (cause) {
    if (abortSignal.aborted) {
      throw abortSignal.reason ?? cause;
    }

    throw normalizeSolanaError(cause, "RPC_FAILURE");
  }
}

function isAbortError(cause: unknown): boolean {
  return (
    (cause instanceof DOMException && cause.name === "AbortError") ||
    (typeof cause === "object" && cause !== null && "name" in cause && cause.name === "AbortError")
  );
}
