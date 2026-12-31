import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const packages = ["packages/core", "packages/vue", "packages/nuxt"];

let failed = false;

for (const pkg of packages) {
  const cwd = resolve(root, pkg);
  let output;
  try {
    output = execFileSync("npm", ["pack", "--dry-run", "--json"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    console.error(`FAIL: ${pkg}: npm pack failed`);
    failed = true;
    continue;
  }

  let packed;
  try {
    packed = JSON.parse(output)[0];
  } catch {
    console.error(`FAIL: ${pkg}: could not parse npm pack output`);
    failed = true;
    continue;
  }

  const forbidden = packed.files.filter((file) => file.path.endsWith(".d.mts"));
  // Phase 3 added two token-portfolio entries (classic and opt-in 2022) plus
  // their declarations, moving the measured core tarball from 49,989 to 52,214
  // bytes. Phase 4 added the program-client entry and its declarations, moving
  // the measured core tarball to 55,074 bytes and the Vue tarball to about 84.1 KB.
  // Phase 5 added the crypto-free iOS discovery entry and its declarations,
  // moving the measured core tarball to about 56.5 KB. The Payvand Phase 1
  // read-only client, endpoint resolver, and their declarations moved it to
  // 57,380 bytes, and the review follow-up aligning its default RPC config
  // with the full client moved it to 57,648 bytes. The Payvand Phase 2 typed
  // QR options and their declarations moved the Vue tarball to 85,605 bytes.
  // The Payvand Phase 3 `retryAutoConnect()` action and its declarations moved
  // it to 87,236 bytes, so its budget is 89,000. The opt-in RPC retry/failover
  // transport and its declarations moved the core tarball to 62,545 bytes, so
  // its budget became 64,000. The iOS wallet shared-storage fix (per-wallet
  // pending keys, cross-tab session wait, storage option, and their
  // declarations) moved it to 65,256 bytes, so the budget is 66,000. Phase 1
  // of the iOS callback-feedback plan added exported callback param-name
  // constants/types and their declarations, moving the measured core tarball
  // to 66,452 bytes, so the budget is 67,000. The advisory send-policy
  // helper/composable (`resolveSendPolicy()` + `useSendPolicy()` + optional
  // `useSendTransaction()` policy arg) and their declarations moved the
  // measured core tarball to 67,815 bytes and Vue to 90,501 bytes, so the
  // budgets are 69,000 / 92,000. The Kit 8.7.0 / kit-plugin-rpc 0.23.0 upgrade
  // expanded the inlined RPC/type declarations (core 71,673 bytes, Vue
  // 116,135 bytes) with no public API removals, so the budgets became 73,000 /
  // 118,000. The opt-in websocket signature-confirmation subpath and its
  // declarations (plus the `subscribe` option on `useTransactionConfirmation`)
  // moved them to 73,998 / 118,369 bytes. Kit signer composition
  // (`resolveWalletTransactionSigner` in core `wallet.ts` plus the
  // `useSignTransactionMessageWithSigners` composable, subpath, and
  // declarations) moved them to 74,938 / 122,809 bytes. Hardening the wallet
  // bridge into a TransactionModifyingSigner (wire decode, signature verify,
  // lifetime handling) and the two-phase multi-signer composable moved them to
  // 75,941 / 126,444 bytes, so the budgets are 78,000 / 129,000.
  // Keep deliberate headroom rather than trimming public API.
  const budgets = { "packages/core": 78000, "packages/vue": 129000, "packages/nuxt": 20000 };
  const budget = budgets[pkg] ?? 100000;

  if (forbidden.length > 0) {
    console.error(
      `FAIL: ${pkg}: tarball contains .d.mts files: ${forbidden.map((f) => f.path).join(", ")}`,
    );
    failed = true;
  } else if (packed.size > budget) {
    console.error(`FAIL: ${pkg}: tarball size ${packed.size} bytes exceeds budget ${budget} bytes`);
    failed = true;
  } else {
    console.log(
      `ok: ${pkg} (${packed.files.length} files, ${packed.size} bytes, no .d.mts, under ${budget} bytes)`,
    );
  }
}

if (failed) process.exit(1);
