import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));

// `changeset version` bumps packages/*/package.json, but apps/docs/public/api-surface.json
// embeds those workspace versions (`workspaceVersion` and each package's `version`) and
// llms-output.test.ts compares the committed catalog to a fresh generator run byte-for-byte.
// Regenerating the docs agent surface in the same command lets `changesets/action` commit it
// into the release PR alongside the version bumps, and keeps local runs green.
execFileSync(
  process.execPath,
  [require.resolve("@changesets/cli/bin.js"), "version", ...process.argv.slice(2)],
  {
    cwd: repoRoot,
    stdio: "inherit",
  },
);

execFileSync(process.execPath, [join(repoRoot, "apps/docs/scripts/generate-llms.mjs")], {
  cwd: repoRoot,
  stdio: "inherit",
});
