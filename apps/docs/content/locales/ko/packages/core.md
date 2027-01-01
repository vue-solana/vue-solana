---
title: "@vue-solana/core"
description: 프레임워크 독립 Solana 설정, RPC, 지갑 타입, 트랜잭션 helper입니다.
ogSection: 패키지
surroundOrder: 16
---

[`@vue-solana/core`](https://www.npmjs.com/package/@vue-solana/core)는 Vue Solana 패키지가 사용하는 프레임워크 독립 Solana primitive를 포함합니다.

Vue plugin을 설치하지 않고 Kit client, endpoint helper, 공유 wallet type, Android Mobile Wallet Adapter 등록 helper, iOS browser wallet helper, token account 읽기, transaction helper를 사용하고 싶을 때 이 package를 직접 사용하세요.

`@vue-solana/core`는 현대적인 [`@solana/kit`](https://www.npmjs.com/package/@solana/kit)을 기반으로 합니다. `createSolanaClient()`는 `@vue-solana/core/kit` subpath에 있고, 이 subpath는 `@solana/kit` 전체를 다시 export합니다. legacy `@solana/web3-compat` API와 `web3` subpath는 v2.0.0에서 제거되었습니다 - 전체 before/after 매핑은 [Kit Migration](/ko/guides/migration)을 참고하세요.

## 설치

```sh
pnpm add @vue-solana/core
```

이 package는 ESM만 배포합니다. CommonJS의 `require("@vue-solana/core")`는 `No "exports" main defined`로 실패합니다. import하는 모듈을 ESM으로 바꾸거나, `.cjs` 빌드를 계속 제공하는 `@vue-solana/core@^2`를 사용하세요. [v2에서 v3로 업그레이드](/ko/guides/migration#v2에서-v3로-업그레이드)를 참고하세요.

## 빠른 시작

```ts
import { address } from "@vue-solana/core/kit";
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({ cluster: "devnet" });

const { value: latestBlockhash } = await solana.client.rpc.getLatestBlockhash().send();

console.log(solana.endpoint, latestBlockhash.blockhash);
```

Kit client를 직접 만들 수도 있습니다:

```ts
import { createSolanaClient } from "@vue-solana/core/kit";

const client = createSolanaClient({ cluster: "devnet" });

const slot = await client.rpc.getSlot().send();

console.log(slot); // bigint
```

`createSolanaContext()`는 `{ cluster, endpoint, endpoints, wsEndpoint, client }`를 반환하며, `client`는 `client.rpc`와 `client.rpcSubscriptions`를 갖습니다.

Root export는 계속 지원됩니다. 특정 모듈의 helper만 import하려면 direct subpath export를 사용할 수 있습니다:

```ts
import { createSolanaClient } from "@vue-solana/core/kit";
import { createSolanaContext } from "@vue-solana/core/rpc";
import { parseAddress } from "@vue-solana/core/address";
import { getTokenBalance } from "@vue-solana/core/token-accounts";
import type { SolanaConfig } from "@vue-solana/core/types";
```

Direct subpath:

- `@vue-solana/core/address`
- `@vue-solana/core/buffer-polyfill`
- `@vue-solana/core/types`
- `@vue-solana/core/clusters`
- `@vue-solana/core/diagnostics`
- `@vue-solana/core/errors`
- `@vue-solana/core/fee-policy`
- `@vue-solana/core/ios-wallet`
- `@vue-solana/core/ios-wallet-discovery`
- `@vue-solana/core/kit`
- `@vue-solana/core/mobile-wallet`
- `@vue-solana/core/mobile-wallet-support`
- `@vue-solana/core/program-client`
- `@vue-solana/core/rpc`
- `@vue-solana/core/timeout`
- `@vue-solana/core/transaction`
- `@vue-solana/core/transaction-history`
- `@vue-solana/core/wallet`
- `@vue-solana/core/wallet-standard`
- `@vue-solana/core/token-accounts`
- `@vue-solana/core/token-portfolio`
- `@vue-solana/core/token-portfolio-2022`

## 관련 가이드

- [RPC와 클러스터](/ko/guides/rpc-and-clusters): cluster name, custom RPC endpoint, WebSocket endpoint, client helper를 설정합니다.
- [지갑](/ko/guides/wallets): Wallet Standard 지갑을 검색하고, mobile wallet source를 등록하고, wallet capability를 확인합니다.
- [트랜잭션](/ko/guides/transactions): transaction을 안전하게 서명, 전송, 확인하고 timeout을 처리합니다.
- [Solana Pay](/ko/guides/solana-pay): 결제 요청을 인코딩하고 QR 코드를 렌더링·스캔하며 reference로 정산을 확인합니다.
- [오류](/ko/guides/errors): 안정적인 `SolanaError` code로 분기하고 raw cause를 사용자 UI에서 숨깁니다.

## 설정

```ts
type SolanaCluster = "mainnet" | "mainnet-beta" | "testnet" | "devnet" | "localnet";

type SolanaRpcFailoverStrategy = "ordered" | "round-robin";

interface SolanaRpcTransportConfig {
  retry?: {
    maxAttempts?: number;
    backoffMs?: number;
    maxBackoffMs?: number;
    jitter?: boolean;
    retryOn?: (error: unknown, context: SolanaRpcRetryContext) => boolean;
    onRetry?: (event: SolanaRpcRetryEvent) => void;
  };
  failover?: {
    strategy?: SolanaRpcFailoverStrategy;
    onFailover?: (event: SolanaRpcFailoverEvent) => void;
  };
}

interface SolanaConfig {
  cluster?: SolanaCluster;
  endpoint?: string;
  endpoints?: string[];
  wsEndpoint?: string;
  transport?: SolanaRpcTransportConfig;
  commitment?: Commitment;
  autoConnect?: boolean;
  payer?: TransactionSigner;
  payerSecretKey?: string;
}
```

지원 cluster는 `mainnet`(이전 별칭 `mainnet-beta`), `testnet`, `devnet`, `localnet`입니다. Wallet helper는 `getSolanaChain()`이 cluster에서 파생하는 `solana:devnet` 같은 Wallet Standard chain identifier를 사용합니다. `endpoint`를 생략하면 선택한 cluster의 공개 Solana RPC endpoint를 사용합니다. `wsEndpoint`를 생략하면 RPC endpoint에서 파생됩니다.

`autoConnect` 기본값은 `false`입니다. Vue plugin 또는 Nuxt module에서 활성화하면 Vue Solana는 사용자가 이전에 선택했고 client에서 다시 discovery된 wallet identity만 reconnect합니다. `localStorage["vue-solana:selected-wallet"]`에는 `name`, 가능한 경우 `platform`/`source` 같은 wallet identity metadata만 저장합니다. private key, session data, transaction data를 저장하지 않으며 임의로 설치된 wallet에 연결하지 않습니다.

`payer`는 client fee payer와 client-sent transaction signer로 사용하는 Kit `TransactionSigner`입니다. `payerSecretKey`는 secret key가 먼저 오는 base64 64-byte Ed25519 keypair이며 client 생성 시 address를 파생하고 첫 사용 시 signing key를 import합니다. 그래서 public half가 seed와 맞지 않는 keypair는 client 생성이 아니라 첫 서명 시점에 거부됩니다. address는 검증되지 않은 public half에서 나오므로 첫 서명이 성공할 때까지 `payer.address`를 미확정으로 취급하세요. 서명은 WebCrypto로 key를 import하며, 브라우저는 secure context(`https`, 또는 `localhost`의 `http`)에서만 WebCrypto를 노출합니다. 그 밖의 환경에서는 첫 `signTransactions()` 호출이 잘못된 key 오류가 아니라 WebCrypto 오류를 던집니다. 두 옵션 모두 direct core/Vue client에서 지원됩니다.

`createSolanaClient()`은 `commitment`가 설정되지 않았을 때 기본적으로 `@solana/kit-plugin-rpc`의 official `solanaRpc()`와 `rpcAirdrop()` 스택을 compose합니다(`commitment`가 설정되면 RPC 레이어에 전달되도록 같은 스택을 명시적으로 빌드합니다). `solanaRpc()`가 transaction planner와 plan-signing/plan-sending executor를 직접 설치합니다. 기존 custom fallback sender는 사용하지 않습니다. client는 RPC read/subscription과 `planTransaction(s)`, `sendTransaction(s)`를 노출합니다. official executor는 새 blockhash, resource limit와 preflight 처리, client signer를 이용한 서명, RPC 제출을 수행하고 send가 resolve되기 전에 `confirmed` commitment을 기다립니다. client send에는 `payer` signer가 필요합니다.

`endpoints`는 `endpoint` 뒤에 순서가 지정된 HTTP fallback을 추가하고, `transport`는 HTTP RPC 요청에 대한 재시도와 endpoint failover를 활성화합니다. 둘 다 opt-in입니다. 어느 것도 설정하지 않으면 client는 이전 release의 단일 endpoint, 단일 시도 동작을 유지합니다. 재시도는 기본 정책에서 `sendTransaction`, `sendRawTransaction`, `requestAirdrop`을 절대 재전송하지 않고, 중단된 요청은 재시도하지 않으며, attempt를 모두 소진하면 secret이 아닌 `details`와 함께 `RpcTransportError`(code `RPC_FAILURE`)를 throw합니다. Failover는 HTTP 전용이며 `wsEndpoint`와 `rpcSubscriptions`는 변경되지 않습니다. 전체 option 목록은 [RPC and Clusters](/ko/guides/rpc-and-clusters#retry-and-failover)를 참고하세요.

Nuxt public runtime config에 raw secret이나 `payerSecretKey`를 넣지 마세요. end-user browser에 funded signing key를 배포하지 말고 server/relayer 경계 또는 demo용 ephemeral signer를 사용하세요.

Solana mainnet에는 `mainnet`을 사용하세요. 이는 Solana의 공식 mainnet 클러스터 이름입니다. 이전 표기법인 `mainnet-beta`는 여전히 허용되며 같은 `https://api.mainnet.solana.com` 엔드포인트로 리다이렉트됩니다.

## Context

```ts
interface SolanaContext {
  cluster: SolanaCluster;
  endpoint: string;
  endpoints: readonly string[];
  wsEndpoint: string;
  client: SolanaClient;
}
```

`client`는 `createSolanaClient()`가 만든 [`@solana/kit`](https://www.npmjs.com/package/@solana/kit) client이며 `client.rpc`, `client.rpcSubscriptions`, `planTransaction(s)`, `sendTransaction(s)`를 노출합니다.

## Wallet Interface

```ts
interface SolanaWallet {
  publicKey: Address | null;
  connected: boolean;
  connecting?: boolean;
  disconnecting?: boolean;
  platform?: SolanaWalletInfo["platform"];
  source?: SolanaWalletInfo["source"];
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  signMessage?: (message: Uint8Array) => Promise<SolanaSignMessageResult>;
  signTransaction?: (transaction: SolanaTransaction) => Promise<SolanaTransaction>;
  signAllTransactions?: (transactions: SolanaTransaction[]) => Promise<SolanaTransaction[]>;
  signAndSendTransaction?: (
    transaction: SolanaTransaction,
    options?: SendTransactionOptions,
  ) => Promise<{ signature: Signature }>;
}
```

Solana Wallet Standard로 발견된 browser wallet과 지원되는 iOS browser wallet link는 이 interface로 adapt됩니다. `SolanaWallet`을 구현한 custom object도 제공할 수 있습니다. 발견된 wallet은 browser extension이 이전 승인 계정을 노출하더라도 `connect()`가 성공할 때까지 disconnected 상태로 유지됩니다.

`publicKey`는 연결된 계정의 base58로 인코딩된 Kit `Address`(string)입니다. `SolanaTransaction`은 `Uint8Array` - wallet이 그대로 서명하는 raw wire transaction byte이며, 첫 번째 byte가 legacy와 versioned transaction을 구분합니다.

Android Mobile Wallet Adapter는 `@solana-mobile/wallet-standard-mobile`을 통해 등록된 뒤 같은 Wallet Standard adapter를 통해 adapt됩니다.

## Wallet Metadata

```ts
interface SolanaWalletInfo {
  name: string;
  icon: string;
  chains: readonly string[];
  platform?: "browser" | "mobile" | "desktop";
  source?: "wallet-standard" | "mobile-wallet-adapter" | "deep-link" | "protocol-link";
  appUrl?: string;
  installUrl?: string;
  callbackUrl?: string;
  capabilities?: {
    connect?: boolean;
    disconnect?: boolean;
    signMessage?: boolean;
    signTransaction?: boolean;
    signAllTransactions?: boolean;
    signAndSendTransaction?: boolean;
  };
  accounts: readonly SolanaWalletAccountInfo[];
  wallet: unknown;
}
```

현재 metadata 값:

- Browser extension wallet은 `platform: "browser"`, `source: "wallet-standard"`를 사용합니다.
- Android Mobile Wallet Adapter는 `platform: "mobile"`, `source: "mobile-wallet-adapter"`를 사용합니다.
- iOS browser wallet은 `platform: "mobile"`, `source: "deep-link"`를 사용합니다.
- `protocol-link`는 향후 가능한 desktop native wallet adapter를 위해 예약되어 있습니다.

## Wallet Standard Helper

```ts
type SolanaChain = "solana:mainnet" | "solana:testnet" | "solana:devnet" | "solana:localnet";
```

`SolanaChain`은 wallet discovery, mobile wallet registration, iOS wallet link, wallet adapter signing option에서 사용하는 Wallet Standard chain identifier입니다. 설정된 Solana cluster에서 이를 파생해야 하면 `getSolanaChain(cluster)`를 사용하세요.

- `getSolanaChain(cluster)`: `mainnet-beta` 또는 `mainnet`, `devnet`, `testnet`, `localnet`을 Solana Wallet Standard chain ID로 매핑합니다.
- `isSolanaStandardWallet(wallet)`: Wallet Standard wallet이 Solana를 지원하는지 확인합니다.
- `getRegisteredSolanaWallets()`: browser 환경에서 발견된 Solana Wallet Standard wallet을 반환합니다. 지원 client에서 등록된 Android Mobile Wallet Adapter도 포함됩니다.
- `subscribeSolanaWallets(listener)`: Wallet Standard register/unregister event를 구독합니다.
- `adaptSolanaStandardWallet(walletInfo, options?)`: 발견된 Wallet Standard wallet을 `SolanaWallet`으로 adapt합니다.
- `disconnectSolanaStandardWallet(walletInfo)`: 발견된 Wallet Standard wallet을 adapt하지 않고 자체 `standard:disconnect` feature로 연결 해제합니다. 따라서 app이 선택하지 않은 wallet에는 `change` subscription이 생기지 않습니다. wallet에 disconnect feature가 없으면 `false`를 반환하고, wallet 자체 오류로 reject합니다.

## Mobile Wallet Helper

- `registerSolanaMobileWallet(options?)`: 지원되는 Android Chrome client에서 Wallet Standard를 통해 Android Mobile Wallet Adapter를 등록합니다.
- `isSolanaMobileWalletSupported()`: 현재 runtime이 Android MWA web registration을 지원하는지 반환합니다.
- `getDefaultMobileWalletAppIdentity()`: 현재 document에서 기본 Mobile Wallet Adapter app identity를 파생합니다.
- `getSolanaIosWallets(options?)`: iOS browser에서 Phantom, Solflare, Backpack iOS browser wallet entry를 반환합니다.
- `adaptSolanaIosWallet(walletInfo, options?)`: iOS deep-link wallet entry를 `SolanaWallet`으로 adapt합니다.
- `handleSolanaIosWalletCallback(options?)`: iOS wallet redirect callback을 validate 및 decrypt합니다.
- `hasIosWalletCallbackParams(url)`: URL에 Vue Solana가 인식하는 iOS wallet callback query parameter가 있으면 `true`를 반환합니다. 사용자 지정 callback route를 읽거나 처리하기 전에 사용하세요.
- `IOS_WALLET_CALLBACK_PARAM_NAMES`: public wallet callback parameter 이름(`data`, `nonce`, `errorCode`, `errorMessage`, wallet encryption public key parameter)의 readonly 목록입니다.
- `IOS_WALLET_REQUEST_ID_PARAM`: 내부 correlation parameter인 `vue_solana_ios_request_id`입니다. advanced/internal 용도이며 앱이 보통 읽을 필요는 없습니다.
- `IOS_WALLET_ALL_CALLBACK_PARAM_NAMES`: 내부 request id parameter를 포함해 detection/cleanup에 쓰이는 전체 readonly 목록입니다.
- `waitForRedirect(options?)`: iOS wallet redirect 대기를 settle합니다. 페이지 안에서는 의도적으로 resolve되지 않습니다(redirect가 페이지를 새로고침하고 bootstrap이 callback을 처리합니다). `timeoutMs`(기본 10분)가 지나면 `REDIRECT_TIMEOUT`으로, `signal`이 abort되면 해당 reason으로 reject하므로 직접 만든 deep link 흐름에서도 `connecting` 상태를 멈춘 채 두지 않고 초기화할 수 있습니다.
- `waitForIosWalletSession(walletId, options?)`: 해당 wallet의 session이 shared storage에 나타나면 resolve됩니다. 다른 탭이 기록한 경우에도 마찬가지입니다. Adapter의 `connect()`가 이를 사용하므로 wallet 응답이 다른 browsing context에 도착해도 연결이 완료됩니다. `timeoutMs`와 `signal` abort에서는 `waitForRedirect()`처럼 reject합니다. 대기 중인 요청과 session을 기본 `localStorage` 대신 `sessionStorage`에 두려면 `getSolanaIosWallets()`, `adaptSolanaIosWallet()`, `handleSolanaIosWalletCallback()`에 `storage: "session"`을 전달하세요.
- `subscribeIosWalletStorageChanges(onChange, storageMode?)`: 다른 탭의 session 쓰기와 storage 전체 삭제를 보고합니다(`walletId` 또는 `null`). pending request와 failure key는 무시됩니다. Vue plugin은 cross-tab handoff 뒤 wallet discovery를 새로고침하는 데 사용합니다.
- `isSolanaIosBrowserWalletSupported()`: 현재 runtime에서 iOS browser wallet link를 노출해야 하는지 반환합니다.

이 helper들은 SSR-safe입니다. Android registration은 `window`가 없거나 page가 secure context가 아니거나 browser가 Android가 아니면 등록하지 않고 반환합니다. iOS wallet discovery는 browser가 iOS browser runtime이 아니면 빈 list를 반환합니다.

## Helper

Root `@vue-solana/core` export는 아래 public helper를 다시 export합니다. 전체 barrel 대신 한 helper의 모듈만 import하려면 direct subpath를 사용하세요:

| Import path                             | 포함 내용                                                                                       | 사용할 때                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `@vue-solana/core/address`              | `parseAddress()`와 address input type.                                                          | Solana 주소를 string, ref-like object, getter로 받고 검증되고 정규화된 `Address`가 필요할 때.                  |
| `@vue-solana/core/clusters`             | 기본 cluster 및 endpoint helper.                                                                | `mainnet`, `mainnet-beta`, `testnet`, `devnet`, `localnet`의 built-in RPC 또는 WebSocket endpoint가 필요할 때. |
| `@vue-solana/core/diagnostics`          | `buildDiagnosticReport()`와 별칭 `createTransactionDiagnostics()`.                              | 히스토리, simulation, error, fee-budget 데이터로 RPC 없이 실패한 트랜잭션을 순수하게 요약할 때.                |
| `@vue-solana/core/errors`               | `SolanaError`, error factory, error guard.                                                      | 지갑, RPC, 주소, 트랜잭션, timeout, storage 실패에 대한 안정적인 error code가 필요할 때.                       |
| `@vue-solana/core/fee-policy`           | `resolveFeePolicy()`와 설명 가능한 컴퓨트 예산 타입.                                            | 트랜잭션에 서명하거나 전송하지 않고 로컬로 제한된 컴퓨트 유닛 및 우선 수수료 추정이 필요할 때.                 |
| `@vue-solana/core/fee-policy` (send)    | 수수료 + lifetime + confirmation에 대한 권고 결정을 위한 `resolveSendPolicy()`.                 | `useSendTransaction()` 또는 `confirmTransactionSignature()`를 호출하기 전에 하나의 전송 정책이 필요할 때.      |
| `@vue-solana/core/ios-wallet`           | iOS browser wallet discovery, deep-link adapter, callback handling.                             | Vue plugin의 unified wallet flow 없이 iOS wallet link를 직접 wiring할 때.                                      |
| `@vue-solana/core/ios-wallet-discovery` | 암호화 코드가 없는 iOS 검색, 어댑터, 플러그인 부트스트랩용 브라우저 헬퍼.                       | `tweetnacl`이나 콜백/딥링크 코드를 로드하지 않고 iOS wallet 목록이나 어댑터가 필요할 때.                       |
| `@vue-solana/core/kit`                  | `createSolanaClient()`, `createReadOnlySolanaClient()`와 `@solana/kit` 전체 표면.               | 직접 `package.json`에 `@solana/kit`을 설치하지 않고 현대 Kit API를 원할 때.                                    |
| `@vue-solana/core/mobile-wallet`        | Android Mobile Wallet Adapter registration helper.                                              | Wallet Standard wallet을 읽기 전에 Android MWA를 등록해야 할 때.                                               |
| `@vue-solana/core/rpc`                  | `createSolanaContext()`.                                                                        | Vue plugin 없이 configured Kit client와 resolved cluster endpoint가 필요할 때.                                 |
| `@vue-solana/core/timeout`              | Solana timeout error를 만드는 Promise timeout helper.                                           | transaction confirmation helper와 일관된 timeout behavior가 필요할 때.                                         |
| `@vue-solana/core/transaction`          | Transaction simulation, send, confirmation helper.                                              | 트랜잭션을 미리 보거나, wallet-aware send path를 사용하거나, 기존 signature를 confirm해야 할 때.               |
| `@vue-solana/core/transaction-history`  | 트랜잭션 본문 없이 signature 메타데이터를 나열하는 헬퍼(`getTransactionHistory()`).             | 페이지 단위 활동 목록이나 이전 페이지용 `before` 커서가 필요할 때.                                             |
| `@vue-solana/core/token-accounts`       | 무상태 SPL Token account 읽기(`getTokenAccountsByOwner`, `getTokenAccount`, `getTokenBalance`). | Kit RPC `jsonParsed` API를 통해 token account 또는 balance 읽기가 필요할 때.                                   |
| `@vue-solana/core/token-portfolio`      | 클래식 SPL account용 `getTokenPortfolio()` 및 정규화된 portfolio type.                          | mint별로 그룹화된 읽기 전용 account 목록과 decimals, UI amount, totals가 필요할 때.                            |
| `@vue-solana/core/token-portfolio-2022` | opt-in Token-2022 portfolio 읽기용 `getTokenPortfolio2022()`.                                   | 앱에 Token-2022 account가 있고 별도 entry point로 읽고 싶을 때.                                                |
| `@vue-solana/core/types`                | 공유 TypeScript type.                                                                           | `SolanaConfig`, `SolanaContext`, `SolanaWallet`, wallet metadata, transaction option type이 필요할 때.         |
| `@vue-solana/core/wallet`               | Wallet state assertion 및 wallet capability error.                                              | 선택된 wallet이 연결되어 있거나 signing을 지원하는지 wallet method 호출 전에 검증해야 할 때.                   |
| `@vue-solana/core/wallet-standard`      | Wallet Standard chain mapping, discovery, subscription, adapter helper.                         | Solana Wallet Standard 위에 자체 wallet discovery layer를 만들 때.                                             |

### 클러스터와 RPC

- `DEFAULT_CLUSTER`: 기본 cluster이며 현재 `devnet`입니다.
- `getClusterEndpoint(cluster?)`: cluster의 HTTP RPC endpoint를 반환합니다.
- `getClusterWebSocketEndpoint(cluster?)`: cluster의 WebSocket endpoint를 반환합니다.
- `getWebSocketEndpoint(endpoint)`: `http`/`https` RPC URL을 `ws`/`wss` URL로 변환합니다.
- `resolveSolanaEndpoints(config?)`: client 생성과 같은 기본값 및 유도 규칙으로 `{ cluster, endpoint, endpoints, wsEndpoint }`를 반환합니다. `endpoints`는 primary가 먼저 오고 중복이 제거된 전체 순서 HTTP 목록입니다.
- `createReadOnlySolanaClient(config?)`: `rpc`만 가진 subscription 없는 client를 만듭니다. Node/Nitro 코드에서 사용해 Kit의 WebSocket 채널과 `ws` dependency가 server bundle에서 tree-shake되도록 하세요.
- `createSolanaClient(config?)`: resolved endpoint와 WebSocket subscription에 `rpc`가 연결된 `@solana/kit` client를 만들고, official planner와 transaction-sending executor를 기본적으로 설치합니다. `transport`는 HTTP RPC 요청에 opt-in 재시도/failover를 추가하며 WebSocket subscription transport는 절대 변경되지 않습니다.
- `createSolanaContext(config?)`: 프레임워크 독립 app setup을 위해 `{ cluster, endpoint, endpoints, wsEndpoint, client }`을 만듭니다.

```ts
import { createSolanaClient } from "@vue-solana/core/kit";

const client = createSolanaClient({ cluster: "devnet" });

const slot = await client.rpc.getSlot().send();
```

`createSolanaContext`에 해당하는 예시:

```ts
import { createSolanaContext } from "@vue-solana/core/rpc";

const solana = createSolanaContext({ cluster: "devnet" });

const slot = await solana.client.rpc.getSlot().send();
```

### Kit

`@vue-solana/core/kit` subpath는 `@solana/kit` 전체(공개 표면의 모든 값과 타입)를 다시 export하므로 `@solana/kit`을 직접 설치할 필요가 없습니다:

```ts
import { address, lamports } from "@vue-solana/core/kit";
import type { Address, Commitment, Lamports, Signature, SolanaRpcApi } from "@vue-solana/core/kit";
```

- `createSolanaClient(config?)`: 주어진 `SolanaConfig`로 Kit client를 만듭니다. `clusters.ts` endpoint resolution을 재사용하고 resolved WebSocket endpoint에서 `rpcSubscriptionsUrl`을 연결하며 official transaction planner와 RPC transaction-sending executor를 기본적으로 설치합니다.
- `client.rpc`는 전체 Solana read API(`getSlot`, `getBalance`, `getBlockHeight`, `getSignatureStatuses` 등)를 `.send()`로 호출하는 RPC function으로 노출합니다.
- `address(value)`: `Address`(base58 string brand)를 검증하고 반환합니다 - `new PublicKey(...)`의 Kit 대체입니다.
- `lamports(value: bigint)`: `Lamports` 값을 반환합니다 - raw lamport number의 Kit 대체입니다.
- 자주 쓰는 타입: `Address`, `Commitment`, `Lamports`, `Rpc`, `Signature`, `SolanaRpcApi`, `SolanaClient`. 이 subpath는 `@solana/kit`가 export하는 모든 타입을 다시 export합니다.
- 네 개의 이름은 Kit과 이 library 양쪽에 모두 존재합니다. 패키지 루트(`@vue-solana/core`)에서는 **이 library의** 버전으로, `/kit` subpath에서는 **Kit의** 버전으로 해석됩니다: `SolanaError`, `SolanaErrorCode`, `isSolanaError`, `TransactionStatus`. Kit이 던진 에러를 검사할 때는 루트의 guard가 Kit의 에러 클래스와 일치하지 않으므로 `@vue-solana/core/kit`에서 `isSolanaError`를 import하세요.

RPC numeric result는 `bigint`이고, account data는 `Buffer`가 아니라 `Uint8Array`입니다. 자세한 내용은 [Kit Migration](/ko/guides/migration)을 참고하세요.

### Actions

`createSolanaActionStore()`는 호출마다 새 `AbortSignal`을 받는 비동기 함수를 abort-on-redispatch 방식의 상태 머신으로 감쌉니다. UI 프레임워크는 반환된 store를 반응형 상태로 연결하며, Vue composable `useAction()`은 이 store 위에 구축되어 있습니다.

```ts
import { createSolanaActionStore, isSolanaActionAborted } from "@vue-solana/core/action";

const { dispatch, getState, subscribe, reset, withSignal } = createSolanaActionStore(
  (signal, address: Address) => client.rpc.getBalance(address).send(),
);

await dispatch(address);
```

- 각 `dispatch`는 이전의 진행 중인 호출을 새 `AbortSignal`로 중단합니다. 대체된 호출은 abort 오류로 거부되며, 상태를 손상시키지 않습니다.
- `getState()` / `subscribe(listener)`: `SolanaActionState`(`status`, `data`, `error`)의 스냅샷 및 스트림입니다.
- `withSignal(signal, ...args)`: 단일 `dispatch`에 대해 호출자가 제공한 취소 소스를 조합합니다(시도별 timeout, 공유 kill switch).

### 주소

- `parseAddress(value)`: address string, ref-like value 또는 getter를 파싱하고 nullish input에는 `null`을 반환합니다. 유효하지 않은 base58 string에는 `INVALID_ADDRESS`를 throw합니다. `Address` 값은 그대로 받아들입니다.

```ts
import { parseAddress } from "@vue-solana/core/address";

const address = parseAddress("11111111111111111111111111111111");
const balance = address ? await client.rpc.getBalance(address).send() : null;
```

### 지갑

- `isWalletConnected(wallet)`: wallet이 연결되어 있고 public key가 있는지 확인합니다.
- `assertWalletConnected(wallet)`: wallet이 연결되어 있지 않으면 `WALLET_NOT_CONNECTED`를 throw합니다.
- `assertWalletCanSign(wallet)`: wallet이 disconnected이거나 `signTransaction`을 지원하지 않으면 throw합니다.
- `assertWalletCanSignMessage(wallet)`: wallet이 disconnected이거나 `signMessage`를 지원하지 않으면 throw합니다.
- `resolveWalletTransactionSigner(wallet)`: 연결된 `SolanaWallet`을 `wallet.signTransaction()`을 통해 `wallet.publicKey`용 Kit `TransactionModifyingSigner`(`modifyAndSignTransactions`)로 연결합니다. wallet이 반환한 `messageBytes`를 그 서명과 함께 디코딩해 반환하고(lifetime 제약은 변경되지 않으면 유지, 다시 쓰였으면 재유도), `messageBytes`에 대해 서명을 검증하며(불일치 시 `INVALID_SIGNATURE`) 트랜잭션을 전송하지 않습니다. 모든 공동 서명자가 wallet의 최종 bytes에 서명하도록 이런 modifying signer는 partial signer보다 먼저 실행하세요.

```ts
import { assertWalletCanSign } from "@vue-solana/core/wallet";

assertWalletCanSign(wallet);
const signedTransaction = await wallet.signTransaction(transaction);
```

### 트랜잭션

- `signAndSendTransaction(client, wallet, transaction, options?)`: configured wallet로 raw wire transaction byte에 서명하고 전송한 뒤 RPC signature를 반환합니다. `signAndSendTransaction`을 노출하는 wallet은 해당 기능에 위임되고, 그렇지 않으면 트랜잭션은 `wallet.signTransaction`으로 서명된 뒤 `client.rpc.sendTransaction(...).send()`로 제출됩니다. Android Mobile Wallet Adapter wallet은 앱이 제출을 소유하고 wallet handoff 후 RPC signature를 안정적으로 반환할 수 있도록 서명과 app-side RPC 제출을 선호합니다.
- `simulateTransaction(client, transaction, options?)`: 제출하지 않고 raw wire transaction byte를 시뮬레이션합니다. 정규화된 `err`, `logs`, `fee`, lamport 및 token balance 변경, loaded addresses, return data, replacement blockhash, units consumed를 반환합니다. `err`가 null이 아니면 throw된 오류가 아니라 데이터로 반환된 실패한 시뮬레이션입니다. `commitment`, `minContextSlot`, `sigVerify`, `replaceRecentBlockhash`, `abortSignal`을 받습니다. `sigVerify`와 `replaceRecentBlockhash`는 상호 배타적이며 함께 사용하면 `INVALID_INPUT`을 throw합니다. 잘못된 byte도 `INVALID_INPUT`을 throw하고 transport 실패는 `RPC_FAILURE`를 throw합니다.
- `getTransactionHistory(client, address, options?)`(`@vue-solana/core/transaction-history`): 트랜잭션 본문을 가져오지 않고 주소의 signature 메타데이터를 나열합니다. 최신순 `items`에 `signature`, `slot`, 선택적 `blockTime`, `err`, 선택적 `memo`, 선택적 `confirmationStatus`와 이전 페이지용 `hasMore`, `nextBefore` 커서를 반환합니다. `before`, `until`, `limit`(1–1000, 기본값 50), `commitment`(`processed`는 허용되지 않음), `abortSignal`을 받습니다. 잘못된 limit은 `INVALID_INPUT`, 누락되거나 잘못된 주소는 `INVALID_ADDRESS`, transport 실패는 `RPC_FAILURE`를 throw합니다.
- `confirmTransactionSignature(client, signature, options?)`: 제출된 signature가 요청한 commitment에 도달할 때까지 기다립니다. 기본값은 `confirmed` commitment, 60초 timeout, 1500 ms poll interval, `client.rpc.getSignatureStatuses([signature]).send()` 폴링입니다. `pollIntervalMs`(`0`보다 커야 함), `abortSignal`, `searchTransactionHistory`를 받습니다. 실패한 트랜잭션은 `TRANSACTION_FAILED`, 나타나지 않은 서명은 `TRANSACTION_NOT_FOUND`, 소진된 대기는 `TRANSACTION_TIMEOUT`을 throw합니다. 서명이 최근 상태 캐시를 벗어났을 수 있으면 `searchTransactionHistory: true`를 전달하세요 — 없으면 오래된 서명이 결과에 나타나지 않아 timeout 후 `TRANSACTION_NOT_FOUND`가 됩니다.

wallet-aware helper와 client-sent flow는 별개입니다. client는 `createSolanaClient()`가 설치한 official `rpcTransactionPlanSendingExecutor()`를 통해 `sendTransaction()`과 `sendTransactions()`를 노출하고 Vue composable이 이 method들을 감쌉니다. plan, sign, submit 후 `confirmed` commitment을 기다리며, send-and-confirm가 완료된 뒤에만 `sent` 상태가 됩니다. 단일 결과의 `data.context.signature`에서 제출된 signature를 확인할 수 있고, batch 결과에는 전체 plan result tree가 포함됩니다. official sender는 wallet popup을 표시하지 않습니다.

```ts
import { confirmTransactionSignature, signAndSendTransaction } from "@vue-solana/core/transaction";

const signature = await signAndSendTransaction(client, wallet, transaction);
await confirmTransactionSignature(client, signature, { commitment: "confirmed" });
```

### SPL Token

Token 읽기는 Kit RPC `jsonParsed` API를 사용합니다 - `@solana/spl-token` dependency가 없습니다.

- `getTokenAccountsByOwner(client, owner, options?)`: owner의 모든 SPL Token 및 Token-2022 account를 `TokenAccountInfo[]`(`{ address, mint, owner, amount: bigint, decimals, state, isNative }`)로 반환합니다. `programId`를 전달하면 단일 program으로 제한합니다.
- `getTokenAccount(client, address, commitment?)`: 단일 parsed token account(`TokenAccountInfo | null`)를 반환합니다. account가 없거나 token account가 아니면 `null`을 반환합니다.
- `getTokenBalance(client, mint, owner, commitment?)`: 주어진 mint에 대한 owner의 token account를 읽고 `{ amount, decimals }`를 반환합니다. token account가 없으면 `null`을 반환합니다.
- `@vue-solana/core/token-portfolio`의 `getTokenPortfolio(client, owner, options?)`: 클래식 SPL account를 `{ accounts, byMint, totals, unresolvedMints }`로 집계합니다. mint decimals가 있으면 사용하고, 없으면 parsed account decimals로 대체합니다. `commitment`, `abortSignal`, `programId`(기본값은 클래식 SPL Token 프로그램)를 받습니다. Token-2022 account는 `@vue-solana/core/token-portfolio-2022`의 `getTokenPortfolio2022()`로 별도 읽습니다.

```ts
import { getTokenBalance } from "@vue-solana/core/token-accounts";

const balance = await getTokenBalance(client, mint, owner);
if (balance) {
  console.log(`${balance.amount} (${balance.decimals} decimals)`);
}
```

### Solana Pay

Solana Pay helper는 `@solana/kit` 위에 직접 구현되어 있습니다. 추가 Solana Pay 패키지나 `gill`이 필요하지 않습니다.

- `encodeURL(fields)` / `encodeTransferRequestURL(fields)` / `encodeTransactionRequestURL(fields)`: `solana:` 전송 또는 트랜잭션 요청 URL을 만듭니다. `amount`는 lamport 단위의 `bigint`이며 소수점 SOL 문자열로 인코딩됩니다.
- `parseURL(value)`: 전송 요청을 `recipient`, `amount`, `splToken`, `reference`, `label`, `message`, `memo` 타입 필드로 검증하고 파싱합니다. 잘못된 프로토콜, recipient, token mint, reference, amount 또는 잘못된 URL이면 `ParseURLError`를 던집니다.
- `createQR(url, size?, background?, color?)`: QR 코드를 SVG 문자열로 렌더링합니다. `createQRDataURL()`과 `createQRCanvas()`는 다른 렌더 대상을 제공합니다. `qrcode` 인코더는 지연 로드되므로 URL만 사용하는 소비자는 번들에 포함하지 않습니다.
- `createRecipient(address)`, `createSPLToken(address)`, `isValidSolanaAddress(value)`: 주소 검증 helper.
- `createSolanaPayReference()`와 `verifySolanaPayPayment()`는 `@vue-solana/core/solana-pay-confirmation`에 있고, `getSolanaPayPaymentStatus()`는 `@vue-solana/core/solana-pay-status`에 있습니다.

```ts
import { createQR, encodeURL, parseURL } from "@vue-solana/core/solana-pay";
import { address } from "@vue-solana/core/kit";

const url = encodeURL({
  recipient: address("PASTE_A_SOLANA_ADDRESS"),
  amount: 100_000_000n,
  label: "Example store",
});

const parsed = parseURL(url.toString());
const svg = await createQR(url);
```

참조 값은 Kit `Address` 문자열입니다. 스캐너 출력은 `parseURL()`로 파싱하고, 서명하기 전에 사용자에게 recipient, amount, token, label, message를 보여 주세요.

### 오류와 Timeout

- `SolanaError`: 안정적인 `code`와 optional original `cause`가 있는 정규화 error class.
- `RpcTransportError`: 재시도/failover transport가 attempt budget을 소진했을 때 throw되는 subclass입니다. `code`는 `RPC_FAILURE`, `cause`는 마지막 underlying error이며, `details`는 endpoint URL 없이 `attempts`, `endpointsTried`, `failoverExhausted`, `lastEndpointIndex`, 최종 `statusCode`를 담습니다.
- `createSolanaError(code, message, options?)`: 정규화된 Solana error를 만듭니다.
- `isSolanaError(error)`: unknown error를 `SolanaError`로 narrow합니다.
- `normalizeSolanaError(cause, fallbackCode, fallbackMessage?, options?)`: unknown failure를 `SolanaError`로 변환하고 일반 wallet rejection을 `USER_REJECTED`로 매핑합니다.
- `withTimeout(promise, timeoutMs, createError?, options?)`: promise를 caller-provided timeout error와 race합니다. `NaN`/음수 timeout에는 `INVALID_INPUT`를 reject하고, `{ signal }`은 signal reason으로 대기를 중단하며, `{ code, message }`는 기본 timeout error를 설정합니다.
- `withSolanaTimeout(promise, timeoutMs, message)`: promise를 `TRANSACTION_TIMEOUT` error와 race합니다.

## 오류 모델

Vue Solana는 일반적인 wallet, RPC, address, transaction, storage failure를 `SolanaError`로 정규화합니다. 앱은 adapter 또는 RPC message를 parsing하지 말고 안정적인 `error.code` 값을 기준으로 분기해야 합니다.

```ts
import { isSolanaError } from "@vue-solana/core/errors";

try {
  await signAndSendTransaction(client, wallet, transaction);
} catch (error) {
  if (isSolanaError(error)) {
    switch (error.code) {
      case "USER_REJECTED":
        // The user declined a wallet prompt.
        break;
      case "TRANSACTION_TIMEOUT":
        // The operation timed out; check signature state before retrying.
        break;
      case "TRANSACTION_NOT_FOUND":
        // 서명이 land하지 않았습니다. 재시도해도 안전합니다.
        break;
      case "TRANSACTION_FAILED":
        // 트랜잭션이 on-chain에서 실패했습니다. error.cause를 확인하세요.
        break;
      case "RPC_FAILURE":
        // RPC or confirmation failed. A retry/failover transport attaches
        // non-secret attempt details through RpcTransportError.
        console.error(error.cause);
        break;
    }
  }
}
```

안정적인 error code:

- `NO_WALLET_SELECTED`
- `WALLET_NOT_CONNECTED`
- `WALLET_FEATURE_UNSUPPORTED`
- `WALLET_FAILURE`
- `USER_REJECTED`
- `INVALID_SIGNATURE`
- `INVALID_ADDRESS`
- `INVALID_INPUT`
- `TRANSACTION_TIMEOUT`
- `TRANSACTION_NOT_FOUND`
- `TRANSACTION_FAILED`
- `REDIRECT_TIMEOUT`
- `DECRYPTION_FAILED`
- `MISSING_CLIENT_CAPABILITY`
- `RPC_FAILURE`
- `STORAGE_FAILURE`

`SolanaError.cause`는 debugging을 위해 original wallet adapter, RPC, parsing, storage error를 보존합니다. 앱이 해당 source를 명시적으로 신뢰하지 않는 한 raw `cause` detail을 최종 사용자에게 보여 주지 마세요.

## Buffer Polyfill

Solana transaction을 직렬화하는 browser code는 Node 호환 `Buffer` global이 필요할 수 있습니다. transaction code 전에 `@vue-solana/core/buffer-polyfill`의 `installSolanaBufferPolyfill()`로 초기화하세요. 남은 유일한 package-owned type shim은 이 polyfill이 import하는 browser `buffer/` subpath를 다룹니다.

세 package 모두 `"sideEffects": false`로 표시되어 있어서 bundler가 binding을 사용하지 않는 import를 제거할 수 있습니다. 위 예시처럼 polyfill을 named import로 가져와 호출하세요. `import "@vue-solana/core/buffer-polyfill"` 같은 side-effect import는 아무것도 설치하지 않습니다. 해당 subpath는 함수만 export하기 때문입니다.
