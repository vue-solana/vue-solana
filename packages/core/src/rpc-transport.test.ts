// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isSolanaError as isKitSolanaError,
  SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR,
} from "@solana/kit";
import { isSolanaError, RpcTransportError, SolanaError } from "./errors";
import { createReadOnlySolanaClient, createSolanaClient } from "./kit";
import { createSolanaRpcTransport } from "./rpc-transport";

const PAYLOAD = {
  jsonrpc: "2.0" as const,
  id: "1",
  method: "getLatestBlockhash",
  params: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    ...init,
  });
}

function successResponse(result: unknown = { ok: true }): Response {
  return jsonResponse({ jsonrpc: "2.0", id: "1", result });
}

function errorResponse(status: number, statusText = `HTTP ${status}`, headers = {}): Response {
  return new Response("", { status, statusText, headers });
}

function stubFetch(
  handler: (call: { index: number; url: string }) => Response | Promise<Response>,
) {
  const urls: string[] = [];
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    const index = urls.length;

    urls.push(url);

    return handler({ index, url });
  });

  vi.stubGlobal("fetch", fetchMock);

  return { urls, fetchMock };
}

function createTransport(
  endpoints: string[],
  transport?: Parameters<typeof createSolanaRpcTransport>[0]["transport"],
) {
  return createSolanaRpcTransport({ endpoints, transport });
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  throw new Error("Expected the promise to reject.");
}

describe("createSolanaRpcTransport", () => {
  it("keeps the default single-endpoint behavior with no retry configuration", async () => {
    const { urls } = stubFetch(() => errorResponse(503));
    const transport = createTransport(["https://primary.example"]);

    const error = await captureError(transport({ payload: PAYLOAD }));

    expect(urls).toHaveLength(1);
    expect(isKitSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)).toBe(true);
    expect(error).not.toBeInstanceOf(RpcTransportError);
  });

  it("retries an HTTP 429 and succeeds", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0 ? errorResponse(429, "Too Many Requests") : successResponse({ slot: 1 }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 2, backoffMs: 0, jitter: false },
    });

    const response = await transport({ payload: PAYLOAD });

    expect(urls).toEqual(["https://primary.example", "https://primary.example"]);
    expect(response).toEqual({ jsonrpc: "2.0", id: "1", result: { slot: 1n } });
  });

  it("fails over to the next endpoint and reports the switch", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0 ? errorResponse(503) : successResponse({ slot: 2 }),
    );
    const onFailover = vi.fn();
    const transport = createTransport(["https://primary.example", "https://fallback.example"], {
      failover: { onFailover },
    });

    const response = await transport({ payload: PAYLOAD });

    expect(urls).toEqual(["https://primary.example", "https://fallback.example"]);
    expect(response).toEqual({ jsonrpc: "2.0", id: "1", result: { slot: 2n } });
    expect(onFailover).toHaveBeenCalledWith({
      attempt: 1,
      fromEndpointIndex: 0,
      toEndpointIndex: 1,
      method: "getLatestBlockhash",
      statusCode: 503,
    });
  });

  it("wraps an exhausted failover in RPC_FAILURE with non-secret details", async () => {
    const { urls } = stubFetch(() => errorResponse(503));
    const transport = createTransport(["https://primary.example", "https://fallback.example"]);

    const error = await captureError(transport({ payload: PAYLOAD }));

    expect(urls).toHaveLength(2);
    expect(error).toBeInstanceOf(RpcTransportError);
    expect(isSolanaError(error)).toBe(true);

    const transportError = error as RpcTransportError;

    expect(transportError.code).toBe("RPC_FAILURE");
    expect(transportError.details).toEqual({
      attempts: 2,
      endpointsTried: 2,
      failoverExhausted: true,
      lastEndpointIndex: 1,
      statusCode: 503,
    });
    expect(transportError.message).not.toContain("primary.example");
    expect(transportError.message).not.toContain("fallback.example");
  });

  it("never retries an aborted request", async () => {
    const { urls } = stubFetch(() => successResponse());
    const controller = new AbortController();
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 3, backoffMs: 0 },
    });

    controller.abort();

    await expect(transport({ payload: PAYLOAD, signal: controller.signal })).rejects.toThrow();
    expect(urls).toHaveLength(0);
  });

  it("stops a backoff wait when the caller aborts", async () => {
    const { urls } = stubFetch(() => errorResponse(503));
    const controller = new AbortController();
    const transport = createTransport(["https://primary.example"], {
      retry: {
        maxAttempts: 3,
        backoffMs: 50,
        jitter: false,
        onRetry: () => controller.abort(),
      },
    });

    const error = await captureError(transport({ payload: PAYLOAD, signal: controller.signal }));

    expect(urls).toHaveLength(1);
    expect((error as Error).name).toBe("AbortError");
  });

  it("does not retry a non-retryable HTTP error", async () => {
    const { urls } = stubFetch(() => errorResponse(400, "Bad Request"));
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 3, backoffMs: 0, jitter: false },
    });

    const error = await captureError(transport({ payload: PAYLOAD }));

    expect(urls).toHaveLength(1);
    expect(isKitSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)).toBe(true);
    expect(error).not.toBeInstanceOf(RpcTransportError);
  });

  it("does not replay sendTransaction by default", async () => {
    const { urls } = stubFetch(() => errorResponse(429, "Too Many Requests"));
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 3, backoffMs: 0, jitter: false },
    });

    const error = await captureError(
      transport({ payload: { ...PAYLOAD, method: "sendTransaction" } }),
    );

    expect(urls).toHaveLength(1);
    expect(isKitSolanaError(error, SOLANA_ERROR__RPC__TRANSPORT_HTTP_ERROR)).toBe(true);
  });

  it("lets a custom retryOn opt a mutation method into retries", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0 ? errorResponse(429) : successResponse(),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 2, backoffMs: 0, jitter: false, retryOn: () => true },
    });

    await transport({ payload: { ...PAYLOAD, method: "sendTransaction" } });

    expect(urls).toHaveLength(2);
  });

  it("retries a provider rate-limit JSON-RPC error delivered with HTTP 200", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0
        ? jsonResponse({
            jsonrpc: "2.0",
            id: "1",
            error: { code: 429, message: "Too many requests" },
          })
        : successResponse({ slot: 3 }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 2, backoffMs: 0, jitter: false },
    });

    const response = await transport({ payload: PAYLOAD });

    expect(urls).toHaveLength(2);
    expect(response).toEqual({ jsonrpc: "2.0", id: "1", result: { slot: 3n } });
  });

  it("classifies a 200-body provider error by its numeric code when the message is generic", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0
        ? jsonResponse({
            jsonrpc: "2.0",
            id: "1",
            error: { code: 429, message: "Request denied" },
          })
        : successResponse({ slot: 7 }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 2, backoffMs: 0, jitter: false },
    });

    await transport({ payload: PAYLOAD });

    expect(urls).toHaveLength(2);
  });

  it("does not intercept a rate-limit response for a mutation method", async () => {
    const { urls } = stubFetch(() =>
      jsonResponse({
        jsonrpc: "2.0",
        id: "1",
        error: { code: 429, message: "Too many requests" },
      }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 3, backoffMs: 0, jitter: false },
    });

    const response = await transport({ payload: { ...PAYLOAD, method: "sendTransaction" } });

    expect(urls).toHaveLength(1);
    expect(response).toMatchObject({ error: { code: 429n } });
  });

  it("passes the provider error to a custom retryOn for an HTTP 200 JSON-RPC error", async () => {
    const seen: unknown[] = [];
    const { urls } = stubFetch(({ index }) =>
      index === 0
        ? jsonResponse({
            jsonrpc: "2.0",
            id: "1",
            error: { code: -32005, message: "Node is behind" },
          })
        : successResponse({ slot: 4 }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: {
        maxAttempts: 2,
        backoffMs: 0,
        jitter: false,
        retryOn: (error) => {
          seen.push(error);

          return true;
        },
      },
    });

    await transport({ payload: PAYLOAD });

    expect(urls).toHaveLength(2);
    // `retryOn` widens the default classification, and it sees the provider's
    // JSON-RPC error object rather than an internal transport sentinel. Kit's
    // response parser normalizes the numeric code to a bigint.
    expect(seen[0]).toMatchObject({ code: -32005n, message: "Node is behind" });
  });

  it("retries a transport timeout that is not a caller abort", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0
        ? Promise.reject(new DOMException("The operation timed out.", "TimeoutError"))
        : successResponse({ slot: 5 }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 2, backoffMs: 0, jitter: false },
    });

    await transport({ payload: PAYLOAD });

    expect(urls).toHaveLength(2);
  });

  it("fails over on Safari's TypeError: Load failed", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0 ? Promise.reject(new TypeError("Load failed")) : successResponse({ slot: 6 }),
    );
    const transport = createTransport(["https://primary.example", "https://fallback.example"], {
      failover: { strategy: "ordered" },
    });

    const response = await transport({ payload: PAYLOAD });

    expect(urls).toEqual(["https://primary.example", "https://fallback.example"]);
    expect(response).toEqual({ jsonrpc: "2.0", id: "1", result: { slot: 6n } });
  });

  it("respects Retry-After seconds", async () => {
    const { urls } = stubFetch(() =>
      errorResponse(429, "Too Many Requests", { "retry-after": "5" }),
    );
    const controller = new AbortController();
    const delays: number[] = [];
    const transport = createTransport(["https://primary.example"], {
      retry: {
        maxAttempts: 2,
        backoffMs: 1,
        jitter: false,
        onRetry: ({ delayMs }) => {
          delays.push(delayMs);
          controller.abort();
        },
      },
    });

    await captureError(transport({ payload: PAYLOAD, signal: controller.signal }));

    expect(urls).toHaveLength(1);
    expect(delays).toEqual([5_000]);
  });

  it("applies bounded jittered backoff", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { urls } = stubFetch(() => errorResponse(503));
    const delays: number[] = [];
    const transport = createTransport(["https://primary.example"], {
      retry: {
        maxAttempts: 3,
        backoffMs: 100,
        maxBackoffMs: 1_000,
        jitter: true,
        onRetry: ({ delayMs }) => delays.push(delayMs),
      },
    });

    await captureError(transport({ payload: PAYLOAD }));

    expect(urls).toHaveLength(3);
    // 100 * 2^n with 50% jitter at random() === 0.
    expect(delays).toEqual([50, 100]);
  });

  it("cycles endpoints with the round-robin strategy", async () => {
    const { urls } = stubFetch(() => errorResponse(503));
    const transport = createTransport(["https://a.example", "https://b.example"], {
      retry: { maxAttempts: 4, backoffMs: 0, jitter: false },
      failover: { strategy: "round-robin" },
    });

    const error = (await captureError(transport({ payload: PAYLOAD }))) as RpcTransportError;

    expect(urls).toEqual([
      "https://a.example",
      "https://b.example",
      "https://a.example",
      "https://b.example",
    ]);
    expect(error.details).toMatchObject({ attempts: 4, endpointsTried: 2 });
  });

  it("stays on the last endpoint once an ordered list is exhausted", async () => {
    const { urls } = stubFetch(() => errorResponse(503));
    const transport = createTransport(["https://a.example", "https://b.example"], {
      retry: { maxAttempts: 4, backoffMs: 0, jitter: false },
      failover: { strategy: "ordered" },
    });

    await captureError(transport({ payload: PAYLOAD }));

    expect(urls).toEqual([
      "https://a.example",
      "https://b.example",
      "https://b.example",
      "https://b.example",
    ]);
  });

  it("keeps the failure cause when a rate-limit response exhausts the budget", async () => {
    stubFetch(() =>
      jsonResponse({
        jsonrpc: "2.0",
        id: "1",
        error: { code: 429, message: "Too many requests" },
      }),
    );
    const transport = createTransport(["https://primary.example"], {
      retry: { maxAttempts: 2, backoffMs: 0, jitter: false },
    });

    const error = (await captureError(transport({ payload: PAYLOAD }))) as RpcTransportError;

    expect(error).toBeInstanceOf(RpcTransportError);
    expect(error.cause).toEqual({ code: 429n, message: "Too many requests" });
  });

  it("validates endpoints and retry options", () => {
    expect(() => createTransport([])).toThrow(/at least one/i);
    expect(() => createTransport([""])).toThrow(/non-empty/i);
    expect(() => createTransport(["https://a.example"], { retry: { maxAttempts: 0 } })).toThrow(
      /maxAttempts/i,
    );
    expect(() => createTransport(["https://a.example"], { retry: { backoffMs: -1 } })).toThrow(
      /backoffMs/i,
    );
    expect(() =>
      createTransport(["https://a.example"], {
        failover: { strategy: "random" as never },
      }),
    ).toThrow(SolanaError);
  });
});

describe("client integration", () => {
  it("keeps WebSocket subscriptions on the single wsEndpoint when HTTP failover is configured", () => {
    const client = createSolanaClient({
      endpoint: "https://primary.example",
      endpoints: ["https://fallback.example"],
      wsEndpoint: "wss://ws.example",
    });

    expect("rpcSubscriptions" in client).toBe(true);
    expect(typeof client.rpcSubscriptions?.slotNotifications).toBe("function");
  });

  it("builds the read-only client on a failover transport", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0
        ? errorResponse(503)
        : successResponse({
            context: { slot: 1 },
            value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1 },
          }),
    );
    const client = createReadOnlySolanaClient({
      endpoints: ["https://primary.example", "https://fallback.example"],
      transport: { retry: { maxAttempts: 2, backoffMs: 0, jitter: false } },
    });

    const { value } = await client.rpc.getLatestBlockhash().send();

    expect(urls).toEqual(["https://primary.example", "https://fallback.example"]);
    expect(value.blockhash).toBe("11111111111111111111111111111111");
    expect("rpcSubscriptions" in client).toBe(false);
  });

  it("builds the full client on a retry transport", async () => {
    const { urls } = stubFetch(({ index }) =>
      index === 0
        ? errorResponse(429)
        : successResponse({
            context: { slot: 1 },
            value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1 },
          }),
    );
    const client = createSolanaClient({
      endpoint: "https://primary.example",
      transport: { retry: { maxAttempts: 2, backoffMs: 0, jitter: false } },
    });

    await client.rpc.getLatestBlockhash().send();

    expect(urls).toEqual(["https://primary.example", "https://primary.example"]);
    expect(typeof client.sendTransaction).toBe("function");
  });
});
