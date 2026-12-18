import { createSolanaError } from "@vue-solana/core/errors";
import { resolveSendPolicy } from "@vue-solana/core/fee-policy";
import type {
  InstructionPlanInput,
  SingleTransactionPlan,
  SuccessfulSingleTransactionPlanResult,
  TransactionPlanInput,
  TransactionPlanResult,
} from "@vue-solana/core/kit";
import { onScopeDispose, toValue, type MaybeRefOrGetter } from "vue";
import { useClientAction, type ClientActionConfig } from "./client-action";
import { useSolanaClient } from "./useSolanaClient";
import type { SendPolicy } from "@vue-solana/core/types";

export type SendTransactionStatus = "idle" | "sending" | "sent" | "error";

export type SendTransactionConfig = ClientActionConfig;

export type SendTransactionInput =
  | InstructionPlanInput
  | SingleTransactionPlan
  | SingleTransactionPlan["message"];

export type SendTransactionsInput = InstructionPlanInput | TransactionPlanInput;

const SENDING_PROVIDER_HINT =
  "Use a client created by `createSolanaClient({ payer })` — or any client with a `payer` signer. " +
  "Kit reads `client.payer` when it plans a transaction from an instruction plan.";

const SEND_STATUSES = {
  error: "error",
  idle: "idle",
  success: "sent",
  working: "sending",
} as const satisfies Record<string, SendTransactionStatus>;

function isTransactionMessageInput(value: unknown): value is SingleTransactionPlan["message"] {
  return (
    typeof value === "object" && value !== null && "instructions" in value && "version" in value
  );
}

/**
 * Plan, sign with the client's signers (payer/identity), submit, and confirm
 * a single transaction — all through the client's transaction-sending
 * capability (`ClientWithTransactionSending`), with no wallet popup.
 *
 * Accepts flexible input: instructions, an instruction plan, a transaction
 * message, or a single transaction plan.
 *
 * Throws with a clear capability error when the client cannot send, which
 * includes a client without a `payer` signer — Kit reads `client.payer` when it
 * plans a transaction, so one is always required.
 *
 * Calling `execute` while a prior execution is in flight aborts the prior call;
 * the superseded attempt rejects, so check its `error.cause` to tell it apart
 * from a real failure.
 */
export function useSendTransaction(policySource?: MaybeRefOrGetter<SendPolicy | null | undefined>) {
  const action = useClientAction<
    SendTransactionInput,
    SuccessfulSingleTransactionPlanResult,
    SendTransactionStatus
  >({
    capability: "sendTransaction",
    hookName: "useSendTransaction",
    providerHint: SENDING_PROVIDER_HINT,
    statuses: SEND_STATUSES,
  });

  if (policySource === undefined) {
    return action;
  }

  const { client } = useSolanaClient();
  let policyAbortController: AbortController | undefined;
  onScopeDispose(() => policyAbortController?.abort());

  async function execute(
    input: SendTransactionInput,
    options: ClientActionConfig = {},
  ): Promise<SuccessfulSingleTransactionPlanResult> {
    const policy = toValue(policySource);
    if (policy == null) {
      return action.execute(input, options);
    }

    if (!isTransactionMessageInput(input)) {
      throw createSolanaError(
        "INVALID_INPUT",
        "useSendTransaction: a send policy can only be applied to a transaction message input. Call usePlanTransaction() first and pass its planned message.",
      );
    }

    policyAbortController?.abort();
    const controller = new AbortController();
    policyAbortController = controller;
    const abortSignal = options.abortSignal
      ? AbortSignal.any([controller.signal, options.abortSignal])
      : controller.signal;

    const resolved = await resolveSendPolicy(input, policy, { abortSignal, client });
    return action.execute(resolved.message as SendTransactionInput, { ...options, abortSignal });
  }

  return { ...action, execute };
}

/**
 * Plan, sign, submit, and confirm one or more transactions — possibly a batch
 * of messages, executed in parallel or sequentially as the plan dictates —
 * through the client's transaction-sending capability.
 *
 * Throws with a clear capability error when the client cannot send, which
 * includes a client without a `payer` signer.
 */
export function useSendTransactions() {
  return useClientAction<SendTransactionsInput, TransactionPlanResult, SendTransactionStatus>({
    capability: "sendTransactions",
    hookName: "useSendTransactions",
    providerHint: SENDING_PROVIDER_HINT,
    statuses: SEND_STATUSES,
  });
}
