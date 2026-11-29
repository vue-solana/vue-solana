import { createSolanaError, normalizeSolanaError, type SolanaError } from "@vue-solana/core/errors";
import type { Commitment } from "@vue-solana/core/kit";
import { subscribeProgramEvents, type ProgramEventInput } from "@vue-solana/core/program-client";
import {
  computed,
  getCurrentInstance,
  onMounted,
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
} from "vue";
import { useClientCapability } from "./useClientCapability";
import { useSolanaClient } from "./useSolanaClient";

export type ProgramEventsStatus = "loading" | "loaded" | "error" | "disabled";

export interface UseProgramEventsOptions {
  commitment?: Commitment;
  /** How many of the most recent events to keep. Defaults to 50. */
  maxEvents?: number;
  getAbortSignal?: (connection: number) => AbortSignal | null | undefined;
}

export interface UseProgramEventsReturn<TEvent> {
  /** Most recent batch first, bounded by `maxEvents`. */
  data: ComputedRef<TEvent[]>;
  error: ComputedRef<SolanaError | null>;
  refresh: () => void;
  status: ComputedRef<ProgramEventsStatus>;
}

/**
 * Live decoded events from a generated program client, using the client's
 * `logsNotifications` stream. Input changes tear down the previous stream and
 * stale notifications never write into the new window.
 */
export function useProgramEvents<TEvent>(
  input: MaybeRefOrGetter<ProgramEventInput<TEvent> | null | undefined>,
  options: UseProgramEventsOptions = {},
): UseProgramEventsReturn<TEvent> {
  useClientCapability(["rpcSubscriptions.logsNotifications"], {
    hookName: "useProgramEvents",
    providerHint: "Install an RPC subscriptions plugin with `createClient().use(...)`.",
  });

  const { client } = useSolanaClient();
  const events = shallowRef<TEvent[]>([]);
  const error = shallowRef<SolanaError | null>(null);
  const status = shallowRef<ProgramEventsStatus>("loading");
  const maxEvents = options.maxEvents ?? 50;

  if (!Number.isFinite(maxEvents) || maxEvents <= 0) {
    throw createSolanaError("INVALID_INPUT", "maxEvents must be greater than 0");
  }

  let disposed = false;
  let generation = 0;
  let connection = 0;
  let controller: AbortController | undefined;
  let unsubscribe: (() => void) | undefined;

  function teardown() {
    controller?.abort();
    controller = undefined;
    unsubscribe?.();
    unsubscribe = undefined;
  }

  function connect() {
    if (disposed) {
      return;
    }

    generation += 1;
    const current = generation;
    teardown();

    const source = toValue(input);

    if (!source) {
      events.value = [];
      error.value = null;
      status.value = "disabled";
      return;
    }

    connection += 1;
    const local = new AbortController();
    controller = local;
    const callerSignal = options.getAbortSignal?.(connection);
    const abortSignal = callerSignal ? AbortSignal.any([local.signal, callerSignal]) : local.signal;
    status.value = "loading";
    error.value = null;

    void subscribeProgramEvents(
      client,
      source,
      (notification) => {
        if (current !== generation) {
          return;
        }

        const newest = [...notification.events].reverse();
        events.value = [...newest, ...events.value].slice(0, maxEvents);
        status.value = "loaded";
      },
      {
        commitment: options.commitment,
        abortSignal,
        onError: (cause) => {
          if (current === generation) {
            error.value = cause;
            status.value = "error";
          }
        },
      },
    )
      .then((stop) => {
        if (current === generation && !disposed) {
          unsubscribe = stop;
          if (status.value === "loading") {
            status.value = "loaded";
          }
        } else {
          stop();
        }
      })
      .catch((cause) => {
        if (current === generation) {
          error.value = normalizeSolanaError(cause, "RPC_FAILURE");
          status.value = "error";
        }
      });
  }

  watch(
    () => toValue(input),
    () => {
      events.value = [];
      connect();
    },
    { flush: "post" },
  );

  onMounted(() => {
    connect();
  });

  if (!getCurrentInstance()) {
    connect();
  }

  onScopeDispose(() => {
    disposed = true;
    generation += 1;
    teardown();
  });

  return {
    data: computed(() => events.value),
    error: computed(() => error.value),
    refresh: () => connect(),
    status: computed(() => status.value),
  };
}
