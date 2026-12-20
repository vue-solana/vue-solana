---
title: "RPC とクラスター"
description: Solana のクラスター、RPC エンドポイント、WebSocket エンドポイント、クライアントヘルパーを設定します。
ogSection: ガイド
surroundOrder: 7
---

Vue Solana はクラスターとエンドポイントの設定を `@vue-solana/core`、`@vue-solana/vue`、`@vue-solana/nuxt` の間で共有します。

このガイドは、クラスターを選択する必要があるとき、カスタム RPC エンドポイントを指定するとき、または RPC コンポーザブルが何を公開しているかを理解したいときに参照してください。

## クラスター名

サポートされているクラスター名は次のとおりです。

- `devnet`
- `testnet`
- `mainnet`
- `mainnet-beta` (`mainnet` のレガシーエイリアス)
- `localnet`

Solana のメインネットには `mainnet` を使用してください。これは Solana 公式のメインネットクラスター名です。レガシーな `mainnet-beta` 表記も引き続き受け付けられ、同じエンドポイントにリダイレクトされます。

`devnet` はサンプルと開発にとって最も安全なクラスターであるため、デフォルトになっています。

## core のセットアップ

フレームワークに依存しないクライアントセットアップが必要な場合は `@vue-solana/core/rpc` を使用してください。

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "devnet",
  commitment: "confirmed",
});

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

`createSolanaContext()` は、解決済みの `cluster`、HTTP の `endpoint`、順序付けられた `endpoints`、WebSocket の `wsEndpoint`、そして `rpc` で RPC リクエストを送信する Kit の `client` を返します。

## カスタム RPC エンドポイント

本番アプリでは通常、公開クラスターのエンドポイントではなく専用の RPC プロバイダーを使用してください。

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://your-rpc.example.com",
  commitment: "confirmed",
});
```

`wsEndpoint` を省略した場合、Vue Solana は HTTP エンドポイントから `https` を `wss` に、`http` を `ws` に変換して導出します。

```ts
import { getWebSocketEndpoint } from "@vue-solana/core/clusters";

const wsEndpoint = getWebSocketEndpoint("https://api.devnet.solana.com");
```

## ホスト型 RPC のセットアップ

組み込みの devnet エンドポイントは最初の読み取りには十分です。残す予定のサンプルや WebSocket サブスクリプションを使うアプリでは、[Chainstack](https://chainstack.com/pricing/) や [Alchemy](https://www.alchemy.com/pricing) などのプロバイダーで無料のキー付きエンドポイントを作成してください。[クラスターの概念](/ja/concepts/clusters#ホスト型-rpc-プロバイダー) で無料プランとトレードオフを比較しています。

プロバイダーの HTTP URL を `endpoint` として渡します。

```ts
createSolanaPlugin({
  cluster: "devnet",
  endpoint: "https://solana-devnet.g.alchemy.com/v2/YOUR_KEY",
});
```

`wsEndpoint` は省略できます。Vue Solana は `https` を `wss` に自動変換するため、WebSocket URL は上記の HTTP URL から導出されます。プロバイダーが別のホストやポートを使う場合だけ、`wsEndpoint` を明示してください。

Nuxt では、サーバー専用のキーは非公開 runtime config に保持し、[SSR 中のサーバー側 RPC](/ja/guides/rpc-and-clusters#server-side-rpc-during-ssr) のように `useServerSolanaClient()` で読み取ってください。生のキーを `runtimeConfig.public.solana` に入れないでください。公開 config はブラウザバンドルに含まれます。純粋なクライアントアプリではエンドポイント文字列が設計上ユーザーに見えるため、プロバイダーのドメイン / IP 許可リストを使い、キーをバージョン管理の外に置いてください。

無料プランは学習と低トラフィック向けです。`useProgramAccounts()`、`useTokenAccounts()`、履歴参照に依存する前に、プロバイダーの対応メソッドを確認してください。同じメソッドが devnet では利用できても mainnet では制限されたり、アーカイブプランが必要になったりします。

## 再試行とフェイルオーバー

パブリックおよび共有の RPC プロバイダーは、キーがレート制限を超えると `429` を返し、単一のエンドポイントが一時的に失敗することもあります。`endpoints` と `transport` を設定すると、レート制限された読み取りを再試行し、順序付けられた HTTP エンドポイント間でフェイルオーバーできます。

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250, maxBackoffMs: 2_000 },
    failover: { strategy: "ordered" },
  },
});
```

デフォルトは以前とまったく同じです。1 つのエンドポイント、1 回の試行、再試行なしです。再試行とフェイルオーバーは、`transport` または `endpoints` が要求した場合にのみ実行されます。解決済みの `endpoint` が常に最初に試行され、`endpoints` は順番にフォールバックを追加し、重複した URL は削除されます。

- `retry.maxAttempts`: すべてのエンドポイントを通じた総試行回数。`retry` を設定した場合のデフォルトは `max(3, endpoints.length)` です。
- `retry.backoffMs` / `retry.maxBackoffMs`: 指数バックオフの基準値と上限。デフォルトで jitter が有効です。プロバイダーの `Retry-After` ヘッダーは計算された遅延より優先されます。
- `retry.retryOn`: デフォルトの分類を置き換えます。デフォルトでは、トランスポートは HTTP `408`、`429`、`5xx`、プロバイダーの JSON-RPC レート制限エラー、および一般的な一時的ネットワーク障害を再試行します。`sendTransaction`、`sendRawTransaction`、`requestAirdrop` はデフォルトポリシーでは決して再送されません。
- `failover.strategy`: `ordered` はリストを一度だけたどり、その後最後のエンドポイントに留まります。`round-robin` は循環します。`retry` ブロックなしのフェイルオーバーは、エンドポイントごとに 1 回試行します。
- `retry.onRetry` / `failover.onFailover`: 任意のログ用フック。試行回数、エンドポイントインデックス、ステータスコードを受け取り、エンドポイント URL は決して受け取りません。

中止されたリクエストは再試行もフェイルオーバーもされません。`AbortSignal` の拒否は以前と同じ `AbortError` として現れます。試行予算を使い切ると、トランスポートはコード `RPC_FAILURE` の `RpcTransportError` をスローします。その `details` フィールドは、エンドポイント URL を公開せずに `attempts`、`endpointsTried`、`failoverExhausted`、`lastEndpointIndex`、最終的な `statusCode` を報告します。再試行不可のエラーはそのまま通過するため、プロバイダーの検証エラーがネットワーク障害として隠蔽されることはありません。

フェイルオーバーは HTTP のみです。`wsEndpoint` は単一の値を保ち、`rpcSubscriptions` は決してフェイルオーバーしないため、サブスクリプションが知らないうちに再送されたり再購読されたりすることはありません。Nuxt では、`endpoints` と宣言的な `transport` 設定を public runtime config 経由で渡せます。関数フック（`retryOn`、`onRetry`、`onFailover`）は、runtime config がシリアライズ可能でなければならないため破棄されます。エンドポイント URL にはプロバイダーの API キーが含まれることがあるため、シークレットを含む URL は非公開の `runtimeConfig.solanaServer` に保管し、サーバー側の読み取りには `useServerSolanaClient()` を使ってください。関数フックが必要な場合に限り、`solana.clientPlugin: false` でプラグインを自分でインストールしてください。これはモジュールのプラグインを省略するだけで、ブラウザのプラグインに設定したエンドポイントはすべての訪問者に見えるため、シークレットを含む URL を渡してはいけません。

## Vue のセットアップ

アプリの起動時に近い場所で、Vue プラグインを一度だけインストールしてください。

```ts
import { createApp } from "vue";
import { createSolanaPlugin } from "@vue-solana/vue";
import App from "./App.vue";

createApp(App)
  .use(
    createSolanaPlugin({
      cluster: "devnet",
      commitment: "confirmed",
    }),
  )
  .mount("#app");
```

その後、コンポーネントから `useRpc()` で RPC の状態を読み取ります。

```vue
<script setup lang="ts">
import { useRpc } from "@vue-solana/vue/useRpc";

const { cluster, endpoint, status, latestBlockhash, error, checkConnection } = useRpc();
</script>

<template>
  <section>
    <p>Cluster: {{ cluster }}</p>
    <p>Endpoint: {{ endpoint }}</p>
    <p>Status: {{ status }}</p>
    <p>Latest blockhash: {{ latestBlockhash }}</p>
    <p v-if="error">Unable to reach RPC.</p>
    <button type="button" @click="checkConnection">Check RPC</button>
  </section>
</template>
```

## Nuxt のセットアップ

`nuxt.config.ts` でモジュールを設定します。

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "devnet",
    commitment: "confirmed",
  },
});
```

Nuxt はモジュールオプションを public runtime config に保存するため、オプションは JSON シリアライズ可能でなければなりません。Nuxt モジュールは意図的に `payer` と `payerSecretKey` を除外しています。生のシークレットを public runtime config に置かないでください。`clientPlugin: false` を指定したクライアント専用プラグインで、エフェメラルな `payer` をインストールしてください。

core と Vue のクライアントを直接使う場合は、`createSolanaClient()` / `createSolanaPlugin()` に `payer` または `payerSecretKey` を渡せます。デフォルトのクライアントは、クライアント側から送信するトランザクションに公式の `solanaRpc()` スタックを使用し、`solanaRpc()` はトランザクションプランナーと、プランの署名・送信エグゼキューターを自身でインストールします。

Nuxt のページとコンポーネントでは、自動インポートされる `useSolanaRpc()` コンポーザブルを使用してください。

```vue
<script setup lang="ts">
const { cluster, endpoint, status, checkConnection } = useSolanaRpc();
</script>
```

Nuxt のブラウザ用ランタイムプラグインはクライアント専用ですが、サーバープラグインが SSR 中に設定済みのクラスターとエンドポイントを使ってリクエストスコープのコンテキストをインストールするため、`useSolanaRpc()` はハードコードされた `devnet` ではなく設定済みのクラスターを描画します。ウォレットの状態はハイドレーションまで不活性です。ウォレットの処理はクライアントのライフサイクルフックまたはユーザー操作に置いてください。

<a id="server-side-rpc-during-ssr"></a>

## SSR 中のサーバー側 RPC

Nuxt のページはサーバー上で Solana のデータを描画し、`useAsyncData()` でコンポーネントに渡せます。自動 import されるコンポーザブルは SSR 中に呼び出しても安全ですが、ハイドレーション前は不活性なままです。RPC の読み取り、購読、ウォレットのプロンプト、送信は開始されません。初期 HTML に含める必要があるデータは Nitro のサーバールートに置いてください。

### 非公開設定

RPC の URL と API キーは `solanaServer` の下の**非公開**の runtime config に保管してください。サーバー用のユーティリティは読み取り側のオプション（`cluster`、`endpoint`、`endpoints`、`transport`、`commitment`）のみを受け付け、`wallet`、`payer`、`payerSecretKey` は実行時に除去し、WebSocket サブスクリプションを持たない読み取り専用クライアントを返します。これにより Kit の Node 用 `ws` チャネルが Nitro バンドルに入らず、`vite.ssr.external: ["ws"]` は不要です。同じ `transport` の再試行/フェイルオーバー設定はサーバー側にも適用されます。シークレットを含むエンドポイント URL はブラウザに届かないため、サーバー側では安全です。シークレットはブラウザにバンドルされる `runtimeConfig.public.solana` には絶対に置かないでください。

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
  solana: {
    cluster: "mainnet",
  },
  runtimeConfig: {
    solanaServer: {
      // Private: this value is never bundled into the browser.
      endpoint: process.env.SOLANA_RPC_URL,
      commitment: "confirmed",
    },
  },
});
```

### 直接サーバークライアント

ルートが明示的なオプションや独自の寿命を必要とする場合は、`createServerSolanaClient()` で独立した読み取り専用のクライアントを作成します。通常は `useServerSolanaClient()` が現在のリクエストの非公開設定を読み取ります。どちらも HTTP の `rpc` サーフェスのみを返します。`rpcSubscriptions`、`airdrop`、planner、送信機能はなく、WebSocket も開きません。`client.rpc.*` と以下の読み取りヘルパーを使い、サブスクリプション、署名、送信にはブラウザ側のコンポーザブルを使ってください。

```ts
// server/api/version.get.ts
import { createServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const client = createServerSolanaClient({ commitment: "confirmed" });
  return await client.rpc.getVersion().send();
});
```

### Nitro サーバールート

ページが必要とするフィールドだけを返し、スロット番号や残高などの `bigint` 値は文字列に変換してください。

```ts
// server/api/slot.get.ts
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

export default defineEventHandler(async () => {
  const { rpc } = useServerSolanaClient();
  const slot = await rpc.getSlot().send();
  return { slot: slot.toString() };
});
```

次に、`useAsyncData()` を使って SSR 中に取得します:

```vue
<script setup lang="ts">
const { data, refresh } = await useAsyncData("solana-slot", () =>
  $fetch<{ slot: string }>("/api/slot"),
);
</script>

<template>
  <p>Slot: {{ data?.slot ?? "Loading..." }}</p>
  <button type="button" @click="refresh()">Refresh</button>
</template>
```

結果は Nuxt のペイロードに保存されるため、ハイドレーション時に再取得されません。

### 読み取り専用コンポーザブルのパターン

Vue のコンポーザブルはサーバー描画中にデータを取得したり購読したりしません。Nitro のサーバールートで core の同等関数を使い、シリアライズした結果を `useAsyncData()` に渡してください:

これらのサーバールートは `@vue-solana/core` のサブパスからヘルパーをインポートします。`@vue-solana/core` を直接の依存関係として追加してください（`pnpm add @vue-solana/core`）。pnpm の厳格な `node_modules` 構成では、推移的なパッケージがアプリコードから参照できません。

- `useRequest()` / `useTrackedData()` — ルート内で `client.rpc.*` を直接呼び出します。
- `useTokenPortfolio()` — `@vue-solana/core/token-portfolio` の `getTokenPortfolio(client, owner)`。
- `useProgramAccount()` — `@vue-solana/core/program-client` の `fetchProgramAccount(client, input)` で一度だけ読み取ります。SSR 中は購読しないでください。
- `useComputeBudget()` — `@vue-solana/core/fee-policy` の `resolveFeePolicy(message, policy, { client })`。見積もりのみで、署名や送信は行いません。
- `useTransactionDiagnostics()` — `@vue-solana/core/diagnostics` の `buildDiagnosticReport({ ... })`。取得済みのデータを結合します。

```ts
// Inside a Nitro route; wire the serialized result into useAsyncData().
import { buildDiagnosticReport } from "@vue-solana/core/diagnostics";
import { resolveFeePolicy } from "@vue-solana/core/fee-policy";
import { fetchProgramAccount } from "@vue-solana/core/program-client";
import { getTokenPortfolio } from "@vue-solana/core/token-portfolio";
import { useServerSolanaClient } from "@vue-solana/nuxt/server";

const client = useServerSolanaClient();
const slot = await client.rpc.getSlot().send(); // useRequest / useTrackedData
const portfolio = await getTokenPortfolio(client, owner); // useTokenPortfolio
const account = await fetchProgramAccount(client, input); // useProgramAccount
const budget = await resolveFeePolicy(message, policy, { client }); // useComputeBudget
const report = buildDiagnosticReport({ signature, historyItem }); // useTransactionDiagnostics
```

### SSR ライフサイクルのルール

SSR 中にコンポーザブルを呼び出すのは安全です。状態はハイドレーションまで idle/disabled のままです。
`useProgramInstruction()` が setup 時に必要とするのは `sendTransaction` だけです。`payer` の確認と実際の `send()` はクライアント専用なので、SSR 中に `send()` を呼び出さないでください。
購読はハイドレーション後に開始してください。ストリームのデータで HTML を埋める必要がある場合は、Nitro ルートで一度だけ読み取ります。
ウォレットの検出、署名、プロンプトはクライアントコンポーネントに置いてください。`wallet`、`payer`、`payerSecretKey` を公開設定に移さないでください。

## エンドポイントヘルパー

クライアントを作成せずに組み込みのエンドポイント値が必要な場合は `@vue-solana/core/clusters` を使用してください。

```ts
import {
  DEFAULT_CLUSTER,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
} from "@vue-solana/core/clusters";

const endpoint = getClusterEndpoint(DEFAULT_CLUSTER);
const wsEndpoint = getClusterWebSocketEndpoint("devnet");
```

## 本番環境の注意点

- 本番トラフィックには専用の RPC プロバイダーを優先してください。
- 公開 RPC エンドポイントで広範または頻繁なスキャンを行わないでください。
- WebSocket サブスクリプションは意図的に使用し、不要になったら必ずクリーンアップしてください。
- RPC のレスポンスは信頼できない入力として扱い、欠落したデータ、古いデータ、失敗したデータを処理してください。
