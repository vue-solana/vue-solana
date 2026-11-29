import type { Commitment } from "@vue-solana/core/kit";
import {
  decodeProgramAccountValue,
  fetchProgramAccount,
  type ProgramAccountInput,
  type ProgramAccountSnapshot,
} from "@vue-solana/core/program-client";
import type { SolanaError } from "@vue-solana/core/errors";
import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue";
import { useClientCapability } from "./useClientCapability";
import { useRequest, type UseRequestRefresherOptions } from "./useRequest";
import { useSolanaClient } from "./useSolanaClient";
import { useTrackedData, type UseTrackedDataRefresherOptions } from "./useTrackedData";

export type ProgramAccountStatus = "loading" | "loaded" | "error" | "disabled";

export interface UseProgramAccountOptions {
  commitment?: Commitment;
  /**
   * Seed from an initial fetch and keep it live with `accountNotifications`.
   * Set to `false` for a one-shot fetch (for example during SSR).
   */
  subscribe?: boolean;
  getAbortSignal?: (attempt: number) => AbortSignal | null | undefined;
}

export interface UseProgramAccountReturn<TData> {
  data: ComputedRef<ProgramAccountSnapshot<TData> | undefined>;
  error: ComputedRef<SolanaError | null>;
  refresh: (
    options?: UseRequestRefresherOptions & UseTrackedDataRefresherOptions,
  ) => void | Promise<void>;
  status: ComputedRef<ProgramAccountStatus>;
}

function translateStatus(status: string): ProgramAccountStatus {
  return status === "fetching"
    ? "loading"
    : status === "success"
      ? "loaded"
      : (status as ProgramAccountStatus);
}

/**
 * Reactive decoded read of one account owned by a generated program client.
 * Both paths share the core decoder, so slot/address metadata and error codes
 * are identical whether or not a websocket subscription is installed.
 */
export function useProgramAccount<TData>(
  account: MaybeRefOrGetter<ProgramAccountInput<TData> | null | undefined>,
  options: UseProgramAccountOptions = {},
): UseProgramAccountReturn<TData> {
  const subscribe = options.subscribe !== false;
  useClientCapability(["rpc.getAccountInfo"], { hookName: "useProgramAccount" });
  if (subscribe) {
    useClientCapability(["rpcSubscriptions.accountNotifications"], {
      hookName: "useProgramAccount",
      providerHint: "Set `subscribe: false` for a one-shot fetch without RPC subscriptions.",
    });
  }

  const { client } = useSolanaClient();

  const requestSource = computed(() => {
    if (subscribe) {
      return null;
    }

    const input = toValue(account);

    return input
      ? (signal: AbortSignal) =>
          fetchProgramAccount(client, input, {
            commitment: options.commitment,
            abortSignal: signal,
          })
      : null;
  });

  const oneShot = useRequest<ProgramAccountSnapshot<TData>>(requestSource, {
    getAbortSignal: options.getAbortSignal,
  });

  const initialRequest = computed(() => {
    if (!subscribe) {
      return null;
    }

    const input = toValue(account);

    return input
      ? client.rpc.getAccountInfo(input.address, {
          encoding: "base64",
          commitment: options.commitment,
        })
      : null;
  });

  const streamRequest = computed(() => {
    if (!subscribe) {
      return null;
    }

    const input = toValue(account);

    return input
      ? client.rpcSubscriptions.accountNotifications(input.address, {
          encoding: "base64",
          commitment: options.commitment,
        })
      : null;
  });

  const live = useTrackedData(
    {
      rpcRequest: initialRequest,
      rpcSubscriptionRequest: streamRequest,
      rpcValueMapper: (value) => ({
        ...decodeProgramAccountValue(value as never, toValue(account)!),
        slot: 0,
      }),
      rpcSubscriptionValueMapper: (value) => ({
        ...decodeProgramAccountValue(value as never, toValue(account)!),
        slot: 0,
      }),
    },
    {
      getAbortSignal: options.getAbortSignal,
    },
  );

  return {
    data: computed(() => {
      if (!subscribe) {
        return oneShot.data.value;
      }

      const envelope = live.data.value;

      return envelope ? { ...envelope.value, slot: Number(envelope.context.slot) } : undefined;
    }),
    error: computed(() => (subscribe ? live.error.value : oneShot.error.value)),
    refresh: (refreshOptions?) =>
      subscribe
        ? live.refresh(refreshOptions)
        : oneShot.refresh(refreshOptions).then(() => undefined),
    status: computed(() => translateStatus(subscribe ? live.status.value : oneShot.status.value)),
  };
}
