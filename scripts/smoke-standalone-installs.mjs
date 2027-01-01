import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const tempRoot = mkdtempSync(join(tmpdir(), "vue-solana-standalone-"));
const packDir = join(tempRoot, "packs");
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const skipBuild = process.env.SKIP_STANDALONE_SMOKE_BUILD === "1";

mkdirSync(packDir, { recursive: true });

function run(command, args, options = {}) {
  console.log(`\n$ ${command} ${args.join(" ")}`);
  execFileSync(command, args, {
    cwd: options.cwd ?? repoRoot,
    env: { ...process.env, CI: "1" },
    stdio: options.stdio ?? "inherit",
  });
}

function packWorkspacePackage(packageName, packageDir) {
  const before = new Set(readdirSync(packDir));
  run(pnpm, ["--dir", packageDir, "pack", "--pack-destination", packDir]);

  const tarballs = readdirSync(packDir).filter(
    (entry) => entry.endsWith(".tgz") && !before.has(entry),
  );
  if (tarballs.length !== 1) {
    throw new Error(`Expected one tarball for ${packageName}, found ${tarballs.length}.`);
  }

  return join(packDir, tarballs[0]);
}

function fileDependency(tarballPath, consumerDir) {
  return `file:${relative(consumerDir, tarballPath)}`;
}

function writeConsumer({
  name,
  dependencies,
  devDependencies,
  workspaceOverrides = {},
  runtimeImports = [],
  source,
}) {
  const consumerDir = join(tempRoot, name);
  mkdirSync(join(consumerDir, "src"), { recursive: true });

  writeFileSync(
    join(consumerDir, "package.json"),
    `${JSON.stringify(
      {
        private: true,
        type: "module",
        scripts: {
          typecheck: "tsc --noEmit",
          ...(runtimeImports.length > 0 ? { "smoke:runtime": "node src/runtime.mjs" } : {}),
        },
        dependencies,
        devDependencies,
      },
      null,
      2,
    )}\n`,
  );

  // pnpm 10 no longer reads the `pnpm.overrides` key in `package.json`, so
  // overrides go in `pnpm-workspace.yaml` — otherwise transitive
  // `@vue-solana/*` deps silently resolve from the npm registry instead of
  // the packed tarballs, defeating the smoke test.
  if (Object.keys(workspaceOverrides).length > 0) {
    const lines = ["overrides:"];

    for (const [spec, target] of Object.entries(workspaceOverrides)) {
      lines.push(`  "${spec}": ${target}`);
    }

    // Nuxt-bound consumers pull postinstall-heavy transitive deps (esbuild,
    // rolldown, lightningcss, ...). Approve them explicitly so the install
    // step does not block on pnpm 10's build-script approval under `CI=1`.
    lines.push("dangerouslyAllowAllBuilds: true");
    writeFileSync(join(consumerDir, "pnpm-workspace.yaml"), `${lines.join("\n")}\n`);
  }

  writeFileSync(
    join(consumerDir, "tsconfig.json"),
    `${JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          module: "ESNext",
          moduleResolution: "Bundler",
          lib: ["ES2022", "DOM"],
          strict: true,
          noEmit: true,
          // Third-party Solana declarations reference Node globals (e.g. Buffer);
          // consumers should not need @types/node to use browser-first packages.
          skipLibCheck: true,
        },
        include: ["src/**/*.ts"],
      },
      null,
      2,
    )}\n`,
  );

  writeFileSync(join(consumerDir, "src", "index.ts"), source);

  if (runtimeImports.length > 0) {
    writeFileSync(
      join(consumerDir, "src", "runtime.mjs"),
      `${runtimeImports
        .map((specifier) => `await import(${JSON.stringify(specifier)});`)
        .join("\n")}\n`,
    );
  }

  return consumerDir;
}

function installAndTypecheck(label, consumerDir) {
  console.log(`\n=== ${label} ===`);
  // Do not pass --ignore-workspace: pnpm 10 reads pnpm-workspace.yaml overrides only
  // when workspace resolution is enabled. The temp consumer dirs sit outside this
  // repo, so they are not pulled into the workspace anyway.
  run(pnpm, ["install", "--no-frozen-lockfile"], { cwd: consumerDir });
  run(pnpm, ["typecheck"], { cwd: consumerDir });

  // `tsc --noEmit` only exercises the `types` condition; load the emitted ESM
  // entry too so a broken runtime `import` condition fails the smoke test.
  if (existsSync(join(consumerDir, "src", "runtime.mjs"))) {
    run(pnpm, ["run", "smoke:runtime"], { cwd: consumerDir });
  }
}

try {
  console.log(`Using temp directory: ${tempRoot}`);
  if (!skipBuild) {
    run(pnpm, ["build:packages"]);
  }

  const packages = {
    core: {
      tarball: packWorkspacePackage("@vue-solana/core", join(repoRoot, "packages/core")),
    },
    vue: {
      tarball: packWorkspacePackage("@vue-solana/vue", join(repoRoot, "packages/vue")),
    },
    nuxt: {
      tarball: packWorkspacePackage("@vue-solana/nuxt", join(repoRoot, "packages/nuxt")),
    },
  };

  const coreConsumer = writeConsumer({
    name: "core-consumer",
    dependencies: {
      "@vue-solana/core": fileDependency(packages.core.tarball, join(tempRoot, "core-consumer")),
    },
    devDependencies: {
      typescript: "^5.8.3",
    },
    runtimeImports: ["@vue-solana/core/ios-wallet-discovery", "@vue-solana/core/wallet"],
    source: `import {
  buildDiagnosticReport as buildRootDiagnosticReport,
  createReadOnlySolanaClient,
  createSolanaContext,
  getTokenPortfolio as getRootTokenPortfolio,
  resolveWalletTransactionSigner as resolveRootWalletTransactionSigner,
  resolveSolanaEndpoints,
  type ReadOnlySolanaClient,
  type SolanaContext,
  type SolanaRpcClient,
  type TokenPortfolioResult,
  type TransactionDiagnosticReport,
} from "@vue-solana/core";
import { installSolanaBufferPolyfill, Buffer } from "@vue-solana/core/buffer-polyfill";
import { parseAddress } from "@vue-solana/core/address";
import { address, lamports, type Address, type Commitment, type Rpc, type SolanaClient, type SolanaRpcApi } from "@vue-solana/core/kit";
import { extendClient, generateKeyPairSigner, summarizeTransactionPlanResult, type AccountRole, type Instruction, type TransactionPlanResult } from "@vue-solana/core/kit";
import { getTokenAccount, getTokenAccountsByOwner, getTokenBalance, type TokenAccountInfo } from "@vue-solana/core/token-accounts";
import { getTokenPortfolio, type TokenPortfolioOptions } from "@vue-solana/core/token-portfolio";
import { getTokenPortfolio2022 } from "@vue-solana/core/token-portfolio-2022";
import { getTransactionHistory, type TransactionHistoryResult } from "@vue-solana/core/transaction-history";
import {
  decodeProgramAccountResponse,
  fetchProgramAccount,
  parseProgramEventLogs,
  type ProgramAccountInput,
  type ProgramAccountSnapshot,
  type ProgramEventInput,
} from "@vue-solana/core/program-client";
import { getSolanaIosWallets as discoverIosWallets } from "@vue-solana/core/ios-wallet-discovery";
import { resolveFeePolicy, type FeeBudget, type FeePolicy } from "@vue-solana/core/fee-policy";
import { buildDiagnosticReport, createTransactionDiagnostics } from "@vue-solana/core/diagnostics";
import { resolveWalletTransactionSigner } from "@vue-solana/core/wallet";
import type { SolanaWallet, TransactionDiagnosticInput } from "@vue-solana/core/types";

installSolanaBufferPolyfill();

const payer = address("11111111111111111111111111111111");
const amount = lamports(0n);
const context: SolanaContext = createSolanaContext({ cluster: "devnet" });
const client: SolanaClient = context.client;
const rpc: Rpc<SolanaRpcApi> = context.client.rpc;
const rpcClient: SolanaRpcClient = client;
const readOnlyClient: ReadOnlySolanaClient = createReadOnlySolanaClient({ cluster: "devnet" });
const resolvedEndpoints = resolveSolanaEndpoints({ cluster: "devnet" });
const parsed: Address | null = parseAddress("11111111111111111111111111111111");
const commitment: Commitment = "confirmed";
const historyReader: typeof getTransactionHistory = getTransactionHistory;
const historyResult: Promise<TransactionHistoryResult> | undefined = undefined;
const feeResolver: typeof resolveFeePolicy = resolveFeePolicy;
const feePolicy: FeePolicy = { mode: "standard", maxLamports: 6_000n };
const feeBudget: FeeBudget | undefined = undefined;
const diagnosticInput: TransactionDiagnosticInput = { historyItem: undefined, feeBudget };
const diagnosticReport: TransactionDiagnosticReport = buildDiagnosticReport(diagnosticInput);
const rootDiagnosticReport: TransactionDiagnosticReport = buildRootDiagnosticReport(diagnosticInput);
const diagnosticsAlias: typeof buildDiagnosticReport = createTransactionDiagnostics;
const portfolioReader: typeof getRootTokenPortfolio = getTokenPortfolio;
const programCodec = { decode: (bytes: Uint8Array) => bytes[0] ?? 0 };
const programAccount: ProgramAccountInput<number> = {
  address: payer,
  codec: programCodec,
};
const programEvent: ProgramEventInput<number> = {
  programId: payer,
  codec: programCodec,
};
const accountSnapshotReader: typeof fetchProgramAccount = fetchProgramAccount;
const accountSnapshot: ProgramAccountSnapshot<number> | undefined = undefined;
const decodedSnapshot: ProgramAccountSnapshot<number> = decodeProgramAccountResponse(
  { context: { slot: 1n }, value: null },
  programAccount,
);
const parsedEvents: number[] = parseProgramEventLogs([], programEvent);
const tokenPortfolio2022Reader: typeof getTokenPortfolio2022 = getTokenPortfolio2022;
const portfolioOptions: TokenPortfolioOptions = { commitment, abortSignal: new AbortController().signal };
const tokenPortfolio: Promise<TokenPortfolioResult> | undefined = undefined;
const iosWalletDiscovery: typeof discoverIosWallets = discoverIosWallets;
const walletSignerResolver: (wallet: SolanaWallet) => unknown = resolveWalletTransactionSigner;
const rootWalletSignerResolver = resolveRootWalletTransactionSigner;

`,
  });

  const vueConsumer = writeConsumer({
    name: "vue-consumer",
    dependencies: {
      "@vue-solana/vue": fileDependency(packages.vue.tarball, join(tempRoot, "vue-consumer")),
      vue: "^3.5.16",
    },
    devDependencies: {
      typescript: "^5.8.3",
    },
    workspaceOverrides: {
      "@vue-solana/core": fileDependency(packages.core.tarball, join(tempRoot, "vue-consumer")),
    },
    runtimeImports: ["@vue-solana/vue/useSignTransactionMessageWithSigners"],
    source: `import { defineComponent } from "vue";
import {
  createSolanaPlugin,
  useTokenPortfolio as useRootTokenPortfolio,
  useTransactionDiagnostics as useRootTransactionDiagnostics,
  type FeeBudget,
  type SimulatedTransactionResult,
  type SolanaClient as RootSolanaClient,
  type SolanaWalletInfo,
  type TransactionDiagnosticReport,
  type TransactionHistoryItem,
  type UseSignAndSendTransactionReturn,
  type UseSignTransactionMessageWithSignersReturn,
  type UseSolanaClientReturn,
  type UseSolanaWalletReturn,
} from "@vue-solana/vue";
import { installSolanaBufferPolyfill, Buffer } from "@vue-solana/vue/buffer-polyfill";
import { useSolanaClient } from "@vue-solana/vue/useSolanaClient";
import { useConnection } from "@vue-solana/vue/useConnection";
import { useWallet } from "@vue-solana/vue/useWallet";
import { useTransactionHistory } from "@vue-solana/vue/useTransactionHistory";
import { useTransactionDiagnostics } from "@vue-solana/vue/useTransactionDiagnostics";
import { useComputeBudget, useFeePolicy } from "@vue-solana/vue/useComputeBudget";
import { useTokenPortfolio } from "@vue-solana/vue/useTokenPortfolio";
import { useProgramAccount } from "@vue-solana/vue/useProgramAccount";
import { useProgramEvents } from "@vue-solana/vue/useProgramEvents";
import { useProgramInstruction } from "@vue-solana/vue/useProgramInstruction";
import { useSignTransactionMessageWithSigners } from "@vue-solana/vue/useSignTransactionMessageWithSigners";
import { createSolanaClient, address, extendClient, generateKeyPairSigner, summarizeTransactionPlanResult, type AccountRole, type Address, type Instruction, type Signature, type Slot, type SolanaClient, type TransactionPlanResult } from "@vue-solana/vue/kit";

installSolanaBufferPolyfill();

const plugin = createSolanaPlugin({ cluster: "devnet" });
const client: SolanaClient = createSolanaClient({ cluster: "devnet" });
const publicKey: Address = address("11111111111111111111111111111111");
const sampleHistoryItem: TransactionHistoryItem = {
  signature: "11111111111111111111111111111111" as Signature,
  slot: 1n as Slot,
  err: null,
};
const sampleSimulationResult: SimulatedTransactionResult = {
  err: null,
  logs: [],
  fee: null,
  balanceChanges: null,
  preBalances: null,
  postBalances: null,
  tokenBalanceChanges: null,
  preTokenBalances: null,
  postTokenBalances: null,
  loadedAddresses: { readonly: [], writable: [] },
  loadedAccountsDataSize: null,
  returnData: null,
  replacementBlockhash: null,
  unitsConsumed: null,
};
const sampleFeeBudget: FeeBudget = {
  mode: "standard",
  computeUnitLimit: 200_000,
  computeUnitPriceMicroLamports: 0n,
  priorityFeeLamports: 0n,
  baseFeeLamports: 5_000n,
  estimatedFeeLamports: 5_000n,
  capped: false,
  cappedBy: [],
  unitsConsumed: null,
  source: "default",
};

export default defineComponent({
  setup() {
    const { client: injectedClient, rpc } = useSolanaClient();
    const connection = useConnection();
    const wallet = useWallet();
    const history = useTransactionHistory(publicKey);
    const diagnostics = useTransactionDiagnostics(publicKey);
    const portfolio = useTokenPortfolio(publicKey);
    const programAccount = useProgramAccount(null);
    const programEvents = useProgramEvents(null);
    const programInstruction = useProgramInstruction(null);
    const multiSigner = useSignTransactionMessageWithSigners();
    const rootPortfolio = useRootTokenPortfolio(publicKey, { includeToken2022: true });
    const rootDiagnostics = useRootTransactionDiagnostics(publicKey, {
      historyItem: sampleHistoryItem,
      simulationResult: sampleSimulationResult,
      error: null,
      feeBudget: sampleFeeBudget,
      labels: { [publicKey]: "Demo program" },
    });
    const rootDiagnosticReport: TransactionDiagnosticReport | null = rootDiagnostics.report.value;
    const budget = useComputeBudget({} as never);
    const feePolicy = useFeePolicy;
    const typedClient: RootSolanaClient = injectedClient;
    type ClientReturn = UseSolanaClientReturn;
    type WalletReturn = UseSolanaWalletReturn;
    type SendReturn = UseSignAndSendTransactionReturn;
    type MultiSignerReturn = UseSignTransactionMessageWithSignersReturn;
    return { typedClient, injectedClient, rpc, connection, wallet, history, diagnostics, portfolio, programAccount, programEvents, programInstruction, multiSigner, rootPortfolio, rootDiagnostics, rootDiagnosticReport, budget, feePolicy };
  },
});

`,
  });

  const nuxtConsumer = writeConsumer({
    name: "nuxt-consumer",
    dependencies: {
      "@vue-solana/nuxt": fileDependency(packages.nuxt.tarball, join(tempRoot, "nuxt-consumer")),
      nuxt: "^4.4.6",
    },
    devDependencies: {
      typescript: "^5.8.3",
    },
    workspaceOverrides: {
      "@vue-solana/core": fileDependency(packages.core.tarball, join(tempRoot, "nuxt-consumer")),
      "@vue-solana/vue": fileDependency(packages.vue.tarball, join(tempRoot, "nuxt-consumer")),
    },
    runtimeImports: ["@vue-solana/nuxt/core"],
    source: `import VueSolana from "@vue-solana/nuxt";
import type { SolanaClient as RootSolanaClient, SolanaWalletInfo, UseSignAndSendTransactionReturn as NuxtUseSignAndSendTransactionReturn, UseSolanaClientReturn as NuxtUseSolanaClientReturn, UseSolanaWalletReturn as NuxtUseSolanaWalletReturn, VueSolanaContext } from "@vue-solana/nuxt";
import { installSolanaBufferPolyfill, Buffer } from "@vue-solana/nuxt/buffer-polyfill";
import { createSolanaClient, extendClient, generateKeyPairSigner, summarizeTransactionPlanResult, type AccountRole, type Instruction, type SolanaClient, type TransactionPlanResult } from "@vue-solana/nuxt/kit";
import type { SolanaServerConfig } from "@vue-solana/nuxt/server";
import {
  confirmTransactionSignature,
  createSolanaError,
  getClusterEndpoint,
  getClusterWebSocketEndpoint,
  getWebSocketEndpoint,
  isSolanaError,
  normalizeSolanaError,
} from "@vue-solana/nuxt/core";

installSolanaBufferPolyfill();

const client: SolanaClient = createSolanaClient({ cluster: "devnet" });
const typedClient: RootSolanaClient = client;
type NuxtClientReturn = NuxtUseSolanaClientReturn;
type NuxtWalletReturn = NuxtUseSolanaWalletReturn;
type NuxtSendReturn = NuxtUseSignAndSendTransactionReturn;
const serverConfig: SolanaServerConfig = { cluster: "devnet", endpoint: "https://rpc.example.com" };
const endpoint = getClusterEndpoint("devnet");
const wsEndpoint = getWebSocketEndpoint(getClusterWebSocketEndpoint("devnet"));
const _confirm = confirmTransactionSignature;
const _create = createSolanaError;
const _is = isSolanaError;
const _normalize = normalizeSolanaError;
void typedClient;
void wsEndpoint;
void _confirm;
void _create;
void _is;
void _normalize;
`,
  });

  installAndTypecheck("Core standalone consumer", coreConsumer);
  installAndTypecheck("Vue standalone consumer", vueConsumer);
  installAndTypecheck("Nuxt standalone consumer", nuxtConsumer);

  if (process.env.KEEP_STANDALONE_SMOKE !== "1") {
    rmSync(tempRoot, { recursive: true, force: true });
  } else {
    console.log(`\nKept temp directory: ${tempRoot}`);
  }
} catch (error) {
  console.error(
    `\nStandalone install smoke test failed. Temp directory kept for debugging: ${tempRoot}`,
  );
  throw error;
}
