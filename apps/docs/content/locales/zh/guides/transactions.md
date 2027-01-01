---
title: "交易"
description: 使用 Vue Solana 签署、发送、确认并处理交易状态。
ogSection: 指南
surroundOrder: 10
---

Vue Solana 提供了感知钱包的钱包提交辅助函数，以及用于响应式交易状态的组合式函数。

本指南涵盖 Vue Solana 的边界：钱包能力检查、签名、发送、确认和错误。请使用从 `@vue-solana/vue/kit`（Nuxt 应用使用 `@vue-solana/nuxt/kit`）重新导出的 Kit 辅助函数和你的程序客户端的指令辅助函数来构建交易消息。

## Core 发送辅助函数

当你已经拥有 Kit 客户端、钱包和原始 wire 交易字节时，请使用来自 `@vue-solana/core/transaction` 的 `signAndSendTransaction()`。

```ts
import { signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction, {
  skipPreflight: false,
});
```

该辅助函数返回 RPC 签名字符串。

对于 Android Mobile Wallet Adapter 钱包，Vue Solana 会在可用时优先使用 `signTransaction`，并通过 `client.rpc.sendTransaction(...).send()` 在应用侧提交 RPC，这样应用拥有提交过程，并能在钱包切换后可靠返回 RPC 签名。

## 模拟交易

使用 `@vue-solana/core/transaction` 中的 `simulateTransaction()`，可以在提交前预览原始 wire 交易。该辅助函数返回规范化的 `err`、`logs`、`fee`、lamport 与 token 余额变化、loaded addresses、return data 和 units consumed。非 null 的 `err` 是以数据形式返回的模拟失败；只有无效输入或 RPC／传输失败才会 reject。模拟不会提交交易，也不保证将来一定会被打包。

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

`useSimulateTransaction()` 将相同结果作为 `data` 暴露，`status` 的取值为 `idle`、`simulating`、`simulated` 和 `error`。它遵循共享的 action-state 模式，不需要 `payer`。在 Nuxt 中，无需导入即可调用 `useSolanaSimulateTransaction()`。

## 费用与计算预算策略

使用 `@vue-solana/core/fee-policy` 中的 `resolveFeePolicy()`，从 Kit 交易消息中选择计算单元上限和价格。该函数返回应用了计算预算指令的新消息，以及解释该预算的报告。如果已有模拟结果，请传入该结果；否则可以使用客户端的 `rpc.simulateTransaction` 来估算 Kit 资源限制。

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

预设模式为 `economy`、`standard` 和 `priority`。`computeUnitBufferPercent` 在观测到的单元数上增加余量，`maxMicroLamportsPerComputeUnit` 限制每个计算单元的价格，`maxLamports` 通过降低优先费用来限制估算的总费用。这些本地限制由该函数执行，并非网络保证。高于 `maxLamports` 的基础费用无法通过限制消除，报告中的 `capped` 和 `cappedBy` 字段说明实际应用了哪些限制。所有费用和单元数值都是估算值，而不是发送时的承诺。

`useComputeBudget()` 暴露 `budget`、`message`、`status`、`error`、`loading`、`apply()`、`refresh()` 和 `reset()`。当响应式来源变化或作用域销毁时，它会取代进行中的工作。在 Nuxt 中，无需导入即可调用 `useSolanaComputeBudget()`。两层都不会对消息签名或发送。

## 发送策略

当消息准备发送、并且你需要一个建议性决策时，使用 `@vue-solana/core/fee-policy` 中的 `resolveSendPolicy()`：应用费用策略、报告 blockhash 新鲜度，并记录应用应等待的确认级别。它返回新消息、费用预算（当跳过 `fee` 时为 `null`）、生命周期状态、确认意图和说明。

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

`lifetime.status` 为 `fresh`、`stale` 或 `unknown`。传入 `currentBlockHeight` 可进行新鲜度检查；省略时状态为 `unknown`。将 `fee` 设为 `null` 可跳过费用调整，同时仍获得生命周期和确认指导。该 helper 不会签名、发送、重发或轮询确认。Kit 的 executor 可能在提交期间替换 blockhash，而且 `confirmation` 只是给 `useTransactionConfirmation()` 的指导，不是发送时承诺。

`useSendPolicy()` 暴露 `message`、`budget`、`lifetime`、`confirmation`、`notes`、`status`、`error`、`loading`、`apply()`、`refresh()` 和 `reset()`。当响应式来源变化或作用域被销毁时，它会替换进行中的工作，并在 SSR 中保持惰性。在 Nuxt 中可直接调用 `useSolanaSendPolicy()`，无需导入。

## 交易历史

使用 `@vue-solana/core/transaction-history` 中的 `getTransactionHistory()`，可以在不获取解析后交易的情况下列出某个地址发生的事情。每一项都是签名元数据：`signature`、`slot`、可选的 `blockTime`、`err`、可选的 `memo` 和可选的 `confirmationStatus`。非 null 的 `err` 是以数据形式返回的失败交易。满页时 `hasMore` 为 true 并暴露 `nextBefore`；将其作为 `before` 传回即可加载更早的交易。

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

`useTransactionHistory()` 会监听 ref 或 getter 地址，丢弃过期请求，并在作用域销毁时中止进行中的请求。它的 `status` 值为 `idle`、`loading`、`loaded`、`error`。在 Nuxt 中，无需导入即可调用 `useSolanaTransactionHistory()`。

## 确认签名

当你需要等待已提交签名达到某个 commitment 级别时，请使用 `confirmTransactionSignature()`。

```ts
import { confirmTransactionSignature } from "@vue-solana/core/transaction";

const confirmation = await confirmTransactionSignature(client, signature, {
  commitment: "confirmed",
  timeoutMs: 60_000,
});

console.log(confirmation.signature, confirmation.commitment);
```

确认默认使用 `confirmed` commitment 和 60 秒超时。它会轮询 `client.rpc.getSignatureStatuses([signature]).send()`，因此交易必须已经提交。

对于支持 WebSocket subscription 的浏览器客户端，可以通过 `useTransactionConfirmation({ subscribe: true })` 或 `@vue-solana/core/transaction-confirmation-live` 中的 `confirmTransactionSignatureLive()` 启用实时确认。它不再轮询，而是订阅 `rpcSubscriptions.signatureNotifications()` 并与首次 `getSignatureStatuses()` 检查竞速；组件 scope 释放时，composable 会中止进行中的等待。

```ts
const confirmation = useTransactionConfirmation({ subscribe: true, commitment: "confirmed" });

await confirmation.confirm(signature);
```

实时确认要求客户端提供 `rpcSubscriptions.signatureNotifications`。只读 SSR 客户端会立即以 `MISSING_CLIENT_CAPABILITY` 失败，并提示设置 `subscribe: false` 以使用 HTTP 轮询。

## 客户端发送交易

`createSolanaClient()` 默认组合 `@solana/kit-plugin-rpc` 的官方交易 stack：`solanaRpc()` 和 `rpcAirdrop()`。`solanaRpc()` 会自行安装 transaction planner 以及 plan-signing 和 plan-sending executor。旧的 custom fallback sender 不再使用。

当 client 应在不显示 wallet popup 的情况下 plan、sign、submit 和 confirm 时，使用 `useSendTransaction()` 或 `useSendTransactions()`。官方 executor 会获取新的 blockhash、处理 resource limit 和 preflight、使用 client signer 签名、通过 RPC 提交并等待 `confirmed`。只有 send-and-confirm 操作完成后，composable 才会将 `status` 设为 `sent`。单笔结果在 `data.context.signature` 提供签名，batch 结果包含 plan result tree。

使用 `payer` 或 `payerSecretKey` 配置 direct core/Vue client；client-sent 路径需要 `payer`。`payerSecretKey` 是 base64 编码的 64 字节 Ed25519 keypair，只适合 trusted development 或 server flow。永远不要把 raw secret 或 `payerSecretKey` 放入 Nuxt public runtime config，也不要把有资金的 keypair 暴露给 end-user browser。

钱包流程是分开的：`useSignAndSendTransaction()` 默认在 RPC submission 后返回，也可以在传入 `confirm: true` 时等待所选 commitment。当 connected user 必须在 wallet 中批准每笔交易时，请保持这种行为。

## 构建真实的 Devnet 转账

此示例在 devnet 上创建一笔很小的系统转账。它构建一条 Kit v0 交易消息，并将其序列化为 Vue Solana 交给钱包签署的 wire 字节。

创建或序列化交易的浏览器应用，应在交易代码运行前初始化一次 Vue 包的 Buffer polyfill：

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

`createTransferTransaction` 返回原始 wire 交易字节（`Uint8Array`），这正是 `SolanaWallet.signTransaction` 和 `useSignAndSendTransaction()` 所接受的格式。

测试时使用 devnet SOL。从非常小的值开始，例如 `1_000` lamports（`0.000001` SOL）。验证教程或示例流程时，永远不要使用包含真实资金的钱包。

## Vue 签署并发送流程

当 Vue 组件需要响应式状态、错误和可选确认时，请使用 `useSignAndSendTransaction()`。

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

`status` 会区分提交和确认。返回 `signature` 表示交易已提交到 RPC。`confirmation` 表示已提交的签名达到了请求的 commitment。如果提交后确认超时，请继续显示签名，并在重试前检查其状态。

### 钱包请求的输入与返回值

钱包签名流程接受符合 Solana 交易 schema 的原始 `Uint8Array` wire 字节作为交易输入。使用 `@vue-solana/vue/kit` 中的辅助函数构建它们（或从 base64/base58 RPC 响应中解码）；此处不接受 base64 字符串、交易对象和指令列表。

```ts
import { compileTransaction, getTransactionEncoder } from "@vue-solana/vue/kit";

const transaction: Uint8Array = getTransactionEncoder().encode(compileTransaction(message));
await execute(transaction);
```

`useSignMessage()` 接受要签名的原始消息字节。每个钱包发送请求还接受 Kit 的 `SendTransactionOptions`：

| Option                | Description                                                                 |
| --------------------- | --------------------------------------------------------------------------- |
| `skipPreflight`       | 发送前跳过 preflight 模拟。                                                 |
| `maxRetries`          | RPC 节点重试次数（`bigint`）。                                              |
| `minContextSlot`      | 交易中任何 blockhash 或 nonce 已知存在的 slot；早于该 slot 发送可能被拒绝。 |
| `preflightCommitment` | 用于 preflight 模拟的 commitment。                                          |

返回形态：

- `useSignMessage().execute(bytes)` resolve 为 `{ signedMessage, signature }`，两者均为 `Uint8Array`。
- `useSignTransactions().execute(transactions)` resolve 为已签名的 `Uint8Array[]`（也以 `signedTransactions` 暴露）；单笔交易请传入单元素数组。
- `useSignAndSendTransaction().execute(transaction)` resolve 为已提交的 `signature` 字符串；配合 `confirm: true` 时还会填充 `confirmation`。
- `useSignAndSendTransactions().execute(transactions)` resolve 为签名组成的 `string[]`（也以 `signatures` 暴露）。

钱包可能在签名前修改消息或交易（例如添加自己的指令或更改 fee payer），Wallet Standard 明确允许这样做。请重新读取返回的 `signedMessage` 或已签名交易字节，而不要假设它们与你的输入逐字节一致。

## 多签名者消息签名

当一条消息需要来自多个来源的签名时——例如除了已连接钱包之外，还需要服务器端共同签名者或程序额外的签名者——可以在规划和发送之间使用 `useSignTransactionMessageWithSigners()`（Nuxt 中为 `useSolanaSignTransactionMessageWithSigners()`）。它自身绝不提交交易。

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

签名分两个阶段执行：修改型签名者先运行（非钱包修改型签名者按顺序运行，然后已连接钱包通过 `resolveWalletTransactionSigner()`——一个 Kit `TransactionModifyingSigner`——最后运行（如果其地址仍是必需签名者），钱包对 `messageBytes` 的改写与其签名成对保留），随后部分签名者并发签署最终消息 bytes。对于每个必需地址，优先级依次是：已附加的签名者、`extraSigners`、已连接钱包、`client.payer` / `client.identity`；没有手续费支付者时回退到第一个客户端签名者、钱包签名者或池签名者。`createNoopSigner()` 用 `null` 覆盖其必需槽位（非占位符的未签名槽位会以 `INVALID_INPUT` 拒绝，签名词典中多余的键会被剔除，因此槽位不会错位），因此部分签名后的字节可以直接交给外部共同签名者。仅用于发送的签名者会被忽略；已选择但未连接或不能 `signTransaction()` 的钱包只会在未覆盖的必需签名需要它时才被咨询；当没有选择钱包（`wallet` 为 `null`）时，仅靠 `extraSigners` 和客户端签名者也能完成签名。

把 `partialWireBytes` 发送给你的共同签名服务，用 `getTransactionDecoder()` 解码返回的字节，把它的签名合并进 `partiallySigned.signatures`，用 `assertIsFullySignedTransaction()` 确认完整性后，通过你自己的 RPC 客户端显式提交：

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

更新的 `sign()` 调用会中止之前的 `AbortSignal` 并忽略其状态更新；`reset()` 会中止进行中的签名并重置 `signedTransaction`、`status`（`"idle"`）和 `error`；作用域销毁会中止进行中的签名并清空 `signedTransaction`，且不写入 `status` 或 `error`；`sign(message, extraSigners, { abortSignal })` 可取消单次调用。被取消的调用绝不会写入 `error` 或设置 `"error"` 状态，而是始终以中止原因（`signal.reason`，默认为 `AbortError`——绝不会是 `WALLET_FAILURE`）拒绝，即使钱包弹窗稍后才有结果。错误使用以下错误码：无效输入、无效的 `extraSigners`、既无手续费支付者也无可回退签名者、账户切换、部分签名者省略自身签名、修改器结果无效、非钱包签名者意外失败（用户拒绝错误仍映射为 `USER_REJECTED`），或选择了无关钱包时存在未覆盖签名者，抛出 `INVALID_INPUT`；未选择钱包时存在未覆盖签名抛出 `NO_WALLET_SELECTED`；未覆盖的必需签名需要所选钱包，而它未连接或缺少 `signTransaction()` 时抛出 `WALLET_NOT_CONNECTED` / `WALLET_FEATURE_UNSUPPORTED`；钱包桥接抛出 `USER_REJECTED` / `WALLET_FAILURE` / `INVALID_SIGNATURE`。

## 浏览器链接

浏览器链接应与你的应用使用的集群匹配。

```ts
function explorerUrl(signature: string, cluster: string) {
  const suffix = cluster === "mainnet" || cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
```

对于 devnet，链接应类似 `https://explorer.solana.com/tx/SIGNATURE?cluster=devnet`。`mainnet` 和旧别名 `mainnet-beta` 链接都会有意省略 cluster 查询参数。

## 通用交易状态

当你的异步交易类操作不适合内置签署/发送辅助函数时，请使用 `useTransaction()`。

```ts
import { useTransaction } from "@vue-solana/vue/useTransaction";

const { status, error, execute } = useTransaction(async () => {
  return await submitCustomFlow();
});
```

`useTransaction()` 为自定义流程集中管理 loading、success、error 和 timeout 状态。

## Nuxt 自动导入

Nuxt 暴露：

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

请从客户端的用户操作调用交易方法。不要在 SSR 期间触发钱包签名。Nuxt module option 省略了 `payer` 和 `payerSecretKey`；不要把 secret 放入 public runtime config，而应在设置 `clientPlugin: false` 的 client-only Vue plugin 中配置 `payer`。

当你需要确认另一个流程返回的签名时，使用 `useSolanaTransactionConfirmation({ commitment: "confirmed" })` 并调用 `confirm(signature)`。当你希望在超时或重定向后继续检查状态时，使用 `useSolanaSignatureStatus(signature, { pollIntervalMs: 2_000 })`。

## 错误处理

交易辅助函数会将失败标准化为 `SolanaError`。如果你已经有失败交易的数据，可以通过[诊断失败的交易](/zh/guides/errors)将其合并为一个可解释的对象。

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

## 安全检查清单

- 将 client-sent signing key 保存在 trusted server 或明确的 ephemeral demo signer 中；永远不要通过 Nuxt public runtime config 暴露有资金的 secret。
- 打开钱包提示前，向用户展示他们即将签署的内容。
- 没有明确的用户操作时，永远不要签署或发送交易。
- 永远不要请求或处理私钥。
- 显示签名操作前检查钱包能力。
- 将 RPC 和钱包错误视为不可信数据；将它们映射为安全的 UI 消息。
- 超时后，请先检查签名状态再重试，以避免重复提交。
- 即使确认失败或超时，也要在 UI 中保留已提交的签名。
- 链接到正确的 Solana Explorer 集群，避免用户混淆 devnet 和 mainnet 交易。

## UI 配方

Vue Solana 提供可复制的 UI 模式文档，而不是组件库。请先参阅[钱包指南](/zh/guides/wallets)和[交易指南](/zh/guides/transactions)。当前配方包括：

- 连接按钮：钱包指南中的连接操作，在选中钱包前、连接中或已连接时禁用。
- 钱包列表：钱包指南中 `useWallets()` 的发现结果。
- 账户芯片：钱包指南中来自 `useWallet()` 的已连接 `publicKey`。
- 交易状态徽章：交易指南中 `useSignAndSendTransaction()` 的 `status`、`signature` 和 `confirmation`。
- 只读活动列表：交易指南中 `useTransactionHistory()` 的 `items`、`hasMore` 和 `loadMore()`。

请将这些片段复制并调整到自己的组件中。如需请求新配方或扩展现有配方，请提交 [UI 配方请求](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)。请先搜索现有 issue；重复出现的请求将作为是否需要单独 UI 计划的判断依据。
