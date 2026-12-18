import type { SolanaError } from "@vue-solana/core/errors";
import { resolveSendPolicy } from "@vue-solana/core/fee-policy";
import type { TransactionMessage } from "@vue-solana/core/kit";
import type {
  FeeBudget,
  FeePolicySimulation,
  ResolveSendPolicyResult,
  SendLifetime,
  SendPolicy,
  SendPolicyConfirmation,
} from "@vue-solana/core/types";
import {
  getCurrentInstance,
  onMounted,
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from "vue";
import { MissingClientCapabilityError } from "./useClientCapability";
import { useExecution } from "./use-execution";
import { useSolanaClient } from "./useSolanaClient";

export type SendPolicyStatus = "idle" | "resolving" | "resolved" | "error";

export interface UseSendPolicyOptions {
  /** Simulation output to derive the fee budget from, when already available. */
  simulationResult?: MaybeRefOrGetter<FeePolicySimulation | null | undefined>;
  /** Current block height used to classify blockhash freshness. */
  currentBlockHeight?: MaybeRefOrGetter<bigint | number | null | undefined>;
  /** Resolve once after mount, in addition to source changes. Defaults to `false`. */
  immediate?: boolean;
  /** Extra cancellation source composed with supersede and scope disposal. */
  abortSignal?: MaybeRefOrGetter<AbortSignal | undefined>;
}

export interface UseSendPolicy<TMessage extends TransactionMessage = TransactionMessage> {
  /** The last resolved message with the policy applied, kept while newer work is in flight. */
  message: ShallowRef<TMessage | null>;
  /** The last resolved fee budget, or null when fee adjustment was skipped. */
  budget: ShallowRef<FeeBudget | null>;
  /** The last resolved blockhash freshness status. */
  lifetime: ShallowRef<SendLifetime | null>;
  /** Advisory confirmation intent. */
  confirmation: ShallowRef<SendPolicyConfirmation | null>;
  /** Human-readable notes explaining defaults, skips, and caveats. */
  notes: ShallowRef<readonly string[]>;
  status: ShallowRef<SendPolicyStatus>;
  error: Ref<SolanaError | null>;
  loading: ComputedRef<boolean>;
  /** Resolve the current sources, superseding any in-flight resolution. */
  apply: () => Promise<ResolveSendPolicyResult<TMessage> | null>;
  /** Alias for `apply()`, for apps that treat this as a refreshable read. */
  refresh: () => Promise<ResolveSendPolicyResult<TMessage> | null>;
  reset: () => void;
}

const SEND_POLICY_STATUSES = {
  error: "error",
  idle: "idle",
  success: "resolved",
  working: "resolving",
} as const satisfies Record<string, SendPolicyStatus>;

const PROVIDER_HINT =
  "Use a client created by `createSolanaClient()`, whose RPC exposes Kit's standard `simulateTransaction` method, or pass a simulation result.";

/**
 * Resolve an advisory send policy against a reactive transaction message without
 * signing, sending, resubmitting, or polling confirmation. It applies the local
 * fee policy, classifies blockhash freshness from a caller-supplied block
 * height, and reports confirmation intent for the app to act on.
 */
export function useSendPolicy<TMessage extends TransactionMessage = TransactionMessage>(
  messageSource: MaybeRefOrGetter<TMessage | null | undefined>,
  policySource: MaybeRefOrGetter<SendPolicy> = {},
  options: UseSendPolicyOptions = {},
): UseSendPolicy<TMessage> {
  const { client } = useSolanaClient();

  if (
    options.simulationResult === undefined &&
    typeof client.rpc?.simulateTransaction !== "function"
  ) {
    // Only fail fast when fee estimation may be needed; `fee: null` skips it.
    const initialPolicy = toValue(policySource);
    if (initialPolicy.fee !== null) {
      throw new MissingClientCapabilityError(
        "useSendPolicy",
        ["rpc.simulateTransaction"],
        PROVIDER_HINT,
      );
    }
  }

  const message: ShallowRef<TMessage | null> = shallowRef(null);
  const budget: ShallowRef<FeeBudget | null> = shallowRef(null);
  const lifetime: ShallowRef<SendLifetime | null> = shallowRef(null);
  const confirmation: ShallowRef<SendPolicyConfirmation | null> = shallowRef(null);
  const notes: ShallowRef<readonly string[]> = shallowRef([]);
  let abortController: AbortController | undefined;

  const execution = useExecution<SendPolicyStatus>(
    SEND_POLICY_STATUSES.working,
    SEND_POLICY_STATUSES,
  );

  function assertCapabilityIfNeeded() {
    const policy = toValue(policySource);
    const simulationResult = options.simulationResult
      ? toValue(options.simulationResult)
      : undefined;
    const feeSkipped = policy.fee === null;
    if (
      !feeSkipped &&
      simulationResult == null &&
      typeof client.rpc?.simulateTransaction !== "function"
    ) {
      throw new MissingClientCapabilityError(
        "useSendPolicy",
        ["rpc.simulateTransaction"],
        PROVIDER_HINT,
      );
    }
  }

  async function apply(): Promise<ResolveSendPolicyResult<TMessage> | null> {
    const currentMessage = toValue(messageSource);
    if (!currentMessage) {
      reset();
      return null;
    }

    assertCapabilityIfNeeded();

    abortController?.abort();
    const controller = new AbortController();
    abortController = controller;

    const externalSignal = options.abortSignal ? toValue(options.abortSignal) : undefined;
    const abortSignal = externalSignal
      ? AbortSignal.any([controller.signal, externalSignal])
      : controller.signal;
    const simulationResult = options.simulationResult
      ? toValue(options.simulationResult)
      : undefined;
    const currentBlockHeight = options.currentBlockHeight
      ? toValue(options.currentBlockHeight)
      : undefined;

    return execution.execute(
      () =>
        resolveSendPolicy(currentMessage, toValue(policySource), {
          abortSignal,
          client,
          currentBlockHeight: currentBlockHeight ?? undefined,
          simulationResult: simulationResult ?? undefined,
        }),
      (result) => {
        budget.value = result.budget;
        confirmation.value = result.confirmation;
        lifetime.value = result.lifetime;
        message.value = result.message;
        notes.value = result.notes;
        return SEND_POLICY_STATUSES.success;
      },
    );
  }

  function reset() {
    execution.reset();
    abortController?.abort();
    abortController = undefined;
    budget.value = null;
    confirmation.value = null;
    lifetime.value = null;
    message.value = null;
    notes.value = [];
  }

  watch(
    [
      () => toValue(messageSource),
      () => toValue(policySource),
      () => (options.simulationResult ? toValue(options.simulationResult) : undefined),
      () => (options.currentBlockHeight ? toValue(options.currentBlockHeight) : undefined),
    ],
    () => {
      void apply().catch(() => undefined);
    },
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      if (options.immediate) void apply().catch(() => undefined);
    });
  } else if (options.immediate) {
    void apply().catch(() => undefined);
  }

  onScopeDispose(() => {
    abortController?.abort();
    abortController = undefined;
  });

  return {
    apply,
    budget,
    confirmation,
    error: execution.error,
    lifetime,
    loading: execution.loading,
    message,
    notes,
    refresh: apply,
    reset,
    status: execution.status,
  };
}
