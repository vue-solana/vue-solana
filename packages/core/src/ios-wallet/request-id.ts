import { getBase58Decoder } from "@solana/kit";
import { createSolanaError } from "../errors";

/**
 * Base58-encoded 16-byte request id. WebCrypto keeps the discovery/storage
 * path free of `tweetnacl`, which stays loaded only for encrypted deep links.
 */
export function createRequestId() {
  const webCrypto = globalThis.crypto;

  if (!webCrypto || typeof webCrypto.getRandomValues !== "function") {
    throw createSolanaError(
      "INVALID_INPUT",
      "WebCrypto is required to create an iOS wallet request id",
    );
  }

  return getBase58Decoder().decode(webCrypto.getRandomValues(new Uint8Array(16)));
}
