import { getBase58Decoder, getBase58Encoder } from "@solana/kit";
import * as nacl from "tweetnacl";
import { vi } from "vitest";

export const PHANTOM_PENDING_KEY = "vue-solana:ios-wallet:pending:phantom";
export const PHANTOM_SESSION_KEY = "vue-solana:ios-wallet:session:phantom";
export const VALID_IOS_PUBLIC_KEY = "11111111111111111111111111111111";

export function resetIosWalletTestEnvironment() {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "http://localhost:3000/");
}

export function setEncryptedConnectCallbackUrl({
  publicKey,
  session = "session-token",
  storage = localStorage,
}: {
  publicKey: string;
  session?: string;
  storage?: Storage;
}) {
  const pending = JSON.parse(storage.getItem(PHANTOM_PENDING_KEY)!) as {
    dappEncryptionSecretKey: string;
  };
  const walletKeyPair = nacl.box.keyPair();
  const sharedSecret = nacl.box.before(
    walletKeyPair.publicKey,
    Uint8Array.from(getBase58Encoder().encode(pending.dappEncryptionSecretKey)),
  );
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const data = getBase58Decoder().decode(
    nacl.box.after(
      new TextEncoder().encode(
        JSON.stringify({
          public_key: publicKey,
          session,
        }),
      ),
      nonce,
      sharedSecret,
    ),
  );

  history.replaceState(
    null,
    "",
    `/?phantom_encryption_public_key=${getBase58Decoder().decode(walletKeyPair.publicKey)}&nonce=${getBase58Decoder().decode(nonce)}&data=${data}`,
  );
}

export function setEncryptedSignAllTransactionsCallbackUrl({
  requestedTransactionCount,
  transactions,
}: {
  requestedTransactionCount: number;
  transactions: string[];
}) {
  const dappKeyPair = nacl.box.keyPair();
  const walletKeyPair = nacl.box.keyPair();
  const sharedSecret = nacl.box.before(walletKeyPair.publicKey, dappKeyPair.secretKey);

  localStorage.setItem(
    PHANTOM_SESSION_KEY,
    JSON.stringify({
      walletId: "phantom",
      publicKey: "11111111111111111111111111111111",
      session: "session-token",
      dappEncryptionPublicKey: getBase58Decoder().decode(dappKeyPair.publicKey),
      dappEncryptionSecretKey: getBase58Decoder().decode(dappKeyPair.secretKey),
      walletEncryptionPublicKey: getBase58Decoder().decode(walletKeyPair.publicKey),
      sharedSecret: getBase58Decoder().decode(sharedSecret),
    }),
  );
  localStorage.setItem(
    PHANTOM_PENDING_KEY,
    JSON.stringify({
      id: "request-id",
      walletId: "phantom",
      method: "signAllTransactions",
      dappEncryptionPublicKey: getBase58Decoder().decode(dappKeyPair.publicKey),
      dappEncryptionSecretKey: getBase58Decoder().decode(dappKeyPair.secretKey),
      redirectUrl: "https://example.com/callback",
      createdAt: Date.now(),
      requestedTransactionCount,
    }),
  );

  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const data = getBase58Decoder().decode(
    nacl.box.after(new TextEncoder().encode(JSON.stringify({ transactions })), nonce, sharedSecret),
  );

  history.replaceState(null, "", `/?nonce=${getBase58Decoder().decode(nonce)}&data=${data}`);
}

export function mockIosNavigator() {
  mockNavigator({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    platform: "iPhone",
    maxTouchPoints: 5,
  });
}

export function mockNavigator(value: {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  userAgentData?: { platform: string };
}) {
  vi.stubGlobal("navigator", value);
}
export function dispatchStorageEvent(key: string | null, storageArea: Storage = localStorage) {
  // `StorageEvent` construction is not available in every DOM test runtime, and
  // the handler only reads `key` and `storageArea`.
  const event = new Event("storage") as StorageEvent;
  Object.defineProperty(event, "key", { value: key });
  Object.defineProperty(event, "storageArea", { value: storageArea });
  window.dispatchEvent(event);
}
