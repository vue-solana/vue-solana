import {
  createClient,
  createDefaultRpcSubscriptionsTransport,
  createDefaultSolanaRpcSubscriptionsChannelCreator,
  createKeyPairFromBytes,
  createRpc,
  createSolanaRpcApi,
  createSolanaRpcSubscriptionsApi,
  createSubscriptionRpc,
  DEFAULT_RPC_CONFIG,
  DEFAULT_RPC_SUBSCRIPTIONS_CONFIG,
  extendClient,
  getBase58Decoder,
  getBase64Encoder,
  isSolanaError,
  signBytes,
  SOLANA_ERROR__KEYS__PUBLIC_KEY_MUST_MATCH_PRIVATE_KEY,
  type Address,
  type Commitment,
  type TransactionPartialSigner,
  type TransactionSigner,
} from "@solana/kit";
import {
  rpcAirdrop,
  rpcGetMinimumBalance,
  rpcTransactionPlanner,
  rpcTransactionPlanSendingExecutor,
  rpcTransactionPlanSigningExecutor,
  solanaRpc,
} from "@solana/kit-plugin-rpc";
import { resolveSolanaEndpoints } from "./clusters";
import { createSolanaRpcTransport } from "./rpc-transport";
import type { SolanaConfig, SolanaRpcTransportConfig } from "./types";

function buildSolanaClient(
  endpoints: readonly string[],
  wsEndpoint: string,
  payer: TransactionSigner | undefined,
  commitment: Commitment | undefined,
  transport: SolanaRpcTransportConfig | undefined,
) {
  // `solanaRpc` composes the connection, planner, signer, and executor, but the
  // connection path (`createSolanaRpcFromTransport`) pins
  // `DEFAULT_RPC_CONFIG`, so a configured `commitment` would never reach the
  // request transformer. Build the same stack explicitly so the RPC `api`
  // configs carry the commitment when one is configured — and only then, so
  // Kit's own defaults rule when `commitment` is unset.
  //
  // The stock `solanaRpc` path also owns its own HTTP transport, so a retry or
  // multi-endpoint config has to take the explicit path too, even without a
  // commitment. With neither configured, behavior is unchanged.
  //
  // `solanaRpc` is typed as requiring `client.payer`, but the planner only reads
  // `payer` lazily — and only when it must build a message from an instruction
  // plan. So a payer-less client extends with nothing: casting the empty
  // extension keeps the plugin chain typed without installing a phantom
  // `payer: undefined` own key that `'payer' in client` would report as present.
  const client = createClient().use((current) =>
    extendClient(current, payer ? { payer } : ({} as { payer: TransactionSigner })),
  );

  const usesCustomTransport = Boolean(transport?.retry) || endpoints.length > 1;
  const rpc =
    commitment || usesCustomTransport
      ? createRpc({
          api: createSolanaRpcApi(
            commitment
              ? { ...DEFAULT_RPC_CONFIG, defaultCommitment: commitment }
              : { ...DEFAULT_RPC_CONFIG },
          ),
          transport: createSolanaRpcTransport({ endpoints, transport }),
        })
      : undefined;

  const rpcSubscriptions =
    commitment || usesCustomTransport
      ? createSubscriptionRpc({
          api: createSolanaRpcSubscriptionsApi(
            commitment
              ? { ...DEFAULT_RPC_SUBSCRIPTIONS_CONFIG, defaultCommitment: commitment }
              : { ...DEFAULT_RPC_SUBSCRIPTIONS_CONFIG },
          ),
          transport: createDefaultRpcSubscriptionsTransport({
            createChannel: createDefaultSolanaRpcSubscriptionsChannelCreator({
              url: wsEndpoint,
            }),
          }),
        })
      : undefined;

  if (!rpc || !rpcSubscriptions) {
    // No commitment and no custom transport: the stock connection keeps Kit's
    // own defaults (`confirmed`) without this wrapper having to name them.
    return client
      .use(
        solanaRpc({
          rpcUrl: endpoints[0]!,
          rpcSubscriptionsUrl: wsEndpoint,
        }),
      )
      .use(rpcAirdrop());
  }

  return (
    client
      // Order mirrors `solanaRpc`: connection, balance, planner, signer,
      // sender, then airdrop.
      .use((current) => extendClient(current, { rpc, rpcSubscriptions }))
      .use(rpcGetMinimumBalance())
      .use(rpcTransactionPlanner())
      .use(rpcTransactionPlanSigningExecutor())
      .use(rpcTransactionPlanSendingExecutor())
      .use(rpcAirdrop())
  );
}

type SolanaClientWithPayer = ReturnType<typeof buildSolanaClient>;
type SolanaClientWithOptionalPayer = Omit<SolanaClientWithPayer, "payer"> & {
  payer?: TransactionSigner;
};
type SolanaConfigWithPayer = SolanaConfig &
  ({ payer: TransactionSigner } | { payerSecretKey: string });

export function createSolanaClient(config: SolanaConfigWithPayer): SolanaClientWithPayer;
export function createSolanaClient(config?: SolanaConfig): SolanaClientWithOptionalPayer;
export function createSolanaClient(
  config: SolanaConfig = {},
): SolanaClientWithPayer | SolanaClientWithOptionalPayer {
  const { endpoints, wsEndpoint } = resolveSolanaEndpoints(config);
  const payer = config.payer ?? resolvePayerFromSecretKey(config.payerSecretKey);

  return buildSolanaClient(endpoints, wsEndpoint, payer, config.commitment, config.transport);
}

function resolvePayerFromSecretKey(
  payerSecretKey: string | undefined,
): TransactionPartialSigner | undefined {
  if (!payerSecretKey) {
    return undefined;
  }

  const invalidError = () =>
    new Error(
      "Invalid `payerSecretKey`: expected a base64-encoded 64-byte Ed25519 keypair (secret key first).",
    );

  let keyPairBytes: Uint8Array;

  try {
    keyPairBytes = Uint8Array.from(getBase64Encoder().encode(payerSecretKey));
  } catch {
    throw invalidError();
  }

  if (keyPairBytes.length !== 64) {
    throw invalidError();
  }

  // Derived from the *unverified* public half: the consistency check needs
  // WebCrypto, which is async, so it cannot run here. A keypair whose public
  // half does not match its seed therefore reports a `payer.address` that no
  // signature will ever match; `signTransactions` rejects on the first call.
  const address = getBase58Decoder().decode(keyPairBytes.slice(32)) as Address;

  // ponytail: the import is lazy because WebCrypto is async, which also moves
  // the secret/public consistency check to the first sign. Kit's own signer
  // factories import the same way. Only a mismatched pair is remapped to
  // `invalidError()`; an unavailable `crypto.subtle` keeps its own error so an
  // insecure context is not misreported as a malformed key.
  let privateKey: Promise<CryptoKey> | undefined;
  const getPrivateKey = () =>
    (privateKey ??= (async () => {
      if (!globalThis.crypto?.subtle) {
        throw new Error(
          "`payerSecretKey` signing needs WebCrypto, which browsers only expose in a secure context (https, or http on localhost).",
        );
      }

      return (await createKeyPairFromBytes(keyPairBytes)).privateKey;
    })().catch((cause: unknown) => {
      if (isSolanaError(cause, SOLANA_ERROR__KEYS__PUBLIC_KEY_MUST_MATCH_PRIVATE_KEY)) {
        throw invalidError();
      }

      throw cause;
    }));

  return {
    address,
    async signTransactions(transactions, config) {
      config?.abortSignal?.throwIfAborted();

      const key = await getPrivateKey();

      config?.abortSignal?.throwIfAborted();

      return Promise.all(
        transactions.map(async (transaction) => ({
          [address]: await signBytes(key, transaction.messageBytes),
        })),
      );
    },
  };
}

export type SolanaClient = SolanaClientWithOptionalPayer;

/** Read-side configuration for {@link createReadOnlySolanaClient}. */
export type ReadOnlySolanaClientConfig = Pick<
  SolanaConfig,
  "cluster" | "endpoint" | "endpoints" | "transport" | "commitment"
>;

/**
 * The HTTP RPC surface shared by full and read-only clients.
 *
 * Core read helpers take this instead of {@link SolanaClient} so they also
 * accept the subscription-free server client from
 * `@vue-solana/nuxt/server`.
 */
export type SolanaRpcClient = Pick<SolanaClient, "rpc">;

/**
 * A subscription-free Solana client: the HTTP RPC surface only.
 *
 * It has no `rpcSubscriptions` websocket, no wallet, payer, or signer, and no
 * planner/sending capabilities. Use it for server-side one-shot reads where a
 * Node `ws` import must not enter the bundle.
 */
export type ReadOnlySolanaClient = SolanaRpcClient;

/**
 * Create a read-only Kit RPC client without RPC subscriptions.
 *
 * The browser client keeps its websocket subscriptions; only server/Nitro code
 * that never streams should use this factory. It honours `commitment` and
 * `endpoint` the same way `createSolanaClient()` does, but installing only
 * `rpc` lets a bundler drop Kit's websocket channel (and its Node `ws`
 * dependency) when it tree-shakes the SSR bundle.
 */
export function createReadOnlySolanaClient(
  config: ReadOnlySolanaClientConfig = {},
): ReadOnlySolanaClient {
  const { endpoints } = resolveSolanaEndpoints(config);

  const rpc = createRpc({
    // Always keep Kit's default RPC config (including its integer-overflow
    // handler), and only override the commitment when one was configured. With
    // no override this matches the full client's `confirmed` default instead
    // of leaving the request's commitment up to the RPC provider.
    api: createSolanaRpcApi({
      ...DEFAULT_RPC_CONFIG,
      ...(config.commitment ? { defaultCommitment: config.commitment } : {}),
    }),
    transport: createSolanaRpcTransport({ endpoints, transport: config.transport }),
  });

  return createClient().use((client) => extendClient(client, { rpc })) as ReadOnlySolanaClient;
}

/**
 * The full `@solana/kit` surface, re-exported so apps need only
 * `@vue-solana/vue` (or `@vue-solana/nuxt`), never a direct `@solana/kit`
 * install. A wildcard keeps the mirror complete: a curated list silently
 * forced every consumer who needed one unlisted symbol to depend on
 * `@solana/kit` themselves, which pnpm's strict `node_modules` does not
 * resolve.
 *
 * `@vue-solana/core` re-exports this module at its root next to `./errors` and
 * `./types`, and Kit exports `SolanaError`, `SolanaErrorCode`,
 * `isSolanaError` and `TransactionStatus` under the same names. `index.ts`
 * resolves those four in favour of this package's own types; the Kit
 * originals stay reachable here.
 */
export * from "@solana/kit";
