import { getBase58Encoder } from "@solana/kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequestId } from "./request-id";
import { resetIosWalletTestEnvironment } from "./test-utils";

describe("iOS wallet request ids", () => {
  afterEach(resetIosWalletTestEnvironment);

  it("returns a base58-encoded 16-byte id from WebCrypto", () => {
    const requestId = createRequestId();

    expect(typeof requestId).toBe("string");
    expect(Uint8Array.from(getBase58Encoder().encode(requestId))).toHaveLength(16);
  });

  it("uses WebCrypto rather than tweetnacl", () => {
    const getRandomValues = vi.spyOn(globalThis.crypto, "getRandomValues");

    createRequestId();

    expect(getRandomValues).toHaveBeenCalledWith(expect.any(Uint8Array));
  });
});
