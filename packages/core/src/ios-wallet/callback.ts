import { isAddress } from "@solana/kit";
import { getBase58Decoder, getBase58Encoder } from "@solana/kit";
import { createSolanaError, normalizeSolanaError } from "../errors";
import { cleanCallbackUrl, hasIosWalletCallbackParams } from "./browser";
import { decryptPayload, getSharedSecret } from "./crypto";
import { getIosWalletDefinitionByCallbackUrl, getIosWalletDefinitionById } from "./definitions";
import {
  clearHandoffFailure,
  clearPendingRequest,
  getPendingRequestForCallback,
  isPendingRequestExpired,
  recordHandoffFailure,
} from "./pending-request-storage";
import { getStoredSession, storeSession } from "./session-storage";
import { assertStorageMode } from "./storage";
import type {
  IosWalletCallbackResult,
  IosWalletStorageMode,
  PendingIosWalletRequest,
} from "./types";

export interface HandleSolanaIosWalletCallbackOptions {
  clearUrl?: boolean;
  /** Web storage the pending request and session were written to. Defaults to `"local"`. */
  storage?: IosWalletStorageMode;
}

export function handleSolanaIosWalletCallback(
  options: HandleSolanaIosWalletCallbackOptions = {},
): IosWalletCallbackResult | null {
  assertStorageMode(options.storage);

  if (typeof window === "undefined") {
    return null;
  }

  const url = new URL(window.location.href);

  if (!hasIosWalletCallbackParams(url)) {
    return null;
  }

  const storage = options.storage;
  // The encryption key parameter identifies the wallet for most responses. Error
  // responses carry only `errorCode` / `errorMessage`, and some sign responses
  // omit it, so intake falls back to a lone pending request below.
  const callbackWalletId = getIosWalletDefinitionByCallbackUrl(url)?.id ?? null;
  const requestId = url.searchParams.get("vue_solana_ios_request_id");
  const errorCode = url.searchParams.get("errorCode");
  const errorMessage = url.searchParams.get("errorMessage");

  if (errorCode || errorMessage) {
    const pending = getPendingRequestForCallback(callbackWalletId, requestId, storage);
    // The wallet reports its own failure over the deep link. `normalizeSolanaError`
    // upgrades a user-rejection message to `USER_REJECTED`; everything else is a
    // wallet failure, never a decryption failure. The record is what settles a
    // `waitForIosWalletSession()` in the tab that launched the link, so it is
    // written before the pending request is cleared.
    const cause = new Error(errorMessage || `iOS wallet request failed: ${errorCode}`);

    // A callback that names a different request id is stale (for example a
    // superseded launch). Do not record a failure for, or clear, the current
    // request.
    if (!pending && requestId) {
      cleanCallbackUrl(url, options.clearUrl);
      throw createSolanaError(
        "WALLET_FAILURE",
        "Received an iOS wallet callback for a different pending request",
      );
    }

    const walletId = pending?.walletId ?? callbackWalletId;
    const failure = walletId
      ? recordHandoffFailure(walletId, cause, storage)
      : normalizeSolanaError(cause, "WALLET_FAILURE");

    if (pending) {
      clearPendingRequest(pending.walletId, storage);
    }

    cleanCallbackUrl(url, options.clearUrl);
    throw failure;
  }

  const pending = getPendingRequestForCallback(callbackWalletId, requestId, storage);

  if (!pending) {
    cleanCallbackUrl(url, options.clearUrl);
    if (requestId) {
      throw createSolanaError(
        "WALLET_FAILURE",
        "Received an iOS wallet callback for a different pending request",
      );
    }
    // A wallet-side handoff that has no matching request is not invalid app
    // input: the response arrived in a context that never stored the request
    // (or the request expired and was swept).
    throw createSolanaError(
      "WALLET_FAILURE",
      "Received an iOS wallet callback without a pending request",
    );
  }

  if (isPendingRequestExpired(pending)) {
    const failure = recordHandoffFailure(
      pending.walletId,
      createSolanaError("REDIRECT_TIMEOUT", "Received an expired iOS wallet callback"),
      storage,
    );
    clearPendingRequest(pending.walletId, storage);
    cleanCallbackUrl(url, options.clearUrl);
    throw failure;
  }

  const definition = getIosWalletDefinitionById(pending.walletId);
  const walletEncryptionPublicKey = url.searchParams.get(definition.encryptionPublicKeyParam);
  const nonce = url.searchParams.get("nonce");
  const data = url.searchParams.get("data");

  if (!nonce || !data) {
    const failure = recordHandoffFailure(
      pending.walletId,
      createSolanaError("INVALID_INPUT", "Received an incomplete iOS wallet callback"),
      storage,
    );
    clearPendingRequest(pending.walletId, storage);
    cleanCallbackUrl(url, options.clearUrl);
    throw failure;
  }

  try {
    const sharedSecret = getSharedSecret(
      walletEncryptionPublicKey ??
        getStoredSession(pending.walletId, storage)?.walletEncryptionPublicKey,
      pending.dappEncryptionSecretKey,
    );
    const payload = decryptPayload(data, nonce, sharedSecret);
    const result = createCallbackResult(pending, payload);

    if (pending.method === "connect") {
      if (!walletEncryptionPublicKey) {
        throw createSolanaError(
          "DECRYPTION_FAILED",
          "iOS wallet connect callback did not include an encryption public key",
        );
      }

      const publicKey = getPublicKeyField(payload, "public_key");

      storeSession(
        {
          walletId: pending.walletId,
          publicKey,
          session: getStringField(payload, "session"),
          dappEncryptionPublicKey: pending.dappEncryptionPublicKey,
          dappEncryptionSecretKey: pending.dappEncryptionSecretKey,
          walletEncryptionPublicKey,
          sharedSecret: getBase58Decoder().decode(sharedSecret),
          cluster: pending.cluster,
        },
        storage,
      );
      // A session settles every waiting context; an older failure record would
      // otherwise be the first thing a later wait reads.
      clearHandoffFailure(pending.walletId, storage);
    }

    return result;
  } catch (cause) {
    // Recorded before the `finally` clears the pending request: the launching
    // tab sees the failure first and settles `connect()` with the real reason.
    recordHandoffFailure(pending.walletId, cause, storage);

    throw cause;
  } finally {
    clearPendingRequest(pending.walletId, storage);
    cleanCallbackUrl(url, options.clearUrl);
  }
}

function createCallbackResult(
  pending: PendingIosWalletRequest,
  payload: Record<string, unknown>,
): IosWalletCallbackResult {
  if (pending.method === "connect") {
    return {
      walletId: pending.walletId,
      method: pending.method,
      publicKey: getPublicKeyField(payload, "public_key"),
    };
  }

  if (pending.method === "signTransaction") {
    return {
      walletId: pending.walletId,
      method: pending.method,
      transaction: Uint8Array.from(
        getBase58Encoder().encode(getStringField(payload, "transaction")),
      ),
    };
  }

  if (pending.method === "signAllTransactions") {
    const transactions = payload.transactions;

    if (
      !Array.isArray(transactions) ||
      transactions.some((transaction) => typeof transaction !== "string")
    ) {
      throw createSolanaError(
        "DECRYPTION_FAILED",
        "iOS wallet returned invalid signed transactions",
      );
    }

    if (
      typeof pending.requestedTransactionCount === "number" &&
      transactions.length !== pending.requestedTransactionCount
    ) {
      throw createSolanaError(
        "WALLET_FAILURE",
        `iOS wallet returned ${transactions.length} signed transactions for ${pending.requestedTransactionCount} requested transactions`,
      );
    }

    return {
      walletId: pending.walletId,
      method: pending.method,
      transactions: transactions.map((transaction) =>
        Uint8Array.from(getBase58Encoder().encode(transaction as string)),
      ),
    };
  }

  return {
    walletId: pending.walletId,
    method: pending.method,
    signature: getStringField(payload, "signature"),
  };
}

function getStringField(payload: Record<string, unknown>, field: string) {
  const value = payload[field];

  if (typeof value !== "string" || !value) {
    throw createSolanaError("DECRYPTION_FAILED", `iOS wallet callback is missing ${field}`);
  }

  return value;
}

function getPublicKeyField(payload: Record<string, unknown>, field: string) {
  const value = getStringField(payload, field);

  if (!isAddress(value)) {
    throw createSolanaError(
      "DECRYPTION_FAILED",
      `iOS wallet callback returned an invalid ${field}`,
    );
  }

  return value;
}
