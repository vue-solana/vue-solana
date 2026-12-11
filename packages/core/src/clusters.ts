import type { SolanaCluster, SolanaConfig } from "./types";
import { createSolanaError } from "./errors";

export const DEFAULT_CLUSTER: SolanaCluster = "devnet";

const CLUSTER_ENDPOINTS: Record<SolanaCluster, string> = {
  mainnet: "https://api.mainnet.solana.com",
  "mainnet-beta": "https://api.mainnet.solana.com",
  testnet: "https://api.testnet.solana.com",
  devnet: "https://api.devnet.solana.com",
  localnet: "http://127.0.0.1:8899",
};

const CLUSTER_WEBSOCKET_ENDPOINTS: Record<SolanaCluster, string> = {
  mainnet: "wss://api.mainnet.solana.com",
  "mainnet-beta": "wss://api.mainnet.solana.com",
  testnet: "wss://api.testnet.solana.com",
  devnet: "wss://api.devnet.solana.com",
  localnet: "ws://127.0.0.1:8900",
};

export function getClusterEndpoint(cluster: SolanaCluster = DEFAULT_CLUSTER): string {
  return CLUSTER_ENDPOINTS[cluster];
}

export function getClusterWebSocketEndpoint(cluster: SolanaCluster = DEFAULT_CLUSTER): string {
  return CLUSTER_WEBSOCKET_ENDPOINTS[cluster];
}

export function getWebSocketEndpoint(endpoint: string): string {
  let url: URL;

  try {
    url = new URL(endpoint);
  } catch (cause) {
    throw createSolanaError("INVALID_INPUT", `Invalid Solana RPC endpoint: ${endpoint}`, {
      cause,
    });
  }

  if (url.protocol === "https:") {
    url.protocol = "wss:";
  } else if (url.protocol === "http:") {
    url.protocol = "ws:";
  }

  return url.toString();
}

/**
 * Resolve the cluster, HTTP endpoints, and WebSocket endpoint for a config.
 *
 * `endpoints` is always the complete ordered HTTP list: the resolved primary
 * `endpoint` first, then any additional `endpoints` entries. It therefore has
 * one entry for every existing single-endpoint config.
 *
 * Kept separate from client construction so a subscription-free server context
 * can still report the configured endpoints without building an RPC client.
 */
export function resolveSolanaEndpoints(config: SolanaConfig = {}): {
  cluster: SolanaCluster;
  endpoint: string;
  endpoints: readonly string[];
  wsEndpoint: string;
} {
  const cluster = config.cluster ?? DEFAULT_CLUSTER;
  const configuredEndpoints = config.endpoints ?? [];

  if (!Array.isArray(configuredEndpoints)) {
    throw createSolanaError("INVALID_INPUT", "`endpoints` must be an array of HTTP RPC URLs.");
  }

  const endpoint = config.endpoint ?? configuredEndpoints[0] ?? getClusterEndpoint(cluster);
  const endpoints = Array.from(new Set([endpoint, ...configuredEndpoints]));
  const wsEndpoint =
    config.wsEndpoint ??
    (config.endpoint || configuredEndpoints.length > 0
      ? getWebSocketEndpoint(endpoint)
      : getClusterWebSocketEndpoint(cluster));

  return { cluster, endpoint, endpoints, wsEndpoint };
}
