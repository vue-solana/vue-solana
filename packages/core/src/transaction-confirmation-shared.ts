import type { Commitment } from "@solana/kit";
import { createSolanaError } from "./errors";

export const DEFAULT_CONFIRMATION_COMMITMENT: Commitment = "confirmed";
export const DEFAULT_CONFIRMATION_TIMEOUT_MS = 60_000;
export const SIGNATURE_STATUS_POLL_INTERVAL_MS = 1_500;

export const COMMITMENT_RANK: Record<string, number> = { processed: 0, confirmed: 1, finalized: 2 };

export function hasReachedCommitment(
  actualStatus: string | null | undefined,
  targetCommitment: string,
): boolean {
  if (!actualStatus) {
    return false;
  }

  return (COMMITMENT_RANK[actualStatus] ?? 0) >= (COMMITMENT_RANK[targetCommitment] ?? 0);
}

export function validateConfirmationTimeout(timeoutMs: number): void {
  if (typeof timeoutMs !== "number" || Number.isNaN(timeoutMs) || timeoutMs < 0) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Invalid confirmation timeout: expected a non-negative number of milliseconds, received ${String(timeoutMs)}`,
    );
  }
}

export function validateConfirmationPollInterval(pollIntervalMs: number): void {
  if (typeof pollIntervalMs !== "number" || Number.isNaN(pollIntervalMs) || pollIntervalMs <= 0) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Invalid confirmation poll interval: expected a positive number of milliseconds, received ${String(pollIntervalMs)}`,
    );
  }
}

export function isAbortErrorLike(cause: unknown): boolean {
  return (
    typeof cause === "object" &&
    cause !== null &&
    (cause as { name?: unknown }).name === "AbortError"
  );
}
