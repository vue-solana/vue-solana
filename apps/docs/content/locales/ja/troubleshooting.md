---
title: トラブルシューティング
description: よくあるセットアップ、TypeScript、ウォレット、RPC、Nuxt の問題。
ogSection: サポート
surroundOrder: 4
---

このガイドは、Vue、Nuxt、TypeScript、ウォレットの検出、RPC 呼び出し、トランザクションにまたがる、よくある Vue Solana のセットアップ問題を診断するために使用します。まずアプリの状況に一致するエラーメッセージや挙動を探し、issue を作成する前に記載された順序で確認してください。

## `@solana/web3-compat` を解決できない

v2.0.0 で `@solana/web3-compat` はすべての Vue Solana パッケージから削除されたため、このパッケージに対する宣言が見つからないというエラーは、ほぼ常にアプリが削除済みのレガシーなサーフェスからインポートしていることを意味します。すなわち `@vue-solana/core/web3`、`@vue-solana/vue/web3`、`@vue-solana/nuxt/web3`、または `@solana/web3-compat` への直接依存です。

これらのインポートを Kit 相当のものに更新してください — [Kit 移行ガイド](/ja/guides/migration) を参照してください。まだ v1.x のパッケージを使用している場合、v1 のパッケージはドキュメント化された core のインポート向けにパッケージ側の宣言シムを同梱しており、v1 のアプリはパッケージを直接インポートする場合にのみ独自の `@solana/web3-compat` シムを追加できました。`@vue-solana/*@^2` にアップグレードすれば、シムは一切不要になります。

## パッケージを require したときの `ERR_PACKAGE_PATH_NOT_EXPORTED`

v3 は ESM のみを公開します。`require` の export 条件と最上位の `main` フィールドが削除されたため、CommonJS の `require("@vue-solana/core")` は `No "exports" main defined` で失敗し、サブパスを require すると `Package subpath './kit' is not defined by "exports"` で失敗します。

インポートするモジュールを ESM にしてください。`package.json` に `"type": "module"` を追加するか、ファイル名を `.mjs` に変更します。

```js
import { createSolanaClient } from "@vue-solana/core/kit";
```

Nuxt と Vite のアプリはすでに ESM をバンドルしているため影響を受けません。CommonJS を離れられない場合は、`.cjs` ビルドを引き続き提供している `@vue-solana/*@^2` に固定してください。

## `Vue Solana plugin is not installed`

これは、プラグインをインストールせずにクライアント側のコードが Solana クライアントやウォレットのアクションを使用しようとしたことを意味します。現在のコンポーザブルは、Nuxt がサーバーでレンダリングする際に不活性な SSR セーフの状態を返しますが、実際の RPC とウォレットの操作には依然としてクライアントプラグインのコンテキストが必要です。

Vue の場合:

```ts
createApp(App).use(
  createSolanaPlugin({
    cluster: "devnet",
  }),
);
```

Nuxt の場合は、モジュールを登録します。

```ts
export default defineNuxtConfig({
  modules: ["@vue-solana/nuxt"],
});
```

Nuxt モジュールはブラウザ内で Vue Solana プラグインをクライアント専用に保ち、SSR のコンテキスト用に別のサーバープラグインをインストールするため、`useSolanaRpc()` はサーバー上で設定済みのクラスターを描画します。自動 import されるコンポーザブルは SSR 中にも呼び出せますが、クライアントの RPC とウォレットの処理は、ハイドレーション後またはユーザー操作から実行してください。ページに初期 HTML の Solana データが必要な場合は、RPC の URL を非公開の `runtimeConfig.solanaServer` に置き、サーバールートで `@vue-solana/nuxt/server` の `useServerSolanaClient()` を呼び出し、`useAsyncData()` で結果をページに渡します。詳細は [Nuxt パッケージのドキュメント](/ja/packages/nuxt) の「SSR 中のサーバー側 RPC」を参照してください。認証情報を含む RPC の URL を `runtimeConfig.public.solana` に絶対に置かないでください。public config はブラウザにバンドルされます。

## `No Solana wallet is configured`

ウォレットが選択されておらず、手動で設定もされていません。`connect()` を呼び出す前やトランザクションを送信する前に、`useWallets()` または `useSolanaWallets()` を使って検出済みのウォレットを選択してください。

```ts
const { wallets, selectWallet } = useSolanaWallets();

selectWallet(wallets.value[0]);
```

RPC の読み取りと残高の読み取りは、ウォレットなしで動作します。

## ブラウザウォレットが検出されない

よくある原因:

- Solana ウォレットの拡張機能がインストールされていない。
- 現在のブラウザプロファイルでウォレット拡張機能が無効になっている。
- アプリが SSR または非ブラウザ環境で実行されている。
- ウォレットが Wallet Standard を実装していない。

Phantom、Solflare、Backpack などのウォレットをインストールし、ページの読み込み後に `refreshWallets()` を呼び出してください。

## Mobile Wallet Adapter が検出されない

Android の Mobile Wallet Adapter の Web 登録は、セキュアコンテキスト (HTTPS) で提供される Android ブラウザでのみ動作します。

よくある原因:

- アプリがデスクトップ、iOS、Firefox Android、Brave Android、Opera Android、またはその他のサポートされていないブラウザで実行されている。
- 互換性のある Solana モバイルウォレットがインストールされていない。
- Vue プラグインまたは Nuxt モジュールに `mobileWallet: false` が渡された。
- ハイドレーション前、またはページが `window` にアクセスできるようになる前にウォレットの検出が実行された。

Android Chrome でアプリを開き、互換性のあるウォレットをインストールしてから、ページの読み込み後に `refreshWallets()` を呼び出してください。

## iOS ウォレットのリンクが完了しない

iOS ウォレットのサポートは、Phantom、Solflare、Backpack のユニバーサルリンクを使用します。承認後、ウォレットアプリはアプリの URL にリダイレクトして戻ります。

よくある原因:

- アプリが iOS ブラウザで実行されていない。
- 端末に Phantom、Solflare、Backpack のいずれかがインストールされていない。
- Vue プラグインまたは Nuxt モジュールに `iosWallet: false` が渡された。
- 設定された `redirectUrl` が、ウォレットの状態を更新するのと同じアプリページに戻らない。
- ウォレットの更新やコールバックの処理が、クライアントではなく SSR 中にのみ実行されている。

iOS ウォレットの処理はクライアント側に保ち、リダイレクト URL がアプリを再度読み込むことを確認して、リダイレクト後のページの読み込み後に `refreshWallets()` を呼び出してください。Vue プラグインはウォレットの更新時に iOS のコールバックを処理します。core のヘルパーを直接使うアプリは、適応されたウォレットセッションに依存する前に `handleSolanaIosWalletCallback()` を呼び出す必要があります。

## ウォレットから戻った後に iOS ウォレットが切断されたままになる

サイレント復元は iOS ウォレットのリンクを起動しません。共有ストレージに保存済みのセッションを報告するか、現在の URL にあるコールバックを消費するだけです。アプリがプラグインの起動後にコールバックパラメータを読み取る場合、それらはすでに消費・クリアされていることがほとんどです。

次の順序で確認してください。

- iOS ウォレットの処理はクライアント側で行い、リダイレクト URL がプラグインをインストールするページ、または core ヘルパーを呼ぶページに戻るようにします。
- Vue と Nuxt のアプリは起動時にコールバックパラメータを消費し（Nuxt クライアントプラグインの `order: -10` 登録の後）、セッションが保存されると検出を再構築します。生のパラメータを先に読みたい場合は、`iosWallet: { autoHandleCallback: false }` を設定し、同じ storage モードで `handleSolanaIosWalletCallback({ clearUrl: true, storage })` を呼び、その後に `refreshWallets()` を呼びます。
- core ヘルパーのみを使うアプリは `handleSolanaIosWalletCallback()` を早い段階で呼びます。URL を先に調べる必要があれば `hasIosWalletCallbackParams()` を使います。
- ウォレットが別のタブで応答した場合、リンクを開いたタブは `storage` イベントで共有セッションを待ち、自分の URL にはコールバックパラメータがありません。両方のタブで同じ `storage` モードを使う必要があります。デフォルトは `localStorage` です。
- 明示的な `disconnect()`、または `USER_REJECTED` で拒否されたサイレント復元は、ウォレットを再選択するまでサイレント復元を抑制します。
- 新しいウォレットの承認を始めるには、`silent` なしで `connect()` を呼ぶ表示操作を使います。`connect({ silent: true })` も `retryAutoConnect()` もウォレットを起動しません。

## `Solana wallet is not connected`

ウォレットが `connected: true` と null でない `publicKey` を報告する前に、トランザクションヘルパーが呼び出されました。

先に `connect()` を呼び出すか、送信前に `connected.value` を確認してください。

## ローカル開発でリフレッシュ後にウォレットが接続済みとして表示される

検出済みのウォレットを選択することは、それを接続済みにしてはいけません。ブラウザ拡張機能が以前に承認されたアカウントを公開している場合でも、`connected` は `connect()` が成功した後にのみ true になるべきです。

ローカルの Vue または Nuxt のサンプルで、リフレッシュ直後にも接続済みとして表示される場合は、ワークスペースのパッケージを再ビルドし、開発サーバーを完全に再起動して、Vite/Nuxt が古いパッケージ出力を破棄するようにしてください。

```sh
pnpm build:packages
pnpm dev:vue
```

Nuxt の場合は、パッケージを再ビルドした後に `pnpm dev:nuxt` を使用してください。

## `Solana wallet does not support signTransaction`

設定されたウォレットが `signAndSendTransaction` も `signTransaction` も公開していません。選択した Solana チェーンでトランザクションの署名をサポートするウォレットを使用してください。

## ウォレットのトランザクションが結果を返さなかった

これは、ウォレットアダプターがモバイルへのハンドオフを開始したものの、ブラウザ側のプロミスを決着させない場合に起こりえます。Vue Solana はアプリを送信中状態のまま放置せず、`loading` をクリアして `error` を設定します。レスポンスが失われる前にウォレットがトランザクションを送信していた場合、トランザクションは成功している可能性があるため、リトライする前にウォレットのアクティビティや Solana エクスプローラーで確認してください。

Android の Mobile Wallet Adapter のウォレットは、`signTransaction` が利用できる場合、ウォレットでの署名とアプリ側からの RPC 送信を優先します。この経路により、ウォレットの送信は成功したもののアダプターが返す署名がブラウザページに届かないというよくあるケースを避けられます。

## `Buffer is not defined`

一部の Solana トランザクションのシリアライズ経路は、ブラウザランタイムでも Node 互換の `Buffer` グローバルを前提としています。ブラウザの Vue アプリでは、トランザクションを作成またはシリアライズする前に Vue パッケージの Buffer ポリフィルを初期化してください。Nuxt アプリでは `@vue-solana/nuxt/buffer-polyfill` を使用します。

```ts
import { installSolanaBufferPolyfill } from "@vue-solana/vue/buffer-polyfill";

installSolanaBufferPolyfill();
```

このヘルパーはフレームワークパッケージが提供するため、Vue Solana のトランザクションのサンプルでアプリが `buffer` を直接インストールしたりインポートしたりする必要はありません。

## モジュール `buffer` が外部化された

コンソールに `Module "buffer" has been externalized for browser compatibility` と表示される場合は、アプリでの `buffer` からの直接インポートを、`@vue-solana/vue/buffer-polyfill` または `@vue-solana/nuxt/buffer-polyfill` の `installSolanaBufferPolyfill()` に置き換えてから、開発サーバーを再起動してください。Vite が以前に最適化した依存関係をキャッシュしている可能性があります。

## `ws` による Nuxt SSR の失敗

以前のサーバークライアントは完全なクライアント経由で `@solana/kit` をインポートしていたため、RPC サブスクリプションが構築され、Node の CommonJS パッケージ `ws` が ESM サーバーバンドルに含まれていました。`@vue-solana/nuxt/server` と SSR コンテキストはサブスクリプションを持たない読み取り専用クライアントを使うようになったので、アップグレード後に `nuxt.config.ts` から `vite.ssr.external: ["ws"]` を削除してください。`createSolanaClient()` で独自に構築するサーバークライアントは引き続きサブスクリプションをインストールするため、外部化が必要な場合があります。

## RPC リクエストが 429 で失敗する

`429`（または `Too many requests` のような JSON-RPC メッセージ）は、RPC プロバイダーのレート制限がリクエストを実行前に拒否したことを意味します。まず再試行/フェイルオーバートランスポートを確認してください。`endpoints` と `transport` を `createSolanaPlugin()`、`createSolanaClient()`、または `createServerSolanaClient()` に渡すと、レート制限された読み取りが待機して次のエンドポイントを試します。

```ts
createSolanaPlugin({
  cluster: "mainnet",
  endpoint: "https://primary-rpc.example.com",
  endpoints: ["https://fallback-rpc.example.com"],
  transport: {
    retry: { maxAttempts: 4, backoffMs: 250 },
    failover: { strategy: "ordered" },
  },
});
```

デフォルト設定では再試行がないため、`429` は `RPC_FAILURE` として現れます。書き込みはデフォルトでは再送されません。`sendTransaction`、`sendRawTransaction`、`requestAirdrop` は、再試行が設定されていても即座に失敗します。二重に送信すると二重支払いや転送の重複が発生する可能性があるためです。同じエンドポイントが `429` を返し続ける場合は、キー付きプロバイダーに移行するか、`endpoints` 全体に読み取りを分散してください。[RPC and Clusters guide](/ja/guides/rpc-and-clusters#retry-and-failover) にすべてのオプションと `RpcTransportError.details` フィールドが記載されています。

## 残高の読み取りが失敗する

よくある原因:

- アドレス文字列が有効な Solana 公開鍵ではない。
- RPC エンドポイントが利用できない、またはレート制限されている。
- ウォレットのアドレスが、設定された RPC エンドポイントとは別のクラスター上にある。

`useRpc()` または `useSolanaRpc()` で、設定されたクラスターとエンドポイントを確認してください。

共有エンドポイントがレート制限されている場合は、[Chainstack または Alchemy](/ja/concepts/clusters#ホスト型-rpc-プロバイダー) の無料キー付きエンドポイントを使うと、アプリに専用クォータとダッシュボードを設けられます。まず devnet で始め、mainnet に移る前にメソッドの利用可否を確認してください。

## Nuxt の自動インポートが見つからない

`@vue-solana/nuxt` が `modules` に含まれていることを確認し、パッケージのインストール後に Nuxt の開発サーバーを再起動してください。

TypeScript が依然として自動インポートを認識しない場合は、Nuxt の型を再生成してください。

```sh
npx nuxi prepare
```

## まだ解決しない場合

上記のどのセクションにも当てはまらない場合は、[既存の Issue](https://github.com/vue-solana/vue-solana/issues) を検索し、パッケージ名とバージョン、お使いの Vue または Nuxt のバージョン、最小限の再現手順、エラーメッセージの全文を含めて [新しい Issue を作成してください](https://github.com/vue-solana/vue-solana/issues/new)。その他の連絡先は [お問い合わせ](/ja/contact) ページをご覧ください。セキュリティの脆弱性については公開 Issue を作成しないでください。
