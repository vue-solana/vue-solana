import {
  createDefaultRpcTransport,
  isSolanaError as isKitSolanaError,
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
  type RpcResponse,
  type RpcTransport,
} from "@solana/kit";
import { createSolanaError, RpcTransportError } from "./errors";
import type {
  SolanaRpcFailoverStrategy,
  SolanaRpcTransportConfig,
  SolanaRpcRetryContext,
} from "./types";

/** Default total attempt budget once `transport.retry` is configured. */
const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BACKOFF_MS = 200;
const DEFAULT_MAX_BACKOFF_MS = 2_000;

/**
 * JSON-RPC methods that change chain or provider state. The default retry
 * policy never replays them: a caller that opts into retries can still widen
 * the rule through `retryOn`.
 */
const MUTATION_METHODS = new Set(["sendTransaction", "sendRawTransaction", "requestAirdrop"]);

const RATE_LIMIT_PATTERN =
  /(?:^|\b)(?:429|rate.?limit|too many requests|request limit|requests? per (?:second|minute)|capacity exceeded|quota (?:exceeded|exhausted)|throttl)/i;

const NETWORK_PATTERN =
  /failed to fetch|fetch failed|load failed|network ?error|socket hang up|other side closed|econnreset|econnrefused|etimedout|eai_again|enotfound|und_err|connection (?:reset|closed)|timeout|timed out/i;

type RpcTransportConfig = Parameters<RpcTransport>[0];

export interface CreateSolanaRpcTransportConfig {
  /** Ordered HTTP endpoints. The first entry is the primary. */
  endpoints: readonly string[];
  /** Opt-in retry/failover behavior. */
  transport?: SolanaRpcTransportConfig;
}

/**
 * Creates a Kit-compatible HTTP `RpcTransport` that can retry rate-limited
 * requests and fail over across ordered endpoints.
 *
 * With one endpoint and no `transport.retry`, the returned transport is Kit's
 * own `createDefaultRpcTransport` unchanged, so the default client behavior is
 * identical to a manually built one. Failover only runs when `endpoints` has
 * more than one entry; the WebSocket subscription transport is never touched.
 */
export function createSolanaRpcTransport(config: CreateSolanaRpcTransportConfig): RpcTransport {
  const endpoints = validateEndpoints(config.endpoints);
  const retry = config.transport?.retry;
  const failover = config.transport?.failover;
  const strategy = validateStrategy(failover?.strategy);
  const retryOptions = resolveRetryOptions(retry, endpoints.length);

  const transports = endpoints.map((url) => createDefaultRpcTransport({ url }));

  // Exactly the manual `createDefaultRpcTransport({ url })` path: no wrapper,
  // no extra async tick. This is the default for every existing app.
  if (transports.length === 1 && !retry) {
    return transports[0]!;
  }

  return async function solanaRpcTransport<TResponse>(
    request: RpcTransportConfig,
  ): Promise<RpcResponse<TResponse>> {
    const method = getPayloadMethod(request.payload);
    const attempted = new Set<number>();
    let lastError: unknown;
    let lastEndpointIndex = 0;
    let attempts = 0;

    for (let attemptIndex = 0; attemptIndex < retryOptions.maxAttempts; attemptIndex++) {
      request.signal?.throwIfAborted();

      const endpointIndex = selectEndpointIndex(attemptIndex, transports.length, strategy);
      attempted.add(endpointIndex);
      lastEndpointIndex = endpointIndex;
      attempts++;

      const context: SolanaRpcRetryContext = {
        attempt: attemptIndex + 1,
        endpointIndex,
        endpointCount: transports.length,
        method,
        statusCode: undefined,
      };

      try {
        const response = await transports[endpointIndex]!<TResponse>(request);
        // Providers can report rate limits (and other retryable failures) as a
        // JSON-RPC error with HTTP 200. Kit's response transformer throws those
        // after the transport returns, so inspect the parsed payload here and
        // classify the provider error itself, not this transport's sentinel.
        const rpcError = getRpcResponseError(response);

        if (rpcError && shouldRetry(rpcError.rpcError, context, retry)) {
          // Already classified: the catch block must not ask `retryOn` twice.
          throw rpcError;
        }

        return response;
      } catch (error) {
        lastError = error instanceof RetryableRpcResponseError ? error.rpcError : error;

        if (isAbortError(error, request.signal)) {
          throw error;
        }

        context.statusCode = getHttpStatus(error);

        if (!(error instanceof RetryableRpcResponseError) && !shouldRetry(error, context, retry)) {
          // A non-retryable failure is the caller's real error: do not mask a
          // provider validation error behind a generic RPC_FAILURE.
          throw error;
        }

        if (attemptIndex + 1 >= retryOptions.maxAttempts) {
          break;
        }

        const nextEndpointIndex = selectEndpointIndex(
          attemptIndex + 1,
          transports.length,
          strategy,
        );
        const delayMs = resolveDelayMs(attemptIndex + 1, error, retry, retryOptions);

        if (nextEndpointIndex !== endpointIndex) {
          failover?.onFailover?.({
            attempt: attemptIndex + 1,
            fromEndpointIndex: endpointIndex,
            toEndpointIndex: nextEndpointIndex,
            statusCode: context.statusCode,
            method,
          });
        }

        retry?.onRetry?.({
          attempt: attemptIndex + 1,
          nextAttempt: attemptIndex + 2,
          delayMs,
          endpointIndex,
          statusCode: context.statusCode,
          method,
        });

        // A macrotask also clears Kit's per-runloop request coalescing before
        // the retry reuses the same payload.
        await sleep(delayMs, request.signal);
      }
    }

    const statusCode = getHttpStatus(lastError);

    throw new RpcTransportError(
      `Solana RPC request failed after ${attempts} attempt${attempts === 1 ? "" : "s"} across ${attempted.size} endpoint${attempted.size === 1 ? "" : "s"}.`,
      {
        attempts,
        endpointsTried: attempted.size,
        failoverExhausted: true,
        lastEndpointIndex,
        ...(statusCode === undefined ? {} : { statusCode }),
      },
      { cause: lastError },
    );
  };
}

interface ResolvedRetryOptions {
  maxAttempts: number;
  backoffMs: number;
  maxBackoffMs: number;
  jitter: boolean;
}

function resolveRetryOptions(
  retry: SolanaRpcTransportConfig["retry"],
  endpointCount: number,
): ResolvedRetryOptions {
  const maxAttempts =
    retry?.maxAttempts ?? (retry ? Math.max(DEFAULT_MAX_ATTEMPTS, endpointCount) : endpointCount);

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw createSolanaError(
      "INVALID_INPUT",
      "`transport.retry.maxAttempts` must be an integer greater than or equal to 1.",
    );
  }

  const backoffMs = retry?.backoffMs ?? DEFAULT_BACKOFF_MS;
  const maxBackoffMs = retry?.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;

  assertNonNegativeFinite(backoffMs, "transport.retry.backoffMs");
  assertNonNegativeFinite(maxBackoffMs, "transport.retry.maxBackoffMs");

  return {
    maxAttempts,
    backoffMs,
    maxBackoffMs,
    jitter: retry?.jitter ?? true,
  };
}

function validateEndpoints(endpoints: readonly string[]): readonly string[] {
  if (!Array.isArray(endpoints) || endpoints.length === 0) {
    throw createSolanaError("INVALID_INPUT", "At least one HTTP RPC endpoint is required.");
  }

  const seen = new Set<string>();

  return endpoints.filter((endpoint) => {
    if (typeof endpoint !== "string" || endpoint.trim() === "") {
      throw createSolanaError("INVALID_INPUT", "HTTP RPC endpoints must be non-empty strings.");
    }

    if (seen.has(endpoint)) {
      return false;
    }

    seen.add(endpoint);
    return true;
  });
}

function validateStrategy(
  strategy: SolanaRpcFailoverStrategy | undefined,
): SolanaRpcFailoverStrategy {
  if (strategy === undefined) {
    return "ordered";
  }

  if (strategy !== "ordered" && strategy !== "round-robin") {
    throw createSolanaError(
      "INVALID_INPUT",
      '`transport.failover.strategy` must be "ordered" or "round-robin".',
    );
  }

  return strategy;
}

function selectEndpointIndex(
  attemptIndex: number,
  endpointCount: number,
  strategy: SolanaRpcFailoverStrategy,
): number {
  if (endpointCount <= 1) {
    return 0;
  }

  if (strategy === "ordered") {
    // Advance through the list once, then stay on the last endpoint for any
    // remaining retry budget instead of bouncing back to a known-bad primary.
    return Math.min(attemptIndex, endpointCount - 1);
  }

  return attemptIndex % endpointCount;
}

function shouldRetry(
  error: unknown,
  context: SolanaRpcRetryContext,
  retry: SolanaRpcTransportConfig["retry"],
): boolean {
  if (retry?.retryOn) {
    return retry.retryOn(error, context);
  }

  if (context.method && MUTATION_METHODS.has(context.method)) {
    return false;
  }

  const statusCode = context.statusCode;

  if (statusCode !== undefined) {
    return statusCode === 408 || statusCode === 429 || (statusCode >= 500 && statusCode <= 599);
  }

  const text = collectErrorText(error);

  return RATE_LIMIT_PATTERN.test(text) || NETWORK_PATTERN.test(text);
}

function resolveDelayMs(
  attempt: number,
  error: unknown,
  retry: SolanaRpcTransportConfig["retry"],
  options: ResolvedRetryOptions,
): number {
  // Failover without retry: move on immediately, no backoff configured.
  if (!retry) {
    return 0;
  }

  const retryAfterMs = getRetryAfterMs(error);

  if (retryAfterMs !== undefined) {
    return retryAfterMs;
  }

  const exponential = Math.min(
    options.maxBackoffMs,
    options.backoffMs * 2 ** Math.max(0, attempt - 1),
  );

  if (!options.jitter) {
    return exponential;
  }

  // 50%–150% jitter, still bounded by the configured ceiling.
  return Math.min(options.maxBackoffMs, Math.round(exponential * (0.5 + Math.random())));
}

function getPayloadMethod(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }

  const method = (payload as { method?: unknown }).method;

  return typeof method === "string" ? method : undefined;
}

/**
 * A JSON-RPC error delivered with an HTTP 200. Kit would throw its own
 * `SolanaError` only after the transport returns, so the transport throws this
 * sentinel first when the retry policy classifies the provider error as
 * retryable. The sentinel carries the provider error so the final `cause` is
 * the same error Kit would have surfaced.
 */
class RetryableRpcResponseError extends Error {
  constructor(
    message: string,
    public readonly rpcError: unknown,
  ) {
    super(message);
    this.name = "RetryableRpcResponseError";
  }
}

function getRpcResponseError(response: unknown): RetryableRpcResponseError | undefined {
  if (typeof response !== "object" || response === null) {
    return undefined;
  }

  const rpcError = (response as { error?: unknown }).error;

  if (typeof rpcError !== "object" || rpcError === null) {
    return undefined;
  }

  const message = (rpcError as { message?: unknown }).message;

  return new RetryableRpcResponseError(
    typeof message === "string" ? message : "RPC provider error",
    rpcError,
  );
}

function getHttpStatus(error: unknown): number | undefined {
  if (!isKitSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)) {
    return undefined;
  }

  const statusCode = (error as { context?: { statusCode?: unknown } }).context?.statusCode;

  return typeof statusCode === "number" ? statusCode : undefined;
}

function getRetryAfterMs(error: unknown): number | undefined {
  if (!isKitSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)) {
    return undefined;
  }

  const headers = (error as { context?: { headers?: unknown } }).context?.headers;

  if (
    typeof headers !== "object" ||
    headers === null ||
    typeof (headers as { get?: unknown }).get !== "function"
  ) {
    return undefined;
  }

  const value = (headers as { get(name: string): string | null }).get("retry-after");

  if (!value) {
    return undefined;
  }

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1_000;
  }

  const date = Date.parse(value);

  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function collectErrorText(error: unknown): string {
  const parts: string[] = [];
  let current: unknown = error;

  for (let depth = 0; current !== undefined && current !== null && depth < 4; depth++) {
    if (typeof current === "string") {
      parts.push(current);
      break;
    }

    if (typeof current !== "object") {
      break;
    }

    const record = current as Record<string, unknown>;

    if (current instanceof Error) {
      parts.push(current.name, current.message);
    }

    for (const key of ["message", "__serverMessage", "code", "err"]) {
      const value = record[key];

      // Kit's response transformer normalizes a JSON-RPC `code` to a bigint, so
      // a provider that returns code 429 with no message still classifies as a
      // rate limit.
      if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") {
        parts.push(String(value));
      }
    }

    current = record.cause;
  }

  return parts.join(" ").toLowerCase();
}

function isAbortError(error: unknown, signal: AbortSignal | undefined): boolean {
  if (signal?.aborted) {
    return true;
  }

  if (typeof error !== "object" || error === null) {
    return false;
  }

  if ((error as { name?: unknown }).name === "AbortError") {
    return true;
  }

  // A transport-level timeout (for example a custom fetch wrapper's
  // `TimeoutError`) is a transient network failure and must stay retryable.
  // A caller's `AbortSignal.timeout()` is already an abort through `aborted`.
  return false;
}

function assertNonNegativeFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw createSolanaError("INVALID_INPUT", `\`${name}\` must be a non-negative number.`);
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
