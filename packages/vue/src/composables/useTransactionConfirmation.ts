import type { Signature } from "@vue-solana/core/kit";
import { confirmTransactionSignature } from "@vue-solana/core/transaction";
import { confirmTransactionSignatureLive } from "@vue-solana/core/transaction-confirmation-live";
import type { ConfirmTransactionOptions, TransactionConfirmation } from "@vue-solana/core/types";
import { onScopeDispose, ref } from "vue";
import { useClientCapability } from "./useClientCapability";
import { useExecution } from "./use-execution";
import { useSolanaClient } from "./useSolanaClient";

export type TransactionConfirmationStatus =
  | "idle"
  | "confirming"
  | "processed"
  | "confirmed"
  | "finalized"
  | "error";

export function getConfirmedTransactionStatus(
  confirmation: TransactionConfirmation,
): Extract<TransactionConfirmationStatus, "processed" | "confirmed" | "finalized"> {
  if (confirmation.commitment === "finalized") {
    return "finalized";
  }

  return confirmation.commitment === "processed" ? "processed" : "confirmed";
}

export interface UseTransactionConfirmationOptions extends ConfirmTransactionOptions {
  /**
   * Use websocket `signatureNotifications` instead of polling `getSignatureStatuses`.
   * Defaults to false; requires a client with `rpcSubscriptions`.
   */
  subscribe?: boolean;
}

export function useTransactionConfirmation(defaultOptions: UseTransactionConfirmationOptions = {}) {
  const client = useSolanaClient().client;
  const { subscribe = false, ...defaultConfirmOptions } = defaultOptions;

  if (subscribe) {
    useClientCapability(["rpc.getSignatureStatuses", "rpcSubscriptions.signatureNotifications"], {
      hookName: "useTransactionConfirmation",
      providerHint:
        "Install a client with rpcSubscriptions, or set subscribe: false to poll getSignatureStatuses over HTTP.",
    });
  }

  const signature = ref<Signature | null>(null);
  const confirmation = ref<TransactionConfirmation | null>(null);
  const {
    status,
    loading,
    error,
    execute,
    reset: resetExecution,
  } = useExecution<TransactionConfirmationStatus>("confirming");
  let abortController: AbortController | undefined;

  function abortCurrent() {
    abortController?.abort();
    abortController = undefined;
  }

  async function confirm(
    nextSignature: Signature,
    options: UseTransactionConfirmationOptions = {},
  ) {
    const { subscribe: subscribeOption = subscribe, ...optionConfirmOptions } = options;
    const confirmationOptions = { ...defaultConfirmOptions, ...optionConfirmOptions };

    abortCurrent();
    abortController = new AbortController();

    signature.value = nextSignature;
    confirmation.value = null;

    const wait = () =>
      subscribeOption
        ? confirmTransactionSignatureLive(client, nextSignature, {
            ...confirmationOptions,
            abortSignal: mergeAbortSignals(
              confirmationOptions.abortSignal,
              abortController?.signal,
            ),
          })
        : confirmTransactionSignature(client, nextSignature, confirmationOptions);

    const controller = abortController;

    try {
      return await execute(wait, (nextConfirmation) => {
        confirmation.value = nextConfirmation;

        return getConfirmedTransactionStatus(nextConfirmation);
      });
    } catch (cause) {
      // `useExecution` normalizes every failure to `RPC_FAILURE`. A superseded
      // or disposed live subscription is an abort, not a transport failure, so
      // keep the abort reason intact like the core confirmation helpers do.
      if (subscribeOption && controller?.signal.aborted) {
        throw controller.signal.reason ?? cause;
      }

      if (subscribeOption && confirmationOptions.abortSignal?.aborted && isAbortLike(cause)) {
        throw confirmationOptions.abortSignal.reason ?? cause;
      }

      throw cause;
    }
  }

  function reset() {
    abortCurrent();
    resetExecution();
    signature.value = null;
    confirmation.value = null;
  }

  onScopeDispose(() => {
    abortCurrent();
  });

  return {
    signature,
    confirmation,
    status,
    loading,
    error,
    confirm,
    reset,
  };
}

function mergeAbortSignals(
  first: AbortSignal | undefined,
  second: AbortSignal | undefined,
): AbortSignal | undefined {
  if (!first) return second;
  if (!second) return first;
  if (first === second) return first;
  if (first.aborted) return first;
  if (second.aborted) return second;

  const controller = new AbortController();
  const abortFirst = () => controller.abort(first.reason);
  const abortSecond = () => controller.abort(second.reason);
  first.addEventListener("abort", abortFirst, { once: true });
  second.addEventListener("abort", abortSecond, { once: true });
  controller.signal.addEventListener(
    "abort",
    () => {
      first.removeEventListener("abort", abortFirst);
      second.removeEventListener("abort", abortSecond);
    },
    { once: true },
  );

  return controller.signal;
}

function isAbortLike(cause: unknown): boolean {
  return (
    typeof cause === "object" &&
    cause !== null &&
    (cause as { name?: unknown }).name === "AbortError"
  );
}
