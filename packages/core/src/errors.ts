import type { Signature } from "@solana/kit";

export type SolanaErrorCode =
  | "NO_WALLET_SELECTED"
  | "WALLET_NOT_CONNECTED"
  | "WALLET_FEATURE_UNSUPPORTED"
  // Wallet-side work failed without a more specific code: connect/disconnect,
  // persisted-wallet auto-connect, mobile-wallet registration, iOS callback
  // handling, message signing, sign-in, or batch signing. Kept apart from
  // `RPC_FAILURE` so an app does not show a network error for a problem that
  // never reached the network.
  | "WALLET_FAILURE"
  | "USER_REJECTED"
  | "INVALID_ADDRESS"
  | "TRANSACTION_TIMEOUT"
  | "TRANSACTION_NOT_FOUND"
  | "TRANSACTION_FAILED"
  | "RPC_FAILURE"
  // Shared cross-package code: core never throws it (core stays DOM-free),
  // but `@vue-solana/vue`'s selected-wallet `localStorage` persistence does.
  // It lives here so every package answers `isSolanaError()` for it and the
  // code vocabulary stays in one place.
  | "STORAGE_FAILURE"
  | "INVALID_INPUT"
  | "DECRYPTION_FAILED"
  | "REDIRECT_TIMEOUT"
  | "MISSING_CLIENT_CAPABILITY"
  // Client-side best-effort guard: a wallet returned a message or sign-in
  // signature that does not match its own account key. Server-side verification
  // stays mandatory; see `assertWalletSignature()`.
  | "INVALID_SIGNATURE";

export interface SolanaErrorOptions {
  cause?: unknown;
  feature?: string;
}

/**
 * Non-secret metadata attached to a {@link RpcTransportError} when a configured
 * retry/failover transport gives up. Endpoint URLs are intentionally omitted
 * because they may carry provider credentials.
 */
export interface RpcTransportFailureDetails {
  /** Total attempts made, across every endpoint. */
  attempts: number;
  /** Number of distinct endpoints that were attempted. */
  endpointsTried: number;
  /** Always `true` on a thrown error: the attempt budget was exhausted. */
  failoverExhausted: boolean;
  /** Zero-based index of the endpoint that produced the final error. */
  lastEndpointIndex: number;
  /** HTTP status of the final error, when it was an HTTP response. */
  statusCode?: number;
}

export class SolanaError extends Error {
  public readonly cause?: unknown;
  public readonly feature?: string;

  constructor(
    public readonly code: SolanaErrorCode,
    message: string,
    options: SolanaErrorOptions = {},
  ) {
    super(message);
    this.name = "SolanaError";
    this.cause = options.cause;
    this.feature = options.feature;
  }
}

/**
 * Thrown when a retry/failover-enabled HTTP RPC transport exhausts its attempt
 * budget. `cause` is the final underlying error (a Kit `SolanaError`, a network
 * error, or a provider JSON-RPC error) and `details` carries non-secret retry
 * metadata. The code is always `RPC_FAILURE`.
 */
export class RpcTransportError extends SolanaError {
  constructor(
    message: string,
    public readonly details: RpcTransportFailureDetails,
    options: SolanaErrorOptions = {},
  ) {
    super("RPC_FAILURE", message, { ...options, feature: "rpc-transport" });
    this.name = "RpcTransportError";
  }
}

/**
 * Thrown when a multi-transaction send fails partway through: the earlier
 * transactions in the batch have already been sent, and their signatures are
 * exposed here so callers can avoid resubmitting them.
 */
export class PartialSignAndSendError extends SolanaError {
  constructor(
    cause: SolanaError,
    public readonly signatures: Signature[],
  ) {
    super(cause.code, cause.message, { cause: cause.cause, feature: cause.feature });
    this.name = "PartialSignAndSendError";
  }
}

export function createSolanaError(
  code: SolanaErrorCode,
  message: string,
  options?: SolanaErrorOptions,
): SolanaError {
  return new SolanaError(code, message, options);
}

export function isSolanaError(error: unknown): error is SolanaError {
  if (error instanceof SolanaError) {
    return true;
  }

  // Duplicate package copies mean `instanceof` can fail: two copies of
  // `@vue-solana/core` ship two `SolanaError` classes. Fall back to a
  // structural check. Kit's own `SolanaError` also uses
  // `name === "SolanaError"` but carries a numeric `code`, so require a
  // string `code` to avoid misclassifying Kit errors. `SolanaWalletError`
  // extends this class (renaming to `"SolanaWalletError"`) and stays a
  // `SolanaError` across copies too.
  return (
    typeof error === "object" &&
    error !== null &&
    ((error as { name?: unknown }).name === "SolanaError" ||
      (error as { name?: unknown }).name === "SolanaWalletError" ||
      (error as { name?: unknown }).name === "MissingClientCapabilityError" ||
      (error as { name?: unknown }).name === "RpcTransportError" ||
      (error as { name?: unknown }).name === "PartialSignAndSendError") &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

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

export function normalizeSolanaError(
  cause: unknown,
  fallbackCode: SolanaErrorCode,
  fallbackMessage?: string,
  options: Omit<SolanaErrorOptions, "cause"> = {},
): SolanaError {
  if (isSolanaError(cause)) {
    return cause;
  }

  const walletStandard = getWalletStandardErrorClassification(cause);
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

function getWalletStandardErrorClassification(
  cause: unknown,
): { code: SolanaErrorCode; feature?: string } | undefined {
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
