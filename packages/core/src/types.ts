import type {
  Address,
  Commitment,
  ReadonlyUint8Array,
  Signature,
  Slot,
  TokenAmount,
  TokenBalance,
  TransactionBlockhashLifetime,
  TransactionError,
  TransactionSigner,
  UnixTimestamp,
} from "@solana/kit";
import type { ReadOnlySolanaClient, SolanaClient } from "./kit";

/**
 * Solana cluster names. `mainnet` is Solana's official mainnet cluster name.
 * The legacy `mainnet-beta` spelling is still accepted and redirects to the
 * same mainnet endpoint.
 */
export type SolanaCluster = "mainnet" | "mainnet-beta" | "testnet" | "devnet" | "localnet";

export type SolanaChain = "solana:mainnet" | "solana:testnet" | "solana:devnet" | "solana:localnet";

/** How {@link SolanaRpcTransportConfig} picks an endpoint for each attempt. */
export type SolanaRpcFailoverStrategy = "ordered" | "round-robin";

/**
 * Context passed to {@link SolanaRpcRetryConfig.retryOn}. Contains no endpoint
 * URL, only indexes and the JSON-RPC method name, so it is safe to log.
 */
export interface SolanaRpcRetryContext {
  /** One-based attempt number that just failed. */
  attempt: number;
  /** Zero-based index of the endpoint that produced the failure. */
  endpointIndex: number;
  /** Total number of configured HTTP endpoints. */
  endpointCount: number;
  /** JSON-RPC method name, when the payload is a recognizable JSON-RPC request. */
  method: string | undefined;
  /** HTTP status of the failure, when the transport reported one. */
  statusCode: number | undefined;
}

export interface SolanaRpcRetryEvent {
  /** One-based attempt number that failed and triggered the retry. */
  attempt: number;
  /** One-based attempt number that will be made next. */
  nextAttempt: number;
  /** Delay in milliseconds before the next attempt. */
  delayMs: number;
  endpointIndex: number;
  statusCode: number | undefined;
  method: string | undefined;
}

/**
 * Opt-in retry policy for HTTP RPC requests. Retries are off unless this object
 * is present. See `createSolanaRpcTransport()`.
 */
export interface SolanaRpcRetryConfig {
  /**
   * Maximum attempts for one request, across every endpoint. Defaults to
   * `max(3, endpoints.length)` when `retry` is configured. Must be an integer
   * greater than or equal to 1; anything else throws `INVALID_INPUT`.
   *
   * Failover without a `retry` object defaults to one attempt per endpoint.
   */
  maxAttempts?: number;
  /** Base delay in milliseconds for exponential backoff. Defaults to 200. */
  backoffMs?: number;
  /** Ceiling in milliseconds for the computed backoff. Defaults to 2000. */
  maxBackoffMs?: number;
  /** Randomize each delay to reduce synchronized retries. Defaults to true. */
  jitter?: boolean;
  /**
   * Replaces the default retry classification. Aborted requests never retry,
   * even when this returns true. Provider JSON-RPC errors delivered with an
   * HTTP 200 response are passed here as the provider's error object, so the
   * hook can widen the rule beyond rate limits. The default retries HTTP 429,
   * 5xx and 408 responses, provider rate-limit JSON-RPC errors, and common
   * transient network and timeout failures (but never transaction-send or
   * airdrop methods).
   */
  retryOn?: (error: unknown, context: SolanaRpcRetryContext) => boolean;
  /** Called before each retry. Safe to log: it never includes endpoint URLs. */
  onRetry?: (event: SolanaRpcRetryEvent) => void;
}

export interface SolanaRpcFailoverEvent {
  /** One-based attempt number that failed and triggered the failover. */
  attempt: number;
  fromEndpointIndex: number;
  toEndpointIndex: number;
  statusCode: number | undefined;
  method: string | undefined;
}

/** Opt-in ordered HTTP endpoint failover. */
export interface SolanaRpcFailoverConfig {
  /**
   * `ordered` keeps trying endpoints in order and sticks to the last one once
   * the list is exhausted; `round-robin` cycles through the list. Defaults to
   * `ordered`. Failover only runs when more than one endpoint is configured.
   */
  strategy?: SolanaRpcFailoverStrategy;
  /** Called when an attempt moves to a different endpoint. Safe to log. */
  onFailover?: (event: SolanaRpcFailoverEvent) => void;
}

/**
 * Opt-in HTTP RPC transport behavior for `createSolanaClient()` and
 * `createReadOnlySolanaClient()`. Failover applies to HTTP requests only;
 * `rpcSubscriptions` keeps using the single configured `wsEndpoint`.
 */
export interface SolanaRpcTransportConfig {
  retry?: SolanaRpcRetryConfig;
  failover?: SolanaRpcFailoverConfig;
}

export interface SolanaConfig {
  cluster?: SolanaCluster;
  endpoint?: string;
  /**
   * Additional HTTP RPC endpoints in preference order. The resolved `endpoint`
   * is always tried first, followed by these in order, so failover only runs
   * when the combined list has more than one entry.
   */
  endpoints?: string[];
  wsEndpoint?: string;
  /** HTTP retry/failover policy. Omit to keep the default single-attempt behavior. */
  transport?: SolanaRpcTransportConfig;
  commitment?: Commitment;
  autoConnect?: boolean;
  /**
   * Kit client signer used to pay fees and sign client-sent transactions
   * (e.g. `useSendTransaction()`). Install one for demo/relayer flows; never
   * ship a funded keypair to end-user browsers.
   */
  payer?: TransactionSigner;
  /**
   * Serializable variant of `payer`: a 64-byte Ed25519 keypair encoded as
   * base64 (secret key first). Resolved to a Kit `TransactionSigner` when the
   * client is created. Direct Vue/core demos only; Nuxt does not forward this
   * value through public runtime config. Dev/demos only; never ship a funded
   * secret to production browsers.
   */
  payerSecretKey?: string;
}

export interface SolanaContext {
  cluster: SolanaCluster;
  endpoint: string;
  /** Complete ordered HTTP endpoint list: the primary first, then fallbacks. */
  endpoints: readonly string[];
  wsEndpoint: string;
  client: SolanaClient;
}

/**
 * Raw serialized wire bytes. Widened to Kit's `ReadonlyUint8Array` because
 * that is what `getTransactionEncoder().encode()` returns — typing it as
 * `Uint8Array` rejected the output of the encoder the docs tell you to use.
 */
export type SolanaTransaction = ReadonlyUint8Array;

export interface SolanaSignMessageResult {
  signedMessage: Uint8Array;
  signature: Uint8Array;
}

export interface SolanaSignInAccount {
  address: Address;
  publicKey: Uint8Array;
  chains: string[];
  label?: string;
  icon?: string;
}

export interface SolanaSignInResult {
  account: SolanaSignInAccount;
  signedMessage: Uint8Array;
  signature: Uint8Array;
  signatureType?: "ed25519";
}

export interface SolanaSignInInput {
  domain?: string;
  address?: string;
  statement?: string;
  uri?: string;
  version?: string;
  chainId?: string;
  nonce?: string;
  issuedAt?: string;
  expirationTime?: string;
  notBefore?: string;
  requestId?: string;
  resources?: readonly string[];
}

export interface SolanaWalletConnectOptions {
  /**
   * Restore an authorization the wallet already granted without prompting the
   * user. When there is none the wallet stays disconnected and `connect()`
   * resolves without throwing. Used by auto-connect: a prompt (or, for the
   * Android Mobile Wallet Adapter, an app launch) needs a user gesture that a
   * page load does not have.
   */
  silent?: boolean;
}

export interface SolanaWallet {
  publicKey: Address | null;
  connected: boolean;
  connecting?: boolean;
  disconnecting?: boolean;
  platform?: SolanaWalletInfo["platform"];
  source?: SolanaWalletInfo["source"];
  connect: (options?: SolanaWalletConnectOptions) => Promise<void>;
  disconnect: () => Promise<void>;
  /**
   * Releases wallet-event subscriptions captured at adapt time (e.g. the
   * Wallet Standard `change` listener). The wallet stays connected; only
   * event delivery stops. Idempotent. Present on adapted wallets; plain
   * caller-supplied wallets typically omit it.
   */
  dispose?: () => void;
  signMessage?: (message: Uint8Array) => Promise<SolanaSignMessageResult>;
  signIn?: (input?: SolanaSignInInput) => Promise<SolanaSignInResult>;
  signTransaction?: (transaction: SolanaTransaction) => Promise<SolanaTransaction>;
  /**
   * @deprecated Prefer `signTransactions` (identical signature). `signTransactions`
   * is tried first in `useSignTransactions()`; `signAllTransactions` remains as
   * the legacy Wallet Standard naming.
   */
  signAllTransactions?: (transactions: SolanaTransaction[]) => Promise<SolanaTransaction[]>;
  signTransactions?: (transactions: SolanaTransaction[]) => Promise<SolanaTransaction[]>;
  signAndSendTransaction?: (
    transaction: SolanaTransaction,
    options?: SendTransactionOptions,
  ) => Promise<{ signature: string }>;
  signAndSendTransactions?: (
    transactions: SolanaTransaction[],
    options?: SendTransactionOptions,
  ) => Promise<string[]>;
}

export interface SolanaWalletInfo {
  name: string;
  icon: string;
  chains: readonly string[];
  platform?: "browser" | "mobile" | "desktop";
  source?: "wallet-standard" | "mobile-wallet-adapter" | "deep-link" | "protocol-link";
  appUrl?: string;
  installUrl?: string;
  callbackUrl?: string;
  capabilities?: {
    connect?: boolean;
    disconnect?: boolean;
    signIn?: boolean;
    signMessage?: boolean;
    signTransaction?: boolean;
    signAllTransactions?: boolean;
    signAndSendTransaction?: boolean;
  };
  accounts: readonly {
    address: string;
    publicKey: Uint8Array;
    chains: readonly string[];
    label?: string;
    icon?: string;
  }[];
  wallet: unknown;
}

export interface SendTransactionOptions {
  skipPreflight?: boolean;
  maxRetries?: bigint;
  minContextSlot?: Slot;
  preflightCommitment?: Commitment;
}

export interface ConfirmTransactionOptions {
  /** Target confirmation level to wait for. Defaults to `"confirmed"`. */
  commitment?: Commitment;
  /**
   * Minimum context slot passed to `getSignatureStatuses` reads. This does not
   * change the target confirmation level.
   */
  minContextSlot?: Slot;
  timeoutMs?: number;
  /**
   * Milliseconds between `getSignatureStatuses` polls. Defaults to 1500.
   * Must be greater than 0: with no delay between polls an absent signature
   * would hammer the RPC until the timeout expires.
   */
  pollIntervalMs?: number;
  /**
   * Rejects without further polling when the caller's own `AbortSignal`
   * fires. An aborted confirmation rejects with the signal's reason (an
   * `AbortError` by default) rather than a timeout error.
   */
  abortSignal?: AbortSignal;
  /**
   * Pass `true` to search transaction history when the signature may have
   * left the recent status cache. Defaults to `false`: an older signature
   * never appears in `getSignatureStatuses` results, so confirming one
   * without this flag resolves to `TRANSACTION_NOT_FOUND` after the timeout
   * rather than confirming.
   */
  searchTransactionHistory?: boolean;
}

export interface TransactionStatus {
  slot: Slot;
  confirmations: bigint | null;
  err: unknown | null;
  confirmationStatus: Commitment | null;
}

export interface TransactionConfirmation {
  signature: Signature;
  commitment: Commitment;
  status: TransactionStatus;
}

export interface SimulateTransactionOptions {
  commitment?: Commitment;
  minContextSlot?: Slot;
  /**
   * Encoding for inner instructions in the simulation result. `'jsonParsed'` is
   * the server default; pass `'json'` to receive compiled inner instructions.
   * Older nodes may ignore this option and still return `jsonParsed`.
   */
  innerInstructionsEncoding?: "json" | "jsonParsed";
  /**
   * Verify transaction signatures during simulation. Mutually exclusive with
   * `replaceRecentBlockhash`; setting both throws `INVALID_INPUT`.
   */
  sigVerify?: boolean;
  /**
   * Replace the transaction's blockhash with the latest one and return it in
   * `replacementBlockhash`. Mutually exclusive with `sigVerify`.
   */
  replaceRecentBlockhash?: boolean;
  abortSignal?: AbortSignal;
}

export interface SimulatedBalanceChange {
  /** Index of the account in the simulated transaction's account list. */
  accountIndex: number;
  before: bigint;
  after: bigint;
  change: bigint;
}

export interface SimulatedTokenBalanceChange {
  accountIndex: number;
  mint: Address;
  owner?: Address;
  programId?: Address;
  before: TokenAmount | null;
  after: TokenAmount | null;
  /** Delta in the token's smallest units; `null` when either side is missing. */
  change: bigint | null;
}

export interface SimulatedLoadedAddresses {
  readonly: readonly Address[];
  writable: readonly Address[];
}

export interface SimulatedTransactionResult {
  /** Simulation failure reported by the RPC. A non-null value is data, not a thrown error. */
  err: TransactionError | null;
  logs: string[] | null;
  fee: bigint | null;
  balanceChanges: readonly SimulatedBalanceChange[] | null;
  preBalances: readonly bigint[] | null;
  postBalances: readonly bigint[] | null;
  tokenBalanceChanges: readonly SimulatedTokenBalanceChange[] | null;
  preTokenBalances: readonly TokenBalance[] | null;
  postTokenBalances: readonly TokenBalance[] | null;
  loadedAddresses: SimulatedLoadedAddresses;
  loadedAccountsDataSize: number | null;
  returnData: { data: string; programId: Address } | null;
  replacementBlockhash: TransactionBlockhashLifetime | null;
  unitsConsumed: bigint | null;
}

/** `processed` is not accepted by `getSignaturesForAddress`. */
export type TransactionHistoryCommitment = Exclude<Commitment, "processed">;

export interface TransactionHistoryOptions {
  /** Page start: return signatures strictly older than this one. */
  before?: Signature;
  /** Page end: stop at this signature (inclusive). */
  until?: Signature;
  /** Signatures per page, 1–1000. Defaults to 50. */
  limit?: number;
  commitment?: TransactionHistoryCommitment;
  abortSignal?: AbortSignal;
}

export interface TransactionHistoryItem {
  signature: Signature;
  slot: Slot;
  /** Null RPC block times are omitted. */
  blockTime?: UnixTimestamp;
  err: TransactionError | null;
  /** Null RPC memos are omitted. */
  memo?: string;
  /** Null RPC confirmation statuses are omitted. */
  confirmationStatus?: Commitment;
}

export interface TransactionHistoryResult {
  /** Newest-first, in RPC order. */
  items: TransactionHistoryItem[];
  /** True when a full page was returned, meaning older pages may exist. */
  hasMore: boolean;
  /** Last signature of this page; pass it as `before` to load older items. */
  nextBefore?: Signature;
}

/** Priority tiers are fixed estimates; this library does not read a fee market. */
export type FeePolicyMode = "economy" | "standard" | "priority";

/**
 * Local policy for a compute budget. Every numeric field is optional because
 * presets supply defaults; values are estimates, never send-time guarantees.
 */
export interface FeePolicy {
  /** Defaults to `standard`. */
  mode?: FeePolicyMode;
  /**
   * Total fee ceiling in lamports (estimated base fee + priority fee), enforced
   * locally by reducing the priority fee. The network base fee cannot be capped
   * away, so a cap below the base fee still reports an over-cap estimate.
   */
  maxLamports?: bigint | number;
  /** Ceiling for the price per compute unit, in micro-lamports. */
  maxMicroLamportsPerComputeUnit?: bigint | number;
  /** Extra headroom over the observed/estimated units, from 0 to 100. */
  computeUnitBufferPercent?: number;
  /**
   * Explicit price in micro-lamports per compute unit. Overrides the preset
   * price and is still subject to the caps above.
   */
  microLamportsPerComputeUnit?: bigint | number;
}

/** The simulation fields needed to derive a fee budget. */
export type FeePolicySimulation = Pick<SimulatedTransactionResult, "unitsConsumed" | "fee">;

export interface ResolveFeePolicyOptions {
  /**
   * Optional simulation result. When supplied, no RPC call is made.
   */
  simulationResult?: FeePolicySimulation | null;
  /**
   * Used only when no simulation result is supplied. The client needs an
   * `rpc.simulateTransaction` method for Kit's resource-limit estimator.
   */
  client?: ReadOnlySolanaClient | null;
  abortSignal?: AbortSignal;
}

export type FeeBudgetCap = "maxLamports" | "maxMicroLamportsPerComputeUnit" | "computeUnitLimit";

/** The locally enforced budget and the estimates behind it. */
export interface FeeBudget {
  mode: FeePolicyMode;
  computeUnitLimit: number;
  computeUnitPriceMicroLamports: bigint;
  /** `price * limit / 1_000_000`, rounded up. */
  priorityFeeLamports: bigint;
  /** Simulated base fee when available, otherwise a one-signature estimate. */
  baseFeeLamports: bigint;
  estimatedFeeLamports: bigint;
  /** True when any local cap or the chain's compute-unit limit was applied. */
  capped: boolean;
  cappedBy: readonly FeeBudgetCap[];
  unitsConsumed: number | null;
  source: "simulation" | "estimation" | "default";
}

export interface ResolveFeePolicyResult<TMessage> {
  message: TMessage;
  budget: FeeBudget;
}

/** Confirmation intent for an app to treat as success. Advisory only. */
export type SendPolicyConfirmation = "confirmed" | "finalized";

/**
 * Send-time policy layered over the local fee policy. `fee: null` skips fee
 * adjustment; omitting `fee` applies the default fee policy. This never submits
 * a transaction and never changes Kit's executor behavior.
 */
export interface SendPolicy {
  fee?: FeePolicy | null;
  confirmation?: SendPolicyConfirmation;
}

export type SendLifetimeStatus = "fresh" | "stale" | "unknown";

/** Blockhash lifetime freshness derived from caller-supplied block height. */
export interface SendLifetime {
  status: SendLifetimeStatus;
  blockhash?: string;
  lastValidBlockHeight?: bigint;
  currentBlockHeight?: bigint;
  blocksRemaining?: bigint;
}

export interface ResolveSendPolicyOptions {
  /** Optional simulation result passed through to fee-policy resolution. */
  simulationResult?: FeePolicySimulation | null;
  /**
   * Used only when fee estimation is needed and no simulation result is
   * supplied. The client needs `rpc.simulateTransaction` in that case.
   */
  client?: ReadOnlySolanaClient | null;
  /**
   * Current block height used to classify blockhash freshness. When omitted,
   * lifetime status is reported as `unknown`.
   */
  currentBlockHeight?: bigint | number;
  abortSignal?: AbortSignal;
}

export interface ResolveSendPolicyResult<TMessage> {
  message: TMessage;
  budget: FeeBudget | null;
  lifetime: SendLifetime;
  confirmation: SendPolicyConfirmation;
  notes: readonly string[];
}

export type DiagnosticProgramLabels = Readonly<Record<string, string>>;

export type DiagnosticOutcome = "failed" | "succeeded" | "unknown";

export interface DiagnosticProgram {
  address: Address;
  label?: string;
}

export interface TransactionDiagnosticInput {
  historyItem?: TransactionHistoryItem | null;
  signature?: Signature | null;
  simulationResult?: SimulatedTransactionResult | null;
  error?: unknown;
  feeBudget?: FeeBudget | null;
  labels?: DiagnosticProgramLabels | null;
}

export interface TransactionDiagnosticReport {
  summary: string;
  code: string;
  outcome: DiagnosticOutcome;
  signature: Signature | null;
  slot: Slot | null;
  logs: readonly string[];
  balanceChanges: readonly SimulatedBalanceChange[];
  unitsConsumed: number | null;
  feeBudget: FeeBudget | null;
  programs: readonly DiagnosticProgram[];
  sources: readonly ("error" | "history" | "simulation" | "feeBudget" | "labels")[];
  suggestions: readonly string[];
}
