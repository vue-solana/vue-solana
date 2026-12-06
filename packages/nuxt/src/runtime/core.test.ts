import { describe, expect, it } from "vitest";
import {
  confirmTransactionSignature,
  createSolanaError,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
  getWebSocketEndpoint,
  isSolanaError,
  normalizeSolanaError,
} from "./core";

describe("@vue-solana/nuxt/core", () => {
  it("re-exports the selected DOM-free core helpers", () => {
    expect(getClusterEndpoint("devnet")).toBe("https://api.devnet.solana.com");
    expect(getClusterWebSocketEndpoint("devnet")).toBe("wss://api.devnet.solana.com");
    expect(getWebSocketEndpoint("https://api.devnet.solana.com")).toBe(
      "wss://api.devnet.solana.com/",
    );
    expect(confirmTransactionSignature).toBeTypeOf("function");

    const error = createSolanaError("RPC_FAILURE", "boom");
    expect(isSolanaError(error)).toBe(true);
    expect(normalizeSolanaError(error, "RPC_FAILURE").code).toBe("RPC_FAILURE");
  });
});
