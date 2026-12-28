import type { SolanaErrorCode } from "./base";

// Wallet Standard error codes mirrored from `@wallet-standard/errors/src/codes.ts`,
// paired with readable fallback messages for the production message format emitted
// by `@wallet-standard/errors/src/message-formatter.ts`. Kept as local constants so
// core does not depend on that package (it carries a Node-22 CLI surface) while
// still classifying its errors structurally.
const WALLET_STANDARD_ERROR_USER_REQUEST_REJECTED = 4001000;
const WALLET_STANDARD_ERROR_WALLET_ACCOUNT_CHAIN_UNSUPPORTED = 6160000;
const WALLET_STANDARD_ERROR_WALLET_ACCOUNT_FEATURE_UNIMPLEMENTED = 6160001;
const WALLET_STANDARD_ERROR_WALLET_FEATURE_UNIMPLEMENTED = 6160002;
const WALLET_STANDARD_ERROR_WALLET_NOT_FOUND = 3834000;
const WALLET_STANDARD_ERROR_WALLET_ACCOUNT_NOT_FOUND = 3834001;

// Production `WalletStandardError.message` values look like:
// `Wallet Standard error #6160002; Decode this error by running \`npx @wallet-standard/errors decode -- ...\``
// They are CLI decode instructions rather than human-readable text, so surface a
// readable default instead (the untouched error stays in `cause`).
export const WALLET_STANDARD_PRODUCTION_MESSAGE_PATTERN =
  /^Wallet Standard error #\d+; Decode this error by running/;

interface WalletStandardMapping {
  code: SolanaErrorCode;
  fallbackMessage: string;
}

const WALLET_STANDARD_ERROR_MAP: ReadonlyMap<number, WalletStandardMapping> = new Map([
  [
    WALLET_STANDARD_ERROR_USER_REQUEST_REJECTED,
    { code: "USER_REJECTED", fallbackMessage: "The user rejected the request" },
  ],
  [
    WALLET_STANDARD_ERROR_WALLET_ACCOUNT_CHAIN_UNSUPPORTED,
    {
      code: "WALLET_FEATURE_UNSUPPORTED",
      fallbackMessage: "The wallet account does not support the requested chain",
    },
  ],
  [
    WALLET_STANDARD_ERROR_WALLET_ACCOUNT_FEATURE_UNIMPLEMENTED,
    {
      code: "WALLET_FEATURE_UNSUPPORTED",
      fallbackMessage: "The wallet account does not support the requested feature",
    },
  ],
  [
    WALLET_STANDARD_ERROR_WALLET_FEATURE_UNIMPLEMENTED,
    {
      code: "WALLET_FEATURE_UNSUPPORTED",
      fallbackMessage: "The wallet does not support the requested feature",
    },
  ],
  [
    WALLET_STANDARD_ERROR_WALLET_NOT_FOUND,
    { code: "WALLET_FAILURE", fallbackMessage: "Wallet not found" },
  ],
  [
    WALLET_STANDARD_ERROR_WALLET_ACCOUNT_NOT_FOUND,
    { code: "WALLET_FAILURE", fallbackMessage: "Wallet account not found" },
  ],
]);

export interface WalletStandardClassification {
  code: SolanaErrorCode;
  feature?: string;
  fallbackMessage: string;
}

export function classifyWalletStandardError(
  cause: unknown,
): WalletStandardClassification | undefined {
  if (
    !cause ||
    typeof cause !== "object" ||
    (cause as { name?: unknown }).name !== "WalletStandardError"
  ) {
    return undefined;
  }

  const context = (cause as { context?: unknown }).context;
  if (!context || typeof context !== "object") {
    return undefined;
  }

  const rawCode = (context as { __code?: unknown }).__code;
  if (typeof rawCode !== "number") {
    return undefined;
  }

  const mapping = WALLET_STANDARD_ERROR_MAP.get(rawCode);
  if (!mapping) {
    return undefined;
  }

  // Upstream `WalletStandardErrorContext` names this `featureName` on all three
  // `616000*` codes; `feature` is accepted as a fallback for custom producers.
  const featureValue =
    (context as { featureName?: unknown }).featureName ??
    (context as { feature?: unknown }).feature;

  return {
    code: mapping.code,
    feature: typeof featureValue === "string" ? featureValue : undefined,
    fallbackMessage: mapping.fallbackMessage,
  };
}
