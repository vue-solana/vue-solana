---
title: 로드맵
description: Vue Solana의 계획된 기능과 개선 사항.
ogSection: 로드맵
surroundOrder: 22
---

패키지는 RPC 읽기, 지갑 탐색 및 연결, 잔액 조회, 트랜잭션, 계정 읽기, 메시지 서명, 정규화된 오류 처리, Sign In With Solana, 배치 트랜잭션 서명 및 전송, 트랜잭션 계획, SWR 캐시 adapter, SPL token 헬퍼, 수수료/컴퓨트 예산 policy, 트랜잭션 diagnostics, token portfolio, program-client reactive adapter를 위해 프로덕션 사용이 안정적입니다. 이 로드맵은 특정 릴리스에 얽매이지 않고 영향도 순으로 다음에 올 내용을 설명합니다.

## 현재 감사 결과 및 다음 단계

2026년 11월 18일 감사의 항목은 feature queue plan을 통해 4.6.0–4.10.0에서 출시되었습니다. 수수료/컴퓨트 예산 policy는 4.6.0, 트랜잭션 diagnostics join은 4.7.0, token/portfolio 읽기는 4.8.0, program-client 반응성은 4.9.0, bundle/SSR polish는 4.10.0입니다. Phase 6은 이번 주기의 UI 패키지 질문을 종료했습니다. 아래 남은 항목은 전용 계획이 생긴 뒤에만 진행하세요:

| 우선순위 | 항목                                                                                          | 상태                                                                                                                  | 다음 단계                                                                                                                                                                                                                                                                  |
| -------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shipped  | 수수료/컴퓨트 예산 policy                                                                     | 4.6.0에서 `resolveFeePolicy()`, `useComputeBudget()`, `useFeePolicy()`, `useSolanaComputeBudget()`으로 출시됨         | Kit의 컴퓨트 예산 setter 위에서 동작하며 지출 상한은 로컬에서 적용합니다. 서명이나 전송은 하지 않습니다. [트랜잭션](/ko/guides/transactions)을 참고하세요.                                                                                                                 |
| Shipped  | 트랜잭션 diagnostics join                                                                     | 4.7.0에서 `@vue-solana/core/diagnostics`, `useTransactionDiagnostics()`, `useSolanaTransactionDiagnostics()`로 출시됨 | 히스토리, 시뮬레이션, 오류, 수수료 예산, 앱이 제공한 label을 순수하고 RPC 없이 하나의 리포트로 결합합니다. [오류](/ko/guides/errors)를 참고하세요.                                                                                                                         |
| Shipped  | token/portfolio 읽기                                                                          | 4.8.0에서 `getTokenPortfolio()`, `useTokenPortfolio()`, `useSolanaTokenPortfolio()`로 출시됨                          | 클래식 SPL token을 먼저 지원하고 Token-2022는 opt-in subpath 뒤에 유지합니다. [계정 읽기](/ko/guides/account-reads)를 참고하세요.                                                                                                                                          |
| Shipped  | program-client 반응성                                                                         | 4.9.0에서 `useProgramAccount()`, `useProgramEvents()`, `useProgramInstruction()`으로 출시됨                           | Codama 생성 client를 감싸는 reactive adapter입니다. codegen이나 registry는 없습니다. [계정 읽기](/ko/guides/account-reads)를 참고하세요.                                                                                                                                   |
| Shipped  | bundle/SSR polish                                                                             | 4.10.0에서 출시됨                                                                                                     | 암호화 코드가 없는 iOS 지갑 탐색으로 플러그인의 eager import가 약 20% 줄었습니다. SSR 읽기 패턴이 문서화되었고 size guard도 유지됩니다. [RPC와 클러스터](/ko/guides/rpc-and-clusters)를 참고하세요.                                                                        |
| Shipped  | 트랜잭션 시뮬레이션 헬퍼                                                                      | 4.3.0에서 `simulateTransaction()`, `useSimulateTransaction()`, `useSolanaSimulateTransaction()`로 출시됨              | 기록은 [`plans/archived/use-simulate-transaction.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/use-simulate-transaction.md)에 보관됨.                                                                                                             |
| Shipped  | Nuxt 서버 RPC 유틸리티                                                                        | 4.4.0에서 `@vue-solana/nuxt/server`(`createServerSolanaClient()`, `useServerSolanaClient()`)로 구현됨.                | Nuxt package 문서의 SSR 중 서버 측 RPC 섹션을 참고하세요.                                                                                                                                                                                                                  |
| Shipped  | 트랜잭션 히스토리                                                                             | 4.5.0에서 `getTransactionHistory()`, `useTransactionHistory()`, `useSolanaTransactionHistory()`로 출시됨              | 기록은 [`plans/archived/transaction-history.md`](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/transaction-history.md)에 보관됨.                                                                                                                       |
| Decided  | UI 컴포넌트 package                                                                           | 이번 주기에는 종료됨. `@vue-solana/ui` package는 만들지 않음                                                          | 복사 가능한 recipe를 유지하고 요청은 [UI recipe form](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)으로 수집합니다. [결정 기록](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md)도 참고하세요. |
| 나중     | 버전 관리된 문서, iOS 지갑 제공자 추가, Anchor 헬퍼, 데스크톱 네이티브 지갑, 고급 계정 인덱싱 | 미구현 또는 보류. API 또는 아키텍처 규모가 큼                                                                         | 각각 전용 계획이 생길 때까지 여기에 둡니다.                                                                                                                                                                                                                                |

이전 항목 두 가지는 이미 다뤄졌습니다. 실시간 subscription은 `useSubscription()`, `useTrackedData()`, SWR adapter로 구현되어 있습니다. `plans/deferred/native-wallet-plan.md`에서 완료로 표시된 “데스크톱 네이티브 지갑”은 구현이 아니라 보류 결정을 기록한 것입니다. SWR adapter는 dependency 없이 유지합니다. TanStack Query adapter는 여러 앱이 동일한 cache/refresh 배선을 중복하기 시작하기 전까지 계획하지 않습니다.

## 트랜잭션

### 트랜잭션 시뮬레이션 헬퍼

출시됨: core의 `simulateTransaction()`, Vue의 `useSimulateTransaction()`, Nuxt의 `useSolanaSimulateTransaction()`로 제출 전에 트랜잭션을 시뮬레이션하여, 앱이 SOL을 소비하지 않고 수수료, 계정 변경, 예상 실패를 미리 확인할 수 있습니다.

### 수수료/컴퓨트 예산 policy

4.6.0에서 출시됨: core의 `resolveFeePolicy()`, Vue의 `useComputeBudget()`과 `useFeePolicy()`, Nuxt의 `useSolanaComputeBudget()`가 Kit의 컴퓨트 예산 setter 위에서 예산을 선택하고 상한을 설정합니다. 값은 보장이 아닌 추정치이며, 지출 상한은 로컬에서 적용되고, 헬퍼는 서명이나 전송을 하지 않습니다. [트랜잭션](/ko/guides/transactions)을 참고하세요.

### 트랜잭션 diagnostics join

4.7.0에서 출시됨: core의 `buildDiagnosticReport()`와 `createTransactionDiagnostics()`, Vue의 `useTransactionDiagnostics()`, Nuxt의 `useSolanaTransactionDiagnostics()`가 히스토리, 시뮬레이션, 정규화된 오류, 수수료 예산, 앱이 제공한 program label을 하나의 리포트로 결합합니다. 빌더는 순수하고 RPC를 쓰지 않으며, instruction을 디코딩하거나 memo를 해석하거나 재시도하지 않습니다. [오류](/ko/guides/errors)를 참고하세요.

## 계정 읽기

### Token portfolio

4.8.0에서 출시됨: `getTokenPortfolio()`가 클래식 SPL token 계정을 mint별로 집계하고 해석된 decimals, UI 금액, 합계를 반환하며, `useTokenPortfolio()`와 `useSolanaTokenPortfolio()`가 reactive 읽기를 제공합니다. Token-2022는 opt-in `@vue-solana/core/token-portfolio-2022` subpath 뒤에 남고, 가격이나 metadata는 앱의 몫입니다. [계정 읽기](/ko/guides/account-reads)를 참고하세요.

### 생성된 program client

4.9.0에서 출시됨: `useProgramAccount()`, `useProgramEvents()`, `useProgramInstruction()`가 Codama 생성 client를 reactive 디코딩 읽기, 라이브 이벤트, 명시적 `send()`로 감쌉니다. IDL 파싱, codegen, program registry, 자동 전송은 없습니다. [계정 읽기](/ko/guides/account-reads)를 참고하세요.

## Bundle과 SSR

4.10.0에서 출시됨: iOS 지갑 탐색이 암호화 코드가 없는 `@vue-solana/core/ios-wallet-discovery` entry로 옮겨졌고 암호화된 deep link와 callback 코드는 필요할 때 로드되어, `createSolanaPlugin`의 eager import가 약 20% 줄었습니다. 읽기 composable은 SSR 중에도 inert 상태를 유지하고, 서버 측 읽기 패턴이 문서화되었으며, `wallet`, `payer`, `payerSecretKey`는 public runtime config에 들어가지 않습니다. [RPC와 클러스터](/ko/guides/rpc-and-clusters)를 참고하세요.

## 생태계 통합

### 데스크톱 네이티브 지갑 지원

통합 지갑 플로우를 통한 프로토콜 링크 방식의 데스크톱 네이티브 지갑 지원.

### 추가 iOS 지갑 제공자

현재 Phantom, Solflare, Backpack 유니버설 링크 외에 더 많은 iOS 브라우저 지갑을 지원합니다.

### Anchor provider와 프로그램 헬퍼

Anchor 프로그램 계정 및 인스트럭션을 위한 Anchor provider와 헬퍼.

### 전용 지갑 모달 또는 UI 패키지

이번 주기에는 종료되었습니다. 지갑 및 트랜잭션 가이드의 복사 가능한 recipe를 기본 답변으로 유지하고, 요청은 [UI recipe form](https://github.com/vue-solana/vue-solana/issues/new?template=ui-recipe-request.yml)으로 수집합니다. 수요와 책임자 조건이 나중에 충족되면 첫 package는 opt-in, 스타일 없는 slot 기반 `@vue-solana/ui@0.x`가 됩니다. [UI 결정 기록](https://github.com/vue-solana/vue-solana/blob/main/plans/archived/ui-evidence-gate.md)도 참고하세요.

### Nuxt 서버 RPC 유틸리티

4.4.0 구현: `@vue-solana/nuxt/server`의 `createServerSolanaClient()`와 `useServerSolanaClient()`가 비밀 값을 노출하지 않고 Nitro server route에서 Solana 데이터를 읽습니다.

### 버전 관리된 문서

아직 Kit 경로로 마이그레이션하지 않은 사용자를 위해 `/v1/` 아래에 보관된 레거시 문서 빌드와 `v1 | latest` 드롭다운, 이전 URL 리다이렉트 제공.

## 복원력과 고급 패턴

### RPC 제공자 장애 조치

opt-in HTTP 재시도 및 endpoint 장애 조치: `endpoints`는 `endpoint` 뒤에 순서가 지정된 fallback을 추가하고, `transport`는 `ordered` 또는 `round-robin` 전략으로 상한이 있는 재시도/backoff를 설정합니다. 기본 단일 endpoint, 단일 시도 동작은 그대로이며, mutation은 기본 정책에서 재전송되지 않고, WebSocket subscription은 단일 `wsEndpoint`를 유지합니다. [RPC와 클러스터](/ko/guides/rpc-and-clusters#retry-and-failover)를 참고하세요.

### 고급 계정 인덱싱

고급 프로그램 account 인덱싱 패턴과 캐싱.
