// @vitest-environment node
// Pinned assumption: this test relies on `@solana/kit`'s `solanaRpc()` plugin
// installing `planTransaction`/`sendTransaction` (and on `rpcAirdrop()`). If a
// future Kit release stops providing them, the assertions below fail and the
// client construction in `src/kit.ts` must change. Keep the `@solana/kit`
// range in `package.json` and `pnpm-workspace.yaml` overrides in sync.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBase58Decoder } from "@solana/kit";
import nacl from "tweetnacl";

const { rpcAirdropMock, solanaRpcMock } = vi.hoisted(() => {
  const solanaRpcMock = vi.fn(() => (client: Record<string, unknown>) => ({
    ...client,
    rpc: {},
    rpcSubscriptions: {},
    getMinimumBalance: vi.fn(),
    planTransaction: vi.fn(),
    planTransactions: vi.fn(),
    signTransaction: vi.fn(),
    signTransactions: vi.fn(),
    sendTransaction: vi.fn(),
    sendTransactions: vi.fn(),
  }));
  const rpcAirdropMock = vi.fn(() => (client: Record<string, unknown>) => ({
    ...client,
    airdrop: vi.fn(),
  }));

  return { rpcAirdropMock, solanaRpcMock };
});

vi.mock("@solana/kit-plugin-rpc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@solana/kit-plugin-rpc")>();

  return { ...actual, rpcAirdrop: rpcAirdropMock, solanaRpc: solanaRpcMock };
});

const { createReadOnlySolanaClient, createSolanaClient } = await import("./kit");
const signer = {
  address: "11111111111111111111111111111111" as const,
  signTransactions: async () => [],
} as never;

describe("createSolanaClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("installs the official RPC transaction capabilities", () => {
    const client = createSolanaClient({ payer: signer });

    expect(solanaRpcMock).toHaveBeenCalledWith({
      rpcUrl: "https://api.devnet.solana.com",
      rpcSubscriptionsUrl: "wss://api.devnet.solana.com",
    });
    expect(rpcAirdropMock).toHaveBeenCalledOnce();
    expect(client.payer).toBe(signer);
    expect(typeof client.sendTransaction).toBe("function");
    expect(typeof client.sendTransactions).toBe("function");
    expect(typeof client.planTransaction).toBe("function");
  });

  it("keeps the payer optional when no signer is configured", () => {
    const client = createSolanaClient();

    expect(client.payer).toBeUndefined();
    // No phantom own key: feature detection with `'payer' in client` must not
    // report a payer that was never configured.
    expect("payer" in client).toBe(false);
    expect(typeof client.sendTransaction).toBe("function");
  });

  it("uses the stock solanaRpc path when no commitment is configured", () => {
    const client = createSolanaClient({ commitment: undefined });

    expect(solanaRpcMock).toHaveBeenCalledOnce();
    expect(rpcAirdropMock).toHaveBeenCalledOnce();
    expect(typeof client.sendTransaction).toBe("function");
  });

  it("builds an explicit RPC stack carrying the commitment when one is configured", () => {
    const client = createSolanaClient({ commitment: "processed" });

    // Commitment path bypasses the stock `solanaRpc()` connection, which pins
    // `DEFAULT_RPC_CONFIG` and would drop the configured commitment.
    expect(solanaRpcMock).not.toHaveBeenCalled();
    expect(rpcAirdropMock).toHaveBeenCalledOnce();
    expect(typeof client.sendTransaction).toBe("function");
    expect(typeof client.sendTransactions).toBe("function");
    expect(typeof client.planTransaction).toBe("function");
    expect((client as { rpc?: unknown }).rpc).toBeDefined();
    expect((client as { rpcSubscriptions?: unknown }).rpcSubscriptions).toBeDefined();
  });

  it("sends the configured commitment on the wire", async () => {
    const bodies: string[] = [];
    const fetchMock = vi.fn(async (_input: unknown, init?: { body?: unknown }) => {
      bodies.push(String(init?.body));

      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: "1",
          result: {
            context: { slot: 1 },
            value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1 },
          },
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      const client = createSolanaClient({ commitment: "processed" });

      await client.rpc.getLatestBlockhash().send();

      expect(fetchMock).toHaveBeenCalledOnce();
      // The regression this guards: the stock `solanaRpc()` connection pins
      // `DEFAULT_RPC_CONFIG`, so a configured commitment silently never reaches
      // the request. Assert the serialized body, not just the client shape.
      expect(bodies[0]).toContain('"commitment":"processed"');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("forwards explicit HTTP and WebSocket endpoints", () => {
    createSolanaClient({
      endpoint: "https://rpc.example.com/path",
      wsEndpoint: "wss://subscriptions.example.com",
    });

    expect(solanaRpcMock).toHaveBeenCalledWith({
      rpcUrl: "https://rpc.example.com/path",
      rpcSubscriptionsUrl: "wss://subscriptions.example.com",
    });
  });

  it("derives the WebSocket endpoint from a custom RPC endpoint", () => {
    createSolanaClient({ endpoint: "https://rpc.example.com/path" });

    expect(solanaRpcMock).toHaveBeenCalledWith({
      rpcUrl: "https://rpc.example.com/path",
      rpcSubscriptionsUrl: "wss://rpc.example.com/path",
    });
  });

  it("prefers an explicit payer over payerSecretKey, without validating the secret", () => {
    const client = createSolanaClient({
      payer: signer,
      payerSecretKey: "not-valid-base64!!",
    });

    expect(client.payer).toBe(signer);
  });

  it("resolves and validates a base64 payerSecretKey", async () => {
    const { publicKey, secretKey } = nacl.sign.keyPair();
    const base64Secret = Buffer.from(secretKey).toString("base64");
    const client = createSolanaClient({ payerSecretKey: base64Secret });
    const payer = client.payer as unknown as {
      address: string;
      signTransactions: (
        transactions: readonly { messageBytes: Uint8Array }[],
      ) => Promise<readonly Record<string, Uint8Array>[]>;
    };
    const messageBytes = new Uint8Array([1, 2, 3, 4]);
    const signatures = await payer.signTransactions([{ messageBytes }]);
    const signature = signatures[0]?.[payer.address];

    expect(payer.address).toBe(getBase58Decoder().decode(publicKey));
    expect(client.payer).toBe(payer);
    expect(signature).toBeDefined();
    expect(nacl.sign.detached.verify(messageBytes, signature!, publicKey)).toBe(true);
  });

  it("rejects an aborted signTransactions call", async () => {
    const { secretKey } = nacl.sign.keyPair();
    const client = createSolanaClient({
      payerSecretKey: Buffer.from(secretKey).toString("base64"),
    });
    const payer = client.payer as unknown as {
      signTransactions: (
        transactions: readonly unknown[],
        config?: { abortSignal?: AbortSignal },
      ) => Promise<unknown>;
    };
    const controller = new AbortController();

    controller.abort();

    await expect(
      payer.signTransactions([{ messageBytes: new Uint8Array([1]) }], {
        abortSignal: controller.signal,
      }),
    ).rejects.toThrow();
  });

  it("rejects a malformed payerSecretKey at client creation", () => {
    expect(() => createSolanaClient({ payerSecretKey: "not-base64!!" })).toThrow(
      /invalid `payerSecretKey`/i,
    );
  });

  it("rejects a payerSecretKey that is not 64 bytes (a bare 32-byte seed)", () => {
    const { secretKey } = nacl.sign.keyPair();

    expect(() =>
      createSolanaClient({
        payerSecretKey: Buffer.from(secretKey.slice(0, 32)).toString("base64"),
      }),
    ).toThrow(/invalid `payerSecretKey`/i);
  });

  it("rejects a payerSecretKey whose public half does not match its seed", async () => {
    const { secretKey } = nacl.sign.keyPair();
    const mismatched = Uint8Array.from(secretKey);
    mismatched[63] = (mismatched[63] ?? 0) ^ 1;
    const client = createSolanaClient({
      payerSecretKey: Buffer.from(mismatched).toString("base64"),
    });
    const payer = client.payer as unknown as {
      signTransactions: (transactions: readonly unknown[]) => Promise<unknown>;
    };

    // The consistency check is WebCrypto's, so it runs at first sign rather
    // than at client creation.
    await expect(payer.signTransactions([{ messageBytes: new Uint8Array([1]) }])).rejects.toThrow(
      /invalid `payerSecretKey`/i,
    );
  });

  it("blames the environment, not the key, when WebCrypto is unavailable", async () => {
    const { secretKey } = nacl.sign.keyPair();
    // Browsers only expose `crypto.subtle` in a secure context, so serving the
    // app over `http://<LAN-IP>` must not be reported as a malformed key.
    vi.stubGlobal("crypto", {});

    try {
      const client = createSolanaClient({
        payerSecretKey: Buffer.from(secretKey).toString("base64"),
      });
      const payer = client.payer as unknown as {
        signTransactions: (transactions: readonly unknown[]) => Promise<unknown>;
      };

      await expect(payer.signTransactions([{ messageBytes: new Uint8Array([1]) }])).rejects.toThrow(
        /WebCrypto/,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("rejects when the signal aborts while the signing key is importing", async () => {
    const { secretKey } = nacl.sign.keyPair();
    const client = createSolanaClient({
      payerSecretKey: Buffer.from(secretKey).toString("base64"),
    });
    const payer = client.payer as unknown as {
      signTransactions: (
        transactions: readonly unknown[],
        config?: { abortSignal?: AbortSignal },
      ) => Promise<unknown>;
    };
    const controller = new AbortController();

    // Aborts after the first check but while `getPrivateKey()` is still pending.
    const signing = payer.signTransactions([{ messageBytes: new Uint8Array([1]) }], {
      abortSignal: controller.signal,
    });
    controller.abort();

    await expect(signing).rejects.toThrow(/abort/i);
  });
});

describe("createReadOnlySolanaClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function stubLatestBlockhashFetch() {
    const urls: string[] = [];
    const bodies: string[] = [];
    const fetchMock = vi.fn(async (input: unknown, init?: { body?: unknown }) => {
      urls.push(String(input));
      bodies.push(String(init?.body));

      return new Response(
        JSON.stringify({
          jsonrpc: "2.0",
          id: "1",
          result: {
            context: { slot: 1 },
            value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1 },
          },
        }),
        { headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    return { urls, bodies };
  }

  it("installs only the HTTP RPC surface", () => {
    const client = createReadOnlySolanaClient();

    expect(client.rpc).toBeDefined();
    expect("rpcSubscriptions" in client).toBe(false);
    expect("payer" in client).toBe(false);
    expect("airdrop" in client).toBe(false);
    expect("sendTransaction" in client).toBe(false);
    expect("planTransaction" in client).toBe(false);
  });

  it("never takes the subscription-capable plugin path", () => {
    createReadOnlySolanaClient({
      cluster: "mainnet",
      endpoint: "https://rpc.example.com",
      commitment: "processed",
    });

    expect(solanaRpcMock).not.toHaveBeenCalled();
    expect(rpcAirdropMock).not.toHaveBeenCalled();
  });

  it("sends the configured endpoint and commitment on the wire", async () => {
    const { urls, bodies } = stubLatestBlockhashFetch();

    try {
      const client = createReadOnlySolanaClient({
        endpoint: "https://rpc.example.com",
        commitment: "processed",
      });

      await client.rpc.getLatestBlockhash().send();

      expect(urls[0]).toBe("https://rpc.example.com");
      expect(bodies[0]).toContain('"commitment":"processed"');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("uses Kit's confirmed default commitment when none is configured", async () => {
    const { urls, bodies } = stubLatestBlockhashFetch();

    try {
      const client = createReadOnlySolanaClient({ endpoint: "https://rpc.example.com" });

      await client.rpc.getLatestBlockhash().send();

      expect(urls[0]).toBe("https://rpc.example.com");
      expect(bodies[0]).toContain('"commitment":"confirmed"');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
