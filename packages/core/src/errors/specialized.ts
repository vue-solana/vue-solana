import type { Signature } from "@solana/kit";
import { SolanaError, type SolanaErrorOptions } from "./base";

/**
 * Non-secret metadata attached to a {@link RpcTransportError} when a configured
 * retry/failover transport gives up. Endpoint URLs are intentionally omitted
 * because they may carry provider credentials.
 */
export interface RpcTransportFailureDetails {
  /** Total attempts made, across every endpoint. */
  attempts: number;
  /** Number of distinct endpoints that were attempted. */
  endpointsTried: number;
  /** Always `true` on a thrown error: the attempt budget was exhausted. */
  failoverExhausted: boolean;
  /** Zero-based index of the endpoint that produced the final error. */
  lastEndpointIndex: number;
  /** HTTP status of the final error, when it was an HTTP response. */
  statusCode?: number;
}

/**
 * Thrown when a retry/failover-enabled HTTP RPC transport exhausts its attempt
 * budget. `cause` is the final underlying error (a Kit `SolanaError`, a network
 * error, or a provider JSON-RPC error) and `details` carries non-secret retry
 * metadata. The code is always `RPC_FAILURE`.
 */
export class RpcTransportError extends SolanaError {
  constructor(
    message: string,
    public readonly details: RpcTransportFailureDetails,
    options: SolanaErrorOptions = {},
  ) {
    super("RPC_FAILURE", message, { ...options, feature: "rpc-transport" });
    this.name = "RpcTransportError";
  }
}

/**
 * Thrown when a multi-transaction send fails partway through: the earlier
 * transactions in the batch have already been sent, and their signatures are
 * exposed here so callers can avoid resubmitting them.
 */
export class PartialSignAndSendError extends SolanaError {
  constructor(
    cause: SolanaError,
    public readonly signatures: Signature[],
  ) {
    super(cause.code, cause.message, { cause: cause.cause, feature: cause.feature });
    this.name = "PartialSignAndSendError";
  }
}
