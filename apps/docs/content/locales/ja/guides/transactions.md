---
title: "トランザクション"
description: Vue Solana でトランザクションに署名、送信、確認し、状態を処理します。
ogSection: ガイド
surroundOrder: 10
---

Vue Solana は、トランザクションを送信するためのウォレット対応ヘルパーと、リアクティブなトランザクション状態のためのコンポーザブルを提供します。

このガイドでは Vue Solana の境界を扱います: ウォレット機能のチェック、署名、送信、確認、エラーです。トランザクションメッセージは、`@vue-solana/vue/kit`（Nuxt アプリでは `@vue-solana/nuxt/kit`）から再エクスポートされる Kit ヘルパーと、プログラムクライアントのインストラクションヘルパーで構築してください。`@solana/kit` を自分でインストールする必要はありません。

## Core の送信ヘルパー

すでに Kit クライアント、ウォレット、生のワイヤートランザクションバイトがある場合は、`@vue-solana/core/transaction` の `signAndSendTransaction()` を使用してください。

```ts
import { signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction, {
  skipPreflight: false,
});
```

このヘルパーは RPC の署名文字列を返します。

Android Mobile Wallet Adapter ウォレットの場合、可能であれば `signTransaction` と、アプリ側の `client.rpc.sendTransaction(...).send()` による RPC 送信が優先されます。これによりアプリが送信を所有し、ウォレットハンドオフ後も RPC の署名を確実に返せます。

## トランザクションをシミュレーションする

送信する前に生のワイヤートランザクションをプレビューするには、`@vue-solana/core/transaction` の `simulateTransaction()` を使用してください。このヘルパーは、正規化された `err`、`logs`、`fee`、lamport と token の残高変更、loaded addresses、return data、units consumed を返します。null ではない `err` は、データとして返されたシミュレーションの失敗です。拒否されるのは、無効な入力や RPC／トランスポートの失敗だけです。シミュレーションではトランザクションを送信せず、将来の取り込みを保証するものでもありません。

```ts
import { simulateTransaction } from "@vue-solana/core/transaction";
import { useSimulateTransaction } from "@vue-solana/vue/useSimulateTransaction";

const transaction = await createTransferTransaction({
  rpc: client.rpc,
  from,
  to: recipient,
  lamports: 1_000,
});

const preview = await simulateTransaction(client, transaction, {
  replaceRecentBlockhash: true,
});
console.log(
  preview.err,
  preview.fee,
  preview.logs,
  preview.balanceChanges,
  preview.loadedAddresses,
);

// Inside a Vue component setup:
const { data, status, error, execute } = useSimulateTransaction();
await execute(transaction, { replaceRecentBlockhash: true });
```

`useSimulateTransaction()` は同じ結果を `data` として公開し、`status` の値は `idle`、`simulating`、`simulated`、`error` です。共通のアクション状態パターンに従い、`payer` は必要ありません。Nuxt では、import せずに `useSolanaSimulateTransaction()` を呼び出してください。

## 手数料とコンピュートバジェットのポリシー

Kit のトランザクションメッセージからコンピュートユニット上限と価格を選ぶには、`@vue-solana/core/fee-policy` の `resolveFeePolicy()` を使用します。この関数は、コンピュートバジェットの命令を適用した新しいメッセージと、バジェットを説明するレポートを返します。シミュレーション結果があれば渡してください。ない場合は、クライアントの `rpc.simulateTransaction` を使って Kit のリソース上限を推定できます。

```ts
import { resolveFeePolicy } from "@vue-solana/core/fee-policy";
import { useComputeBudget } from "@vue-solana/vue/useComputeBudget";

const { message: budgetedMessage, budget } = await resolveFeePolicy(
  message,
  {
    mode: "standard",
    computeUnitBufferPercent: 20,
    maxLamports: 6_000n,
  },
  { simulationResult: preview },
);

// Inside a Vue component setup:
const {
  budget: reactiveBudget,
  status,
  error,
  apply,
} = useComputeBudget(
  messageRef,
  { mode: "priority", maxMicroLamportsPerComputeUnit: 50_000n },
  { simulationResult: simulationResultRef },
);
await apply();
```

プリセットモードは `economy`、`standard`、`priority` です。`computeUnitBufferPercent` は観測されたユニット余裕を追加し、`maxMicroLamportsPerComputeUnit` はユニットあたりの価格を上限し、`maxLamports` は優先料金を下げて推定される合計手数料を上限します。これらのローカル上限はこの関数が適用するものであり、ネットワークの保証ではありません。`maxLamports` を超える基本料金は上限で取り除けません。何が適用されたかはレポートの `capped` と `cappedBy` で確認できます。すべての手数料とユニットの値は推定値であり、送信時に約束されるものではありません。

`useComputeBudget()` は `budget`、`message`、`status`、`error`、`loading`、`apply()`、`refresh()`、`reset()` を公開します。リアクティブなソースが変化したりスコープが破棄されたりすると、実行中の処理を置き換えます。Nuxt では、import せずに `useSolanaComputeBudget()` を呼び出してください。どちらの層もメッセージの署名や送信は行いません。

## 送信ポリシー

メッセージを送信する準備ができたときに、手数料ポリシーの適用、blockhash の有効性、アプリが待つべき confirmation レベルをまとめて判断するには、`@vue-solana/core/fee-policy` の `resolveSendPolicy()` を使います。新しいメッセージ、手数料予算（`fee` をスキップした場合は `null`）、lifetime の状態、confirmation の意図、notes を返します。

```ts
import { resolveSendPolicy } from "@vue-solana/core/fee-policy";
import { useSendPolicy } from "@vue-solana/vue/useSendPolicy";

const result = await resolveSendPolicy(
  message,
  { fee: { mode: "priority", maxLamports: 100_000n }, confirmation: "finalized" },
  { simulationResult: preview, currentBlockHeight },
);

// Inside a Vue component setup:
const { budget, lifetime, confirmation, notes, apply } = useSendPolicy(
  messageRef,
  { fee: { mode: "standard" }, confirmation: "confirmed" },
  { simulationResult: simulationResultRef, currentBlockHeight: currentBlockHeightRef },
);
await apply();
```

`lifetime.status` は `fresh`、`stale`、`unknown` のいずれかです。鮮度を判定するには `currentBlockHeight` を渡します。省略した場合は `unknown` になります。`fee: null` を指定すると、手数料調整をスキップしつつ lifetime と confirmation のガイダンスを受け取れます。このヘルパーは署名、送信、再送、confirmation のポーリングを行いません。Kit の executor は送信時に blockhash を置き換えることがあり、`confirmation` は `useTransactionConfirmation()` へのガイダンスであり、送信時の保証ではありません。

`useSendPolicy()` は `message`、`budget`、`lifetime`、`confirmation`、`notes`、`status`、`error`、`loading`、`apply()`、`refresh()`、`reset()` を公開します。リアクティブなソースが変わるか scope が破棄されると進行中の処理を置き換え、SSR では何も実行しません。Nuxt では import なしで `useSolanaSendPolicy()` を呼び出せます。

## トランザクション履歴

解析済みトランザクションを取得せずにアドレスで何が起きたかを一覧するには、`@vue-solana/core/transaction-history` の `getTransactionHistory()` を使います。各項目は署名メタデータで、`signature`、`slot`、任意の `blockTime`、`err`、任意の `memo`、任意の `confirmationStatus` です。null ではない `err` はデータとして返された失敗したトランザクションです。ページが一杯になると `hasMore` が true になり `nextBefore` が公開されるので、それを `before` として渡すと古いトランザクションを読み込めます。

```ts
import { getTransactionHistory } from "@vue-solana/core/transaction-history";
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";

const page = await getTransactionHistory(client, address, { limit: 50 });
const older = page.nextBefore
  ? await getTransactionHistory(client, address, { before: page.nextBefore, limit: 50 })
  : null;

// Inside a Vue component setup:
const { items, hasMore, loadingMore, refresh, loadMore } = useTransactionHistory(address);
await refresh();
if (hasMore.value) await loadMore();
```

`useTransactionHistory()` は ref または getter のアドレスを監視し、古いリクエストを破棄し、スコープ破棄時に進行中のリクエストを中止します。`status` は `idle`、`loading`、`loaded`、`error` です。Nuxt では import せずに `useSolanaTransactionHistory()` を呼び出してください。

## 署名を確認する

送信した署名がコミットメントレベルに到達するまで待つ必要がある場合は、`confirmTransactionSignature()` を使用してください。

```ts
import { confirmTransactionSignature } from "@vue-solana/core/transaction";

const confirmation = await confirmTransactionSignature(client, signature, {
  commitment: "confirmed",
  timeoutMs: 60_000,
});

console.log(confirmation.signature, confirmation.commitment);
```

確認はデフォルトで `confirmed` コミットメントと 60 秒のタイムアウトになります。`client.rpc.getSignatureStatuses([signature]).send()` をポーリングするため、トランザクションはすでに送信済みである必要があります。

WebSocket の subscription を利用できるブラウザクライアントでは、`useTransactionConfirmation({ subscribe: true })` または `@vue-solana/core/transaction-confirmation-live` の `confirmTransactionSignatureLive()` でライブ確認を有効にできます。ポーリングの代わりに `rpcSubscriptions.signatureNotifications()` を購読し、初回の `getSignatureStatuses()` による確認と競わせます。コンポーネントのスコープが破棄されると、実行中の待機は中断されます。

```ts
const confirmation = useTransactionConfirmation({ subscribe: true, commitment: "confirmed" });

await confirmation.confirm(signature);
```

ライブ確認にはクライアントの `rpcSubscriptions.signatureNotifications` が必要です。読み取り専用の SSR クライアントでは `MISSING_CLIENT_CAPABILITY` で即座に失敗し、HTTP ポーリングを使うには `subscribe: false` を設定する案内が表示されます。

## クライアントから送信するトランザクション

`createSolanaClient()` は、公式の `@solana/kit-plugin-rpc` トランザクションスタックをデフォルトで構成します: `solanaRpc()` に続いて `rpcAirdrop()` です。`solanaRpc()` 自体がトランザクションプランナーと、プラン署名・プラン送信のエグゼキューターをインストールします。以前の独自フォールバック送信処理は使用されません。

ウォレットのポップアップなしでクライアントが計画、署名、送信、確認を行う場合は、`useSendTransaction()` または `useSendTransactions()` を使用してください。公式エグゼキューターは新しいブロックハッシュを取得し、リソース制限とプリフライトシミュレーションを処理し、クライアントの署名者で署名し、RPC 経由で送信し、`confirmed` コミットメントまで待機します。コンポーザブルが `status` を `sent` にするのは、この送信と確認の処理が完了した後だけです。単一の結果は `data.context.signature` を公開し、バッチの結果にはプラン結果ツリーが含まれます。

直接 core または Vue のクライアントを `payer` または `payerSecretKey` で構成してください。クライアント送信パスには `payer` が必要です。`payerSecretKey` は base64 でエンコードされた 64 バイトの Ed25519 キーペアで、信頼できる開発フローまたはサーバー側フローでのみ適切です。生のシークレットや `payerSecretKey` を Nuxt の public ランタイム設定に置かず、資金のある署名鍵をエンドユーザーのブラウザに公開しないでください。

ウォレットフローは別です: `useSignAndSendTransaction()` はデフォルトで RPC 送信後に返ることも、`confirm: true` で選択したコミットメントまで待つこともできます。接続済みのユーザーがウォレットでトランザクションを承認する必要がある場合は、その動作を維持してください。

## 実際の devnet 送金を構築する

この例では、devnet 上で小さなシステム送金を作成します。Kit の v0 トランザクションメッセージを構築し、Vue Solana が署名のためにウォレットへ渡すワイヤーバイトにシリアライズします。

トランザクションを作成・シリアライズするブラウザアプリは、トランザクションのコードが実行される前に、Vue パッケージの Buffer ポリフィルを一度初期化する必要があります:

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

```ts
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  compileTransaction,
  createTransactionMessage,
  getTransactionEncoder,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
} from "@vue-solana/vue/kit";

const SYSTEM_PROGRAM_ADDRESS = address("11111111111111111111111111111111");

function createTransferInstruction(from: Address, to: Address, lamports: number) {
  const data = new DataView(new ArrayBuffer(12));
  data.setUint32(0, 2, true); // System program transfer instruction index
  data.setBigUint64(4, BigInt(lamports), true);

  return {
    programAddress: SYSTEM_PROGRAM_ADDRESS,
    accounts: [
      { address: from, role: AccountRole.WRITABLE_SIGNER },
      { address: to, role: AccountRole.WRITABLE },
    ],
    data: new Uint8Array(data.buffer),
  };
}

async function createTransferTransaction(params: {
  rpc: { getLatestBlockhash(): { send(): Promise<{ value: { blockhash: string } }> } };
  from: Address;
  to: string;
  lamports: number;
}) {
  const recipient = address(params.to);
  const { value: latestBlockhash } = await params.rpc.getLatestBlockhash().send();

  const message = setTransactionMessageLifetimeUsingBlockhash(
    latestBlockhash,
    setTransactionMessageFeePayer(
      params.from,
      appendTransactionMessageInstruction(
        createTransferInstruction(params.from, recipient, params.lamports),
        createTransactionMessage({ version: 0 }),
      ),
    ),
  );

  return getTransactionEncoder().encode(compileTransaction(message));
}
```

`createTransferTransaction` は生のワイヤートランザクションバイト（`Uint8Array`）を返します。これは `SolanaWallet.signTransaction` と `useSignAndSendTransaction()` が受け取る形式です。

テスト中は devnet の SOL を使用してください。`1_000` lamports（`0.000001` SOL）のような小さな値から始めてください。チュートリアルやサンプルフローを検証する際に、実際の資金が入ったウォレットを決して使わないでください。

## Vue の署名と送信フロー

Vue コンポーネントでリアクティブな状態、エラー、任意の確認が必要な場合は、`useSignAndSendTransaction()` を使用してください。

```vue
<script setup lang="ts">
import { computed } from "vue";
import { useSignAndSendTransaction } from "@vue-solana/vue/useSignAndSendTransaction";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import { useWallet } from "@vue-solana/vue/useWallet";

const recipient = ref("PASTE_DEVNET_RECIPIENT_ADDRESS");
const lamports = ref(1_000);
const { client } = useSolanaClient();
const { publicKey, connected, canSignTransaction } = useWallet();
const { signature, confirmation, status, error, execute } = useSignAndSendTransaction();

const canSubmit = computed(() => connected.value && canSignTransaction.value);

async function submitTransaction() {
  const from = publicKey.value;
  if (!from) return;

  const transaction = await createTransferTransaction({
    rpc: client.rpc,
    from,
    to: recipient.value,
    lamports: lamports.value,
  });

  await execute(transaction, {
    confirm: true,
    confirmation: { commitment: "confirmed" },
  });
}
</script>

<template>
  <section>
    <button type="button" :disabled="!canSubmit" @click="submitTransaction">
      Send transaction
    </button>
    <p>Status: {{ status }}</p>
    <p v-if="signature">Signature: {{ signature }}</p>
    <p v-if="confirmation">Confirmed at {{ confirmation.commitment }}</p>
    <p v-if="error">Unable to send transaction.</p>
  </section>
</template>
```

`status` は送信と確認を区別します。`signature` が返るということは、トランザクションが RPC に送信されたことを意味します。`confirmation` は、送信済みの署名が要求したコミットメントに到達したことを意味します。送信後に確認がタイムアウトした場合は、署名を表示し続け、再試行する前にそのステータスを確認してください。

### ウォレットリクエストの入力と戻り値

ウォレット署名フローは、Solana トランザクションスキーマに準拠した生の `Uint8Array` ワイヤーバイトをトランザクション入力として受け取ります。`@vue-solana/vue/kit` の Kit ヘルパーで構築する（または base64/base58 の RPC レスポンスからデコードする）形を想定しており、base64 文字列、トランザクションオブジェクト、インストラクションのリストはここでは受け付けません。

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` は署名する生のメッセージバイトを受け取ります。すべてのウォレット送信リクエストは、Kit の `SendTransactionOptions` も受け付けます:

| オプション            | 説明                                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `skipPreflight`       | 送信前のプリフライトシミュレーションをスキップします。                                                                                 |
| `maxRetries`          | RPC ノードのリトライ回数（`bigint`）。                                                                                                 |
| `minContextSlot`      | トランザクション内のブロックハッシュまたはナンスが存在することが知られているスロット。これより前に送信すると拒否されることがあります。 |
| `preflightCommitment` | プリフライトシミュレーションで使用するコミットメント。                                                                                 |

戻り値の形:

- `useSignMessage().execute(bytes)` は `{ signedMessage, signature }` に解決され、どちらも `Uint8Array` です。
- `useSignTransactions().execute(transactions)` は署名済みの `Uint8Array[]` に解決されます（`signedTransactions` としても公開されます）。トランザクションが 1 つの場合は要素 1 つの配列を渡してください。
- `useSignAndSendTransaction().execute(transaction)` は送信された `signature` 文字列に解決されます。`confirm: true` の場合は `confirmation` も埋まります。
- `useSignAndSendTransactions().execute(transactions)` は署名の `string[]` に解決されます（`signatures` としても公開されます）。

ウォレットは署名前にメッセージやトランザクションを変更することがあり（たとえば独自のインストラクションを追加したり、手数料支払者を変更したり）、Wallet Standard はそれを明示的に許可しています。入力とバイト単位で一致すると仮定せず、返された `signedMessage` や署名済みトランザクションバイトを読み直してください。

## 複数署名者によるメッセージ署名

メッセージが複数のソースの署名を必要とする場合（例: 接続中のウォレットに加えてサーバー側の共同署名者やプログラムの追加署名者が必要な場合）は、プランニングと送信の間で `useSignTransactionMessageWithSigners()`（Nuxt では `useSolanaSignTransactionMessageWithSigners()`）を使います。それ自体がトランザクションを送信することはありません。

```ts
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { address, createNoopSigner, getTransactionEncoder } from "@vue-solana/vue/kit";

const { sign } = useSignTransactionMessageWithSigners();
const coSigner = createNoopSigner(address("Vote111111111111111111111111111111111111111"));

// `plannedMessage` comes from usePlanTransaction() or your own message builder.
const partiallySigned = await sign(plannedMessage, [coSigner]);
// coSigner's slot stays null; the bytes can still be handed to the co-signer.
const partialWireBytes = getTransactionEncoder().encode(partiallySigned);
```

署名は 2 つのフェーズで実行されます。まず変更系署名者が実行され（ウォレット以外の変更系署名者が順に実行され、次に接続中のウォレットが `resolveWalletTransactionSigner()` —— Kit の `TransactionModifyingSigner` —— を通じて、自身のアドレスがまだ必要な場合に最後に実行され、ウォレットによる `messageBytes` の書き換えは署名と対のまま保持されます）、その後部分署名者が最終的なメッセージバイトに並列で署名します。必要なアドレスごとに、既にアタッチされた署名者が最優先され、次に `extraSigners`、次に接続中のウォレット、そして `client.payer` / `client.identity` の順です。手数料支払者がない場合は最初のクライアント署名者、ウォレット署名者、プールの署名者が使われます。`createNoopSigner()` はそのスロットを `null` でカバーするため（プレースホルダーでない未署名のスロットは `INVALID_INPUT` で拒否され、署名辞書の余分なキーは取り除かれるためスロットがずれることはありません）、部分署名済みのバイト列を外部の共同署名者へそのまま渡せます。送信専用の署名者は無視されます。切断されている、または `signTransaction()` ができない選択中のウォレットは、未カバーの必要な署名がそれを必要とする場合にのみ参照されます。ウォレットが選択されていない（`wallet` が `null`）場合は `extraSigners` とクライアントの署名者だけで署名できます。

`partialWireBytes` を共同署名サービスへ送り、返されたワイヤーバイトを `getTransactionDecoder()` でデコードし、その署名を `partiallySigned.signatures` にマージして、`assertIsFullySignedTransaction()` で完全性を確認したら、自分の RPC クライアントから明示的に送信します。

```ts
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import {
  assertIsFullySignedTransaction,
  getBase64EncodedWireTransaction,
  getTransactionDecoder,
} from "@vue-solana/vue/kit";

const { client } = useSolanaClient();
const coSignedTx = getTransactionDecoder().decode(coSignedWireBytes);
const fullySignedTransaction = Object.freeze({
  ...partiallySigned,
  signatures: Object.freeze({
    ...partiallySigned.signatures,
    [coSigner.address]: coSignedTx.signatures[coSigner.address],
  }),
});

assertIsFullySignedTransaction(fullySignedTransaction);
const signature = await client.rpc
  .sendTransaction(getBase64EncodedWireTransaction(fullySignedTransaction), { encoding: "base64" })
  .send();
```

新しい `sign()` 呼び出しは前回の `AbortSignal` を中断し、その状態更新を無効化します。`reset()` は進行中の署名を中断し、`signedTransaction`、`status`（`"idle"`）、`error` をリセットします。スコープの破棄は進行中の署名を中断し、`status` や `error` を書き込まずに `signedTransaction` をクリアします。`sign(message, extraSigners, { abortSignal })` で個別の呼び出しをキャンセルできます。キャンセルされた呼び出しは `error` や `"error"` ステータスを書き込まず、ウォレットのプロンプトが後から完了した場合でも常に中止理由（`signal.reason`、デフォルトでは `AbortError` で、`WALLET_FAILURE` にはなりません）で拒否されます。エラーには次のコードを使います。不正な入力、不正な `extraSigners`、手数料支払者もフォールバック署名者もない場合、アカウント切り替え、自身の署名を省略した部分署名者、不正な変更系の結果、ウォレット以外の署名者の予期しない失敗（ユーザー拒否のエラーは引き続き `USER_REJECTED` にマップされます）、無関係なウォレットが選択されているときの未カバーの署名者は `INVALID_INPUT`。ウォレット未選択で署名が未カバーの場合は `NO_WALLET_SELECTED`。未カバーの必要な署名が選択中のウォレットを必要とし、それが未接続または `signTransaction()` を欠く場合は `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`。ウォレットブリッジからは `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` です。

## Explorer リンク

Explorer リンクは、アプリが使用しているクラスタと一致している必要があります。

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

devnet の場合、リンクは `https://explorer.solana.com/tx/SIGNATURE?cluster=devnet` のようになります。`mainnet` と従来の `mainnet-beta` エイリアスは、どちらも意図的にクラスタクエリを省略します。

## 汎用的なトランザクション状態

非同期のトランザクション的な処理が、組み込みの署名・送信ヘルパーに合わない場合は、`useTransaction()` を使用してください。

```ts
import { useTransaction } from "@vue-solana/vue/useTransaction";

const { status, error, execute } = useTransaction(async () => {
  return await submitCustomFlow();
});
```

`useTransaction()` は、カスタムフローのローディング、成功、エラー、タイムアウトの状態を一元管理します。

## Nuxt の自動インポート

Nuxt は次を公開します:

- `useSolanaSignAndSendTransaction()`
- `useSolanaSignTransactionMessageWithSigners()`
- `useSolanaSendTransaction()`
- `useSolanaSendTransactions()`
- `useSolanaTransactionConfirmation()`
- `useSolanaSignatureStatus()`

```vue
<script setup lang="ts">
const { signature, status, error, execute } = useSolanaSignAndSendTransaction();

async function submit(transaction: Uint8Array) {
  await execute(transaction, { confirm: true });
}
</script>
```

トランザクションのメソッドは、クライアント上のユーザー操作から呼び出してください。SSR 中にウォレット署名をトリガーしないでください。Nuxt モジュールのオプションは意図的に `payer` と `payerSecretKey` を省略しています。public ランタイム設定にシークレットを置く代わりに、`clientPlugin: false` とクライアント専用の Vue プラグインで `payer` を構成してください。

別のフローから返された署名を確認する必要がある場合は、`useSolanaTransactionConfirmation({ commitment: "confirmed" })` を使用して `confirm(signature)` を呼び出してください。タイムアウトやリダイレクト後もステータスの確認を続けたい場合は、`useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 })` を使用してください。

## エラー処理

トランザクションヘルパーは、失敗を `SolanaError` に正規化します。失敗したトランザクションのデータがすでにある場合は、[失敗したトランザクションの診断](/ja/guides/errors)で説明可能なオブジェクトにまとめられます。

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "NO_WALLET_SELECTED":
      case "WALLET_NOT_CONNECTED":
        // Ask the user to connect a wallet.
        break;
      case "WALLET_FEATURE_UNSUPPORTED":
        // Hide or disable unsupported transaction actions.
        break;
      case "USER_REJECTED":
        // The user declined the wallet prompt.
        break;
      case "TRANSACTION_TIMEOUT":
        // Check signature status before retrying.
        break;
      case "RPC_FAILURE":
        // RPC send or confirmation failed.
        console.error(error.cause);
        break;
    }
  }
}
```

## 安全チェックリスト

- クライアント送信の署名鍵は、信頼できるサーバー上、または明示的に一時的なデモ署名者に保ってください。資金のあるシークレットを Nuxt の public ランタイム設定経由で公開しないでください。
- ウォレットのプロンプトを開く前に、ユーザーが何に署名しようとしているかを表示してください。
- 明示的なユーザー操作なしにトランザクションへ署名したり送信したりしないでください。
- 秘密鍵を要求したり扱ったりしないでください。
- 署名アクションを表示する前に、ウォレットの機能を確認してください。
- RPC やウォレットのエラーは信頼できないデータとして扱い、安全な UI メッセージにマッピングしてください。
- タイムアウト後は、二重送信を避けるために再試行前に署名のステータスを確認してください。
- 確認が失敗したりタイムアウトしたりしても、送信した署名を UI に保持してください。
- ユーザーが devnet と mainnet のトランザクションを誤解しないよう、正しい Solana Explorer クラスタへのリンクを掲載してください。

## UI レシピ

Vue Solana はコンポーネントライブラリを提供せず、コピーして使える UI パターンをドキュメントにまとめています。まず [wallets ガイド](/ja/guides/wallets) と [transactions ガイド](/ja/guides/transactions) を参照してください。現在のレシピは次のとおりです。

- 接続ボタン: wallets ガイドの connect アクション。ウォレットが選択されるまで、および接続中・接続済みの場合は無効になります。
- ウォレット一覧: wallets ガイドの `useWallets()` による検出結果。
- アカウントチップ: wallets ガイドの `useWallet()` から取得した接続中の `publicKey`。
- トランザクションステータスバッジ: transactions ガイドの `useSignAndSendTransaction()` が返す `status`、`signature`、`confirmation`。
- 読み取り専用のアクティビティ一覧: transactions ガイドの `useTransactionHistory()` が返す `items`、`hasMore`、`loadMore()`。

これらのスニペットを自分のコンポーネントにコピーして調整してください。新しいレシピや既存レシピの拡張を希望する場合は、[UI レシピリクエスト](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml) を開いてください。まず既存の issue を検索してください。同じリクエストが繰り返された場合に、別の UI 計画が必要かどうかを判断します。
