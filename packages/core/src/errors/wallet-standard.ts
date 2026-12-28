import type { SolanaErrorCode } from "./base";

// Wallet Standard error codes, mirrored from `@wallet-standard/errors/src/codes.ts`.
// Kept as local constants so core does not depend on that package (it carries a
// Node-22 CLI surface) while still classifying its errors structurally.
const WALLET_STANDARD_ERROR_USER_REQUEST_REJECTED = 4001000;
const WALLET_STANDARD_ERROR_WALLET_ACCOUNT_CHAIN_UNSUPPORTED = 6160000;
const WALLET_STANDARD_ERROR_WALLET_ACCOUNT_FEATURE_UNIMPLEMENTED = 6160001;
const WALLET_STANDARD_ERROR_WALLET_FEATURE_UNIMPLEMENTED = 6160002;
const WALLET_STANDARD_ERROR_WALLET_NOT_FOUND = 3834000;
const WALLET_STANDARD_ERROR_WALLET_ACCOUNT_NOT_FOUND = 3834001;

const WALLET_STANDARD_ERROR_CODE_MAP: ReadonlyMap<number, SolanaErrorCode> = new Map([
  [WALLET_STANDARD_ERROR_USER_REQUEST_REJECTED, "USER_REJECTED"],
  [WALLET_STANDARD_ERROR_WALLET_ACCOUNT_CHAIN_UNSUPPORTED, "WALLET_FEATURE_UNSUPPORTED"],
  [WALLET_STANDARD_ERROR_WALLET_ACCOUNT_FEATURE_UNIMPLEMENTED, "WALLET_FEATURE_UNSUPPORTED"],
  [WALLET_STANDARD_ERROR_WALLET_FEATURE_UNIMPLEMENTED, "WALLET_FEATURE_UNSUPPORTED"],
  [WALLET_STANDARD_ERROR_WALLET_NOT_FOUND, "WALLET_FAILURE"],
  [WALLET_STANDARD_ERROR_WALLET_ACCOUNT_NOT_FOUND, "WALLET_FAILURE"],
]);

export interface WalletStandardClassification {
  code: SolanaErrorCode;
  feature?: string;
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

  const code = WALLET_STANDARD_ERROR_CODE_MAP.get(rawCode);
  if (!code) {
    return undefined;
  }

  const featureValue = (context as { feature?: unknown }).feature;
  return {
    code,
    feature: typeof featureValue === "string" ? featureValue : undefined,
  };
}
