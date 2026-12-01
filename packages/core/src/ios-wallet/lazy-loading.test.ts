// @vitest-environment node
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

/**
 * The built-graph guard lives in `scripts/check-lean-imports.mjs`; this test
 * catches the source-level regression earlier: a static edge from discovery
 * back into the crypto module (or tweetnacl itself).
 */
async function bundleEntry(entry: string, entryFileName: string) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(entry, import.meta.url))],
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "browser",
    write: false,
    outdir: "virtual-dist",
    external: ["@solana/kit", "tweetnacl"],
  });
  const output = result.outputFiles.find((file) => file.path.endsWith(entryFileName));

  if (!output) {
    throw new Error(`Missing ${entryFileName} in the esbuild output`);
  }

  return {
    // Only the entry facade is eagerly evaluated by an importer; the other
    // chunks are reached through `import()` and must stay out of it.
    eager: output.text,
    all: result.outputFiles.map((file) => file.text).join("\n"),
  };
}

describe("iOS wallet lazy loading", () => {
  it("keeps the discovery entry free of tweetnacl and encrypted deep links", async () => {
    const { eager } = await bundleEntry("../ios-wallet-discovery.ts", "ios-wallet-discovery.js");

    expect(eager).not.toContain("tweetnacl");
    expect(eager).not.toContain("box.before");
  });

  it("keeps the encrypted callback in the full entry", async () => {
    const { all } = await bundleEntry("../ios-wallet.ts", "ios-wallet.js");

    expect(all).toContain("tweetnacl");
  });
});
