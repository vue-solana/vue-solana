import { createSolanaError, normalizeSolanaError, type SolanaError } from "@vue-solana/core/errors";
import type { InstructionPlanInput, Signature } from "@vue-solana/core/kit";
import {
  computed,
  onScopeDispose,
  shallowRef,
  toValue,
  type ComputedRef,
  type MaybeRefOrGetter,
} from "vue";
import { useExecution } from "./use-execution";
import { useSendTransaction } from "./useSendTransaction";
import { useSolanaClient } from "./useSolanaClient";
import type { SignatureStatus } from "./useSignatureStatus";
import type { ClientActionConfig } from "./client-action";

export type ProgramInstructionStatus = "idle" | "pending" | "confirmed" | "error";

/**
 * Reactive args plus the builder from a generated client's instruction
 * namespace, for example `client.instructions.increment`.
 */
export interface ProgramInstructionInput<TArgs> {
  args: TArgs;
  create: (args: TArgs) => InstructionPlanInput | Promise<InstructionPlanInput>;
}

export interface ProgramInstructionResult {
  signature: Signature;
  result: Awaited<ReturnType<ReturnType<typeof useSendTransaction>["execute"]>>;
}

export interface UseProgramInstructionReturn {
  confirmation: ComputedRef<SignatureStatus | null>;
  data: ComputedRef<ProgramInstructionResult | null>;
  error: ComputedRef<SolanaError | null>;
  loading: ComputedRef<boolean>;
  refresh: () => Promise<SignatureStatus | null>;
  send: (options?: ClientActionConfig) => Promise<ProgramInstructionResult>;
  status: ComputedRef<ProgramInstructionStatus>;
}

function signatureOf(result: unknown): Signature | null {
  const signature = (result as { context?: { signature?: unknown } })?.context?.signature;

  return typeof signature === "string" ? (signature as Signature) : null;
}

/**
 * Explicit send state for one instruction built by a generated program client.
 * Nothing is submitted until `send()` is called; `refresh()` only re-reads the
 * confirmation status of the last sent signature.
 */
export function useProgramInstruction<TArgs>(
  source: MaybeRefOrGetter<ProgramInstructionInput<TArgs> | null | undefined>,
): UseProgramInstructionReturn {
  const { client } = useSolanaClient();
  const sendTransaction = useSendTransaction();
  const data = shallowRef<ProgramInstructionResult | null>(null);
  const confirmation = shallowRef<SignatureStatus | null>(null);
  let signature: Signature | null = null;
  let refreshId = 0;

  const execution = useExecution<ProgramInstructionStatus>("pending", {
    idle: "idle",
    error: "error",
  });

  onScopeDispose(() => {
    refreshId += 1;
  });

  async function send(options: ClientActionConfig = {}): Promise<ProgramInstructionResult> {
    const input = toValue(source);

    if (!input || typeof input.create !== "function") {
      throw createSolanaError(
        "INVALID_INPUT",
        "useProgramInstruction needs an input with a create(args) function",
      );
    }

    // A new send supersedes any status refresh already in flight.
    refreshId += 1;
    data.value = null;
    confirmation.value = null;
    signature = null;

    return execution.execute(
      async () => {
        let instruction: InstructionPlanInput;

        try {
          instruction = await input.create(input.args);
        } catch (cause) {
          throw normalizeSolanaError(
            cause,
            "INVALID_INPUT",
            "Could not build the program instruction",
          );
        }

        const result = await sendTransaction.execute(instruction, options);
        const nextSignature = signatureOf(result);

        if (!nextSignature) {
          throw createSolanaError(
            "RPC_FAILURE",
            "The send result did not include a transaction signature",
          );
        }

        return { signature: nextSignature, result };
      },
      (value) => {
        // `useExecution` only calls `settled` for the current execution, so a
        // superseded send cannot overwrite the newer signature/data.
        signature = value.signature;
        data.value = value;

        return "confirmed";
      },
    );
  }

  async function refresh(): Promise<SignatureStatus | null> {
    const current = signature;
    const currentId = ++refreshId;

    if (!current) {
      confirmation.value = null;
      return null;
    }

    try {
      const response = await client.rpc
        .getSignatureStatuses([current], { searchTransactionHistory: true })
        .send();
      const raw = response.value[0];
      const next: SignatureStatus | null = raw
        ? {
            slot: Number(raw.slot),
            confirmations: raw.confirmations === null ? null : Number(raw.confirmations),
            err: raw.err,
            confirmationStatus: raw.confirmationStatus ?? null,
          }
        : null;

      if (currentId === refreshId) {
        confirmation.value = next;
        execution.error.value = null;
        execution.status.value = "confirmed";
      }

      return next;
    } catch (cause) {
      const normalized = normalizeSolanaError(cause, "RPC_FAILURE");

      if (currentId === refreshId) {
        execution.error.value = normalized;
        execution.status.value = "error";
      }

      throw normalized;
    }
  }

  return {
    confirmation: computed(() => confirmation.value),
    data: computed(() => data.value),
    error: computed(() => execution.error.value),
    loading: computed(() => execution.loading.value),
    refresh,
    send,
    status: computed(() => execution.status.value),
  };
}
