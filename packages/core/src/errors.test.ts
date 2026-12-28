import { describe, expect, it } from "vitest";
import { createSolanaError, isSolanaError, normalizeSolanaError, SolanaError } from "./errors";

function createWalletStandardError(
  __code: number,
  message: string,
  context: Record<string, unknown> = {},
): Error {
  return Object.assign(new Error(message), {
    name: "WalletStandardError",
    context: { __code, ...context },
  });
}

// `@wallet-standard/errors` production `message-formatter.ts` output.
function productionWalletStandardMessage(code: number, encodedContext?: string): string {
  const contextArg = encodedContext ? ` '${encodedContext}'` : "";
  return `Wallet Standard error #${code}; Decode this error by running \`npx @wallet-standard/errors decode -- ${code}${contextArg}\``;
}

describe("SolanaError", () => {
  it("creates stable coded errors with causes and feature metadata", () => {
    const cause = new Error("wallet failed");
    const error = createSolanaError("WALLET_FEATURE_UNSUPPORTED", "Unsupported feature", {
      cause,
      feature: "signMessage",
    });

    expect(error).toBeInstanceOf(SolanaError);
    expect(error.name).toBe("SolanaError");
    expect(error.code).toBe("WALLET_FEATURE_UNSUPPORTED");
    expect(error.cause).toBe(cause);
    expect(error.feature).toBe("signMessage");
    expect(isSolanaError(error)).toBe(true);
  });

  it("preserves existing Solana errors while normalizing", () => {
    const error = createSolanaError("RPC_FAILURE", "RPC failed");

    expect(normalizeSolanaError(error, "TRANSACTION_TIMEOUT")).toBe(error);
  });

  it("maps wallet rejection codes to USER_REJECTED", () => {
    const cause = { code: 4001, message: "Rejected" };
    const error = normalizeSolanaError(cause, "RPC_FAILURE");

    expect(error.code).toBe("USER_REJECTED");
    expect(error.cause).toBe(cause);
  });

  it("maps wallet rejection messages to USER_REJECTED", () => {
    const error = normalizeSolanaError("User rejected the request", "RPC_FAILURE");

    expect(error.code).toBe("USER_REJECTED");
    expect(error.message).toBe("User rejected the request");
  });

  it("maps WalletStandardError rejection codes regardless of message language", () => {
    const cause = createWalletStandardError(4001000, "L'utilisateur a refusé la demande");
    const error = normalizeSolanaError(cause, "RPC_FAILURE");

    expect(error.code).toBe("USER_REJECTED");
    expect(error.message).toBe("L'utilisateur a refusé la demande");
    expect(error.cause).toBe(cause);
    expect(error.feature).toBeUndefined();
  });

  it("maps WalletStandardError unsupported chain/feature codes and keeps context.featureName", () => {
    // Context shapes from `@wallet-standard/errors/src/context.ts`: all three
    // `616000*` codes carry `featureName`, never `feature`.
    const cases: Array<{ __code: number; context: Record<string, unknown>; feature: string }> = [
      {
        __code: 6160000,
        context: {
          address: "So11111111111111111111111111111111111111112",
          chain: "solana:devnet",
          featureName: "solana:signTransaction",
          supportedChains: ["solana:mainnet"],
          supportedFeatures: ["solana:signTransaction"],
        },
        feature: "solana:signTransaction",
      },
      {
        __code: 6160001,
        context: {
          address: "So11111111111111111111111111111111111111112",
          featureName: "solana:signMessage",
          supportedChains: ["solana:mainnet"],
          supportedFeatures: ["solana:signTransaction"],
        },
        feature: "solana:signMessage",
      },
      {
        __code: 6160002,
        context: {
          featureName: "solana:signMessage",
          supportedFeatures: ["solana:signTransaction"],
          supportedChains: ["solana:mainnet"],
          walletName: "Phantom",
        },
        feature: "solana:signMessage",
      },
    ];

    for (const { __code, context, feature } of cases) {
      const cause = createWalletStandardError(__code, "Unsupported", context);
      const error = normalizeSolanaError(cause, "WALLET_FAILURE");

      expect(error.code).toBe("WALLET_FEATURE_UNSUPPORTED");
      expect(error.feature).toBe(feature);
      expect(error.cause).toBe(cause);
    }
  });

  it("accepts context.feature as a fallback when featureName is absent", () => {
    const cause = createWalletStandardError(6160002, "Unsupported", {
      feature: "solana:signMessage",
    });
    const error = normalizeSolanaError(cause, "WALLET_FAILURE");

    expect(error.code).toBe("WALLET_FEATURE_UNSUPPORTED");
    expect(error.feature).toBe("solana:signMessage");
  });

  it("maps WalletStandardError registry codes to WALLET_FAILURE", () => {
    const cases: Array<{ __code: number; context: Record<string, unknown> }> = [
      { __code: 3834000, context: {} },
      {
        __code: 3834001,
        context: { address: "So11111111111111111111111111111111111111112", walletName: "Phantom" },
      },
    ];

    for (const { __code, context } of cases) {
      const cause = createWalletStandardError(__code, "Wallet not found", context);
      const error = normalizeSolanaError(cause, "WALLET_FAILURE");

      expect(error.code).toBe("WALLET_FAILURE");
      expect(error.cause).toBe(cause);
    }
  });

  it("replaces production WalletStandardError decode instructions with readable messages", () => {
    const cases: Array<{
      __code: number;
      context: Record<string, unknown>;
      code: string;
      message: string;
      feature?: string;
    }> = [
      {
        __code: 4001000,
        context: {},
        code: "USER_REJECTED",
        message: "The user rejected the request",
      },
      {
        __code: 6160000,
        context: { featureName: "solana:signTransaction", chain: "solana:devnet" },
        code: "WALLET_FEATURE_UNSUPPORTED",
        message: "The wallet account does not support the requested chain",
        feature: "solana:signTransaction",
      },
      {
        __code: 6160002,
        context: { featureName: "solana:signMessage", walletName: "Phantom" },
        code: "WALLET_FEATURE_UNSUPPORTED",
        message: "The wallet does not support the requested feature",
        feature: "solana:signMessage",
      },
      {
        __code: 3834001,
        context: { walletName: "Phantom" },
        code: "WALLET_FAILURE",
        message: "Wallet account not found",
      },
    ];

    for (const { __code, context, code, message, feature } of cases) {
      const encodedContext = Buffer.from(
        new URLSearchParams(
          Object.entries(context).map(([key, value]) => [key, String(value)]),
        ).toString(),
      ).toString("base64");
      const cause = createWalletStandardError(
        __code,
        productionWalletStandardMessage(__code, encodedContext),
        context,
      );
      const error = normalizeSolanaError(cause, "RPC_FAILURE");

      expect(error.code).toBe(code);
      expect(error.message).toBe(message);
      expect(error.feature).toBe(feature);
      expect(error.cause).toBe(cause);
    }

    const rejection = createWalletStandardError(4001000, productionWalletStandardMessage(4001000));
    expect(normalizeSolanaError(rejection, "RPC_FAILURE", "Custom fallback").message).toBe(
      "Custom fallback",
    );
  });

  it("falls back for unknown or malformed WalletStandardError codes", () => {
    const malformed: unknown[] = [
      { name: "WalletStandardError", message: "Unknown", context: { __code: 9999999 } },
      { name: "OtherError", message: "Unknown", context: { __code: 4001000 } },
      { name: "WalletStandardError", message: "Unknown", context: { __code: "4001000" } },
      { name: "WalletStandardError", message: "Unknown", context: null },
      { name: "WalletStandardError", message: "Unknown" },
    ];

    for (const cause of malformed) {
      const error = normalizeSolanaError(cause, "RPC_FAILURE");

      expect(error.code).toBe("RPC_FAILURE");
      expect(error.cause).toBe(cause);
    }
  });

  it("recognizes structurally identical errors from duplicate package copies", () => {
    // Two copies of `@vue-solana/core` ship two `SolanaError` classes, so
    // `instanceof` fails across the copy boundary. A plain object with the
    // same `name`/`code` shape must still answer `true`.
    const crossCopyError = {
      name: "SolanaError",
      code: "RPC_FAILURE",
      message: "RPC failed",
    };

    expect(isSolanaError(crossCopyError)).toBe(true);
    expect(normalizeSolanaError(crossCopyError, "TRANSACTION_TIMEOUT")).toEqual(crossCopyError);
  });

  it("recognizes cross-copy wallet errors", () => {
    expect(isSolanaError({ name: "SolanaWalletError", code: "WALLET_NOT_CONNECTED" })).toBe(true);
  });

  it("does not misclassify Kit errors, which share the name but use numeric codes", () => {
    expect(isSolanaError({ name: "SolanaError", code: 123456789 })).toBe(false);
    expect(isSolanaError({ name: "SolanaError" })).toBe(false);
    expect(isSolanaError(null)).toBe(false);
  });
});
