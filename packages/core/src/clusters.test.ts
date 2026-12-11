import { describe, expect, it } from "vitest";
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
  getWebSocketEndpoint,
  resolveSolanaEndpoints,
} from "./clusters";
import { SolanaError } from "./errors";

describe("clusters", () => {
  it("uses devnet as the default cluster", () => {
    expect(DEFAULT_CLUSTER).toBe("devnet");
    expect(getClusterEndpoint()).toBe("https://api.devnet.solana.com");
    expect(getClusterWebSocketEndpoint()).toBe("wss://api.devnet.solana.com");
  });

  it("returns known HTTP and WebSocket endpoints", () => {
    expect(getClusterEndpoint("mainnet-beta")).toBe("https://api.mainnet.solana.com");
    expect(getClusterEndpoint("mainnet")).toBe("https://api.mainnet.solana.com");
    expect(getClusterEndpoint("testnet")).toBe("https://api.testnet.solana.com");
    expect(getClusterEndpoint("localnet")).toBe("http://127.0.0.1:8899");

    expect(getClusterWebSocketEndpoint("mainnet-beta")).toBe("wss://api.mainnet.solana.com");
    expect(getClusterWebSocketEndpoint("mainnet")).toBe("wss://api.mainnet.solana.com");
    expect(getClusterWebSocketEndpoint("testnet")).toBe("wss://api.testnet.solana.com");
    expect(getClusterWebSocketEndpoint("localnet")).toBe("ws://127.0.0.1:8900");
  });

  it("derives a WebSocket endpoint from a custom RPC endpoint", () => {
    expect(getWebSocketEndpoint("https://rpc.example.com/path")).toBe("wss://rpc.example.com/path");
    expect(getWebSocketEndpoint("http://127.0.0.1:8899")).toBe("ws://127.0.0.1:8899/");
  });

  it("throws INVALID_INPUT for malformed endpoints instead of a raw TypeError", () => {
    expect(() => getWebSocketEndpoint("not-a-url")).toThrowError(SolanaError);

    try {
      getWebSocketEndpoint("not-a-url");
      throw new Error("Expected getWebSocketEndpoint to throw.");
    } catch (error) {
      expect(error).toBeInstanceOf(SolanaError);
      expect((error as SolanaError).code).toBe("INVALID_INPUT");
      expect((error as SolanaError).cause).toBeInstanceOf(TypeError);
    }
  });

  it("resolves cluster, HTTP, and WebSocket endpoints together", () => {
    expect(resolveSolanaEndpoints()).toEqual({
      cluster: "devnet",
      endpoint: "https://api.devnet.solana.com",
      endpoints: ["https://api.devnet.solana.com"],
      wsEndpoint: "wss://api.devnet.solana.com",
    });

    expect(resolveSolanaEndpoints({ cluster: "mainnet" })).toEqual({
      cluster: "mainnet",
      endpoint: "https://api.mainnet.solana.com",
      endpoints: ["https://api.mainnet.solana.com"],
      wsEndpoint: "wss://api.mainnet.solana.com",
    });

    expect(
      resolveSolanaEndpoints({
        endpoint: "https://rpc.example.com",
        wsEndpoint: "wss://ws.example.com",
      }),
    ).toEqual({
      cluster: "devnet",
      endpoint: "https://rpc.example.com",
      endpoints: ["https://rpc.example.com"],
      wsEndpoint: "wss://ws.example.com",
    });
  });

  it("builds an ordered endpoint list with the primary first and duplicates removed", () => {
    expect(
      resolveSolanaEndpoints({
        endpoint: "https://primary.example",
        endpoints: ["https://fallback.example", "https://primary.example"],
      }),
    ).toEqual({
      cluster: "devnet",
      endpoint: "https://primary.example",
      endpoints: ["https://primary.example", "https://fallback.example"],
      wsEndpoint: "wss://primary.example/",
    });

    // With no explicit `endpoint`, the first fallback becomes the primary and
    // the WebSocket endpoint is derived from it rather than from the cluster.
    expect(
      resolveSolanaEndpoints({
        cluster: "mainnet",
        endpoints: ["https://first.example", "https://second.example"],
      }),
    ).toEqual({
      cluster: "mainnet",
      endpoint: "https://first.example",
      endpoints: ["https://first.example", "https://second.example"],
      wsEndpoint: "wss://first.example/",
    });
  });

  it("rejects a non-array endpoints value", () => {
    expect(() => resolveSolanaEndpoints({ endpoints: "https://rpc.example.com" as never })).toThrow(
      SolanaError,
    );
  });
});
