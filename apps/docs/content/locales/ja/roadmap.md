---
title: ロードマップ
description: Vue Solana で予定されている機能と改善点です。
ogSection: ロードマップ
surroundOrder: 22
---

これらのパッケージは、RPC 読み取り、ウォレットの検出と接続、残高の取得、トランザクション、アカウント読み取り、メッセージ署名、正規化されたエラー処理、Sign In With Solana、トランザクションの一括署名と送信、トランザクションプランニング、SWR キャッシュアダプタ、SPL トークンヘルパー、手数料・コンピュート予算のポリシー、トランザクション診断、トークンポートフォリオ、プログラムクライアント向けのリアクティブアダプタを備え、本番利用できる安定性に達しています。このロードマップは今後の予定を示すもので、特定のリリースには紐付けておらず、インパクトの大きさ順に並べています。

## 監査結果と次のステップ

2026 年 11 月 18 日の監査で挙げた項目は、機能キューの計画を通じて 4.6.0〜4.10.0 でリリースされました。手数料・コンピュート予算のポリシーが 4.6.0、トランザクション診断の統合が 4.7.0、トークン／ポートフォリオの読み取りが 4.8.0、プログラムクライアントのリアクティブ対応が 4.9.0、バンドルと SSR の仕上げが 4.10.0 です。フェーズ 6 で、このサイクルの UI パッケージに関する問いはクローズしました。以下に残る項目は、専用の計画ができてから着手してください。

| 優先度  | 項目                                                                                                                                              | 状況                                                                                                                           | 次のステップ                                                                                                                                                                                                                                                                       |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shipped | 手数料・コンピュート予算のポリシー                                                                                                                | 4.6.0 で `resolveFeePolicy()`、`useComputeBudget()`、`useFeePolicy()`、`useSolanaComputeBudget()` によりリリース済み           | Kit のコンピュート予算セッターの上に置くポリシーで、支出上限はローカルで適用します。署名も送信も行いません。[トランザクション](/ja/guides/transactions)を参照してください。                                                                                                        |
| Shipped | トランザクション診断の統合                                                                                                                        | 4.7.0 で `@vue-solana/core/diagnostics`、`useTransactionDiagnostics()`、`useSolanaTransactionDiagnostics()` によりリリース済み | 履歴、シミュレーション、エラー、手数料予算、アプリが渡すラベルを、純粋かつ RPC なしで 1 つのレポートに統合します。[エラー](/ja/guides/errors)を参照してください。                                                                                                                  |
| Shipped | トークン／ポートフォリオの読み取り                                                                                                                | 4.8.0 で `getTokenPortfolio()`、`useTokenPortfolio()`、`useSolanaTokenPortfolio()` によりリリース済み                          | まずクラシック SPL トークンに対応し、Token-2022 はオプトインのサブパスに残します。[アカウント読み取り](/ja/guides/account-reads)を参照してください。                                                                                                                               |
| Shipped | プログラムクライアントのリアクティブ対応                                                                                                          | 4.9.0 で `useProgramAccount()`、`useProgramEvents()`、`useProgramInstruction()` によりリリース済み                             | Codama が生成したクライアントを囲むリアクティブアダプタです。コード生成やレジストリは行いません。[アカウント読み取り](/ja/guides/account-reads)を参照してください。                                                                                                                |
| Shipped | バンドルと SSR の仕上げ                                                                                                                           | 4.10.0 でリリース済み                                                                                                          | 暗号処理を含まない iOS ウォレット検出により、プラグインの eager import が約 20% 削減されました。SSR の読み取りパターンも文書化され、サイズガードは維持されています。[RPC とクラスター](/ja/guides/rpc-and-clusters)を参照してください。                                            |
| Shipped | トランザクションシミュレーションのヘルパー                                                                                                        | 4.3.0 で `simulateTransaction()`、`useSimulateTransaction()`、`useSolanaSimulateTransaction()` によりリリース済み              | 記録は [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md) にアーカイブ済みです。                                                                                                        |
| Shipped | Nuxt サーバー RPC ユーティリティ                                                                                                                  | 4.4.0 で `@vue-solana/nuxt/server`（`createServerSolanaClient()`、`useServerSolanaClient()`）として実装済み。                  | 詳細は Nuxt パッケージのドキュメント「SSR 中のサーバー側 RPC」を参照してください。                                                                                                                                                                                                 |
| Shipped | トランザクション履歴                                                                                                                              | 4.5.0 で `getTransactionHistory()`、`useTransactionHistory()`、`useSolanaTransactionHistory()` によりリリース済み              | 記録は [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md) にアーカイブ済みです。                                                                                                                  |
| Decided | UI コンポーネントパッケージ                                                                                                                       | このサイクルではクローズ済み。`@vue-solana/ui` パッケージは作りません                                                          | コピー可能なレシピを維持し、要望は [UI レシピのフォーム](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml) で収集します。[決定の記録](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md)も参照してください。 |
| 後回し  | バージョン管理されたドキュメント、iOS ウォレットプロバイダの追加、Anchor ヘルパー、デスクトップネイティブウォレット、高度なアカウントインデックス | 未実装または延期。API やアーキテクチャの大きなコミットメントが必要です                                                         | それぞれ専用の計画ができるまでここに残します。                                                                                                                                                                                                                                     |

古い項目のうち 2 つは既に対応済みです。リアルタイムサブスクリプションは `useSubscription()`、`useTrackedData()`、SWR アダプタで実装されています。`plans/deferred/native-wallet-plan.md` でチェック済みの「デスクトップネイティブウォレット」は、実装ではなく延期の決定を記録したものです。SWR アダプタは依存なしのままです。TanStack Query アダプタは、複数のアプリが同じキャッシュと更新の配線を重複させ始めるまで計画しません。

## トランザクション

### トランザクションシミュレーションのヘルパー

リリース済み：core の `simulateTransaction()`、Vue の `useSimulateTransaction()`、Nuxt の `useSolanaSimulateTransaction()` が送信前にトランザクションをシミュレーションし、SOL を消費せずに手数料、アカウントの変化、失敗の可能性をアプリ側でプレビューできます。

### 手数料・コンピュート予算のポリシー

4.6.0 でリリース済み：core の `resolveFeePolicy()`、Vue の `useComputeBudget()` と `useFeePolicy()`、Nuxt の `useSolanaComputeBudget()` が、Kit のコンピュート予算セッターの上で予算を選択して上限を設けます。値は保証ではなく推定であり、支出上限はローカルで適用され、ヘルパーが署名や送信を行うことはありません。[トランザクション](/ja/guides/transactions)を参照してください。

### トランザクション診断の統合

4.7.0 でリリース済み：core の `buildDiagnosticReport()` と `createTransactionDiagnostics()`、Vue の `useTransactionDiagnostics()`、Nuxt の `useSolanaTransactionDiagnostics()` が、履歴、シミュレーション、正規化されたエラー、手数料予算、アプリが渡すプログラムラベルを 1 つのレポートに統合します。ビルダーは純粋で RPC を使わず、命令のデコード、メモの解釈、リトライは行いません。[エラー](/ja/guides/errors)を参照してください。

## アカウント読み取り

### トークンポートフォリオ

4.8.0 でリリース済み：`getTokenPortfolio()` がクラシック SPL トークンアカウントを mint ごとに集計し、解決済みの decimals、UI 表示用の数量、合計を返します。`useTokenPortfolio()` と `useSolanaTokenPortfolio()` がリアクティブな読み取りを提供します。Token-2022 はオプトインの `@vue-solana/core/token-portfolio-2022` サブパスに残り、価格やメタデータはアプリ側の責務です。[アカウント読み取り](/ja/guides/account-reads)を参照してください。

### 生成されたプログラムクライアント

4.9.0 でリリース済み：`useProgramAccount()`、`useProgramEvents()`、`useProgramInstruction()` が、Codama が生成したクライアントを、リアクティブなデコード済み読み取り、ライブイベント、明示的な `send()` で包みます。IDL の解析、コード生成、プログラムレジストリ、自動送信はありません。[アカウント読み取り](/ja/guides/account-reads)を参照してください。

## バンドルと SSR

4.10.0 でリリース済み：iOS ウォレットの検出は暗号処理を含まない `@vue-solana/core/ios-wallet-discovery` エントリへ移り、暗号化されたディープリンクとコールバックのコードは必要時に読み込まれるため、`createSolanaPlugin` の eager import が約 20% 削減されました。読み取り系のコンポーザブルは SSR 中も不活性のままで、サーバー側の読み取りパターンは文書化され、`wallet`、`payer`、`payerSecretKey` が公開ランタイム設定に入ることはありません。[RPC とクラスター](/ja/guides/rpc-and-clusters)を参照してください。

## エコシステムとの連携

### デスクトップネイティブウォレットのサポート

統一されたウォレットフローを通じた、プロトコルリンクによるデスクトップネイティブウォレットのサポート。

### iOS ウォレットプロバイダの追加

現在の Phantom、Solflare、Backpack のユニバーサルリンクに加えて、より多くの iOS ブラウザウォレットをサポートします。

### Anchor プロバイダとプログラム用ヘルパー

Anchor プロバイダと、Anchor プログラムのアカウントおよび命令のためのヘルパー。

### ウォレットモーダルまたは UI パッケージ

このサイクルではクローズ済みです。ウォレットとトランザクションのガイドにあるコピー可能なレシピを既定の回答とし、要望は [UI レシピのフォーム](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml) で収集します。需要と担当者の条件が将来満たされた場合、最初のパッケージはオプトインでスタイルなしのスロット駆動 `@vue-solana/ui@0.x` になります。[UI の決定記録](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md)も参照してください。

### Nuxt サーバー RPC ユーティリティ

4.4.0 で実装：`@vue-solana/nuxt/server` の `createServerSolanaClient()` と `useServerSolanaClient()` が、秘密情報を公開せずに Nitro サーバールートから Solana データを読み取ります。

### バージョン管理されたドキュメント

バージョン管理されたドキュメント: Kit の道筋へまだ移行していない利用者向けに、`/v1/` 以下にアーカイブされたレガシードキュメントのビルド、`v1 | latest` のドロップダウン、旧 URL からのリダイレクトを用意します。

## 耐障害性と高度なパターン

### RPC プロバイダのフェイルオーバー

opt-in の HTTP 再試行とエンドポイントフェイルオーバー：`endpoints` は `endpoint` の後に順序付けられたフォールバックを追加し、`transport` は `ordered` または `round-robin` 戦略で上限付きの再試行/バックオフを設定します。デフォルトの単一エンドポイント・単一試行の動作は変わらず、ミューテーションはデフォルトポリシーでは再送されず、WebSocket サブスクリプションは単一の `wsEndpoint` を維持します。[RPC とクラスター](/ja/guides/rpc-and-clusters#retry-and-failover)を参照してください。

### 高度なアカウントインデックス

プログラムアカウントの高度なインデックスパターンとキャッシュ。
