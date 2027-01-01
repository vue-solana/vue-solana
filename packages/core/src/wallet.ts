import type {
  Address,
  CompiledTransactionMessage,
  CompiledTransactionMessageWithLifetime,
  ReadonlyUint8Array,
  SignatureBytes,
  Transaction,
  TransactionModifyingSigner,
  TransactionWithinSizeLimit,
  TransactionWithLifetime,
} from "@solana/kit";
import {
  assertIsTransactionWithinSizeLimit,
  bytesEqual,
  getAddressEncoder,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
  getTransactionLifetimeConstraintFromCompiledTransactionMessage,
  isSignatureBytes,
} from "@solana/kit";
import type { SolanaTransaction, SolanaWallet } from "./types";
import { SolanaError, createSolanaError, normalizeSolanaError } from "./errors";
import { assertWalletSignature } from "./wallet-standard/verify-wallet-signature";

type WalletSignedTransaction = Transaction & TransactionWithinSizeLimit & TransactionWithLifetime;

type LifetimeCompiledMessage = CompiledTransactionMessage & CompiledTransactionMessageWithLifetime;

export type SolanaWalletErrorCode =
  | "NO_WALLET_SELECTED"
  | "WALLET_NOT_CONNECTED"
  | "WALLET_FEATURE_UNSUPPORTED";

export class SolanaWalletError extends SolanaError {
  constructor(
    code: SolanaWalletErrorCode,
    message: string,
    options: { cause?: unknown; feature?: string } = {},
  ) {
    super(code, message, options);
    this.name = "SolanaWalletError";
  }
}

export function createNoWalletSelectedError(cause?: unknown): SolanaWalletError {
  return new SolanaWalletError("NO_WALLET_SELECTED", "No Solana wallet is selected", { cause });
}

export function isWalletConnected(
  wallet: Pick<SolanaWallet, "connected" | "publicKey"> | null | undefined,
): boolean {
  return Boolean(wallet?.connected && wallet.publicKey);
}

export function assertWalletConnected(
  wallet: SolanaWallet | null | undefined,
): asserts wallet is SolanaWallet & { publicKey: NonNullable<SolanaWallet["publicKey"]> } {
  if (!isWalletConnected(wallet)) {
    throw new SolanaWalletError("WALLET_NOT_CONNECTED", "Solana wallet is not connected");
  }
}

/**
 * `features` lists the wallet methods that satisfy the request; a wallet
 * exposing only one of them (for example `signAllTransactions` without
 * `signTransactions`) still passes. The first name is the reported feature.
 */
function assertWalletFeature(
  wallet: SolanaWallet | null | undefined,
  features: readonly WalletFeatureKey[],
  message: string,
): void {
  assertWalletConnected(wallet);

  if (!features.some((feature) => wallet[feature])) {
    throw new SolanaWalletError("WALLET_FEATURE_UNSUPPORTED", message, { feature: features[0] });
  }
}

type WalletFeatureKey =
  | "signTransaction"
  | "signTransactions"
  | "signAllTransactions"
  | "signAndSendTransaction"
  | "signAndSendTransactions"
  | "signMessage"
  | "signIn";

export function assertWalletCanSign(
  wallet: SolanaWallet | null | undefined,
): asserts wallet is SolanaWallet & Required<Pick<SolanaWallet, "signTransaction">> {
  assertWalletFeature(
    wallet,
    ["signTransaction"],
    "Solana wallet does not support signTransaction",
  );
}

export function assertWalletCanSignMessage(
  wallet: SolanaWallet | null | undefined,
): asserts wallet is SolanaWallet & Required<Pick<SolanaWallet, "signMessage">> {
  assertWalletFeature(wallet, ["signMessage"], "Solana wallet does not support signMessage");
}

export function assertWalletCanSignIn(
  wallet: SolanaWallet | null | undefined,
): asserts wallet is SolanaWallet & Required<Pick<SolanaWallet, "signIn">> {
  assertWalletFeature(
    wallet,
    ["signIn"],
    "Solana wallet does not support signIn (Sign In With Solana)",
  );
}

export function assertWalletCanSignTransactions(
  wallet: SolanaWallet | null | undefined,
): asserts wallet is SolanaWallet & Required<Pick<SolanaWallet, "signTransactions">> {
  assertWalletFeature(
    wallet,
    ["signTransactions", "signAllTransactions"],
    "Solana wallet does not support signTransactions",
  );
}

export function assertWalletCanSignAndSendTransactions(
  wallet: SolanaWallet | null | undefined,
): asserts wallet is SolanaWallet & Required<Pick<SolanaWallet, "signAndSendTransactions">> {
  assertWalletFeature(
    wallet,
    ["signAndSendTransactions", "signAndSendTransaction"],
    "Solana wallet does not support signAndSendTransactions",
  );
}

/**
 * Bridges a {@link SolanaWallet} to a Kit `TransactionModifyingSigner` (a Kit
 * `TransactionSigner`) for the wallet's active account (`wallet.publicKey`).
 *
 * Wallets may rewrite a transaction before signing (fee payer, priority fee,
 * guard instructions), so the bridge exposes `modifyAndSignTransactions()`:
 * it encodes each transaction, delegates to `wallet.signTransaction()`, and
 * returns the decoded, signed transaction with the wallet's `messageBytes` and
 * signature dictionary intact (lifetime constraint preserved when unchanged,
 * re-derived when the wallet changed it). Run it before partial signers via
 * Kit's `partiallySignTransactionWithSigners()` (or pass it in `extraSigners`
 * to `useSignTransactionMessageWithSigners()`) so other signers sign the
 * wallet's final message bytes. It never returns a partial signature dictionary
 * for stale message bytes.
 *
 * Errors follow the wallet-only policy: `WALLET_NOT_CONNECTED` when the wallet
 * is disconnected, `WALLET_FEATURE_UNSUPPORTED` when it lacks `signTransaction()`,
 * `INVALID_INPUT` if the wallet switches to another account before or during
 * signing, `INVALID_SIGNATURE` when its signature does not verify over the
 * returned message bytes (best-effort when WebCrypto Ed25519 is unavailable),
 * and `USER_REJECTED` / `WALLET_FAILURE` (via `normalizeSolanaError`) for wallet
 * rejections, malformed wallet bytes, missing/zero signatures, and other wallet
 * failures. Aborted signals reject with `signal.reason` (`AbortError`). This
 * helper never sends a transaction.
 */
export function resolveWalletTransactionSigner(wallet: SolanaWallet): TransactionModifyingSigner {
  assertWalletConnected(wallet);
  assertWalletCanSign(wallet);
  const address = wallet.publicKey;

  const signer: TransactionModifyingSigner = {
    address,
    async modifyAndSignTransactions(transactions, config) {
      config?.abortSignal?.throwIfAborted();

      if (transactions.length === 0) {
        return Object.freeze([]) as readonly WalletSignedTransaction[];
      }

      const signedTransactions: WalletSignedTransaction[] = [];

      for (const transaction of transactions) {
        config?.abortSignal?.throwIfAborted();
        assertWalletConnected(wallet);
        assertWalletCanSign(wallet);
        assertActiveAccountMatches(wallet, address);

        let wireBytes: ReadonlyUint8Array;
        try {
          wireBytes = getTransactionEncoder().encode(transaction);
        } catch (cause) {
          throw createSolanaError(
            "INVALID_INPUT",
            "Transaction could not be encoded for the wallet.",
            { cause },
          );
        }

        let signedBytes: SolanaTransaction;
        try {
          signedBytes = await wallet.signTransaction(wireBytes);
        } catch (cause) {
          config?.abortSignal?.throwIfAborted();
          if (isAbortErrorLike(cause)) throw cause;
          throw normalizeSolanaError(cause, "WALLET_FAILURE");
        }

        config?.abortSignal?.throwIfAborted();
        assertWalletConnected(wallet);
        assertActiveAccountMatches(wallet, address);

        signedTransactions.push(await toWalletSignedTransaction(signedBytes, transaction, address));
        config?.abortSignal?.throwIfAborted();
      }

      return Object.freeze(signedTransactions);
    },
  };

  return signer;
}

function assertActiveAccountMatches(wallet: SolanaWallet, address: Address): void {
  if (wallet.publicKey !== address) {
    throw createSolanaError(
      "INVALID_INPUT",
      `This signer signs for ${address}, but the connected wallet account is ${wallet.publicKey}. Connect the wallet that owns ${address} before signing.`,
    );
  }
}

async function toWalletSignedTransaction(
  signedBytes: SolanaTransaction,
  original: Transaction | (Transaction & TransactionWithLifetime),
  address: Address,
): Promise<WalletSignedTransaction> {
  const decoded = ((): Transaction & TransactionWithinSizeLimit => {
    try {
      const parsed = getTransactionDecoder().decode(signedBytes);
      assertIsTransactionWithinSizeLimit(parsed);
      return parsed;
    } catch (cause) {
      throw createSolanaError(
        "WALLET_FAILURE",
        `Wallet returned malformed transaction bytes for ${address}.`,
        { cause },
      );
    }
  })();

  let compiled: LifetimeCompiledMessage;
  try {
    compiled = getCompiledTransactionMessageDecoder().decode(
      decoded.messageBytes,
    ) as LifetimeCompiledMessage;
  } catch (cause) {
    throw createSolanaError(
      "WALLET_FAILURE",
      `Wallet returned malformed message bytes for ${address}.`,
      { cause },
    );
  }

  const signature = decoded.signatures[address] as SignatureBytes | null | undefined;

  if (!signature || !isSignatureBytes(signature) || isEmptySignature(signature)) {
    throw createSolanaError("WALLET_FAILURE", `Wallet did not return a signature for ${address}.`);
  }

  await assertWalletSignature(
    getAddressEncoder().encode(address),
    decoded.messageBytes,
    signature,
    "transaction",
  );

  try {
    return await attachLifetime(decoded, compiled, original);
  } catch (cause) {
    if (cause instanceof SolanaError) throw cause;
    throw createSolanaError(
      "WALLET_FAILURE",
      `Wallet returned a transaction without a valid lifetime constraint for ${address}.`,
      { cause },
    );
  }
}

async function attachLifetime(
  decoded: Transaction & TransactionWithinSizeLimit,
  compiled: LifetimeCompiledMessage,
  original: Transaction | (Transaction & TransactionWithLifetime),
): Promise<WalletSignedTransaction> {
  if ("lifetimeConstraint" in original) {
    const { lifetimeConstraint } = original;

    if (bytesEqual(decoded.messageBytes, original.messageBytes)) {
      return Object.freeze({ ...decoded, lifetimeConstraint });
    }

    const currentToken =
      "blockhash" in lifetimeConstraint ? lifetimeConstraint.blockhash : lifetimeConstraint.nonce;

    if (compiled.lifetimeToken === currentToken) {
      return Object.freeze({ ...decoded, lifetimeConstraint });
    }
  }

  const lifetimeConstraint =
    await getTransactionLifetimeConstraintFromCompiledTransactionMessage(compiled);

  return Object.freeze({ ...decoded, lifetimeConstraint });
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
