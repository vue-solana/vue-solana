import { getBase58Decoder, getBase58Encoder } from "@solana/kit";
import type { SendTransactionOptions, SolanaTransaction } from "../types";
import { getDefaultIosWalletAppIdentity, openIosWalletUrl, waitForRedirect } from "./browser";
import { handleSolanaIosWalletCallback } from "./callback";
import { encryptPayload, getNacl } from "./crypto";
import { createPendingRequest, storePendingRequest } from "./pending-request-storage";
import { getStoredSession } from "./session-storage";
import type {
  AdaptSolanaIosWalletOptions,
  IosWalletDefinition,
  IosWalletSignMethod,
} from "./types";

export function launchConnect(
  definition: IosWalletDefinition,
  options: AdaptSolanaIosWalletOptions,
) {
  const keyPair = getNacl().box.keyPair();
  const pending = createPendingRequest(
    definition.id,
    "connect",
    keyPair,
    options.redirectUrl,
    undefined,
    options.cluster,
  );
  const appIdentity = options.appIdentity ?? getDefaultIosWalletAppIdentity();
  const url = new URL(definition.connectUrl);

  url.searchParams.set("app_url", appIdentity.uri);
  url.searchParams.set("dapp_encryption_public_key", pending.dappEncryptionPublicKey);
  url.searchParams.set("redirect_link", withRequestId(pending.redirectUrl, pending.id));

  if (options.cluster && options.cluster !== "localnet") {
    url.searchParams.set("cluster", options.cluster);
  }

  storePendingRequest(pending, options.storage);
  openIosWalletUrl(url.toString());
}

export async function launchSignTransaction(
  definition: IosWalletDefinition,
  transaction: SolanaTransaction,
  options: AdaptSolanaIosWalletOptions,
): Promise<Uint8Array> {
  const response = await launchEncryptedWalletRequest(definition, "signTransaction", options, {
    transaction: getBase58Decoder().decode(new Uint8Array(transaction)),
  });

  if (!response.transaction) {
    throw new Error("iOS wallet did not return a signed transaction");
  }

  return response.transaction;
}

export async function launchSignAllTransactions(
  definition: IosWalletDefinition,
  transactions: SolanaTransaction[],
  options: AdaptSolanaIosWalletOptions,
): Promise<Uint8Array[]> {
  const response = await launchEncryptedWalletRequest(definition, "signAllTransactions", options, {
    transactions: transactions.map((transaction) =>
      getBase58Decoder().decode(new Uint8Array(transaction)),
    ),
  });

  if (!response.transactions) {
    throw new Error("iOS wallet did not return signed transactions");
  }

  return response.transactions;
}

export async function launchSignAndSendTransaction(
  definition: IosWalletDefinition,
  transaction: SolanaTransaction,
  sendOptions: SendTransactionOptions | undefined,
  options: AdaptSolanaIosWalletOptions,
): Promise<{ signature: string }> {
  const response = await launchEncryptedWalletRequest(
    definition,
    "signAndSendTransaction",
    options,
    {
      transaction: getBase58Decoder().decode(new Uint8Array(transaction)),
      sendOptions,
    },
  );

  if (!response.signature) {
    throw new Error("iOS wallet did not return a transaction signature");
  }

  return { signature: response.signature };
}

async function launchEncryptedWalletRequest(
  definition: IosWalletDefinition,
  method: IosWalletSignMethod,
  options: AdaptSolanaIosWalletOptions,
  payload: Record<string, unknown>,
) {
  const session = getStoredSession(definition.id, options.storage);

  if (!session) {
    throw new Error("Connect the iOS wallet before signing");
  }

  const methodUrl = getIosWalletMethodUrl(definition, method);
  const pending = createPendingRequest(
    definition.id,
    method,
    {
      publicKey: Uint8Array.from(getBase58Encoder().encode(session.dappEncryptionPublicKey)),
      secretKey: Uint8Array.from(getBase58Encoder().encode(session.dappEncryptionSecretKey)),
    },
    options.redirectUrl,
    method === "signAllTransactions" && Array.isArray(payload.transactions)
      ? payload.transactions.length
      : undefined,
  );
  const nonce = getNacl().randomBytes(getNacl().box.nonceLength);
  const encryptedPayload = encryptPayload(
    { ...payload, session: session.session },
    nonce,
    Uint8Array.from(getBase58Encoder().encode(session.sharedSecret)),
  );
  const url = new URL(methodUrl);

  url.searchParams.set("dapp_encryption_public_key", session.dappEncryptionPublicKey);
  url.searchParams.set("nonce", getBase58Decoder().decode(nonce));
  url.searchParams.set("redirect_link", withRequestId(pending.redirectUrl, pending.id));
  url.searchParams.set("payload", encryptedPayload);

  storePendingRequest(pending, options.storage);
  openIosWalletUrl(url.toString());

  return waitForRedirect<NonNullable<ReturnType<typeof handleSolanaIosWalletCallback>>>();
}

function withRequestId(url: string, requestId: string) {
  const redirectUrl = new URL(url);
  redirectUrl.searchParams.set("vue_solana_ios_request_id", requestId);
  return redirectUrl.toString();
}

function getIosWalletMethodUrl(definition: IosWalletDefinition, method: IosWalletSignMethod) {
  const url = definition[`${method}Url`];

  if (!url) {
    throw new Error(`${definition.name} does not support ${method} through iOS deeplinks`);
  }

  return url;
}
