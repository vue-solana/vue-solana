---
title: "@vue-solana/vue"
description: Solana アプリケーション向けの Vue プラグインとコンポーザブルです。
ogSection: パッケージ
surroundOrder: 17
---

[`@vue-solana/vue`](https://www.npmjs.com/package/@vue-solana/vue) は、Solana の RPC アクセス、残高読み取り、ウォレット状態、トランザクションヘルパー状態のための Vue プラグインとコンポーザブルを提供します。

## インストール

```sh
pnpm add @vue-solana/vue
```

このパッケージは ESM 専用です。Vite アプリはすでに ESM をバンドルしているため変更は不要です。CommonJS の `require("@vue-solana/vue")` は `No "exports" main defined` で失敗するので、import するモジュールを ESM にするか、`.cjs` ビルドを同梱している `@vue-solana/vue@^2` に留めてください。詳しくは [v2 から v3 へのアップグレード](/ja/guides/migration#移行-v2-から-v3) を参照してください。

トランザクションを作成またはシリアライズするブラウザアプリは、`@vue-solana/vue/buffer-polyfill` から Buffer ポリフィルを初期化できます。

## プラグインのセットアップ

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

createApp(App)
  .use(
    createSolanaPlugin({
      cluster: "devnet",
      mobileWallet: {
        appIdentity: {
          name: "My Vue Solana App",
          uri: "https://example.com",
          icon: "favicon.ico",
        },
      },
    }),
  )
  .mount("#app");
```

Android の Mobile Wallet Adapter 登録は、対応している Android Chrome クライアントではデフォルトで有効です。`mobileWallet` オプションを渡して MWA のアプリ識別情報をカスタマイズするか、`mobileWallet: false` を渡して Android モバイルウォレット登録を無効にします。

iOS ブラウザウォレットのリンクは、iOS ブラウザで Phantom、Solflare、Backpack に対してデフォルトで有効です。`iosWallet` オプションを渡してアプリ識別情報、リダイレクト URL、チェーン、クラスタ、ストレージ、`autoHandleCallback` をカスタマイズするか、`iosWallet: false` を渡して iOS ウォレットリンクの検出を無効にします。デフォルトでは、プラグインは bootstrap refresh 中にコールバック URL を確認し、iOS ハンドラーを遅延読み込みして、処理後にコールバックパラメータを消去します。アプリが先に生のパラメータを読む必要がある場合は `iosWallet: { autoHandleCallback: false }` を設定してください。

カスタム RPC エンドポイントを渡すこともできます:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "mainnet",
    endpoint: "https://your-rpc.example.com",
    commitment: "confirmed",
  }),
);
```

対応しているクラスタは `mainnet`（レガシーな別名 `mainnet-beta`）、`devnet`、`testnet`、`localnet` です。Solana メインネットには `mainnet` を使用してください。これは Solana の公式なメインネットクラスタ名です。

### プラグインのオプション

| オプション       | 型                             | デフォルト               | 説明                                                                                                                                                        |
| ---------------- | ------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cluster`        | Solana クラスタ                | `devnet`                 | `endpoint` を省略したときに使用するクラスタです。`mainnet-beta` は `mainnet` のレガシーな別名として受け付けられます。                                       |
| `endpoint`       | `string`                       | クラスタのエンドポイント | HTTP RPC エンドポイントです。                                                                                                                               |
| `wsEndpoint`     | `string`                       | 派生エンドポイント       | WebSocket RPC エンドポイントです。                                                                                                                          |
| `endpoints`      | `string[]`                     | `[]`                     | `endpoint` の後に順番に試す HTTP RPC フォールバックです。フェイルオーバーは HTTP のみです。                                                                 |
| `transport`      | `SolanaRpcTransportConfig`     | 無効                     | HTTP のリトライとフェイルオーバーを有効にする opt-in 設定です。省略すると 1 回だけ試すデフォルト動作になります。                                            |
| `commitment`     | Commitment                     | Kit のデフォルト         | RPC 呼び出しのデフォルトコミットメントです。                                                                                                                |
| `autoConnect`    | `boolean`                      | `false`                  | 以前に選択された検出済みウォレットのみを再接続します。                                                                                                      |
| `payer`          | `TransactionSigner`            | なし                     | クライアント送信トランザクション用の、クライアント側の手数料支払者兼署名者です。                                                                            |
| `payerSecretKey` | `string`                       | なし                     | Base64 の 64 バイト Ed25519 キーペア（先頭が秘密鍵）。アドレスはクライアント作成時に導出され、署名鍵は初回使用時に import されます。                        |
| `wallet`         | `SolanaWallet`                 | 無効                     | カスタムウォレットアダプターです。                                                                                                                          |
| `mobileWallet`   | `MobileWalletOptions \| false` | Android で有効           | Android Mobile Wallet Adapter のオプションです。                                                                                                            |
| `iosWallet`      | `iOSWalletOptions \| false`    | iOS で有効               | iOS ウォレットのユニバーサルリンクオプションです。`autoHandleCallback: false` を設定すると、Vue Solana が消去する前にコールバックパラメータを確認できます。 |

`payer` と `payerSecretKey` は、Vue プラグイン／core のクライアントを直接使う場合にサポートされます。クライアント送信トランザクションには `payer` が必要です。`payerSecretKey` は検証前の公開鍵半分からクライアント作成時にアドレスを導出するため、最初の署名が成功するまで `payer.address` は未確認のものとして扱ってください。また、キーペアが一致しない場合は作成時ではなく最初の署名時に拒否されます。署名では WebCrypto を介して鍵を import しますが、ブラウザはこれをセキュアコンテキスト（`https`、または `localhost` 上の `http`）でのみ公開します。Nuxt の public ランタイム設定に生の秘密鍵や `payerSecretKey` を入れたり、資金のある署名鍵をエンドユーザーのブラウザに配布したりしないでください。

`createSolanaPlugin()` が作成するデフォルトクライアントは、`commitment` が設定されていない場合に公式の `solanaRpc()` + `rpcAirdrop()` の組み合わせを使用します。`solanaRpc()` 自体がプランナー、プラン署名エグゼキューター、プラン送信エグゼキューターをインストールします。`commitment` が設定されている場合は同じスタックを明示的に構築するため、コミットメントが RPC 層まで届きます。以前のカスタムフォールバック送信は使用されません。公式の送信エグゼキューターは、`execute()` が解決して `status` を `sent` に設定する前に、`confirmed` コミットメントを待機します。

### クライアントとプラグインのライフサイクル

`createSolanaPlugin()` は `install()` の間に一度だけ Kit クライアントを構築します。プラグインはモジュールスコープで作成し、インスタンスを再利用してください:

```ts
// solana.ts
import { createSolanaPlugin } from "@vue-solana/vue";

export const solana = createSolanaPlugin({ cluster: "devnet" });
```

`createSolanaPlugin()` を再度呼び出すと新しいクライアントとコンテキストが構築され、既存のウォレット選択と RPC 状態は破棄されます。設定がリアクティブな場合（たとえばクラスタの切り替え）は、レンダリングのたびではなく、値が実際に変わったときだけ新しいプラグイン（およびクライアント）が構築されるように設定側でメモ化してください:

```ts
import { computed, ref } from "vue";

const cluster = ref<SolanaCluster>("devnet");
const plugin = computed(() => createSolanaPlugin({ cluster: cluster.value }));
```

アプリを破棄するときはプラグインを dispose してください。`createSolanaPlugin()` は Wallet Standard の検出購読と遅延ブートストラップを開始します。`dispose()` はその両方を停止するので、アプリより長く生存することはありません:

```ts
export const solana = createSolanaPlugin({ cluster: "devnet" });
const app = createApp(App).use(solana);

app.unmount();
solana.dispose();
```

複数回呼び出しても、`use()` より前に呼び出しても安全です。Nuxt アプリではコードは不要です。モジュールのランタイムプラグインが `vueApp.onUnmount()` に接続します。

Kit クライアントは構築時に `createClient().use(...)` のプラグインを実行します。そのうちのひとつが非同期の場合、クライアント（およびそこから構築されたコンテキスト）はその promise が解決してからでないと有効になりません。実際の RPC やウォレットの処理は、セットアップ中や SSR 中に実行するのではなく、ハイドレーション後のクライアントライフサイクルフックまたはユーザー操作に遅延させてください。

## コンポーザブル

ルートエクスポートも引き続きサポートされています。コンポーザブルについては、新しいコードでは直接サブパスを import することを推奨します。バンドラーが無関係なパッケージエントリのコードを評価せずに済みます:

```ts
import { useRpc } from "@vue-solana/vue/useRpc";
import { useWallet } from "@vue-solana/vue/useWallet";
```

直接使えるパッケージサブパス:

- `@vue-solana/vue/buffer-polyfill`
- `@vue-solana/vue/useAction`
- `@vue-solana/vue/useAirdrop`
- `@vue-solana/vue/useRequest`
- `@vue-solana/vue/useSubscription`
- `@vue-solana/vue/useTrackedData`
- `@vue-solana/vue/useSignIn`
- `@vue-solana/vue/useSelectedWalletAccount`
- `@vue-solana/vue/useSignTransactions`
- `@vue-solana/vue/useSignTransactionMessageWithSigners`
- `@vue-solana/vue/useSignAndSendTransactions`
- `@vue-solana/vue/useClientCapability`
- `@vue-solana/vue/useComputeBudget`
- `@vue-solana/vue/usePayer`
- `@vue-solana/vue/useIdentity`
- `@vue-solana/vue/usePlanTransaction`
- `@vue-solana/vue/usePlanTransactions`
- `@vue-solana/vue/useSendTransaction`
- `@vue-solana/vue/useSendTransactions`
- `@vue-solana/vue/swr`
- `@vue-solana/vue/useSolana`
- `@vue-solana/vue/useSolanaClient`
- `@vue-solana/vue/useSolanaPay`
- `@vue-solana/vue/useSolanaPayConfirmation`
- `@vue-solana/vue/useSolanaQrCode`
- `@vue-solana/vue/useSolanaQrScanner`
- `@vue-solana/vue/useRpc`
- `@vue-solana/vue/useConnection`
- `@vue-solana/vue/useAccountInfo`
- `@vue-solana/vue/useBalance`
- `@vue-solana/vue/useProgramAccount`
- `@vue-solana/vue/useProgramAccounts`
- `@vue-solana/vue/useProgramEvents`
- `@vue-solana/vue/useProgramInstruction`
- `@vue-solana/vue/useWallet`
- `@vue-solana/vue/useWallets`
- `@vue-solana/vue/useTransaction`
- `@vue-solana/vue/useTransactionConfirmation`
- `@vue-solana/vue/useTransactionDiagnostics`
- `@vue-solana/vue/useTransactionHistory`
- `@vue-solana/vue/useSignatureStatus`
- `@vue-solana/vue/useSimulateTransaction`
- `@vue-solana/vue/useSignMessage`
- `@vue-solana/vue/useSignAndSendTransaction`
- `@vue-solana/vue/useTokenBalance`
- `@vue-solana/vue/useTokenAccounts`
- `@vue-solana/vue/useTokenPortfolio`
- `@vue-solana/vue/kit`

Buffer ポリフィルを必要とするブラウザ向けトランザクションコードには `@vue-solana/vue/buffer-polyfill` を使用してください。`installSolanaBufferPolyfill()` を名前付き import で取り込んで呼び出します。`import "@vue-solana/vue/buffer-polyfill"` のような副作用だけの import では何もインストールされません。すべての `@vue-solana/*` パッケージは `"sideEffects": false` とマークされており、このサブパスは関数だけをエクスポートしているためです。Kit API には `@vue-solana/vue/kit` を使用してください。`@solana/kit` 全体を再エクスポートするので、そのパッケージを自分でインストールする必要はありません。低レベルの core 用途では、`@vue-solana/core/*` を直接 import することも引き続きサポートされています。

- `useSolana()`: 注入された Solana コンテキスト全体を返します。
- `useSolanaClient()`: コンテキストから Kit の `{ client, rpc }` を返します。新しいコードに推奨されます。
- `useRpc()`: クラスタ、エンドポイント、エンドポイント一覧、接続状態、最新のブロックハッシュ、注入された Kit の `client`、`checkConnection()` を返します。
- `useConnection()`: 注入された Kit クライアントを返します（`useSolanaClient()` の利用を推奨するため非推奨です）。
- `useAccountInfo(address, options?)`: 正規化されたアカウントデータ（executable、lamports、owner、space、データバイト）を読み込み、`subscribe: true` でライブ更新も利用できます。
- `useProgramAccounts(programId, options?)`: プログラム ID が所有するアカウントを、任意のフィルターとデータスライス付きで読み込みます。
- `useWallet()`: アクティブなウォレットの ref、算出された接続状態、ウォレットのアクションを返します。遅延したサイレント復元のための `retryAutoConnect()` も含みます。
- `useWalletAccountMessageSigner(account)`: ウォレットアカウント用の Kit `MessageModifyingSigner` を返します。
- `useWalletAccountTransactionSigner(account, chain)`: ウォレットアカウント用の Kit `TransactionModifyingSigner` を返します。
- `useWalletAccountTransactionSendingSigner(account, chain)`: ウォレット経由で署名と送信を行う Kit `TransactionSendingSigner` を返します。
- `useWallets()`: 検出されたブラウザ拡張ウォレット、Android Mobile Wallet Adapter ウォレット、対応している iOS ブラウザウォレットのエントリ、ウォレット選択アクションを返します。
- `useBalance(address, commitment?)`: アドレス文字列の lamport 残高を読み込みます。
- `useAirdrop()`: テストネットワークとローカルバリデータのアカウントに SOL をエアドロップします。
- `useTokenAccounts(owner, options?)`: owner のすべての SPL トークンアカウントを読み込みます。デフォルトでは Token プログラムと Token-2022 プログラムの両方を問い合わせます。
- `useTokenBalance(mint, owner)`: 関連付けられたトークンアカウント経由で、mint/owner ペアの SPL トークン残高と decimals を読み込みます。
- `useTokenPortfolio(owner, options?)`: オーナーのクラシック SPL アカウントを読み取り専用のリアクティブなポートフォリオとして読み込み、mint ごとの合計とオプションのスロットによる無効化を提供します。`includeToken2022` は動的インポートでオプトインの Token-2022 ヘルパーに切り替えます。オプションは ref と getter を受け取り、更新の失敗やオーナー変更時は `items`、`byMint`、`totals` をクリアします。`slotStatus` / `slotError` は任意のサブスクリプションの状態を示します。
- `useTransaction(handler, options?)`: 任意のタイムアウト設定を備えた、汎用的な非同期トランザクション状態ヘルパーです。
- `useTransactionConfirmation(options?)`: 送信済みの署名を、リアクティブな状態とタイムアウト／エラー状態で確認します。
- `useTransactionDiagnostics(source, options?)`: リアクティブな履歴、シミュレーション、エラー、手数料予算の入力を RPC 呼び出しなしで純粋な診断レポートにまとめます。
- `useSignatureStatus(signature, options?)`: 署名ステータスの更新を読み取り、ポーリングし、または購読します。
- `useSignMessage()`: 設定済みのウォレットが対応している場合に、任意の認証メッセージへ署名します。
- `useSignAndSendTransaction()`: 設定済みのウォレットを介してトランザクションに署名して送信します。確認待機は任意です。
- `useAction(handler)`: 再ディスパッチ時の中断を備えた、汎用的な非同期アクション状態マシンです。データ系コンポーザブルの土台です。
- `useRequest(source, options?)`: ソースが変わると再実行される単発の非同期リクエストで、stale-while-revalidate を備えています。
- `useSubscription(source, options?)`: RPC 購読やその他のリアクティブなストリームソースからのライブデータです。
- `useTrackedData(source, options?)`: 単発のフェッチで初期化し、スロットで重複排除する RPC 購読です。
- `useSignIn()`: ウォレットの Sign In With Solana（SIWS）機能をトリガーします。
- `useSolanaPay()`: Solana Pay の送金リクエスト URL を構築・解析し、reference ごとに確認状態を追跡します。
- `useSolanaPayConfirmation()`: Solana Pay の reference に対する支払い状態をポーリングします。
- `useSolanaQrCode()`: Solana Pay の URL を SVG の QR コードとして描画します。
- `useSolanaQrScanner(options?)`: カメラと `BarcodeDetector` を使って Solana Pay の QR コードをスキャンします。各フレームはまず `BarcodeDetector` に渡され、次に任意のカスタム `decoder`、最後に必要時に読み込まれる `jsqr` デコーダーに渡されます。`useBuiltInDecoder: false` を指定すると `jsqr` のダウンロードを回避できます。`SolanaQrDecoder` は同期・非同期のデコーダーシグネチャを表し、例外を投げる、reject する、または 2 秒以上かかるデコーダーは読み取り失敗として扱われます。
- `useSelectedWalletAccount()`: アプリ全体で選択中のウォレットアカウントを `SelectedWalletAccountProvider`（または `provideSelectedWalletAccount()`）から読み取ります。
- `useSignTransactions()`: 複数のシリアライズ済みトランザクションを 1 回のウォレットリクエストで署名します。
- `useSignAndSendTransactions()`: 複数のトランザクションを 1 回のウォレットリクエストで署名して送信します。
- `useSignTransactionMessageWithSigners()`: `extraSigners`、接続中のウォレット、`client.payer` / `client.identity` で Kit のトランザクションメッセージに署名します。署名のみを行い、送信は行いません。
- `useClientCapability(capability)`: Kit クライアントにケイパビリティがインストールされていることを検証し、なければ明確なエラーで即座に失敗します。
- `usePayer()` / `useIdentity()`: Kit クライアントから手数料支払者／操作主体の署名者をリアクティブに追跡します。
- `usePlanTransaction()` / `usePlanTransactions()`: 命令の入力からトランザクションメッセージをプランニングします（送信はしません）。
- `useSendTransaction()` / `useSendTransactions()`: `createSolanaClient()` がインストールした公式の Kit プランナーと RPC プラン送信エグゼキューターを使用します。ウォレットのポップアップなしで、プランニング、署名、送信を行い、`confirmed` コミットメントを待機します。`payer` を設定してください。

## 関連ガイド

- [RPC とクラスタ](/ja/guides/rpc-and-clusters): 接続状態を読み取り、エンドポイントを設定します。
- [ウォレット](/ja/guides/wallets): ウォレットを検出、選択、接続、切断し、ケイパビリティを確認します。
- [アカウント読み取り](/ja/guides/account-reads): 残高、アカウント情報、プログラムアカウント、署名ステータスを読み取ります。
- [トランザクション](/ja/guides/transactions): 署名、送信、確認、トランザクション進捗の表示を行います。
- [メッセージ署名](/ja/guides/message-signing): オフチェーンの認証や所有権チャレンジに署名します。
- [Solana Pay](/ja/guides/solana-pay): `useSolanaPay()` で支払いリクエストを構築し、QR コードを描画またはスキャンします。
- [E2E テスト](/ja/guides/e2e-testing): Playwright テストで RPC、RPC 購読、ウォレットをモックします。
- [エラー](/ja/guides/errors): コンポーザブルの `error` ref を安全な UI メッセージに変換します。

## RPC の状態を読み取る

```vue
<script setup lang="ts">
import { computed } from "vue";
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, status, error, latestBlockhash, checkConnection } = useRpc();

const rpcErrorMessage = computed(() => {
  if (!error.value) return null;
  return error.value.code === "RPC_FAILURE"
    ? "Unable to reach the configured Solana RPC endpoint."
    : "Unable to check the Solana connection.";
});
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Status: {{ status }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <p v-if="rpcErrorMessage">{{ rpcErrorMessage }}</p>
    <button type="button" @click="checkConnection">Check RPC</button>
  </section>
</template>
```

## Kit クライアントを使う

```vue
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { client, rpc } = useSolanaClient();
const slot = ref<bigint>();

async function checkSlot() {
  slot.value = await rpc.getSlot().send();
}

onMounted(checkSlot);
</script>

<template>
  <section>
    <p>Slot: {{ slot }}</p>
    <button type="button" @click="checkSlot">Check Slot</button>
  </section>
</template>
```

`useSolanaClient()` は `useSolana()` と同じコンテキストを返しますが、Kit の読み取り向けに整形されています。`client` は `@solana/kit` のクライアント全体で、`rpc` はその読み取り API です。RPC の結果は `bigint` で、アカウントデータは `Uint8Array` です。詳しくは [Kit 移行](/ja/guides/migration) を参照してください。

パッケージルートは `SolanaClient` 型と `UseSolanaClientReturn`、`UseSolanaWalletReturn`、`UseSignAndSendTransactionReturn` エイリアスもエクスポートします。`@vue-solana/core` をインポートしたり `ReturnType<typeof useSolanaClient>` を書いたりせずに、クライアントハンドルやコンポーザブルの戻り値に名前を付けるために使えます。Nuxt アプリでは同じ型を `@vue-solana/nuxt` からインポートできます。

## 残高を読み取る

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);

const balanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load the balance from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="balanceErrorMessage">{{ balanceErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

## トークンアカウントを読み取る

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useTokenAccounts } from "@vue-solana/vue/useTokenAccounts";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { tokenAccounts, loading, error, refresh } = useTokenAccounts(owner);

const tokenErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load token accounts from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Token accounts: {{ tokenAccounts.length }}</p>
    <ul>
      <li v-for="(account, i) in tokenAccounts" :key="i">
        {{ account.mint }} — {{ account.amount }}
      </li>
    </ul>
    <p v-if="loading">Loading...</p>
    <p v-if="tokenErrorMessage">{{ tokenErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useTokenAccounts()` は、owner が null の場合は RPC を呼び出さずに状態をクリアします。オプションで `programId` を渡すと、結果を単一のトークンプログラムに限定できます。

## トークン残高を読み取る

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useTokenBalance } from "@vue-solana/vue/useTokenBalance";

const mint = ref("PASTE_A_MINT_ADDRESS");
const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, decimals, loading, error, refresh } = useTokenBalance(mint, owner);

const tokenBalanceErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter valid mint and owner addresses.";
    case "RPC_FAILURE":
      return "Unable to load token balance from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p v-if="balance !== null">Balance: {{ balance }} ({{ decimals }} decimals)</p>
    <p v-else>No token account found.</p>
    <p v-if="loading">Loading...</p>
    <p v-if="tokenBalanceErrorMessage">{{ tokenBalanceErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useTokenBalance()` は、関連付けられたトークンアカウントが存在しない場合に、残高と decimals として `null` を返し、それをエラーとして扱いません。`balance` と `decimals` は 1 回の読み取りから導出される読み取り専用の computed ref です。読み取るだけにして、代入しないでください。

## 読み取りコンポーザブルのセマンティクス

`useBalance()`、`useAccountInfo()`、`useProgramAccounts()`、`useTokenAccounts()`、`useTokenBalance()` は 1 つの状態マシンを共有しています。そのルールのうち 2 つは、v2 から来た人が戸惑うものです:

- **`refresh()` は失敗時に reject します**（解決しません）。また、入力が空の場合は `null` で解決します。`try`/`catch` なしで `await refresh()` すると例外が投げられます。`@click` に直接接続するのは問題ありません（Vue が reject を握りつぶします）が、手書きの呼び出し側は処理する必要があります。`useRequest()` は例外で、試行結果で解決します。
- **読み取りが失敗すると、データは空の値に戻ります。** 最後に成功した残高が新しい `error` と並んで残ることはありません。エラーと並んだ古い値は、実際には現在のデータではないのにそう見えるためです。何を描画するかは `error` で分岐して選んでください。

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="balanceErrorMessage" />
  <p v-else-if="loading">Loading…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

解析できないアドレスは `error` に `INVALID_ADDRESS` を報告し、RPC には到達しません。詳しくは [アカウント読み取り](/ja/guides/account-reads#更新とエラーのセマンティクス) を参照してください。

`subscribe: true` を指定すると、`useAccountInfo()` は `accountNotifications` でアカウントをライブ更新しつつ（RPC サブスクリプション/`wsEndpoint` が必要）、同じ refresh/error のセマンティクスを維持します。

## エラーハンドリング

コンポーザブルの `error` ref は、`@vue-solana/core/errors` の `SolanaError | null` を使用します。ユーザー向け UI には `error.value.code` で分岐し、ウォレット、RPC、アドレス解析、タイムアウト、ストレージの元の失敗をデバッグするために `error.value.cause` を保持してください。

```ts
const message = computed(() => {
  switch (error.value?.code) {
    case "NO_WALLET_SELECTED":
      return "Choose a wallet first.";
    case "USER_REJECTED":
      return "The wallet request was rejected.";
    case "TRANSACTION_TIMEOUT":
      return "The transaction is taking longer than expected.";
    case "RPC_FAILURE":
      return "The Solana RPC request failed.";
    default:
      return null;
  }
});

watchEffect(() => {
  if (error.value?.cause) {
    console.debug("Original Solana error", error.value.cause);
  }
});
```

`useSolana()` と `useRpc()` の背後にある注入コンテキストの `error` ref は、ウォレットの起動処理と共有されています。モバイルウォレットの登録、永続化されたウォレットの自動接続、iOS のコールバック処理が、そこに `WALLET_FAILURE`（ウォレットが拒否を報告した場合は `USER_REJECTED`）を書き込みます。次の `checkConnection()` または成功した `connect()` がそれをクリアします。これらのウォレット経路は、開発時のみ `[Vue Solana]` プレフィックス付きで `console.error` にログを出力します。

## アカウント情報を読み取る

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useAccountInfo } from "@vue-solana/vue/useAccountInfo";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
});

const accountInfoErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load account data from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ accountInfo?.lamports ?? "Unknown" }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="accountInfoErrorMessage">{{ accountInfoErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useAccountInfo()` は、アドレスが null の場合は RPC を呼び出さずに状態をクリアします。不正なアドレス文字列は古い `accountInfo` をクリアし、`error` を設定し、`getAccountInfo()` を呼び出しません。

`subscribe: true` を渡すと、`getAccountInfo()` で初期データを読み込み、`accountNotifications` で `accountInfo` を最新状態に保ちます。`subscribe` の既定値は `false`（単発読み取りで SSR 対応）です。ライブモードには RPC サブスクリプション（`wsEndpoint`）を持つクライアントが必要で、コンポーネントのスコープ破棄時に自動的に停止します。`stopWatching()` API はありません。

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## プログラムアカウントを読み取る

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useProgramAccounts } from "@vue-solana/vue/useProgramAccounts";

const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");
const { accounts, loading, error, refresh } = useProgramAccounts(programId, {
  commitment: "confirmed",
  filters: [{ dataSize: 165 }],
  dataSlice: { offset: 0, length: 32 },
});

const programAccountsErrorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana program id.";
    case "RPC_FAILURE":
      return "Unable to load program accounts from RPC.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Accounts: {{ accounts.length }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="programAccountsErrorMessage">{{ programAccountsErrorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

`useProgramAccounts()` は、プログラム ID が null の場合は RPC を呼び出さずに状態をクリアします。不正なプログラム ID 文字列は古い `accounts` をクリアし、`error` を設定し、`getProgramAccounts()` を呼び出しません。

> 警告: `useProgramAccounts()` は高コストになる可能性があります。更新のたびに、プログラムが所有する大量のアカウントを走査したり、多くの RPC クレジットを消費したり、プロバイダーのレート制限に達したり、タイムアウトしたりすることがあります。トラフィックの多い UI 経路から広範な走査を実行しないでください。本番の読み取りには、絞り込んだフィルター、`dataSlice`、キャッシュ、インデックス作成、ページネーション戦略、または専用の RPC インフラストラクチャを使用してください。

## ウォレットの状態

```vue
<script setup lang="ts">
import { useWallet } from "@vue-solana/vue/useWallet";
import { useWallets } from "@vue-solana/vue/useWallets";

const { wallets, selectedWallet, refreshWallets, selectWallet } = useWallets();
const { publicKey, connected, connecting, connect, disconnect } = useWallet();
</script>

<template>
  <section>
    <button type="button" @click="refreshWallets">Refresh Wallets</button>

    <button
      v-for="wallet in wallets"
      :key="wallet.name"
      type="button"
      @click="selectWallet(wallet)"
    >
      {{ wallet.name }}
    </button>

    <p>Selected: {{ selectedWallet?.name ?? "None" }}</p>
    <p>Connected: {{ connected }}</p>
    <p>Public key: {{ publicKey }}</p>
    <p v-if="connecting">Connecting...</p>
    <button type="button" :disabled="!selectedWallet || connected || connecting" @click="connect">
      Connect
    </button>
    <button type="button" :disabled="!connected" @click="disconnect">Disconnect</button>
  </section>
</template>
```

ブラウザ拡張ウォレットは Solana Wallet Standard を通じて検出されます。Android の Mobile Wallet Adapter ウォレットは `@solana-mobile/wallet-standard-mobile` を通じて登録され、対応している Android Chrome クライアントでは同じ `useWallets()` リストに公開されます。iOS の Phantom、Solflare、Backpack のエントリは、iOS ブラウザでウォレット固有のユニバーサルリンクを通じて公開されます。`refreshWallets()` は検出済みウォレットリストを更新するだけで、`selectWallet()` はアクティブなウォレットを設定するだけです。ページを再読み込みした後に拡張機能が以前認可されたアカウントを公開していても、`connect()` が成功するまで `connected` は false のままです。`connect()` が成功すると、`standard:disconnect` 機能を通じて他の検出済みウォレットもすべて切断されるため、アプリで認可されたままになるウォレットは 1 つだけです。

デスクトップネイティブアプリのウォレットアダプターはまだ実装されていません。デスクトップネイティブ対応には、ウォレット固有のプロトコルリンクか、将来のネイティブ Wallet Standard 登録が必要です。

プラグインのコンテキストが利用できない場合、コンポーザブルは SSR セーフな不活性状態を返します。実際の RPC とウォレットの操作には、プラグインが提供するクライアントコンテキストが引き続き必要です。

## メッセージ署名

```ts
import { useSignMessage } from "@vue-solana/vue/useSignMessage";
import { useWallet } from "@vue-solana/vue/useWallet";

const { connected, canSignMessage } = useWallet();
const { signature, status, error, execute } = useSignMessage();

if (connected.value && canSignMessage.value) {
  await execute(new TextEncoder().encode("Sign in to example.com"));
}
```

メッセージ署名は、ウォレットの所有権や認証チャレンジのためのものです。トランザクション署名ではなく、オンチェーンの状態変更を承認するものでもありません。メッセージ署名を公開していないウォレットでは `canSignMessage` が false になり、`execute()` はウォレット未対応のエラーで reject します。

## Sign In With Solana

```ts
import { useSignIn } from "@vue-solana/vue/useSignIn";

const { signInResult, status, loading, error, signIn } = useSignIn();

async function handleSignIn() {
  const { account, signedMessage, signature } = await signIn({
    statement: "Sign in to My App",
    // Generate the nonce server-side and verify it on the server.
    nonce: await fetchNonceFromBackend(),
  });

  // Send { account.address, signature, signedMessage } to your backend for
  // verification before creating a session.
}
```

ウォレットは SIWS 機能をサポートしている必要があります（サポートしていない場合 `canSignIn` は false になり、`signIn()` は `WALLET_FEATURE_UNSUPPORTED` エラーで reject します）。サインインにはウォレットの現在選択中のアカウントが使われます。ウォレットが接続されていない場合、`signIn()` は `WALLET_NOT_CONNECTED` エラーで reject します。先に接続してください。コンポーザブルが代わりに接続することはありません。

### サーバー側で署名を検証する

ウォレットは `signedMessage` に対する署名を返します。これはユーザーが同意した SIWS メッセージです。検証せずに結果を信頼すると、悪意あるクライアントが身元を偽造できてしまうため、セッションを発行する前にサーバー側で検証してください:

1. **メッセージを確認する**: `signedMessage` をデコードし、ドメインがあなたのオリジンと一致すること、`uri` があなたのものであること、`nonce` がこのセッション用にサーバーが発行したものと一致すること、statement と resources が期待どおりであることを確認します。
2. **署名を検証する**: 署名は SIWS メッセージのバイト列に対する Ed25519 署名です。サインイン結果のアカウントの `publicKey` に対して、`tweetnacl`（`nacl.sign.detached.verify(signedMessage, signature, account.publicKey)`）または任意の Ed25519 ライブラリで検証します。
3. **セッションを紐付ける**: メッセージの確認と署名の検証が済んでから初めて、`account.address` をキーにしてセッションを作成してください。

サーバーは、発行した nonce から期待されるメッセージを再導出する（または受信したメッセージのすべてのフィールドを検証する）ことで、期限切れやリプレイされた nonce を拒否する必要があります。

`signMessage()` と `signIn()` のどちらも解決する前に、アダプターは Ed25519（WebCrypto）が利用可能な場合、返された署名をアカウントの `publicKey` に対して照合し、一致しない場合は `INVALID_SIGNATURE` で reject します。これは誤動作するウォレットに対するベストエフォートのクライアント側ガードであり、Ed25519 が利用できない場合はスキップされるため、実際にユーザーを認証するのは上記のサーバー側チェックです。

## データ取得コンポーザブル

`useRequest`、`useSubscription`、`useTrackedData` は SWR スタイルのデータ層で、Kit のリアクティブストアのプリミティブ上に構築されています:

```ts
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import { useTrackedData } from "@vue-solana/vue/useTrackedData";
import { address } from "@vue-solana/vue/kit";

const { rpc, rpcSubscriptions } = useSolanaClient().client;
const someAddress = address("...");

const { data, status, refresh } = useTrackedData({
  rpcRequest: rpc.getBalance(someAddress),
  rpcValueMapper: (lamports) => lamports,
  rpcSubscriptionRequest: rpcSubscriptions.accountNotifications(someAddress),
  rpcSubscriptionValueMapper: ({ lamports }) => lamports,
});

// data.value is a SolanaRpcResponse envelope: data.value.value and
// data.value.context.slot.
```

- `useRequest` は ref/computed のソースが同一性を変えると再実行されます。`null` を渡すと無効になります（status は `disabled`）。
- `useSubscription` は再接続中も古い値を保持し、`reconnect()` がストリームを開き直します。
- `useTrackedData` はフェッチと購読をスロットで重複排除するため、順序が入れ替わって到着しても値が後退しません。

`rpcValueMapper` と `rpcSubscriptionValueMapper` のコールバックは**アンラップされた**レスポンス値（残高なら `value.lamports`）を受け取りますが、返される `data` ref は `SolanaRpcResponse` エンベロープ全体を保持するので、`data.value?.context.slot` を読むことができます。

### `useRequest` による単発リクエスト

`useRequest` は汎用の SWR リクエストです。リクエスト関数、Kit のリクエストオブジェクト（`send()` を持つもの）、またはそのいずれかの `ref`/`computed`、あるいは無効化するための `null` を受け取ります:

```ts
import { computed } from "vue";
import { useRequest } from "@vue-solana/vue/useRequest";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpc } = useSolanaClient();
const someAddress = ref("...");

const { data, error, status, refresh } = useRequest(
  computed(() => (someAddress.value ? rpc.getBalance(someAddress.value) : null)),
  {
    // Optional per-attempt cancellation composed with the internal signal.
    getAbortSignal: () => AbortSignal.timeout(5_000),
  },
);

// data.value is the raw response value; status is
// "fetching" | "success" | "error" | "disabled".
```

再検証が実行されている間も、直前の `data` と `error` は保持されるため、UI は描画を続けられます。`refresh()` は手動で再実行し、試行結果で解決します。

### `useSubscription` によるストリーム

`useSubscription` は任意の Kit リアクティブストリームソース（`reactiveStore()` でダックタイピング）を消費し、アンマウント時に接続を破棄し、stale-while-revalidate を伴う手動の再接続をサポートします:

```ts
import { useSubscription } from "@vue-solana/vue/useSubscription";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";

const { rpcSubscriptions } = useSolanaClient().client;

const { data, error, status, reconnect } = useSubscription(
  computed(() => (someAddress.value ? rpcSubscriptions.slotNotifications() : null)),
  { onError: (cause) => console.error(cause) },
);

// Status is "loading" | "loaded" | "error" | "disabled".
// reconnect() re-opens the stream while data keeps the last known value.
```

エラー時も最後に判明している `data` は保持されます。ソースが `null` の場合は購読が無効になり、状態がクリアされます。

### マウントをまたぐキャッシュキー

```ts
import {
  useRequestSwr,
  useSubscriptionSwr,
  useTrackedDataSwr,
  clearSwrCache,
} from "@vue-solana/vue/swr";

const balance = useRequestSwr(`balance:${someAddress}`, rpc.getBalance(someAddress));
```

同じキーでマウントされたコンポーネントは、自身のリクエストで再検証しつつ、最後に判明している値から初期化されます。`useAction` 用のアダプターはありません。アクションは変更であり、キャッシュ可能な読み取りではないためです。データ層のミューテーション API（または `useAction` 自体）を使用してください。

キャッシュの動作の詳細:

- キーはアダプターごとに名前空間化される（`request:`、`subscription:`、`tracked:`）ため、同じキーをアダプター間で安全に使えます。
- ソースが `null`/`undefined` の場合はコンポーザブルが無効になり、そのキーのキャッシュエントリが**クリア**されます。コンポーネントがソースを無効にした状態でマウントされた場合も同様です。
- `useTrackedDataSwr` は `SolanaRpcResponse` エンベロープ全体をキャッシュするため、再マウントしたコンポーネントは値とそのスロットコンテキストの両方を復元できます。
- キャッシュはモジュールレベルの `Map` です。サーバー上では、リクエストをまたぐ漏えいを避けるため、リクエストごとにキーを名前空間化するか、リクエスト間に `clearSwrCache()` を呼び出してください。
- `deleteSwrKey(key)` はアダプターのプレフィックスを含む**完全な**キャッシュキーで 1 件だけ削除します（`deleteSwrKey("request:balance")` であり `"balance"` ではありません）。古い値を 1 つだけ消したいときに使い、`clearSwrCache()` は引き続きすべてを空にします。
- キャッシュは最大 1024 エントリを保持し、最も古い書き込みから削除します。既存キーの再書き込み（再マウントや再検証された結果）はその位置を最新にするため、使われ続けているキーは残り、使われていないキーが削除されます。

5 つのコンポーザブルすべて（SWR の再マウント挙動を含む）を devnet に対して実行できるデモについては、[Vue Vite のサンプル](/ja/examples/vue-vite) の Live Data Panels を参照してください。

## トランザクションの状態

```ts
import { useSignAndSendTransaction } from "@vue-solana/vue/useSignAndSendTransaction";

const { signature, confirmation, status, loading, error, execute } = useSignAndSendTransaction();

await execute(transaction, {
  confirm: true,
  confirmation: { commitment: "confirmed" },
  skipPreflight: false,
});
```

現在のウォレットは接続済みで、`signAndSendTransaction` または `signTransaction` をサポートしている必要があります。Android Mobile Wallet Adapter ウォレットは、利用可能な場合に `signTransaction` とアプリ側の RPC 送信を優先します。これにより、ウォレットの送信は成功したのにブラウザページがウォレットアダプターの返す署名を受け取れない、モバイルのハンドオフのエッジケースを回避できます。

`confirm: true` がない場合、`execute()` は送信後に戻り、`status` を `sent` に設定します。確認が有効な場合、status は `sending`、`confirming` と進み、その後要求したコミットメントに合わせて `processed`、`confirmed`、`finalized` のいずれかになります。確認がタイムアウトまたは失敗した場合でも、送信済みの `signature` は利用可能なままなので、アプリはエクスプローラーへのリンクを表示できます。

`useSignAndSendTransaction()` は、ウォレットアダプターが結果を返さない場合に `loading` をクリアします。このような古い状態では `error` が設定され、チェーンの状態は不明な可能性があるため、再試行する前に接続中のウォレットまたはエクスプローラーを確認してください。

### ウォレットリクエストの入力と戻り値

ウォレット署名フローは、Solana のトランザクションスキーマに準拠した生の `Uint8Array` のワイヤバイト列をトランザクション入力として受け取ります。`@vue-solana/vue/kit` の Kit ヘルパーで構築する（または base64/base58 の RPC レスポンスからデコードする）してください。ここでは base64 文字列、トランザクションオブジェクト、命令リストは受け付けられません。

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` は署名対象の生のメッセージバイト列を受け取ります。すべてのウォレット送信リクエストは Kit の `SendTransactionOptions` も受け付けます:

| オプション            | 説明                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `skipPreflight`       | 送信前のプリフライトシミュレーションをスキップします。                                                                |
| `maxRetries`          | RPC ノードの再試行回数（`bigint`）です。                                                                              |
| `minContextSlot`      | トランザクション内のブロックハッシュや nonce が存在することが判明しているスロット。これより前の送信は拒否され得ます。 |
| `preflightCommitment` | プリフライトシミュレーションに使用するコミットメントです。                                                            |

戻り値の形:

- `useSignMessage().execute(bytes)` は `{ signedMessage, signature }`（いずれも `Uint8Array`）で解決します。
- `useSignTransactions().execute(transactions)` は署名済みの `Uint8Array[]`（`signedTransactions` としても公開）で解決します。1 つのトランザクションには要素 1 つの配列を渡してください。
- `useSignAndSendTransaction().execute(transaction)` は送信済みの `signature` 文字列で解決します。`confirm: true` の場合は `confirmation` も埋まります。
- `useSignAndSendTransactions().execute(transactions)` は署名の `string[]`（`signatures` としても公開）で解決します。

ウォレットは署名前にメッセージやトランザクションを変更することがあります。たとえば独自の命令を追加したり、手数料支払者を変更したりする場合で、Wallet Standard はこれを明示的に許可しています。入力とバイト単位で一致すると仮定せず、返された `signedMessage` や署名済みトランザクションのバイト列を読み直してください。

### クライアント送信トランザクション

`useSendTransaction()` と `useSendTransactions()` は、接続中のウォレットではなくクライアントのトランザクション送信ケイパビリティを使用します。`createSolanaClient()` と `createSolanaPlugin()` はデフォルトで公式の `solanaRpc()` スタックをインストールし、`solanaRpc()` 自体がプランナーとプラン署名・プラン送信エグゼキューターをインストールするため、これらのコンポーザブルにはカスタムフォールバックや 2 つ目の手動プラグインインストールは不要です。

エグゼキューターは、新しいブロックハッシュを読み取り、リソース制限を見積もるか尊重し、設定がなければプリフライトシミュレーションを実行し、クライアントの署名者で署名し、RPC 経由で送信し、`confirmed` コミットメントを待機します。`status` は、この送信と確認の処理が完了してから `sending` から `sent` に変わります。単一の結果は `data.context.signature` を公開し、バッチの結果はプラン結果のツリーを含みます。ウォレットのポップアップは表示されないため、クライアントが適切な署名者を保持している場合にのみこの経路を使用してください。

Vue/core のクライアントでは `payer` または `payerSecretKey` で `payer` を直接設定します。payer のないクライアントはプランニングも送信もできません。本番で資金のある鍵は、サーバーまたはリレイヤーが所有すべきです。Nuxt の public ランタイム設定に生の秘密鍵や `payerSecretKey` を入れず、資金のあるキーペアをエンドユーザーのブラウザに配布しないでください。

ウォレット系コンポーザブルは引き続き別物です。`useSignAndSendTransaction()` は RPC 送信後に戻ることも、`confirm: true` が渡された場合は選択したコミットメントを待機することもできます。クライアント送信トランザクションは常に、公式エグゼキューターの `confirmed` での送信と確認の挙動を使用します。

## トランザクションをシミュレーションする

`useSimulateTransaction()` は、送信せずに `payer` も要求せずに、生のワイヤートランザクションバイトをプレビューします。core の `simulateTransaction()` ヘルパーを呼び出し、正規化された `err`、ログ、手数料、lamport と token の残高変更、loaded addresses、return data を `data` として公開します。null ではない `err` は、データとして返されたシミュレーションの失敗です。拒否されるのは、無効な入力、RPC メソッドの欠落、トランスポートの失敗だけです。

```vue
<script setup lang="ts">
import { useSimulateTransaction } from "@vue-solana/vue/useSimulateTransaction";

const { data, status, loading, error, execute, reset } = useSimulateTransaction();

async function preview() {
  await execute(transaction, { replaceRecentBlockhash: true });
  console.log(data.value?.err, data.value?.logs, data.value?.balanceChanges);
}
</script>
```

`status` は `idle`、`simulating`、`simulated`、`error` を遷移し、新しいプレビューを開始すると前のプレビューが中止されます。Nuxt で自動 import されるエイリアスは `useSolanaSimulateTransaction()` です。

## 手数料とコンピュートバジェットのポリシー

`useComputeBudget(messageSource, policySource?, options?)` は、リアクティブな Kit トランザクションメッセージに対してローカルの手数料ポリシーを解決します。シミュレーション結果は `options.simulationResult` で渡します。渡さない場合は、クライアントの `rpc.simulateTransaction` を使って Kit のリソース上限を推定します。メッセージへの署名や送信は行いません。

```vue
<script setup lang="ts">
import { useComputeBudget } from "@vue-solana/vue/useComputeBudget";

const { budget, message, status, loading, error, apply, refresh, reset } = useComputeBudget(
  messageRef,
  { mode: "standard", maxLamports: 6_000n },
  { simulationResult: simulationResultRef },
);

await apply();
</script>
```

`status` は `idle`、`computing`、`computed`、`error` を遷移します。メッセージ、ポリシー、シミュレーションのリアクティブな変更は進行中の処理を置き換え、スコープの破棄は進行中の推定を中止します。`budget` には `computeUnitLimit`、`computeUnitPriceMicroLamports`、`priorityFeeLamports`、`baseFeeLamports`、`estimatedFeeLamports`、`capped`、`cappedBy` が含まれます。すべての値はローカルの推定であり、ネットワークの保証ではありません。`useFeePolicy()` はエイリアスで、Nuxt で自動 import されるエイリアスは `useSolanaComputeBudget()` です。

## 送信ポリシー

`useSendPolicy(messageSource, policySource?, options?)` は、署名、送信、再送、confirmation のポーリングを行わずに、送信時の助言的な判断を解決します。ローカルの手数料ポリシーを適用（または `fee: null` でスキップ）し、渡された `currentBlockHeight` から blockhash の有効性を分類し、confirmation の意図を返します。

```vue
<script setup lang="ts">
import { useSendPolicy } from "@vue-solana/vue/useSendPolicy";

const { message, budget, lifetime, confirmation, notes, status, apply } = useSendPolicy(
  messageRef,
  { fee: { mode: "standard" }, confirmation: "confirmed" },
  { simulationResult: simulationResultRef, currentBlockHeight: currentBlockHeightRef },
);
</script>
```

`status` は `idle`、`resolving`、`resolved`、`error` を遷移します。`lifetime.status` は `fresh`、`stale`、`unknown` のいずれかで、`currentBlockHeight` がない場合は `unknown` です。`notes` にはデフォルトと注意点が含まれ、Kit の executor が送信時に blockhash を置き換える可能性や、`confirmation` が `useTransactionConfirmation()` へのガイダンスであることが説明されます。Nuxt では auto-import alias は `useSolanaSendPolicy()` です。

## トランザクション履歴

`useTransactionHistory(addressSource, options?)` は、トランザクション本文を取得せずに、リアクティブなアドレスの署名メタデータを一覧します。`data`、便宜上の別名 `items` と `hasMore`、`status`、`loading`、`loadingMore`、`error`、`refresh()`、`loadMore()`、`reset()` を公開します。`refresh()` は最初のページを置き換えて進行中のリクエストを破棄し、`loadMore()` は `nextBefore` を使って次の古いページを追加します。接続済みウォレットや `payer` は必要ありません。

```vue
<script setup lang="ts">
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";

const { data, items, hasMore, loading, loadingMore, error, refresh, loadMore } =
  useTransactionHistory(walletAddress);
</script>
```

`status` は `idle`、`loading`、`loaded`、`error` を遷移します。アドレスソースや実効的な `limit`、`commitment`、`until` の変更は新しい最初のページを開始し、スコープの破棄時に進行中のリクエストを中止します。Nuxt では自動インポートされる別名は `useSolanaTransactionHistory()` です。

## バッチトランザクション

```ts
import { useSignTransactions } from "@vue-solana/vue/useSignTransactions";
import { useSignAndSendTransactions } from "@vue-solana/vue/useSignAndSendTransactions";

const { signedTransactions, execute: signMany } = useSignTransactions();
const { signatures, execute: signAndSendMany } = useSignAndSendTransactions();

// One wallet request for N transactions.
const signed = await signMany([transactionA, transactionB]);

// One wallet request for N signatures.
const sent = await signAndSendMany([transactionA, transactionB], { minContextSlot });
```

どちらもウォレットのバッチ機能を優先します。`useSignTransactions` はレガシーなバッチ `signAllTransactions` 機能にフォールバックし、`useSignAndSendTransactions` は単数のリクエストを順番に送信する方式にフォールバックします。バッチ署名はオール・オア・ナッシング（拒否された場合は何も署名されません）ですが、署名と送信のフォールバックでは先行するトランザクションが送信済みのまま残ることがあります。その場合、`PartialSignAndSendError` で reject し、その `signatures` にすでに送信されたトランザクションが列挙されるので、再試行時にそれらをスキップできます:

```ts
import { PartialSignAndSendError } from "@vue-solana/vue/useSignAndSendTransactions";

try {
  await signAndSendMany([transactionA, transactionB]);
} catch (error) {
  if (error instanceof PartialSignAndSendError) {
    // error.signatures: the ones that already landed — resend only the rest.
  }
}
```

## 選択中のウォレットアカウント

永続化とフィルタリングを伴うアプリ全体の選択アカウント状態が必要な場合は、プロバイダーをルート付近で 1 回マウントし、どこからでも読み取ります:

```vue
<script setup lang="ts">
import { SelectedWalletAccountProvider } from "@vue-solana/vue/useSelectedWalletAccount";
</script>

<template>
  <SelectedWalletAccountProvider :filter-wallet="filter">
    <RouterView />
  </SelectedWalletAccountProvider>
</template>
```

```ts
import { useSelectedWalletAccount } from "@vue-solana/vue/useSelectedWalletAccount";

const [selectedAccount, setSelectedAccount, filteredWallets] = useSelectedWalletAccount();
```

選択内容はデフォルトで `localStorage` に `${walletName}:${accountAddress}` として永続化され（カスタマイズするには `stateSync` を渡し、無効にするには `null` を渡します）、次回の訪問時にウォレットとアカウントが利用可能であれば復元されます。`filterWallet` は提示するウォレットアカウントを制限します。Nuxt では、モジュールのランタイムプラグインがこのコンテキストを自動的にインストールします。

## ウォレットアカウント署名者

ウォレットアカウントを Kit の signer インターフェースとして公開し、ウォレットラッパーを自作せずに Kit が signer を期待する場所へ渡せるようにします。3 つの composable は `useWallets()` / `useSelectedWalletAccount()` のアカウントオブジェクトまたはそのアドレスを受け取り、ref や getter で渡すこともできるため、`setup()` で作成した 1 つの signer が選択中のアカウントに追従できます。

```ts
import { useSelectedWalletAccount } from "@vue-solana/vue/useSelectedWalletAccount";
import { useWalletAccountMessageSigner } from "@vue-solana/vue/useWalletAccountMessageSigner";
import { useWalletAccountTransactionSigner } from "@vue-solana/vue/useWalletAccountTransactionSigner";
import { useWalletAccountTransactionSendingSigner } from "@vue-solana/vue/useWalletAccountTransactionSendingSigner";

const [selectedAccount] = useSelectedWalletAccount();

const messageSigner = useWalletAccountMessageSigner(selectedAccount);
const transactionSigner = useWalletAccountTransactionSigner(selectedAccount, "solana:devnet");
const sendingSigner = useWalletAccountTransactionSendingSigner(selectedAccount, "solana:devnet");
```

- `useWalletAccountMessageSigner(account)` は Kit の `MessageModifyingSigner`（`modifyAndSignMessages`）を返します。ウォレットが署名前にメッセージを書き換える場合がある（例: 独自の認証エンベロープを追加する）ため、あえて modifying インターフェースを提供しています。
- `useWalletAccountTransactionSigner(account, chain)` は Kit の `TransactionModifyingSigner`（`modifyAndSignTransactions`）を返し、署名済みバイト列をアプリ側の RPC で送信する場合に使います。リクエストごとに 1 つのワイヤートランザクションへ署名し、呼び出し側が付与したライフタイム制約を保持します。ウォレットがメッセージバイトを書き換えた場合は、署名済みメッセージから新しい制約を導出します。
- `useWalletAccountTransactionSendingSigner(account, chain)` は Kit の `TransactionSendingSigner`（`signAndSendTransactions`）を返し、ウォレットがトランザクションの署名と送信を行い、signer が署名バイト列を解決するフローに使います。1 件のトランザクションでは、利用可能なら単一の `signAndSendTransaction` リクエストを優先し、そうでなければバッチリクエストを使うか、トランザクションごとに単一リクエストへ順次フォールバックします。フォールバックの途中で失敗した場合は、すでに送信済みの署名を含む `PartialSignAndSendError` で拒否され、各送信リクエストは 120 秒で `TRANSACTION_TIMEOUT` になります。

アカウントは呼び出し時に解決されます。署名は接続済みウォレットを通して行われるため、ウォレットが未選択なら `NO_WALLET_SELECTED`、未接続なら `WALLET_NOT_CONNECTED`、接続中の別アカウントなら `INVALID_INPUT` がスローされます。空の ref（まだ未選択）の場合も、`address` と署名は `INVALID_INPUT` になります。メッセージおよびトランザクションの modifying signer は、項目ごとにウォレットのプロンプトを開かないよう、バッチを `WALLET_FEATURE_UNSUPPORTED` で拒否します。

`chain` は Solana のチェーン識別子（`solana:mainnet`, `solana:devnet`, …）である必要があります。ウォレットをアダプトした時点でアダプターがチェーンを選択済みのため、作成時に検証され、リクエストには転送されません。アカウントを `chains` を持つオブジェクトとして渡した場合、signer はそのアカウントがサポートしないチェーンも拒否します。

## 複数署名者によるメッセージ署名

`useSignTransactionMessageWithSigners()` は複数のソースの署名者で Kit の `TransactionMessage` に署名し、送信は行いません。Nuxt では `useSolanaSignTransactionMessageWithSigners()` として自動インポートされます。

```ts
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { address, createNoopSigner } from "@vue-solana/vue/kit";

const { signedTransaction, status, loading, error, sign, reset } =
  useSignTransactionMessageWithSigners();

const coSigner = createNoopSigner(address("Vote111111111111111111111111111111111111111"));

// `message` is a Kit TransactionMessage; coSigner's signature slot stays null.
const partiallySigned = await sign(message, [coSigner]);
```

- `sign(message, extraSigners?, options?)` は署名済みの Kit `Transaction` に解決され、`signedTransaction` に保存されます。`status` は `"idle"`、`"signing"`、`"signed"`、`"error"` のいずれかで、`loading` は computed の boolean です。再度 `sign()` を呼ぶと前回の `AbortSignal` を中断し、その状態更新は無視されます。`reset()` は進行中の署名を中断して `signedTransaction`、`status`、`error` をリセットし、スコープの破棄は進行中の署名を中断して `status` や `error` を書き換えずに `signedTransaction` をクリアします。`options.abortSignal` を渡して個別の呼び出しをキャンセルすることもできます。
- 必要な署名アドレスごとに、そのアカウントメタや手数料支払者に既にアタッチされた署名者が最優先され、次に `extraSigners`、次に接続中のウォレット（`resolveWalletTransactionSigner()` によって `TransactionModifyingSigner` として橋渡し）、そして `client.payer` / `client.identity` の順です。署名は 2 つのフェーズで実行されるため、ウォレットや変更系署名者による書き換えが共同署名者の署名を無効にすることはありません。まずウォレット以外の変更系署名者が実行され、次にウォレットのブリッジが最後に（そのアドレスがまだ必要な場合のみ）実行されて `messageBytes` の書き換えをその署名と対のまま保持し、最後に部分署名者が最終的なメッセージバイトに対して並列に実行されます。送信専用の署名者（`signAndSendTransactions` のみ）は除外され、呼び出されません。切断されている、または `signTransaction()` ができない選択中のウォレットは事前に呼び出されず、未カバーの必要な署名がそれを必要とする場合にのみ参照されます。プールの署名者は `addSignersToTransactionMessage()` でアタッチされ、手数料支払者がない場合は最初のクライアント署名者、ウォレット署名者、`pool` の要素が使われます。
- `/kit` の `createNoopSigner(address)` は外部の共同署名者のためのプレースホルダーです。スロットが `null` のままになるため部分署名は成功し、トランザクションは `getTransactionEncoder()` でエンコードできます。プレースホルダーではない部分署名者は、自分自身のアドレスに対してゼロではない 64 バイトの署名を返す必要があります。辞書の余分なキーは取り除かれ、`signatures` は最終的な必要署名者アドレスだけをメッセージの順序で持つように再構築されるため、エンコードとデコードでスロットがずれることはありません。プレースホルダーでカバーされていないスロットが未署名またはゼロのままだと `INVALID_INPUT` で失敗します。このコンポーザブルが `client.rpc.sendTransaction` や `wallet.signAndSendTransaction` を呼ぶことはありません。外部の署名をマージし、`assertIsFullySignedTransaction()` で確認してから、明示的に自分で送信してください。
- キャンセルされた呼び出し（新しい `sign()` による上書き、`reset()`、スコープの破棄、`options.abortSignal`）は `error` や `"error"` ステータスを書き込まず、ウォレットのプロンプトが後から完了した場合でも中止理由（`signal.reason`、デフォルトでは `AbortError`）で拒否されます。エラーコード: 不正なメッセージ、不正な `extraSigners`、手数料支払者もフォールバック署名者もない場合、アカウント切り替え、自分の署名を返さない部分署名者、不正な変更系署名者の結果、無関係なウォレットが選択されているときの未カバーの必要アドレス、ウォレット以外の署名者の予期しない失敗には `INVALID_INPUT`（`USER_REJECTED` のエラーは引き続き `USER_REJECTED` にマップされます）。`wallet` が `null` で必要な署名が未カバーの場合は `NO_WALLET_SELECTED`（そのため `extraSigners` や `client.payer` / `client.identity` だけで署名可能）。未カバーの必要な署名が選択中のウォレットを必要とし、それが未接続または `signTransaction()` 不可なら `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`。ウォレットブリッジからは `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE` です。

Vue の外では、`@vue-solana/core/wallet` の `resolveWalletTransactionSigner(wallet)`（`@vue-solana/core` にも含まれます）が、接続済みの `SolanaWallet` を `wallet.signTransaction()` を使う `wallet.publicKey` 用の Kit `TransactionModifyingSigner`（`modifyAndSignTransactions`）に変換し、ウォレットによる `messageBytes` の書き換えを対応する署名とともに保持します。

## クライアントのケイパビリティとプランニング

```ts
import { usePayer, useIdentity } from "@vue-solana/vue/usePayer";
import { usePlanTransaction } from "@vue-solana/vue/usePlanTransaction";

// Reactive signers from the Kit client (requires a signer plugin).
const payer = usePayer();
const identity = useIdentity();

// Plan transaction messages from instructions without sending.
const { transactionMessage, execute } = usePlanTransaction();
const message = await execute(instructions);
```

`useClientCapability("payer")` はクライアントにケイパビリティがインストールされていることを検証し、不足している場合はセットアップ中に説明的なエラー（フック名とインストール方法を示す）を投げます。このエラーは `MissingClientCapabilityError`（`code` が `MISSING_CLIENT_CAPABILITY` の `SolanaError` サブクラス）なので、`isSolanaError()` で他のパッケージエラーと同様に絞り込めます。デフォルトの Vue クライアントは `solanaRpc()` からプランナーとプラン署名・プラン送信エグゼキューターをすでに取得しています。手作業で組み立てたクライアント（たとえば `createClient()` と `rpcTransactionPlanner()` だけを使う場合）は `rpcTransactionPlanSendingExecutor()` と signer プラグインを自分でインストールする必要があります。セットアップ後にケイパビリティが消えた場合も、`usePlanTransaction()` / `useSendTransaction()` から同じコードが返ります。

## 既存の署名を確認する

アプリにすでに送信済みの署名があり、署名と送信とは別に特定のコミットメントを待機したい場合は `useTransactionConfirmation()` を使用します:

```ts
import { useTransactionConfirmation } from "@vue-solana/vue/useTransactionConfirmation";

const { signature, confirmation, status, loading, error, confirm, reset } =
  useTransactionConfirmation({ commitment: "confirmed", timeoutMs: 60_000 });

await confirm("PASTE_SUBMITTED_SIGNATURE", { commitment: "finalized" });
```

このコンポーザブルは、確認がタイムアウトした場合や RPC 呼び出しが失敗した場合でも送信済みの `signature` を保持するため、ユーザーに `error` を提示しながらエクスプローラーへのリンクを表示できます。オプションは `confirmTransactionSignature()` にそのまま渡されます: `commitment`、`minContextSlot`、`timeoutMs`、`pollIntervalMs`、`abortSignal`、`searchTransactionHistory`。`commitment` は待機する目標確認レベルで、`minContextSlot` は `getSignatureStatuses` の読み取りに渡されます。失敗したトランザクションは `TRANSACTION_FAILED`、まったく現れない署名は `TRANSACTION_NOT_FOUND`、待機を尽くした場合は `TRANSACTION_TIMEOUT` になります。このコンポーザブルの `error` ref は常に `SolanaError` であるため、確認を中断すると中断理由が `RPC_FAILURE` に正規化され、元の理由は `error.cause` に入ります。生の中断理由が必要な場合は `confirmTransactionSignature()` を直接呼び出してください。

## 署名ステータスを追跡する

```ts
import { useSignatureStatus } from "@vue-solana/vue/useSignatureStatus";

const { status, loading, error, refresh, stopPolling } = useSignatureStatus(
  "PASTE_SUBMITTED_SIGNATURE",
  {
    commitment: "confirmed",
    minContextSlot: 123n,
    pollIntervalMs: 5_000,
    searchTransactionHistory: true,
  },
);
```

`useSignatureStatus()` はオプションの読み取りオプション `commitment` と `minContextSlot` を `getSignatureStatuses()` に転送します。省略した場合は、クライアントに設定された/デフォルトの RPC commitment が使われます。確認完了まで待つ別のフロー（および `commitment` を目標レベルとして使う場合）は `useTransactionConfirmation()` を使ってください。

ポーリングは連鎖した `setTimeout` で `getSignatureStatuses()` を使用するため、RPC が遅いと次のティックが遅れるだけで、重なることはありません。`stopPolling()` を呼び出すと現在のタイマーがクリアされ、以降の自動ティックが停止します。ただし、監視対象の署名が変わると、新しい署名に対してポーリングが再開されます。不正な署名は古い `status` をクリアし、`error` を設定し、RPC の呼び出しやポーリングの開始を行いません。`0` 以下の `pollIntervalMs` は `INVALID_INPUT` の `SolanaError`（core が不正なオプションに使うのと同じコード）を設定し、ポーリングを開始しません。

## サンプルアプリ

Vue と Vite の完全な実行可能なフローについては、[Vue Vite のサンプル](/ja/examples/vue-vite) を参照してください。
