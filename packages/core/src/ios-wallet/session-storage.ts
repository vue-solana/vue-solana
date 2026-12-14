import { isAddress } from "@solana/kit";
import { getBase58Encoder } from "@solana/kit";
import { createSolanaError } from "../errors";
import type { WaitForRedirectOptions } from "./browser";
import {
  DEFAULT_STORAGE_MODE,
  PENDING_REQUEST_TTL_MS,
  assertStorageMode,
  getHandoffFailureKey,
  getPendingRequestKey,
  getSessionKey,
  getStorage,
  getWalletIdFromSessionKey,
  readJson,
  removeJson,
  writeJson,
} from "./storage";
import { clearHandoffFailure, getHandoffFailure } from "./pending-request-storage";
import type { IosWalletSession, IosWalletStorageMode } from "./types";

export function getStoredIosWalletAccount(
  walletId: string,
  chains: readonly string[],
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
  cluster?: IosWalletSession["cluster"],
) {
  const session = getStoredSession(walletId, storageMode, cluster);

  if (!session) {
    return [];
  }

  // The session passed the `isAddress` check on read, but `publicKey` could
  // still fail `getBase58Encoder().encode` (corrupt payload that happens to be a string).
  // Purge and report absent rather than throwing raw.
  let publicKey: Uint8Array;

  try {
    publicKey = Uint8Array.from(getBase58Encoder().encode(session.publicKey));
  } catch {
    removeStoredSession(walletId, storageMode);
    return [];
  }

  return [
    {
      address: session.publicKey,
      publicKey,
      chains,
    },
  ];
}

export function getStoredSession(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
  cluster?: IosWalletSession["cluster"],
): IosWalletSession | null {
  const session = readJson<IosWalletSession>(getSessionKey(walletId), storageMode, (value) =>
    isValidSession(value, walletId),
  );
  if (!session) return null;
  if (cluster && session.cluster && session.cluster !== cluster) return null;
  return session;
}

export function storeSession(
  session: IosWalletSession,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  writeJson(getSessionKey(session.walletId), session, storageMode);
}

export function removeStoredSession(
  walletId: string,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  removeJson(getSessionKey(walletId), storageMode);
}

export interface WaitForIosWalletSessionOptions extends WaitForRedirectOptions {
  storage?: IosWalletStorageMode;
}

/**
 * Resolves when a session for `walletId` appears in the shared storage area.
 *
 * The wallet response can land in a different tab (or browsing context) than
 * the one that launched the deep link. That context stores the session, and
 * this wait lets the launching tab settle its `connect()` from the `storage`
 * event instead of sitting in `connecting` until the redirect timeout. The
 * session is never read at call time: only a session written after the launch
 * counts.
 *
 * A handoff that ends *without* a session (the user rejected or cancelled, the
 * response failed to decrypt, the request expired) is reported through a
 * short-lived failure record that is written before the pending request is
 * cleared, so this rejects with the real reason instead of waiting out
 * `timeoutMs`. Rejects on `timeoutMs` / `signal` exactly like `waitForRedirect`.
 */
export function waitForIosWalletSession(
  walletId: string,
  options: WaitForIosWalletSessionOptions = {},
): Promise<void> {
  const { timeoutMs = PENDING_REQUEST_TTL_MS, signal, storage } = options;

  assertStorageMode(storage);

  if (typeof timeoutMs !== "number" || Number.isNaN(timeoutMs) || timeoutMs < 0) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Invalid redirect timeout: expected a non-negative number of milliseconds, received ${String(timeoutMs)}`,
    );
  }

  const sessionKey = getSessionKey(walletId);
  const pendingKey = getPendingRequestKey(walletId);
  const failureKey = getHandoffFailureKey(walletId);

  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }

    let settled = false;
    const timeoutId = setTimeout(() => {
      finish(() =>
        reject(
          createSolanaError(
            "REDIRECT_TIMEOUT",
            `Timed out waiting for the iOS wallet to redirect back after ${timeoutMs} ms.`,
          ),
        ),
      );
    }, timeoutMs);

    function finish(settle: () => void) {
      if (settled) {
        return;
      }

      settled = true;

      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onAbort);

      if (typeof window !== "undefined") {
        window.removeEventListener("storage", onStorage);
      }

      settle();
    }

    function onStorage(event: StorageEvent) {
      if (
        event.key !== null &&
        event.key !== sessionKey &&
        event.key !== pendingKey &&
        event.key !== failureKey
      ) {
        return;
      }

      const storageArea = getStorage(storage);

      if (storageArea && event.storageArea && event.storageArea !== storageArea) {
        return;
      }

      const failure = getHandoffFailure(walletId, storage);
      const session = getStoredSession(walletId, storage);

      // A session write for this wallet is a successful outcome. Clear any stale
      // failure record so a later wait does not see it.
      if (event.key === sessionKey && session) {
        clearHandoffFailure(walletId, storage);
        finish(resolve);
        return;
      }

      // Failure/pending-removal events report the handoff outcome. They must
      // not resolve from a session that existed before this launch.
      if (failure) {
        clearHandoffFailure(walletId, storage);
        finish(() => reject(createSolanaError(failure.code, failure.message)));
        return;
      }

      // The pending request is gone (the returning context handled a callback,
      // or a sweep dropped it) and no session was stored: this handoff ended
      // without connecting.
      if (event.key === pendingKey && !getStorage(storage)?.getItem(pendingKey) && !session) {
        finish(() =>
          reject(
            createSolanaError(
              "WALLET_FAILURE",
              "The iOS wallet handoff ended in another browsing context without a session; the request was rejected, cancelled, or expired.",
            ),
          ),
        );
      }
    }

    function onAbort() {
      finish(() => reject(signal!.reason));
    }

    signal?.addEventListener("abort", onAbort, { once: true });

    if (typeof window !== "undefined") {
      window.addEventListener("storage", onStorage);
    }
  });
}

/**
 * Reports session changes made by another tab: a session being written after a
 * wallet handoff, or the whole storage area being cleared. `walletId` is the
 * changed wallet, or `null` for a full clear. Pending-request and handoff-result
 * writes are ignored because they do not change connection state or discovery;
 * keys this package does not own are ignored too.
 */
export function subscribeIosWalletStorageChanges(
  onChange: (walletId: string | null) => void,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  assertStorageMode(storageMode);

  function onStorage(event: StorageEvent) {
    const walletId = getWalletIdFromSessionKey(event.key);

    if (walletId === undefined) {
      return;
    }

    const storageArea = getStorage(storageMode);

    // `storageArea` is not set on every browser's event; only filter when both
    // sides are known, otherwise report the change rather than miss it.
    if (storageArea && event.storageArea && event.storageArea !== storageArea) {
      return;
    }

    onChange(walletId);
  }

  window.addEventListener("storage", onStorage);

  return () => window.removeEventListener("storage", onStorage);
}

function isValidSession(value: IosWalletSession, walletId: string) {
  return (
    typeof value === "object" &&
    value !== null &&
    value.walletId === walletId &&
    isAddress(value.publicKey) &&
    // Signing decodes all of these as base58, so a session missing one would
    // throw a raw decoding error from the deep-link helpers instead of
    // reporting the wallet as disconnected.
    isNonEmptyString(value.session) &&
    isNonEmptyString(value.dappEncryptionPublicKey) &&
    isNonEmptyString(value.dappEncryptionSecretKey) &&
    isNonEmptyString(value.walletEncryptionPublicKey) &&
    isNonEmptyString(value.sharedSecret)
  );
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
