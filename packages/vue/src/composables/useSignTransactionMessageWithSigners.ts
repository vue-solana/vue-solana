import {
  createSolanaError,
  isSolanaError,
  normalizeSolanaError,
  type SolanaError,
} from "@vue-solana/core/errors";
import {
  addSignersToTransactionMessage,
  assertIsTransactionWithinSizeLimit,
  compileTransaction,
  getCompiledTransactionMessageDecoder,
  getTransactionLifetimeConstraintFromCompiledTransactionMessage,
  isSignatureBytes,
  isSignerRole,
  isTransactionModifyingSigner,
  isTransactionPartialSigner,
  isTransactionSigner,
  setTransactionMessageFeePayerSigner,
  type Address,
  type CompiledTransactionMessage,
  type CompiledTransactionMessageWithLifetime,
  type ReadonlyUint8Array,
  type SignatureBytes,
  type Transaction,
  type TransactionMessage,
  type TransactionMessageWithFeePayer,
  type TransactionModifyingSigner,
  type TransactionPartialSigner,
  type TransactionSigner,
  type TransactionWithinSizeLimit,
  type TransactionWithLifetime,
} from "@vue-solana/core/kit";
import type { SolanaWallet } from "@vue-solana/core/types";
import {
  assertWalletCanSign,
  assertWalletConnected,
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
    options?: { abortSignal?: AbortSignal },
  ) => Promise<Transaction>;
  reset: () => void;
}

type SigningCapableSigner = TransactionModifyingSigner | TransactionPartialSigner;
type SignableTransaction = Transaction & TransactionWithinSizeLimit;
type LifetimeTransaction = SignableTransaction & TransactionWithLifetime;
type LifetimeCompiledMessage = CompiledTransactionMessage & CompiledTransactionMessageWithLifetime;

const ABORTED = Symbol("vue-solana:sign-transaction-aborted");

/**
 * Sign a Kit transaction message with its attached signers, `extraSigners`,
 * the connected wallet, and `client.payer` / `client.identity` fallbacks.
 *
 * Signing runs in two phases so modifying signers never invalidate partial
 * signatures and the wallet is never prompted twice:
 * 1. Modifying signers (`modifyAndSignTransactions`) run sequentially, non-wallet
 *    modifiers first and the wallet bridge last, each only while its own address
 *    is still a required signer of the current message. The wallet bridge comes
 *    from core's `resolveWalletTransactionSigner()` (a `TransactionModifyingSigner`)
 *    and preserves any `messageBytes` / lifetime rewrites the wallet signs. If
 *    required addresses are already uncovered by non-wallet pool signers before
 *    the wallet prompt, signing fails early with the missing-signer policy below.
 * 2. Partial signers (`signTransactions`) for the final required signer addresses
 *    run concurrently (one transaction per call). Each partial signer must return
 *    a non-zero 64-byte signature for its own address; returned dictionaries are
 *    restricted to that address. The returned `signatures` map is rebuilt with
 *    exactly the final required signer addresses in message order, so encoding
 *    never fails on extra keys and slots never shift. `createNoopSigner()`
 *    placeholders are skipped and may keep a `null` slot; any other required
 *    address left with a `null` or all-zero signature rejects with `INVALID_INPUT`.
 *    Use Kit's `assertIsFullySignedTransaction()` from `@vue-solana/core/kit` (or
 *    `@vue-solana/vue/kit`) before submitting when the transaction must be complete.
 *
 * This composable only signs — it never submits a transaction. To submit,
 * check completeness with `assertIsFullySignedTransaction()` if needed, encode
 * with `getTransactionEncoder()`, and pass the wire bytes to your own explicit
 * send path (for example `client.rpc.sendTransaction(...)`). Sending-only
 * signers (`signAndSendTransactions` without `signTransactions` or
 * `modifyAndSignTransactions`) are ignored and never invoked.
 *
 * Signer resolution per required address: a signer already attached to that
 * account meta or fee payer wins, then `extraSigners`, then the connected wallet,
 * then `client.payer` / `client.identity`. Pool signers are attached with
 * `addSignersToTransactionMessage()`; a missing fee payer falls back to the first
 * client signer, wallet signer, or pool signer. When `wallet.value === null`,
 * `extraSigners` and client signers alone can sign. A selected wallet that is
 * disconnected or cannot `signTransaction()` is never invoked eagerly: it is
 * only consulted when a required signature address has no other covering signer
 * (its own address, or any missing address if it has no public key), in which
 * case signing rejects with `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`.
 *
 * Error codes:
 * - `INVALID_INPUT` for a malformed message, invalid `extraSigners` entries, a
 *   required signer with no covering signer while a wallet is selected, an
 *   account switch after signer creation, a partial signer that fails to return
 *   its own signature, an invalid modifying-signer result, a message with no fee
 *   payer and no fallback signer, and unexpected errors thrown by non-wallet
 *   signers (user-rejection errors still map to `USER_REJECTED`).
 * - `NO_WALLET_SELECTED` when required signatures have no covering signer and
 *   no wallet is selected (`wallet.value === null`).
 * - `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED` when an uncovered
 *   required signature needs the selected wallet and it is disconnected or
 *   cannot `signTransaction()`.
 * - `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` for wallet bridge
 *   rejections, wallet signing failures, and invalid wallet signatures.
 *
 * Cancellation: calling `sign()` again aborts the prior call's `AbortSignal` and
 * supersedes its state updates; `reset()` aborts in-flight signing and resets
 * state to `"idle"`; scope disposal aborts in-flight signing and clears
 * `signedTransaction` (status stays at its last value after unmount, as with
 * `useExecution`); an optional `options.abortSignal` also cancels the call.
 * A cancelled call never writes `error` or sets `"error"` status and always
 * rejects with the abort reason (`signal.reason`, an `AbortError` by default).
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
    options: { abortSignal?: AbortSignal } = {},
  ): Promise<Transaction> {
    abortInFlight();
    const controller = new AbortController();
    abortController = controller;
    signedTransaction.value = null;
    const signal = options.abortSignal
      ? AbortSignal.any([controller.signal, options.abortSignal])
      : controller.signal;

    try {
      const outcome = await execute(
        async (): Promise<Transaction | typeof ABORTED> => {
          try {
            const result = await signTransactionMessage(
              message,
              extraSigners,
              client,
              wallet.value,
              signal,
            );
            signal.throwIfAborted();
            return result;
          } catch (cause) {
            if (signal.aborted || isAbortErrorLike(cause)) {
              return ABORTED;
            }
            throw cause;
          }
        },
        (result) => {
          if (result === ABORTED) {
            return "idle";
          }
          signedTransaction.value = result;
          return "signed";
        },
      );

      if (outcome === ABORTED) {
        throw signal.reason ?? createAbortError();
      }

      return outcome;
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

async function signTransactionMessage(
  message: TransactionMessage,
  extraSigners: readonly TransactionSigner[],
  client: unknown,
  activeWallet: SolanaWallet | null,
  signal: AbortSignal,
): Promise<Transaction> {
  validateInputs(message, extraSigners);

  // Only bridge a connected, signing-capable wallet up front. A selected wallet
  // that is not connected yet must not fail a message that pool signers cover.
  const walletSigner =
    activeWallet &&
    activeWallet.connected &&
    activeWallet.publicKey &&
    typeof activeWallet.signTransaction === "function"
      ? resolveWalletTransactionSigner(activeWallet)
      : undefined;

  const clientSigners = getClientSigners(client);
  const pool = dedupeSigners(
    [...extraSigners, ...(walletSigner ? [walletSigner] : []), ...clientSigners].filter(
      isSigningCapableSigner,
    ),
  );

  let messageWithSigners = (
    pool.length > 0 ? addSignersToTransactionMessage(pool, message) : message
  ) as TransactionMessage & Partial<TransactionMessageWithFeePayer>;

  if (!messageWithSigners.feePayer) {
    const fallbackFeePayer: TransactionSigner | undefined =
      clientSigners[0] ?? walletSigner ?? pool[0];

    if (!fallbackFeePayer) {
      throw createSolanaError(
        "INVALID_INPUT",
        "Transaction message has no fee payer and no wallet, extra signer, or client payer is available to pay fees.",
      );
    }

    messageWithSigners = setTransactionMessageFeePayerSigner(fallbackFeePayer, messageWithSigners);
  }

  const readyMessage = messageWithSigners as TransactionMessage & TransactionMessageWithFeePayer;
  const attachedByAddress = getAttachedSignersByAddress(readyMessage);
  const poolByAddress = new Map<string, SigningCapableSigner>(
    pool.map((signer) => [signer.address, signer]),
  );

  let currentTx: SignableTransaction | LifetimeTransaction =
    compileInitialTransaction(readyMessage);
  signal.throwIfAborted();

  // Phase 1a: non-wallet modifying signers whose address is currently required.
  // The wallet bridge runs afterwards so it signs after other modifications and
  // is skipped when a modifier removes its address from the required signers.
  const orderedModifyingCandidates = dedupeSigners([...attachedByAddress.values(), ...pool]).filter(
    isTransactionModifyingSigner,
  );

  const nonWalletModifiers = orderedModifyingCandidates.filter((signer) => signer !== walletSigner);
  const shouldRunWalletBridge = Boolean(
    walletSigner && orderedModifyingCandidates.some((signer) => signer === walletSigner),
  );
  const ranModifyingSigners = new Set<TransactionModifyingSigner>();

  for (const signer of nonWalletModifiers) {
    signal.throwIfAborted();
    if (!getRequiredSignerAddresses(currentTx.messageBytes).includes(signer.address)) {
      continue;
    }
    currentTx = await runModifyingSigner(signer, currentTx, signal, "INVALID_INPUT");
    ranModifyingSigners.add(signer);
  }

  // Fail before prompting the wallet if required addresses are already
  // uncovered (excluding wallet-covered slots, which `poolByAddress` covers
  // via `walletSigner`).
  const preWalletMissing = findUncoveredAddresses(currentTx, attachedByAddress, poolByAddress);
  if (preWalletMissing.length > 0) {
    throwMissingSignerError(preWalletMissing, activeWallet);
  }

  // Phase 1b: wallet bridge (modifying signer), if its address is still required.
  if (
    walletSigner &&
    shouldRunWalletBridge &&
    getRequiredSignerAddresses(currentTx.messageBytes).includes(walletSigner.address)
  ) {
    signal.throwIfAborted();
    currentTx = await runModifyingSigner(walletSigner, currentTx, signal, "WALLET_FAILURE");
    ranModifyingSigners.add(walletSigner);
  }

  // Phase 2: resolve partial signers against the final message bytes so
  // signers added or removed by modifiers are handled accurately.
  signal.throwIfAborted();
  const finalTx = await ensureLifetimeConstraint(currentTx);
  signal.throwIfAborted();
  const finalRequiredAddresses = getRequiredSignerAddresses(finalTx.messageBytes);
  const noopAddresses = new Set<string>();
  const partialEntries: { address: Address; signer: TransactionPartialSigner }[] = [];
  const finalMissing: string[] = [];

  for (const requiredAddress of finalRequiredAddresses) {
    const candidate = attachedByAddress.get(requiredAddress) ?? poolByAddress.get(requiredAddress);

    if (candidate && isNoopSignerPlaceholder(candidate)) {
      noopAddresses.add(requiredAddress);
      continue;
    }

    if (candidate && ranModifyingSigners.has(candidate as TransactionModifyingSigner)) {
      continue;
    }

    if (
      finalTx.signatures[requiredAddress] &&
      (!candidate || !isTransactionPartialSigner(candidate))
    ) {
      continue;
    }

    if (candidate && isTransactionPartialSigner(candidate)) {
      partialEntries.push({ address: requiredAddress, signer: candidate });
      continue;
    }

    finalMissing.push(requiredAddress);
  }

  if (finalMissing.length > 0) {
    throwMissingSignerError(finalMissing, activeWallet);
  }

  const partialResults = await Promise.all(
    partialEntries.map(
      async ({ address, signer }) =>
        [address, await runPartialSigner(signer, finalTx, signal)] as const,
    ),
  );
  signal.throwIfAborted();

  const partialByAddress = new Map<string, SignatureBytes>(partialResults);
  const signatures: Record<string, SignatureBytes | null> = {};

  // Emit keys in exact required-signer order with no extra keys: Kit's wire
  // encoder serializes `Object.values(signatures)` positionally.
  for (const requiredAddress of finalRequiredAddresses) {
    const candidateValue =
      partialByAddress.get(requiredAddress) ?? finalTx.signatures[requiredAddress] ?? null;
    const value =
      candidateValue !== null && isEmptySignature(candidateValue) ? null : candidateValue;

    if (value === null && !noopAddresses.has(requiredAddress)) {
      throw createSolanaError(
        "INVALID_INPUT",
        `Required signer ${requiredAddress} did not produce a signature (only createNoopSigner() placeholders may remain unsigned).`,
      );
    }

    signatures[requiredAddress] = value;
  }

  return Object.freeze({
    ...finalTx,
    signatures: Object.freeze(signatures) as Transaction["signatures"],
  });
}

function compileInitialTransaction(
  readyMessage: TransactionMessage & TransactionMessageWithFeePayer,
): SignableTransaction {
  try {
    const compiled = compileTransaction(readyMessage);
    assertIsTransactionWithinSizeLimit(compiled);
    return compiled;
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
}

async function runModifyingSigner(
  signer: TransactionModifyingSigner,
  tx: SignableTransaction,
  signal: AbortSignal,
  walletFailureCode: "INVALID_INPUT" | "WALLET_FAILURE",
): Promise<LifetimeTransaction> {
  let result: Awaited<ReturnType<TransactionModifyingSigner["modifyAndSignTransactions"]>>;
  try {
    result = await signer.modifyAndSignTransactions([tx], { abortSignal: signal });
  } catch (cause) {
    if (signal.aborted || isAbortErrorLike(cause)) {
      throw cause;
    }
    if (isSolanaError(cause)) {
      throw cause;
    }
    throw normalizeSolanaError(cause, walletFailureCode);
  }

  signal.throwIfAborted();

  const next = result?.[0];
  if (!next || typeof next !== "object") {
    throw createSolanaError(
      "INVALID_INPUT",
      `Modifying signer ${signer.address} did not return a transaction.`,
    );
  }

  let compiled: LifetimeCompiledMessage;
  try {
    compiled = getCompiledTransactionMessageDecoder().decode(
      next.messageBytes,
    ) as LifetimeCompiledMessage;
  } catch (cause) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Modifying signer ${signer.address} returned malformed message bytes.`,
      { cause },
    );
  }

  const signatures: Record<string, SignatureBytes | null> = {};
  for (const requiredAddress of getRequiredSignerAddressesFromCompiled(compiled)) {
    const value =
      next.signatures && typeof next.signatures === "object"
        ? (next.signatures as Record<string, SignatureBytes | null>)[requiredAddress]
        : undefined;

    if (value != null && !isSignatureBytes(value)) {
      throw createSolanaError(
        "INVALID_INPUT",
        `Modifying signer ${signer.address} returned a malformed signature for ${requiredAddress}.`,
      );
    }

    signatures[requiredAddress] = value ?? null;
  }

  const nextLifetime: unknown = "lifetimeConstraint" in next ? next.lifetimeConstraint : undefined;
  const priorLifetime: unknown = "lifetimeConstraint" in tx ? tx.lifetimeConstraint : undefined;
  let lifetimeConstraint: TransactionWithLifetime["lifetimeConstraint"];

  if (isLifetimeConstraint(nextLifetime)) {
    lifetimeConstraint = nextLifetime;
  } else if (isLifetimeConstraint(priorLifetime) && isSameLifetimeToken(compiled, priorLifetime)) {
    lifetimeConstraint = priorLifetime;
  } else {
    try {
      lifetimeConstraint =
        await getTransactionLifetimeConstraintFromCompiledTransactionMessage(compiled);
    } catch (cause) {
      throw createSolanaError(
        "INVALID_INPUT",
        `Modifying signer ${signer.address} returned a transaction without a valid lifetime constraint.`,
        { cause },
      );
    }
  }

  const sanitized = Object.freeze({
    ...next,
    messageBytes: next.messageBytes,
    signatures: Object.freeze(signatures) as Transaction["signatures"],
    lifetimeConstraint,
  });

  try {
    assertIsTransactionWithinSizeLimit(sanitized);
  } catch (cause) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Modifying signer ${signer.address} returned a transaction exceeding the size limit.`,
      { cause },
    );
  }

  signal.throwIfAborted();
  return sanitized;
}

async function ensureLifetimeConstraint(tx: SignableTransaction): Promise<LifetimeTransaction> {
  if ("lifetimeConstraint" in tx && isLifetimeConstraint(tx.lifetimeConstraint)) {
    return tx as LifetimeTransaction;
  }

  const compiled = getCompiledTransactionMessageDecoder().decode(
    tx.messageBytes,
  ) as LifetimeCompiledMessage;
  const lifetimeConstraint =
    await getTransactionLifetimeConstraintFromCompiledTransactionMessage(compiled);
  return Object.freeze({ ...tx, lifetimeConstraint });
}

async function runPartialSigner(
  signer: TransactionPartialSigner,
  tx: LifetimeTransaction,
  signal: AbortSignal,
): Promise<SignatureBytes> {
  let result: Awaited<ReturnType<TransactionPartialSigner["signTransactions"]>>;
  try {
    result = await signer.signTransactions([tx], { abortSignal: signal });
  } catch (cause) {
    if (signal.aborted || isAbortErrorLike(cause)) {
      throw cause;
    }
    if (isSolanaError(cause)) {
      throw cause;
    }
    throw normalizeSolanaError(cause, "INVALID_INPUT");
  }

  signal.throwIfAborted();

  const dict = result?.[0];
  const signature =
    dict && typeof dict === "object"
      ? (dict[signer.address] as SignatureBytes | undefined)
      : undefined;

  if (!signature || !isSignatureBytes(signature) || isEmptySignature(signature)) {
    throw createSolanaError(
      "INVALID_INPUT",
      `Partial signer for ${signer.address} did not return a valid signature for its own address.`,
    );
  }

  return signature;
}

function isLifetimeConstraint(
  value: unknown,
): value is TransactionWithLifetime["lifetimeConstraint"] {
  return typeof value === "object" && value !== null && ("blockhash" in value || "nonce" in value);
}

function isSameLifetimeToken(
  compiled: LifetimeCompiledMessage,
  lifetimeConstraint: TransactionWithLifetime["lifetimeConstraint"],
): boolean {
  const currentToken =
    "blockhash" in lifetimeConstraint ? lifetimeConstraint.blockhash : lifetimeConstraint.nonce;
  return compiled.lifetimeToken === currentToken;
}

function findUncoveredAddresses(
  tx: SignableTransaction | LifetimeTransaction,
  attachedByAddress: ReadonlyMap<string, SigningCapableSigner>,
  poolByAddress: ReadonlyMap<string, SigningCapableSigner>,
): string[] {
  const missing: string[] = [];
  for (const requiredAddress of getRequiredSignerAddresses(tx.messageBytes)) {
    const candidate = attachedByAddress.get(requiredAddress) ?? poolByAddress.get(requiredAddress);
    if (!candidate && !tx.signatures[requiredAddress]) {
      missing.push(requiredAddress);
    }
  }
  return missing;
}

function throwMissingSignerError(
  missingAddresses: readonly string[],
  activeWallet: SolanaWallet | null,
): never {
  if (!activeWallet) {
    throw createNoWalletSelectedError();
  }

  if (
    (activeWallet.publicKey && missingAddresses.includes(activeWallet.publicKey)) ||
    !activeWallet.publicKey
  ) {
    if (!activeWallet.connected) {
      assertWalletConnected(activeWallet);
    }
    assertWalletCanSign(activeWallet);
  }

  throw createSolanaError(
    "INVALID_INPUT",
    `No signer is available for required signer address(es): ${missingAddresses.join(", ")}. Pass them in extraSigners, or attach a createNoopSigner() placeholder for an external co-signer.`,
  );
}

function getRequiredSignerAddresses(messageBytes: ReadonlyUint8Array): Address[] {
  const compiled = getCompiledTransactionMessageDecoder().decode(messageBytes);
  return getRequiredSignerAddressesFromCompiled(compiled);
}

function getRequiredSignerAddressesFromCompiled(compiled: CompiledTransactionMessage): Address[] {
  return compiled.staticAccounts.slice(0, compiled.header.numSignerAccounts);
}

function getAttachedSignersByAddress(
  message: TransactionMessage & TransactionMessageWithFeePayer,
): Map<string, SigningCapableSigner> {
  const map = new Map<string, SigningCapableSigner>();

  const collect = (candidate: unknown) => {
    if (isSigningCapableSigner(candidate) && !map.has(candidate.address)) {
      map.set(candidate.address, candidate);
    }
  };

  if (message.feePayer) {
    collect(message.feePayer);
  }

  for (const instruction of message.instructions) {
    for (const account of instruction.accounts ?? []) {
      if (isSignerRole(account.role) && "signer" in account) {
        collect(account.signer);
      }
    }
  }

  return map;
}

function isNoopSignerPlaceholder(signer: SigningCapableSigner): boolean {
  // Kit's `createNoopSigner()` is a frozen `{ address, signMessages, signTransactions }`
  // object and nothing else; keypair/wallet signers carry extra properties or are unfrozen.
  return (
    Object.isFrozen(signer) &&
    isTransactionPartialSigner(signer) &&
    "signMessages" in signer &&
    typeof (signer as { signMessages?: unknown }).signMessages === "function" &&
    Object.keys(signer).length === 3 &&
    Object.keys(signer).every(
      (key) => key === "address" || key === "signMessages" || key === "signTransactions",
    )
  );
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
    if (!isTransactionSignerLike(signer)) {
      throw createSolanaError(
        "INVALID_INPUT",
        "Every entry in extraSigners must be a Kit TransactionSigner with an address and signing method.",
      );
    }
  }
}

function isTransactionSignerLike(value: unknown): value is TransactionSigner {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    "address" in (value as object) &&
    isTransactionSigner(value as { address: Address })
  );
}

function isSigningCapableSigner(value: unknown): value is SigningCapableSigner {
  return (
    isTransactionSignerLike(value) &&
    (isTransactionModifyingSigner(value) || isTransactionPartialSigner(value))
  );
}

function dedupeSigners<T extends { address: Address }>(signers: readonly T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const signer of signers) {
    if (!seen.has(signer.address)) {
      seen.add(signer.address);
      result.push(signer);
    }
  }

  return result;
}

function getClientSigners(client: unknown): SigningCapableSigner[] {
  if (!client || typeof client !== "object") {
    return [];
  }

  const { payer, identity } = client as { payer?: unknown; identity?: unknown };
  return dedupeSigners([payer, identity].filter(isSigningCapableSigner));
}

function isAbortErrorLike(cause: unknown): boolean {
  return (
    typeof cause === "object" &&
    cause !== null &&
    "name" in cause &&
    (cause as { name?: unknown }).name === "AbortError"
  );
}

function isEmptySignature(signature: Uint8Array): boolean {
  for (let index = 0; index < signature.length; index += 1) {
    if (signature[index] !== 0) return false;
  }
  return true;
}

function createAbortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}
