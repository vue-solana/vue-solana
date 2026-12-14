import { getBase58Decoder } from "@solana/kit";
import { createSolanaError, normalizeSolanaError } from "../errors";
import type { SolanaErrorCode } from "../errors";
import { getDefaultIosWalletRedirectUrl } from "./browser";
import { IOS_WALLETS } from "./definitions";
import { createRequestId } from "./request-id";
import {
  DEFAULT_STORAGE_MODE,
  PENDING_REQUEST_TTL_MS,
  getHandoffFailureKey,
  getPendingRequestKey,
  readJson,
  removeJson,
  removeLegacyPendingRequest,
  writeJson,
} from "./storage";
import type { IosWalletMethod, IosWalletStorageMode, PendingIosWalletRequest } from "./types";

/**
 * Why a handoff ended without a session. It is written before the pending
 * request is cleared so the tab that launched the link can settle its
 * `waitForIosWalletSession()` with the real reason instead of waiting out the
 * full TTL (`storage` events arrive in write order).
 */
export interface IosWalletHandoffFailure {
  walletId: string;
  code: SolanaErrorCode;
  message: string;
  createdAt: number;
}

export function createPendingRequest(
  walletId: string,
  method: IosWalletMethod,
  keyPair: { publicKey: Uint8Array; secretKey: Uint8Array },
  redirectUrl?: string,
  requestedTransactionCount?: number,
  cluster?: import("./types").PendingIosWalletRequest["cluster"],
): PendingIosWalletRequest {
  return {
    id: createRequestId(),
    walletId,
    method,
    dappEncryptionPublicKey: getBase58Decoder().decode(keyPair.publicKey),
    dappEncryptionSecretKey: getBase58Decoder().decode(keyPair.secretKey),
    redirectUrl: redirectUrl ?? getDefaultIosWalletRedirectUrl(),
    createdAt: Date.now(),
    requestedTransactionCount,
    cluster,
  };
}

/**
 * Pending requests are keyed per wallet: the default storage is shared by every
 * tab, so a single key would let two wallets overwrite each other's request and
 * the callback would then fail to decrypt. Two contexts starting a handoff for
 * the *same* wallet still share one slot; the later launch wins and the earlier
 * one is failed with a supersede reason instead of being left to time out.
 */
export function getPendingRequest(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): PendingIosWalletRequest | null {
  return readJson<PendingIosWalletRequest>(getPendingRequestKey(walletId), storageMode, (request) =>
    isValidPendingRequest(request, walletId),
  );
}

export function storePendingRequest(
  request: PendingIosWalletRequest,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  const previous = getPendingRequest(request.walletId, storageMode);

  // A new launch makes any outcome from an earlier one stale.
  clearHandoffFailure(request.walletId, storageMode);

  if (previous && previous.id !== request.id && !isPendingRequestExpired(previous)) {
    // The earlier launch may still be waiting. Removing or replacing its
    // request would otherwise leave it hanging until the redirect timeout.
    recordHandoffFailure(
      request.walletId,
      createSolanaError(
        "WALLET_FAILURE",
        "A newer iOS wallet request replaced this handoff before it completed",
      ),
      storageMode,
    );
  }

  sweepExpiredIosWalletState(storageMode);
  writeJson(getPendingRequestKey(request.walletId), request, storageMode);
}

export function clearPendingRequest(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  removeJson(getPendingRequestKey(walletId), storageMode);
}

/**
 * The pending request a callback belongs to. A known wallet is matched by id
 * only: decrypting with another wallet's key would fail, so the lone-request
 * fallback is reserved for responses that do not name a wallet.
 *
 * When the callback carries a request id, it must match the stored request.
 * This prevents a stale callback from one launch from consuming a newer
 * request for the same wallet.
 */
export function getPendingRequestForCallback(
  walletId: string | null,
  requestId: string | null,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): PendingIosWalletRequest | null {
  const request = walletId
    ? getPendingRequest(walletId, storageMode)
    : getOnlyPendingRequest(storageMode);

  if (!request) {
    return null;
  }

  if (requestId && request.id !== requestId) {
    return null;
  }

  return request;
}

/**
 * The stored request when exactly one wallet has one. Sign callbacks do not
 * always carry the wallet's encryption key parameter, and error responses carry
 * none, so a single pending request identifies itself.
 */
export function getOnlyPendingRequest(
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): PendingIosWalletRequest | null {
  const requests = IOS_WALLETS.map((wallet) => getPendingRequest(wallet.id, storageMode)).filter(
    (request): request is PendingIosWalletRequest => Boolean(request),
  );
  const live = requests.filter((request) => !isPendingRequestExpired(request));

  if (live.length === 1) {
    return live[0]!;
  }

  if (live.length === 0 && requests.length === 1) {
    return requests[0]!;
  }

  return null;
}

/**
 * Records why a handoff failed and returns the normalized error so the caller
 * can throw the same one. Reading the record is what settles the matching
 * `waitForIosWalletSession()` in the tab that launched the link.
 */
export function recordHandoffFailure(
  walletId: string,
  cause: unknown,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  const error = normalizeSolanaError(cause, "WALLET_FAILURE");

  try {
    writeJson(
      getHandoffFailureKey(walletId),
      {
        walletId,
        code: error.code,
        message: error.message,
        createdAt: Date.now(),
      } satisfies IosWalletHandoffFailure,
      storageMode,
    );
  } catch {
    // Best-effort: the waiting tab will fall back to REDIRECT_TIMEOUT if this
    // cross-tab signal cannot be written, but the original failure still wins.
  }

  return error;
}

export function getHandoffFailure(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): IosWalletHandoffFailure | null {
  return readJson<IosWalletHandoffFailure>(getHandoffFailureKey(walletId), storageMode, (failure) =>
    isValidHandoffFailure(failure, walletId),
  );
}

export function clearHandoffFailure(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  removeJson(getHandoffFailureKey(walletId), storageMode);
}

/**
 * Drops requests and outcomes past their TTL. They are swept when a request is
 * written and when discovery runs, so a cancelled wallet handoff does not keep
 * the encryption secret in storage indefinitely. The legacy pre-per-wallet
 * pending key is removed here too.
 */
export function sweepExpiredIosWalletState(
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  removeLegacyPendingRequest();

  for (const wallet of IOS_WALLETS) {
    const request = getPendingRequest(wallet.id, storageMode);

    if (request && isPendingRequestExpired(request)) {
      clearPendingRequest(wallet.id, storageMode);
    }

    const failure = getHandoffFailure(wallet.id, storageMode);

    if (failure && isExpired(failure.createdAt)) {
      clearHandoffFailure(wallet.id, storageMode);
    }
  }
}

export function isPendingRequestExpired(request: PendingIosWalletRequest) {
  return isExpired(request.createdAt);
}

function isExpired(createdAt: number) {
  return Date.now() - createdAt > PENDING_REQUEST_TTL_MS;
}

function isValidPendingRequest(value: PendingIosWalletRequest, walletId: string) {
  return (
    typeof value === "object" &&
    value !== null &&
    value.walletId === walletId &&
    // `id` drives supersede detection, so a request without one must not be
    // mistaken for a different launch.
    typeof value.id === "string" &&
    value.id.length > 0 &&
    (value.requestedTransactionCount === undefined ||
      (typeof value.requestedTransactionCount === "number" &&
        Number.isInteger(value.requestedTransactionCount) &&
        value.requestedTransactionCount >= 0)) &&
    typeof value.method === "string" &&
    typeof value.dappEncryptionPublicKey === "string" &&
    value.dappEncryptionPublicKey.length > 0 &&
    typeof value.dappEncryptionSecretKey === "string" &&
    value.dappEncryptionSecretKey.length > 0 &&
    typeof value.redirectUrl === "string" &&
    typeof value.createdAt === "number" &&
    Number.isFinite(value.createdAt)
  );
}

function isValidHandoffFailure(value: IosWalletHandoffFailure, walletId: string) {
  return (
    typeof value === "object" &&
    value !== null &&
    value.walletId === walletId &&
    typeof value.code === "string" &&
    value.code.length > 0 &&
    typeof value.message === "string" &&
    typeof value.createdAt === "number" &&
    Number.isFinite(value.createdAt)
  );
}
