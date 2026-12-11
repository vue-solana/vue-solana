import {
  createReadOnlySolanaClient,
  type Commitment,
  type ReadOnlySolanaClient,
  type ReadOnlySolanaClientConfig,
} from "@vue-solana/vue/kit";
import type { SolanaCluster } from "@vue-solana/vue";
import { useRuntimeConfig } from "#imports";

/**
 * Read-side Solana configuration for server/Nitro code. Intentionally excludes
 * wallet, payer, signer, and WebSocket fields so secrets never cross into a
 * server utility and the server client never opens a subscription.
 */
export interface SolanaServerConfig {
  cluster?: SolanaCluster;
  endpoint?: string;
  endpoints?: string[];
  transport?: ReadOnlySolanaClientConfig["transport"];
  commitment?: Commitment;
}

function stripForbiddenServerFields(config: unknown): SolanaServerConfig {
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    return {};
  }

  const sanitized = { ...(config as Record<string, unknown>) };

  delete sanitized.payer;
  delete sanitized.payerSecretKey;
  delete sanitized.wallet;
  delete sanitized.wsEndpoint;

  return sanitized as SolanaServerConfig;
}

/**
 * Creates a server-side Solana Kit RPC client from explicit config.
 *
 * The client is read-only and subscription-free: it exposes only `rpc`, never
 * `rpcSubscriptions`, `airdrop`, planner, or send capabilities. That keeps
 * Kit's Node `ws` channel out of the Nitro server bundle, so Nuxt apps do not
 * need `vite.ssr.external: ["ws"]`.
 *
 * Wallet, payer, and signer fields are omitted from the type and stripped at
 * runtime so secrets cannot reach a server utility by accident.
 */
export function createServerSolanaClient(config: SolanaServerConfig = {}): ReadOnlySolanaClient {
  const sanitized = stripForbiddenServerFields(config);

  return createReadOnlySolanaClient(sanitized);
}

/**
 * Nuxt server utility that reads the private `runtimeConfig.solanaServer` key.
 *
 * This config is never exposed to the browser. Use it in server routes or
 * server-only code and pass fetched data to pages via `useAsyncData`.
 */
export function useServerSolanaClient(): ReadOnlySolanaClient {
  const runtimeConfig = useRuntimeConfig() as { solanaServer?: SolanaServerConfig };

  return createServerSolanaClient(runtimeConfig.solanaServer ?? {});
}
