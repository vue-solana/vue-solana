import type { Commitment } from "@vue-solana/core/kit";
import { parseAddress } from "@vue-solana/core/address";
import { normalizeSolanaError, type SolanaError } from "@vue-solana/core/errors";
import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { useSolanaClient } from "./useSolanaClient";
import { useAddressRead } from "./use-address-read";
import { tryUseSolana } from "./useSolana";
import { decodeBase64 } from "./decode-base64";
import { useClientCapability } from "./useClientCapability";
import { useTrackedData, type UseTrackedDataRefresherOptions } from "./useTrackedData";

export interface UseAccountInfoOptions {
  commitment?: Commitment;
  /**
   * Seed from `getAccountInfo` and keep live via `accountNotifications`.
   * Default: false (one-shot fetch).
   */
  subscribe?: boolean;
  /**
   * Per-connection abort signal for live subscription mode. One-shot reads
   * keep `useAddressRead()` semantics and ignore this option.
   */
  getAbortSignal?: (connection: number) => AbortSignal | null | undefined;
}

export interface AccountInfo {
  executable: boolean;
  lamports: number;
  owner: string;
  space: number;
  data: Uint8Array;
}

type AccountInfoRpcValue = {
  executable: boolean;
  lamports: bigint;
  owner: string;
  space: bigint;
  data: readonly [string, "base64"];
} | null;

export function useAccountInfo(
  address: MaybeRefOrGetter<string | null | undefined>,
  options: UseAccountInfoOptions = {},
) {
  const solana = tryUseSolana();
  const client = solana?.client ?? useSolanaClient().client;
  const subscribe = options.subscribe === true;

  useClientCapability(["rpc.getAccountInfo"], { hookName: "useAccountInfo" });
  if (subscribe) {
    useClientCapability(["rpcSubscriptions.accountNotifications"], {
      hookName: "useAccountInfo",
      providerHint: "Set `subscribe: false` for a one-shot fetch without RPC subscriptions.",
    });
  }

  // Always set up both paths so the composable's hook order stays fixed when
  // `subscribe` changes. Only the active path performs RPC work.
  const oneShot = useAddressRead(
    [subscribe ? null : address],
    async (key) =>
      (
        await client.rpc
          .getAccountInfo(key, { encoding: "base64", commitment: options.commitment })
          .send()
      ).value as AccountInfoRpcValue,
    (account) => (account ? normalizeAccountInfo(account) : null),
    null as AccountInfo | null,
  );

  const parsedAddress = computed(() => {
    if (!subscribe) {
      return { address: null, error: null as SolanaError | null };
    }

    const value = toValue(address);
    if (!value) {
      return { address: null, error: null as SolanaError | null };
    }

    try {
      return { address: parseAddress(value), error: null as SolanaError | null };
    } catch (cause) {
      return {
        address: null,
        error: normalizeSolanaError(cause, "INVALID_ADDRESS"),
      };
    }
  });

  const rpcRequest = computed(() => {
    const key = parsedAddress.value.address;
    if (!key || parsedAddress.value.error) return null;
    return client.rpc.getAccountInfo(key, { encoding: "base64", commitment: options.commitment });
  });

  const rpcSubscriptionRequest = computed(() => {
    const key = parsedAddress.value.address;
    if (!key || parsedAddress.value.error) return null;
    return client.rpcSubscriptions.accountNotifications(key, {
      encoding: "base64",
      commitment: options.commitment,
    });
  });

  const live = useTrackedData<AccountInfoRpcValue, AccountInfoRpcValue, AccountInfo | null>(
    {
      rpcRequest,
      rpcSubscriptionRequest,
      rpcValueMapper: (value) => (value ? normalizeAccountInfo(value) : null),
      rpcSubscriptionValueMapper: (value) => (value ? normalizeAccountInfo(value) : null),
    },
    {
      getAbortSignal: options.getAbortSignal,
    },
  );

  const accountInfo = computed<AccountInfo | null>(() => {
    if (!subscribe) return oneShot.data.value;
    if (parsedAddress.value.error || !parsedAddress.value.address) return null;
    return live.data.value?.value ?? null;
  });
  const error = computed<SolanaError | null>(() => {
    if (!subscribe) return oneShot.error.value;
    return parsedAddress.value.error ?? live.error.value;
  });
  const loading = computed(() => {
    if (!subscribe) return oneShot.loading.value;
    if (parsedAddress.value.error || !parsedAddress.value.address) return false;
    return live.status.value === "loading";
  });

  async function refresh(
    refreshOptions?: UseTrackedDataRefresherOptions,
  ): Promise<AccountInfo | null> {
    if (!subscribe) {
      return oneShot.refresh();
    }
    if (!toValue(address) || parsedAddress.value.error) {
      return null;
    }
    live.refresh(refreshOptions);
    return accountInfo.value;
  }

  return { accountInfo, loading, error, refresh };
}

function normalizeAccountInfo(account: {
  executable: boolean;
  lamports: bigint;
  owner: string;
  space: bigint;
  data: readonly [string, "base64"];
}): AccountInfo {
  return {
    executable: account.executable,
    lamports: Number(account.lamports),
    owner: account.owner,
    space: Number(account.space),
    data: decodeBase64(account.data[0]),
  };
}
