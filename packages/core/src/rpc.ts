import { resolveSolanaEndpoints } from "./clusters";
import { createSolanaClient } from "./kit";
import type { SolanaConfig, SolanaContext } from "./types";

export function createSolanaContext(config: SolanaConfig = {}): SolanaContext {
  return {
    ...resolveSolanaEndpoints(config),
    client: createSolanaClient(config),
  };
}
