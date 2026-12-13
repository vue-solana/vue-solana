import { getBase58Decoder } from "@solana/kit";
import { getDefaultIosWalletRedirectUrl } from "./browser";
import { IOS_WALLETS } from "./definitions";
import { createRequestId } from "./request-id";
import {
  DEFAULT_STORAGE_MODE,
  PENDING_REQUEST_TTL_MS,
  getPendingRequestKey,
  readJson,
  removeJson,
  writeJson,
} from "./storage";
import type { IosWalletMethod, IosWalletStorageMode, PendingIosWalletRequest } from "./types";

export function createPendingRequest(
  walletId: string,
  method: IosWalletMethod,
  keyPair: { publicKey: Uint8Array; secretKey: Uint8Array },
  redirectUrl?: string,
  requestedTransactionCount?: number,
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
  };
}

/**
 * Pending requests are keyed per wallet: the default storage is shared by every
 * tab, so a single key would let two tabs (or two wallets) overwrite each
 * other's request, and the callback would then fail to decrypt.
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
  sweepExpiredPendingRequests(storageMode);
  writeJson(getPendingRequestKey(request.walletId), request, storageMode);
}

export function clearPendingRequest(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  removeJson(getPendingRequestKey(walletId), storageMode);
}

/**
 * Removes the request a callback belongs to. The caller may know the wallet
 * from the callback URL; when it does not (for example a wallet error response
 * that only carries `errorCode`), a lone pending request is unambiguous.
 * Multiple candidates are left alone rather than cleared blindly.
 */
export function clearPendingRequestForCallback(
  walletId: string | null,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  const pending = getPendingRequestForCallback(walletId, storageMode);

  if (pending) {
    clearPendingRequest(pending.walletId, storageMode);
  }
}

/**
 * The pending request a callback belongs to. A known wallet is matched by id
 * only: decrypting with another wallet's key would fail, so the lone-request
 * fallback is reserved for responses that do not name a wallet.
 */
export function getPendingRequestForCallback(
  walletId: string | null,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): PendingIosWalletRequest | null {
  return walletId ? getPendingRequest(walletId, storageMode) : getOnlyPendingRequest(storageMode);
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

  return requests.length === 1 ? requests[0]! : null;
}

/**
 * Drops requests past their TTL. They are swept when a request is written and
 * when discovery runs, so a cancelled wallet handoff does not keep the
 * encryption secret in storage indefinitely.
 */
export function sweepExpiredPendingRequests(
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  for (const wallet of IOS_WALLETS) {
    const request = getPendingRequest(wallet.id, storageMode);

    if (request && isPendingRequestExpired(request)) {
      clearPendingRequest(wallet.id, storageMode);
    }
  }
}

export function isPendingRequestExpired(request: PendingIosWalletRequest) {
  return Date.now() - request.createdAt > PENDING_REQUEST_TTL_MS;
}

function isValidPendingRequest(value: PendingIosWalletRequest, walletId: string) {
  return (
    typeof value === "object" &&
    value !== null &&
    value.walletId === walletId &&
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
