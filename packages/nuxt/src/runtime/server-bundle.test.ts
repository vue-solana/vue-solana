// @vitest-environment node
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Regression guard for the Payvand SSR failure: importing the server helper
 * used to pull `@solana/kit`'s WebSocket channel into the Nitro bundle, and
 * with it the CommonJS `ws` package, which threw once inlined into an ESM
 * server chunk.
 *
 * The test bundles the real server entry with esbuild's Node resolution (so it
 * picks `@solana/kit`'s node build, the one that imports `ws`) and asserts that
 * tree-shaking drops the subscription graph. A real Nitro build is heavier and
 * covered by the manual smoke; this keeps the guard fast and deterministic.
 */
describe("@vue-solana/nuxt/server bundle", () => {
  it("does not pull the Node ws dependency into the server graph", async () => {
    const result = await build({
      entryPoints: [fileURLToPath(new URL("./server.ts", import.meta.url))],
      bundle: true,
      format: "esm",
      platform: "node",
      write: false,
      logLevel: "silent",
      // Match the published resolution, not the workspace TypeScript `paths`.
      tsconfigRaw: "{}",
      alias: {
        "#imports": fileURLToPath(new URL("../../../../test/stubs/nuxt-app.ts", import.meta.url)),
        "@vue-solana/vue/kit": fileURLToPath(new URL("../../../vue/src/kit.ts", import.meta.url)),
        "@vue-solana/core/kit": fileURLToPath(new URL("../../../core/src/kit.ts", import.meta.url)),
      },
    });

    const output = result.outputFiles.map((file) => file.text).join("\n");

    expect(output).toContain("createReadOnlySolanaClient");
    expect(output).not.toMatch(/(?:from|require\()\s*["']ws["']/);
    expect(output).not.toContain("rpc-subscriptions-channel-websocket");
    expect(output).not.toContain("permessage-deflate");
  });
});
