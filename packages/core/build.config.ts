import { defineBuildConfig } from "unbuild";

export default defineBuildConfig({
  entries: [
    "src/index",
    "src/action",
    "src/address",
    "src/buffer-polyfill",
    "src/clusters",
    "src/diagnostics",
    "src/errors",
    "src/fee-policy",
    "src/ios-wallet",
    "src/ios-wallet-discovery",
    "src/kit",
    "src/mobile-wallet",
    "src/mobile-wallet-support",
    "src/program-client",
    "src/rpc",
    "src/solana-pay",
    "src/solana-pay-confirmation",
    "src/solana-pay-status",
    "src/timeout",
    "src/token-accounts",
    "src/token-portfolio",
    "src/token-portfolio-2022",
    "src/transaction",
    "src/transaction-confirmation-live",
    "src/transaction-history",
    "src/types",
    "src/wallet",
    "src/wallet-standard",
  ],
  declaration: true,
  clean: true,
  externals: ["buffer", "buffer/"],
  rollup: {
    emitCJS: false,
    // rollup hoists transitively-imported externals into the entry facade as
    // bare `import "@wallet-standard/app"` statements. Those force bundlers to
    // keep every dependency alive even when the consumer never touches the
    // re-exported module: 204 KB -> 145 KB min for a client-only import.
    output: { hoistTransitiveImports: false },
  },
});
