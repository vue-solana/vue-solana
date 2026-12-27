---
title: "アカウント読み取り"
description: "Vue または Nuxt から、残高、アカウントデータ、プログラムアカウント、署名ステータスを安全に読み取ります。"
ogSection: ガイド
surroundOrder: 9
---

Vue Solana には、Solana の一般的な読み取り経路に対応するコンポーザブルが含まれています。残高、アカウント情報、プログラムアカウント、署名ステータスです。

トランザクションに署名せずにチェーン状態を読み取る必要がある場合は、このガイドを参照してください。

## アドレスの解析

フレームワークに依存しないコードでは、`parseAddress()` を使って Solana アドレスを正規化できます。

```ts
import { parseAddress } from "@vue-solana/core/address";
import { createSolanaClient } from "@vue-solana/core/kit";

const address = parseAddress("11111111111111111111111111111111");

if (address) {
  const client = createSolanaClient({ cluster: "devnet" });
  const { value: lamports } = await client.rpc.getBalance(address).send();
}
```

`parseAddress()` は `Address`、アドレス文字列、ref 風オブジェクト、getter、`null`、`undefined` を受け取ります。不正なアドレス文字列は `INVALID_ADDRESS` をスローします。

## Vue で残高を読み取る

```vue
<script setup lang="ts">
import { computed, ref } from "vue";
import { useBalance } from "@vue-solana/vue/useBalance";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useBalance(address);

const errorMessage = computed(() => {
  switch (error.value?.code) {
    case "INVALID_ADDRESS":
      return "Enter a valid Solana address.";
    case "RPC_FAILURE":
      return "Unable to load the balance.";
    default:
      return null;
  }
});
</script>

<template>
  <section>
    <p>Lamports: {{ balance ?? "Unknown" }}</p>
    <p v-if="loading">Loading...</p>
    <p v-if="errorMessage">{{ errorMessage }}</p>
    <button type="button" @click="refresh">Refresh</button>
  </section>
</template>
```

## アカウント情報を読み取る

単一のアカウントには `useAccountInfo()` を使用します。

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useAccountInfo } from "@vue-solana/vue/useAccountInfo";

const address = ref("PASTE_A_SOLANA_ADDRESS");
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
});
</script>
```

このコンポーザブルは正規化されたアカウントデータ（`executable`、`lamports`、`owner`、`space`、デコード済みの `data` バイト列）を返し、アドレスが `null` または不正になったときは古い状態をクリアします。必要に応じて `refresh()` を呼び出すとアカウントを再読み取りできます。

`subscribe: true` を渡すと、`accountNotifications` でアカウントをライブ更新できます。ライブモードはオプトイン（既定は `false`）で、RPC サブスクリプション（`wsEndpoint`）を持つクライアントが必要です。コンポーネントのスコープ破棄時に自動的に停止します。`refresh()` は失敗時に reject し、空/不正なアドレスでは `null` を返す挙動のままです。

```ts
const { accountInfo, loading, error, refresh } = useAccountInfo(address, {
  commitment: "confirmed",
  subscribe: true,
});
```

## プログラムアカウントを読み取る

プログラム ID が所有するアカウントには `useProgramAccounts()` を使用します。

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useProgramAccounts } from "@vue-solana/vue/useProgramAccounts";

const programId = ref("PASTE_A_SOLANA_PROGRAM_ID");

const { accounts, loading, error, refresh } = useProgramAccounts(programId, {
  commitment: "confirmed",
  filters: [{ dataSize: 165 }, "tokenAccountState"],
  dataSlice: { offset: 0, length: 32 },
  sortResults: false,
});
</script>
```

> 警告: プログラムアカウントのスキャンは高コストになる可能性があります。絞り込んだフィルタ、`dataSlice`、`tokenAccountState`/memcmp/data-size フィルタを使い、順序が不要な場合は `sortResults: false` を指定してください。本番環境の読み取りには、キャッシュ、ページネーション、インデックス、または専用の RPC インフラストラクチャも追加してください。

## 生成されたプログラムクライアント

生成された Kit/Codama クライアントは、アカウント、イベント、命令のエンコードとデコードをすでに知っています。Vue Solana はこれらのコーデックをそのまま受け取ります。`ProgramCodec` に必要なのは `decode(bytes)` メソッドだけなので、IDL パーサー、コード生成、プログラムレジストリは不要です。

```ts
import { address } from "@vue-solana/core/kit";
import {
  fetchProgramAccount,
  subscribeProgramAccount,
  subscribeProgramEvents,
} from "@vue-solana/core/program-client";
import { getCounterDecoder, getCounterEventDecoder } from "./generated";

const programId = address("PASTE_A_PROGRAM_ID");
const counterAddress = address("PASTE_A_PROGRAM_ACCOUNT_ADDRESS");
const accountInput = { address: counterAddress, codec: getCounterDecoder(), programId };

const snapshot = await fetchProgramAccount(client, accountInput, { commitment: "confirmed" });
const stopAccount = await subscribeProgramAccount(client, accountInput, (next) => {
  console.log(next.slot, next.data);
});
const stopEvents = await subscribeProgramEvents(
  client,
  { programId, codec: getCounterEventDecoder() },
  ({ events, signature }) => console.log(signature, events),
);
```

`ProgramAccountSnapshot` には `address`、`data`、`slot`、`exists` と、利用可能な場合は `owner` と `lamports` が含まれます。不正なアドレスやコーデックは `INVALID_INPUT`、必要な RPC メソッドを持たないクライアントは `MISSING_CLIENT_CAPABILITY`、通信やデコードの失敗は `RPC_FAILURE` を報告します。読み取りとサブスクリプションは `commitment` と `abortSignal` に対応します。

Vue や Nuxt では、コンポーザブルがリアクティブな入力、古い処理の置き換え、サブスクリプションの解除を行います。

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useProgramAccount } from "@vue-solana/vue/useProgramAccount";
import { useProgramEvents } from "@vue-solana/vue/useProgramEvents";
import { useProgramInstruction } from "@vue-solana/vue/useProgramInstruction";

const accountInput = ref({ address: counterAddress, codec: getCounterDecoder(), programId });
const account = useProgramAccount(accountInput);
const events = useProgramEvents(() => ({ programId, codec: getCounterEventDecoder() }));
const increment = useProgramInstruction({
  args: { amount: 1n },
  create: (args) => program.instructions.increment(args),
});

async function submit() {
  const { signature } = await increment.send();
  await increment.refresh();
  console.log(signature, increment.confirmation.value);
}
</script>
```

`useProgramAccount()` は `data`、`status`、`error`、`refresh()` を公開します。一度きりの読み取りには `subscribe: false` を指定してください。`useProgramEvents()` は最新のイベントバッチを保持し、入力が変わるとストリームを閉じます。`useProgramInstruction()` は `send()` を呼ぶまで送信せず、`pending` から `confirmed` へ遷移し、`refresh()` は最後の署名の確認ステータスを読み取ります。`refresh()` が失敗すると `error` になり、その後の成功した `refresh()` で解除されます。Nuxt のエイリアスは `useSolanaProgramAccount()`、`useSolanaProgramEvents()`、`useSolanaProgramInstruction()` です。

## トークンポートフォリオ

`useTokenPortfolio()` は所有者の従来の SPL トークンアカウントを集約し、mint アカウントが利用できる場合は decimals を解決して、`items`、`byMint`、`totals`、`loading`、`error`、`refresh()` を公開します。所有者が変わると再読み取りし、クライアントが対応していれば slot 通知で無効化します。

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";

const owner = ref("PASTE_A_SOLANA_ADDRESS");
const { items, totals, loading, error, refresh } = useTokenPortfolio(owner);
</script>
```

アカウント一覧はインデックスではなく RPC の `getTokenAccountsByOwner` 呼び出しから取得します。価格とトークンのメタデータはアプリ側の責務です。代わりに Token-2022 用の個別の読み取りを使うには `{ includeToken2022: true }` を渡してください。

`portfolio` は `unresolvedMints` を含む完全な結果を公開します。`items`、`byMint`、`totals` は最新の成功した読み取りからのみ導出されます。更新の失敗やオーナーの変更があった場合は、新しい `error` の隣に古い金額を表示せず、これらの値をクリアします。`commitment`、`invalidateOnSlot`、`includeToken2022` は ref と getter を受け取り、変更すると読み取りを再実行します。`refresh()` は `useRequest` 由来のため、失敗時に拒否せず `undefined` で解決します。UI では `error` を表示してください。

スロットによる無効化が有効な場合、`slotStatus` と `slotError` がサブスクリプションの状態を報告します。読み取り中に届いたスロット通知は、1 回の後続読み取りにまとめられます。オーナーが `null` の場合、読み取りとスロットサブスクリプションの両方が無効になります。

## 署名ステータスを読み取る

既知のトランザクション署名を追跡するには `useSignatureStatus()` を使用します。

```vue
<script setup lang="ts">
import { ref } from "vue";
import { useSignatureStatus } from "@vue-solana/vue/useSignatureStatus";

const signature = ref("PASTE_A_TRANSACTION_SIGNATURE");
const { status, error, refresh, stopPolling } = useSignatureStatus(signature, {
  pollIntervalMs: 2_000,
});
</script>
```

ポーリングは短時間の進捗表示 UI に使用してください。トラフィックの多いページで無期限にポーリングすることは避けてください。

## Nuxt の自動インポート

Nuxt は同じ読み取りヘルパーを自動インポートされるコンポーザブルとして公開します。

- `useSolanaBalance()`
- `useSolanaAccountInfo()`
- `useSolanaProgramAccounts()`
- `useSolanaTokenPortfolio()`
- `useSolanaSignatureStatus()`

```vue
<script setup lang="ts">
const address = ref("PASTE_A_SOLANA_ADDRESS");
const { balance, loading, error, refresh } = useSolanaBalance(address);
</script>
```

Nuxt のコンポーザブルは SSR 中に呼び出すことができ、ハイドレーションによって実際のクライアントコンテキストが提供されるまでは不活性な状態を返します。データがブラウザ専用のコンテキストに依存する場合は、クライアントのライフサイクルフックまたはユーザー操作からネットワーク更新をトリガーしてください。

## null と不正な入力

アドレス、プログラム ID、または署名が `null` の場合、読み取り系コンポーザブルは RPC を呼び出さずに状態をクリアします。

不正なアドレス文字列は古いデータをクリアし、`error` を設定し、RPC メソッドを呼び出しません。ユーザー向けのメッセージには `error.value.code` で分岐してください。解析できないアドレスは `INVALID_ADDRESS` を報告します。

## 更新とエラーのセマンティクス

`useBalance`、`useAccountInfo`、`useProgramAccounts`、`useTokenAccounts`、`useTokenBalance` は同じステートマシンを共有しているため、間違えやすい 3 つのケースでも同じように動作します。

**`refresh()` は失敗時に reject します（resolve しません）。** 成功時は新しい値で resolve し、入力が空の場合は `null` で resolve し、それ以外の場合は正規化された `SolanaError` で reject します。`@click="refresh"` のようにそのまま書く場合は Vue が reject を握りつぶすため問題ありませんが、手書きのコードでは処理する必要があります。

```ts
// No error state on a rejected promise, so this silently does nothing useful.
await refresh();

// Await it and report.
try {
  await refresh();
} catch (cause) {
  console.error(cause);
}
```

`useRequest()` は例外で、その `refresh()` は reject せず、試行結果で resolve します。

**読み取りが失敗するとデータは空の値に戻ります。** 以前に読み込んだ残高が新しいエラーの横に残り続けることはありません。最新データでないのに最新データのように見えてしまうためです。何を描画するかは `error` で分岐して判断してください。

```vue
<template>
  <UAlert v-if="error" color="error" variant="subtle" :title="errorMessage" />
  <p v-else-if="loading">Loading…</p>
  <p v-else>Lamports: {{ balance ?? "—" }}</p>
</template>
```

**`useTokenBalance` の結果は読み取り専用です。** その `balance` と `decimals` は 1 回の読み取りから導出された computed ref です。読み取ることはできますが、代入しても効果はありません。

## RPC コストのチェックリスト

- 可能な場合は単一アカウントの直接読み取りを優先してください。
- プログラムアカウントのスキャンにはフィルタを使用してください。
- アカウントデータの一部だけが必要な場合は `dataSlice` を使用してください。
- ランディングページやすべてのルート遷移からの広範なスキャンは避けてください。
- 公開 RPC エンドポイントでは攻撃的なポーリング間隔を避けてください。
- 多くのユーザーが繰り返し要求するデータはキャッシュするかインデックス化してください。
