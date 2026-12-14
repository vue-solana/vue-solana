import { createSolanaError } from "../errors";
import type { IosWalletStorageMode } from "./types";

const PENDING_REQUEST_PREFIX = "vue-solana:ios-wallet:pending:";
const SESSION_PREFIX = "vue-solana:ios-wallet:session:";
const HANDOFF_FAILURE_PREFIX = "vue-solana:ios-wallet:failure:";

/**
 * Pending-request key written by releases before the per-wallet keys. It is
 * removed on the next sweep so a stale secret does not sit in `sessionStorage`.
 */
const LEGACY_PENDING_REQUEST_KEY = "vue-solana:ios-wallet:pending";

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

export function getHandoffFailureKey(walletId: string) {
  return `${HANDOFF_FAILURE_PREFIX}${walletId}`;
}

/**
 * The wallet a session `storage` event is about. `null` means the whole storage
 * area was cleared, and `undefined` means the key belongs to something else.
 */
export function getWalletIdFromSessionKey(key: string | null): string | null | undefined {
  if (key === null) {
    return null;
  }

  if (!key.startsWith(SESSION_PREFIX)) {
    return undefined;
  }

  return key.slice(SESSION_PREFIX.length);
}

/**
 * Validates a caller-supplied storage mode. The value can come from Nuxt public
 * runtime config, so it is not guaranteed to be one of the two literals even
 * though TypeScript says so; anything else must not silently fall back to the
 * shared area.
 */
export function assertStorageMode(
  storageMode: unknown,
): asserts storageMode is IosWalletStorageMode | undefined {
  if (storageMode === undefined || storageMode === "local" || storageMode === "session") {
    return;
  }

  throw createSolanaError(
    "INVALID_INPUT",
    `Invalid iOS wallet storage mode: expected "local" or "session", received ${String(storageMode)}`,
  );
}

/**
 * The storage area for a mode, or `null` when there is no usable browser
 * storage (SSR, or a browser that blocks access to it).
 */
export function getStorage(
  storageMode: IosWalletStorageMode | undefined = DEFAULT_STORAGE_MODE,
): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  assertStorageMode(storageMode);

  try {
    return storageMode === "session" ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Removes the pre-`localStorage` pending-request key. It lived in
 * `sessionStorage` and is never read again, but it holds an encryption secret
 * until the next sweep drops it.
 */
export function removeLegacyPendingRequest() {
  try {
    getStorage("session")?.removeItem(LEGACY_PENDING_REQUEST_KEY);
  } catch {
    // Storage being unavailable is not an error for a best-effort cleanup.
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

/**
 * Write a JSON value to the selected storage area. Required handoff writes
 * (sessions and pending requests) throw a normalized wallet error when storage
 * is unavailable or rejects the write, so callers do not launch a wallet or
 * report a successful connect without persisted state.
 */
export function writeJson(key: string, value: unknown, storageMode: IosWalletStorageMode) {
  try {
    getStorage(storageMode)?.setItem(key, JSON.stringify(value));
  } catch (cause) {
    throw createSolanaError(
      "WALLET_FAILURE",
      "Failed to write iOS wallet state to browser storage",
      { cause },
    );
  }
}

export function removeJson(key: string, storageMode: IosWalletStorageMode) {
  try {
    getStorage(storageMode)?.removeItem(key);
  } catch {
    // Ignored on purpose: a best-effort cleanup must not mask the original
    // wallet error.
  }
}
