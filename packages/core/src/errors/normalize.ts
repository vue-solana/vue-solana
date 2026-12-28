import {
  createSolanaError,
  isSolanaError,
  type SolanaError,
  type SolanaErrorOptions,
  type SolanaErrorCode,
} from "./base";
import { classifyWalletStandardError } from "./wallet-standard";

export function normalizeSolanaError(
  cause: unknown,
  fallbackCode: SolanaErrorCode,
  fallbackMessage?: string,
  options: Omit<SolanaErrorOptions, "cause"> = {},
): SolanaError {
  if (isSolanaError(cause)) {
    return cause;
  }

  const walletStandard = classifyWalletStandardError(cause);
  const code =
    walletStandard?.code ?? (isUserRejectedError(cause) ? "USER_REJECTED" : fallbackCode);
  const message = fallbackMessage ?? getErrorMessage(cause);
  const feature = options.feature ?? walletStandard?.feature;

  return createSolanaError(code, message, { ...options, cause, feature });
}

function getErrorMessage(cause: unknown): string {
  if (cause instanceof Error) {
    return cause.message;
  }

  return typeof cause === "string" ? cause : "An unknown Solana error occurred";
}

function isUserRejectedError(cause: unknown): boolean {
  if (hasErrorCode(cause) && (cause.code === 4001 || cause.code === "4001")) {
    return true;
  }

  const message = getErrorMessage(cause).toLowerCase();

  return message.includes("user rejected") || message.includes("user denied");
}

function hasErrorCode(cause: unknown): cause is { code: number | string } {
  return Boolean(
    cause &&
    typeof cause === "object" &&
    "code" in cause &&
    (typeof cause.code === "number" || typeof cause.code === "string"),
  );
}
