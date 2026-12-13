import type { IosWalletStorageMode } from "./types";

const PENDING_REQUEST_PREFIX = "vue-solana:ios-wallet:pending:";
const SESSION_PREFIX = "vue-solana:ios-wallet:session:";

/** How long a launched handoff stays valid before its request is swept. */
export const PENDING_REQUEST_TTL_MS = 10 * 60 * 1000;

/**
 * Shared storage is the default because a wallet can deliver its callback to a
 * different tab or browsing context than the one that launched the link.
 * `"session"` restores the per-tab behavior for apps that require it.
 */
export const DEFAULT_STORAGE_MODE: IosWalletStorageMode = "local";

export function getSessionKey(walletId: string) {
  return `${SESSION_PREFIX}${walletId}`;
}

export function getPendingRequestKey(walletId: string) {
  return `${PENDING_REQUEST_PREFIX}${walletId}`;
}

/**
 * The wallet a `storage` event is about. `null` means the whole storage area
 * was cleared, and `undefined` means the key belongs to something else.
 */
export function getWalletIdFromSessionStorageKey(key: string | null): string | null | undefined {
  if (key === null) {
    return null;
  }

  if (!key.startsWith(SESSION_PREFIX)) {
    return undefined;
  }

  return key.slice(SESSION_PREFIX.length);
}

/**
 * The storage area for a mode, or `null` when there is no usable browser
 * storage (SSR, or a browser that blocks access to it).
 */
export function getStorage(
  storageMode: IosWalletStorageMode = DEFAULT_STORAGE_MODE,
): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return storageMode === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Reads one key as JSON. A missing, unparseable or `validate`-rejected value is
 * removed and reported as absent, so a corrupted entry never survives.
 */
export function readJson<T>(
  key: string,
  storageMode: IosWalletStorageMode,
  validate?: (value: T) => boolean,
): T | null {
  const storage = getStorage(storageMode);
  const value = storage?.getItem(key);

  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as T;

    if (validate && !validate(parsed)) {
      throw new Error("Invalid stored value");
    }

    return parsed;
  } catch {
    storage?.removeItem(key);
    return null;
  }
}

export function writeJson(key: string, value: unknown, storageMode: IosWalletStorageMode) {
  getStorage(storageMode)?.setItem(key, JSON.stringify(value));
}

export function removeJson(key: string, storageMode: IosWalletStorageMode) {
  getStorage(storageMode)?.removeItem(key);
}
