import type { SignatureBytes, TransactionPartialSigner } from "@solana/kit";
import { getTransactionDecoder, getTransactionEncoder } from "@solana/kit";
import type { SolanaTransaction, SolanaWallet } from "./types";
import { SolanaError, createSolanaError, normalizeSolanaError } from "./errors";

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
 * Bridges a {@link SolanaWallet} to a Kit `TransactionPartialSigner` (a Kit
 * `TransactionSigner`) for the wallet's active account (`wallet.publicKey`).
 *
 * `signTransactions` encodes each transaction, delegates to the wallet's
 * `signTransaction()` method, and returns a `SignatureDictionary` containing
 * only this account's signature bytes so the caller's message bytes and
 * lifetime constraint stay intact. Pair it with Kit's `addSignersToTransactionMessage()`
 * and `partiallySignTransactionWithSigners()` (or pass it in `extraSigners` to
 * `useSignTransactionMessageWithSigners()`) to compose with other signers.
 *
 * Errors follow the wallet-only policy: `WALLET_NOT_CONNECTED` when the wallet
 * is disconnected, `WALLET_FEATURE_UNSUPPORTED` when it lacks `signTransaction()`,
 * `INVALID_INPUT` if the wallet switches to another account before signing, and
 * `USER_REJECTED` / `WALLET_FAILURE` (via `normalizeSolanaError`) when signing
 * itself fails. This helper never sends a transaction.
 */
export function resolveWalletTransactionSigner(wallet: SolanaWallet): TransactionPartialSigner {
  assertWalletConnected(wallet);
  assertWalletCanSign(wallet);
  const address = wallet.publicKey;

  const signer: TransactionPartialSigner = {
    address,
    async signTransactions(transactions, config) {
      config?.abortSignal?.throwIfAborted();

      if (transactions.length === 0) {
        return Object.freeze([]);
      }

      const signatures = [];

      for (const transaction of transactions) {
        config?.abortSignal?.throwIfAborted();
        assertWalletConnected(wallet);
        assertWalletCanSign(wallet);

        if (wallet.publicKey !== address) {
          throw createSolanaError(
            "INVALID_INPUT",
            `This signer signs for ${address}, but the connected wallet account is ${wallet.publicKey}. Connect the wallet that owns ${address} before signing.`,
          );
        }

        const wireBytes = getTransactionEncoder().encode(transaction);

        let signedBytes: SolanaTransaction;
        try {
          signedBytes = await wallet.signTransaction(wireBytes);
        } catch (cause) {
          config?.abortSignal?.throwIfAborted();
          throw normalizeSolanaError(cause, "WALLET_FAILURE");
        }

        config?.abortSignal?.throwIfAborted();
        assertWalletConnected(wallet);

        let signature: SignatureBytes | null | undefined;
        try {
          const decoded = getTransactionDecoder().decode(signedBytes);
          signature = decoded.signatures[address] as SignatureBytes | null | undefined;
        } catch (cause) {
          throw createSolanaError(
            "WALLET_FAILURE",
            `Wallet returned malformed transaction bytes for ${address}.`,
            { cause },
          );
        }

        if (!signature || isEmptySignature(signature)) {
          throw createSolanaError(
            "WALLET_FAILURE",
            `Wallet did not return a signature for ${address}.`,
          );
        }

        signatures.push(Object.freeze({ [address]: signature }));
      }

      return Object.freeze(signatures);
    },
  };

  return signer;
}

function isEmptySignature(signature: Uint8Array): boolean {
  for (let index = 0; index < signature.length; index += 1) {
    if (signature[index] !== 0) return false;
  }
  return true;
}
