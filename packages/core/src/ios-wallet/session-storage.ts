import { isAddress } from "@solana/kit";
import { getBase58Encoder } from "@solana/kit";
import { createSolanaError } from "../errors";
import type { WaitForRedirectOptions } from "./browser";
import {
  DEFAULT_STORAGE_MODE,
  PENDING_REQUEST_TTL_MS,
  getSessionKey,
  getStorage,
  getWalletIdFromSessionStorageKey,
  readJson,
  removeJson,
  writeJson,
} from "./storage";
import type { IosWalletSession, IosWalletStorageMode } from "./types";

export function getStoredIosWalletAccount(
  walletId: string,
  chains: readonly string[],
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
) {
  const session = getStoredSession(walletId, storageMode);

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
): IosWalletSession | null {
  return readJson<IosWalletSession>(getSessionKey(walletId), storageMode, (session) =>
    isValidSession(session, walletId),
  );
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
 * counts. Rejects on `timeoutMs` / `signal` exactly like `waitForRedirect`.
 */
export function waitForIosWalletSession(
  walletId: string,
  options: WaitForIosWalletSessionOptions = {},
): Promise<void> {
  const { timeoutMs = PENDING_REQUEST_TTL_MS, signal, storage } = options;

  if (typeof timeoutMs !== "number" || Number.isNaN(timeoutMs) || timeoutMs < 0) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Invalid redirect timeout: expected a non-negative number of milliseconds, received ${String(timeoutMs)}`,
    );
  }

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
      if (event.key !== null && event.key !== getSessionKey(walletId)) {
        return;
      }

      const storageArea = getStorage(storage);

      if (storageArea && event.storageArea && event.storageArea !== storageArea) {
        return;
      }

      if (getStoredSession(walletId, storage)) {
        finish(resolve);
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
 * changed wallet, or `null` for a full clear. Pending-request writes are
 * ignored because they do not change connection state or discovery; keys this
 * package does not own are ignored too.
 */
export function subscribeIosWalletStorageChanges(
  onChange: (walletId: string | null) => void,
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  function onStorage(event: StorageEvent) {
    const walletId = getWalletIdFromSessionStorageKey(event.key);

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
    typeof value.session === "string" &&
    value.session.length > 0
  );
}
