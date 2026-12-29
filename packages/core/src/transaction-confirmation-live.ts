import type { Commitment, Signature } from "@solana/kit";
import { getAbortablePromise, safeRace } from "@solana/kit";
import { createSolanaError, normalizeSolanaError } from "./errors";
import type { SolanaClient } from "./kit";
import {
  DEFAULT_CONFIRMATION_COMMITMENT,
  DEFAULT_CONFIRMATION_TIMEOUT_MS,
  hasReachedCommitment,
  isAbortErrorLike,
  validateConfirmationTimeout,
} from "./transaction-confirmation-shared";
import { withTimeout } from "./timeout";
import type {
  ConfirmTransactionOptions,
  TransactionConfirmation,
  TransactionStatus,
} from "./types";

export interface ConfirmTransactionSignatureLiveOptions extends Pick<
  ConfirmTransactionOptions,
  "abortSignal" | "commitment" | "searchTransactionHistory" | "timeoutMs"
> {
  /** Resolve only after this block height is reached as well (optional). */
  lastValidBlockHeight?: bigint;
}

interface SignatureNotification {
  context: { slot: bigint | number };
  value: { err: unknown | null };
}

interface SignatureStatusLike {
  confirmationStatus: Commitment | null | undefined;
  confirmations: bigint | null;
  err: unknown | null;
  slot: bigint | number;
}

/**
 * Confirm a wallet-submitted signature through `rpcSubscriptions.signatureNotifications()`.
 *
 * This is opt-in and requires a client with websocket subscriptions. The default
 * polling helper (`confirmTransactionSignature`) remains the SSR/read-only-safe path.
 */
export async function confirmTransactionSignatureLive(
  client: SolanaClient,
  signature: Signature,
  options: ConfirmTransactionSignatureLiveOptions = {},
): Promise<TransactionConfirmation> {
  const commitment: Commitment = options.commitment ?? DEFAULT_CONFIRMATION_COMMITMENT;
  const timeoutMs = options.timeoutMs ?? DEFAULT_CONFIRMATION_TIMEOUT_MS;
  const { abortSignal, searchTransactionHistory = false, lastValidBlockHeight } = options;

  validateConfirmationTimeout(timeoutMs);
  abortSignal?.throwIfAborted();

  const signatureNotifications = client.rpcSubscriptions?.signatureNotifications;
  if (typeof signatureNotifications !== "function") {
    throw createSolanaError(
      "MISSING_CLIENT_CAPABILITY",
      "confirmTransactionSignatureLive requires `rpcSubscriptions.signatureNotifications` on the Solana client. " +
        "Use confirmTransactionSignature() (or subscribe: false) for HTTP polling, or configure a client with rpcSubscriptions.",
    );
  }

  let sawStatus = false;
  let sawUnreachedStatus = false;
  const controller = new AbortController();
  const onAbort = () => {
    controller.abort(abortSignal?.reason);
  };

  if (abortSignal) {
    abortSignal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const raced = safeRace([
      getAbortablePromise(seedConfirmation(), controller.signal),
      getAbortablePromise(watchSignatureNotifications(), controller.signal),
    ]);

    return (await withTimeout(
      raced,
      timeoutMs,
      () =>
        !sawStatus
          ? createSolanaError("TRANSACTION_NOT_FOUND", `Transaction ${signature} was not found.`)
          : createSolanaError(
              "TRANSACTION_TIMEOUT",
              sawUnreachedStatus
                ? `Timed out waiting for transaction ${signature} to reach ${commitment} commitment.`
                : `Timed out waiting for transaction ${signature} confirmation.`,
            ),
      { signal: abortSignal },
    )) as TransactionConfirmation;
  } catch (cause) {
    if (abortSignal?.aborted) {
      throw abortSignal.reason ?? cause;
    }

    if (controller.signal.aborted && isAbortErrorLike(cause)) {
      throw abortSignal?.reason ?? cause;
    }

    throw normalizeSolanaError(cause, "RPC_FAILURE");
  } finally {
    if (!controller.signal.aborted) {
      controller.abort();
    }

    if (abortSignal) {
      abortSignal.removeEventListener("abort", onAbort);
    }
  }

  async function seedConfirmation(): Promise<TransactionConfirmation> {
    const status = await readSignatureStatus();

    if (!status) {
      return never();
    }

    return evaluateStatus(status);
  }

  async function watchSignatureNotifications(): Promise<TransactionConfirmation> {
    const subscription = (await signatureNotifications
      .call(client.rpcSubscriptions, signature, {
        commitment,
      })
      .subscribe({ abortSignal: controller.signal })) as AsyncIterable<SignatureNotification>;

    for await (const notification of subscription) {
      if (notification.value.err) {
        sawStatus = true;
        throw createSolanaError(
          "TRANSACTION_FAILED",
          `Transaction ${signature} failed to reach ${commitment} commitment.`,
          { cause: notification.value.err },
        );
      }

      sawStatus = true;
      const status = toStatusFromNotification(notification, commitment);
      if (await satisfiesBlockHeightGate()) {
        return { signature, commitment, status };
      }

      sawUnreachedStatus = true;
      return waitForBlockHeightAndResolve(status);
    }

    return never();
  }

  async function readSignatureStatus(): Promise<SignatureStatusLike | null> {
    const response = await client.rpc
      .getSignatureStatuses([signature], { searchTransactionHistory })
      .send({ abortSignal: controller.signal });
    const [status] = response.value as readonly (SignatureStatusLike | null)[];

    return status ?? null;
  }

  async function evaluateStatus(status: SignatureStatusLike): Promise<TransactionConfirmation> {
    sawStatus = true;

    if (status.err) {
      throw createSolanaError(
        "TRANSACTION_FAILED",
        `Transaction ${signature} failed to reach ${commitment} commitment.`,
        { cause: status.err },
      );
    }

    if (
      hasReachedCommitment(status.confirmationStatus, commitment) &&
      (await satisfiesBlockHeightGate())
    ) {
      return {
        signature,
        commitment,
        status: {
          slot: BigInt(status.slot),
          confirmations: status.confirmations,
          err: status.err,
          confirmationStatus: (status.confirmationStatus ?? null) as Commitment | null,
        },
      };
    }

    sawUnreachedStatus = true;
    return never();
  }

  async function satisfiesBlockHeightGate(): Promise<boolean> {
    if (lastValidBlockHeight === undefined) {
      return true;
    }

    const blockHeight = await client.rpc.getBlockHeight({ commitment }).send({
      abortSignal: controller.signal,
    });

    if (blockHeight > lastValidBlockHeight) {
      throw createSolanaError(
        "TRANSACTION_TIMEOUT",
        `Block height ${String(blockHeight)} exceeded last valid block height ${String(lastValidBlockHeight)} for ${signature}.`,
      );
    }

    return blockHeight >= lastValidBlockHeight;
  }

  async function waitForBlockHeightAndResolve(
    status: TransactionStatus,
  ): Promise<TransactionConfirmation> {
    while (true) {
      if (await satisfiesBlockHeightGate()) {
        return { signature, commitment, status };
      }

      await wait(400, controller.signal);
    }
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) {
    signal.throwIfAborted();
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timeoutId);
      reject(signal.reason);
    }

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function toStatusFromNotification(
  notification: SignatureNotification,
  commitment: Commitment,
): TransactionStatus {
  return {
    slot: BigInt(notification.context.slot),
    confirmations: null,
    err: notification.value.err,
    confirmationStatus: commitment,
  };
}

function never(): Promise<never> {
  return new Promise(() => {});
}
