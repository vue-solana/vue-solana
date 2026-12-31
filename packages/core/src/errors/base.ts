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
  // Client-side best-effort guard: a wallet returned a message, transaction, or
  // sign-in signature that does not match its own account key. Server-side
  // verification stays mandatory; see `assertWalletSignature()`.
  | "INVALID_SIGNATURE";

export interface SolanaErrorOptions {
  cause?: unknown;
  feature?: string;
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
