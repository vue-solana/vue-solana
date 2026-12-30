import { createSolanaError, isSolanaError, type SolanaError } from "@vue-solana/core/errors";
import {
  addSignersToTransactionMessage,
  compileTransaction,
  getSignersFromTransactionMessage,
  isTransactionModifyingSigner,
  isTransactionPartialSigner,
  isTransactionSigner,
  partiallySignTransactionWithSigners,
  setTransactionMessageFeePayerSigner,
  type Address,
  type Transaction,
  type TransactionMessage,
  type TransactionMessageWithFeePayer,
  type TransactionModifyingSigner,
  type TransactionPartialSigner,
  type TransactionSigner,
} from "@vue-solana/core/kit";
import {
  createNoWalletSelectedError,
  resolveWalletTransactionSigner,
} from "@vue-solana/core/wallet";
import { onScopeDispose, shallowRef, type ComputedRef, type Ref } from "vue";
import { useExecution } from "./use-execution";
import { useSolanaClient } from "./useSolanaClient";
import { useWallet } from "./useWallet";

export type SignTransactionMessageWithSignersStatus = "idle" | "signing" | "signed" | "error";

export interface UseSignTransactionMessageWithSignersReturn {
  signedTransaction: Ref<Transaction | null>;
  status: Ref<SignTransactionMessageWithSignersStatus>;
  loading: ComputedRef<boolean>;
  error: Ref<SolanaError | null>;
  sign: (
    message: TransactionMessage,
    extraSigners?: readonly TransactionSigner[],
  ) => Promise<Transaction>;
  reset: () => void;
}

type SigningCapableSigner = TransactionModifyingSigner | TransactionPartialSigner;

/**
 * Sign a Kit transaction message with its attached signers, `extraSigners`,
 * the connected wallet, and `client.payer` / `client.identity` fallbacks.
 *
 * Signers are composed with Kit's `addSignersToTransactionMessage()` (which
 * attaches pool signers to matching signer-role account metas and an
 * address-only fee payer), plus signers already attached to the message.
 * Modifying signers run before partial signers, as in Kit's
 * `signTransactionMessageWithSigners()`, using
 * `partiallySignTransactionWithSigners()` so `createNoopSigner()` placeholders
 * leave their signature slot `null` instead of failing an all-signatures
 * assertion. Use Kit's `assertIsFullySignedTransaction()` from
 * `@vue-solana/core/kit` (or `@vue-solana/vue/kit`) before submitting when the
 * transaction must be complete.
 *
 * This composable only signs — it never submits a transaction. To submit,
 * check completeness with `assertIsFullySignedTransaction()` if needed, encode
 * with `getTransactionEncoder()`, and pass the wire bytes to your own explicit
 * send path (for example `client.rpc.sendTransaction(...)`). Sending-only
 * signers (`signAndSendTransactions` without `signTransactions` or
 * `modifyAndSignTransactions`) are never invoked.
 *
 * Signer resolution order per required address: a signer already attached to
 * that account meta or fee payer wins, then `extraSigners`, then the connected
 * wallet, then `client.payer` / `client.identity`. When no wallet is selected
 * (`wallet.value === null`), `extraSigners` and client signers alone can sign.
 *
 * Error codes follow the wallet-only policy:
 * - `INVALID_INPUT` for a malformed message, invalid `extraSigners` entries, a
 *   missing signer/account, an account switch after signer creation, or a
 *   message that has no fee payer and no fallback signer.
 * - `NO_WALLET_SELECTED` when required signatures have no covering signer and
 *   no wallet is selected.
 * - `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` when a selected wallet
 *   is disconnected or cannot `signTransaction()`.
 * - `USER_REJECTED` / `WALLET_FAILURE` for wallet rejections and other wallet
 *   signing failures.
 *
 * Calling `sign()` again aborts the prior call's `AbortSignal` and supersedes its
 * state updates; `reset()` aborts in-flight signing and resets state, and scope
 * disposal aborts in-flight signing and clears `signedTransaction`.
 */
export function useSignTransactionMessageWithSigners(): UseSignTransactionMessageWithSignersReturn {
  const { client } = useSolanaClient();
  const { wallet } = useWallet();
  const signedTransaction = shallowRef<Transaction | null>(null);
  const {
    status,
    loading,
    error,
    execute,
    reset: resetExecution,
  } = useExecution<SignTransactionMessageWithSignersStatus>("signing", {
    failureCode: "WALLET_FAILURE",
  });
  let abortController: AbortController | undefined;

  function abortInFlight() {
    abortController?.abort();
    abortController = undefined;
  }

  async function sign(
    message: TransactionMessage,
    extraSigners: readonly TransactionSigner[] = [],
  ): Promise<Transaction> {
    abortInFlight();
    const controller = new AbortController();
    abortController = controller;
    signedTransaction.value = null;

    try {
      return await execute(
        async () => {
          validateInputs(message, extraSigners);
          const { signal } = controller;

          const activeWallet = wallet.value;
          // A selected wallet object must be usable; when none is selected,
          // extraSigners and client signers may still cover every signature.
          const walletSigner = activeWallet
            ? resolveWalletTransactionSigner(activeWallet)
            : undefined;

          const clientSigners = getClientSigners(client);
          const pool = dedupeSigners([
            ...extraSigners,
            ...(walletSigner ? [walletSigner] : []),
            ...clientSigners,
          ]).filter(isSigningCapable);

          let readyMessage: TransactionMessage & TransactionMessageWithFeePayer;
          let transaction: Transaction;
          let attachedSigners: readonly TransactionSigner[];

          try {
            let messageWithSigners = (
              pool.length > 0 ? addSignersToTransactionMessage(pool, message) : message
            ) as TransactionMessage & Partial<TransactionMessageWithFeePayer>;

            if (!messageWithSigners.feePayer) {
              const fallbackFeePayer = clientSigners[0] ?? walletSigner ?? pool[0];

              if (!fallbackFeePayer) {
                throw createSolanaError(
                  "INVALID_INPUT",
                  "Transaction message has no fee payer and no wallet, extra signer, or client payer is available to pay fees.",
                );
              }

              messageWithSigners = setTransactionMessageFeePayerSigner(
                fallbackFeePayer,
                messageWithSigners,
              );
            }

            readyMessage = messageWithSigners as TransactionMessage &
              TransactionMessageWithFeePayer;
            transaction = compileTransaction(readyMessage);
            attachedSigners = getSignersFromTransactionMessage(
              readyMessage as Parameters<typeof getSignersFromTransactionMessage>[0],
            );
          } catch (cause) {
            if (isSolanaError(cause)) {
              throw cause;
            }
            throw createSolanaError(
              "INVALID_INPUT",
              cause instanceof Error
                ? `Invalid transaction message: ${cause.message}`
                : "Invalid transaction message.",
              { cause },
            );
          }

          signal.throwIfAborted();

          const attachedByAddress = new Map<string, TransactionSigner>();
          for (const signer of attachedSigners) {
            if (!attachedByAddress.has(signer.address) && isSigningCapable(signer)) {
              attachedByAddress.set(signer.address, signer);
            }
          }

          const poolByAddress = new Map<string, TransactionSigner>(
            pool.map((signer) => [signer.address, signer]),
          );

          const selectedSigners: SigningCapableSigner[] = [];
          const missingAddresses: string[] = [];

          for (const requiredAddress of Object.keys(transaction.signatures)) {
            const candidate =
              attachedByAddress.get(requiredAddress) ?? poolByAddress.get(requiredAddress);

            if (candidate && isSigningCapable(candidate)) {
              selectedSigners.push(candidate);
            } else {
              missingAddresses.push(requiredAddress);
            }
          }

          if (missingAddresses.length > 0) {
            if (!activeWallet) {
              throw createNoWalletSelectedError();
            }

            throw createSolanaError(
              "INVALID_INPUT",
              `No signer is available for required signer address(es): ${missingAddresses.join(", ")}. Pass them in extraSigners, or attach a createNoopSigner() placeholder for an external co-signer.`,
            );
          }

          return await partiallySignTransactionWithSigners(selectedSigners, transaction, {
            abortSignal: signal,
          });
        },
        (result) => {
          signedTransaction.value = result;
          return "signed";
        },
      );
    } finally {
      if (abortController === controller) {
        abortController = undefined;
      }
    }
  }

  function reset() {
    resetExecution();
    abortInFlight();
    signedTransaction.value = null;
  }

  onScopeDispose(() => {
    abortInFlight();
    signedTransaction.value = null;
  });

  return {
    signedTransaction,
    status,
    loading,
    error,
    sign,
    reset,
  };
}

function validateInputs(
  message: TransactionMessage,
  extraSigners: readonly TransactionSigner[],
): void {
  if (!message || typeof message !== "object" || !Array.isArray(message.instructions)) {
    throw createSolanaError(
      "INVALID_INPUT",
      "useSignTransactionMessageWithSigners needs a transaction message with an instructions array.",
    );
  }

  if (!Array.isArray(extraSigners)) {
    throw createSolanaError(
      "INVALID_INPUT",
      "extraSigners must be an array of Kit transaction signers.",
    );
  }

  for (const signer of extraSigners) {
    if (
      !signer ||
      typeof signer !== "object" ||
      !("address" in signer) ||
      !isTransactionSigner(signer as { address: Address })
    ) {
      throw createSolanaError(
        "INVALID_INPUT",
        "Every entry in extraSigners must be a Kit TransactionSigner with an address and signing method.",
      );
    }
  }
}

function isSigningCapable(signer: TransactionSigner): signer is SigningCapableSigner {
  return isTransactionModifyingSigner(signer) || isTransactionPartialSigner(signer);
}

function dedupeSigners(signers: readonly TransactionSigner[]): TransactionSigner[] {
  const seen = new Set<string>();
  const result: TransactionSigner[] = [];

  for (const signer of signers) {
    if (!seen.has(signer.address)) {
      seen.add(signer.address);
      result.push(signer);
    }
  }

  return result;
}

function getClientSigners(client: unknown): TransactionSigner[] {
  if (!client || typeof client !== "object") {
    return [];
  }

  const { payer, identity } = client as { payer?: unknown; identity?: unknown };
  const candidates = [payer, identity].filter((candidate): candidate is TransactionSigner =>
    Boolean(
      candidate &&
      typeof candidate === "object" &&
      "address" in candidate &&
      isTransactionSigner(candidate as { address: Address }),
    ),
  );

  return dedupeSigners(candidates).filter(isSigningCapable);
}
