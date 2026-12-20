import { beforeAll, describe, expect, it, vi } from "vitest";

interface DocsNuxtConfig {
  routeRules: Record<string, { redirect?: string | { to: string; statusCode?: number } }>;
  sitemap: { urls: string[] };
  nitro: {
    prerender: { routes: string[]; crawlLinks: boolean; ignore: string[] };
    vercel: {
      config: {
        routes: {
          src: string;
          has?: { type: string; key: string; value: string }[];
          dest?: string;
        }[];
      };
    };
  };
}

let config: DocsNuxtConfig;

beforeAll(async () => {
  // `defineNuxtConfig` is a Nuxt auto-import; stub it so the real config
  // module can be evaluated outside a Nuxt build.
  vi.stubGlobal("defineNuxtConfig", (value: DocsNuxtConfig) => value);
  config = (await import("./nuxt.config")).default as unknown as DocsNuxtConfig;
  vi.unstubAllGlobals();
});

describe("docs sitemap", () => {
  it("derives one route per content page, with the index as the locale root", () => {
    expect(config.sitemap.urls).toContain("/");
    expect(config.sitemap.urls).toContain("/guides/wallets");
    expect(config.sitemap.urls).toContain("/de/guides/wallets");
    expect(config.sitemap.urls).toContain("/es/guides/wallets");
    expect(config.sitemap.urls).toContain("/fr/guides/wallets");
    expect(config.sitemap.urls).toContain("/ja/guides/wallets");
    expect(config.sitemap.urls).toContain("/ko/guides/wallets");
    expect(config.sitemap.urls).toContain("/zh/guides/wallets");
  });

  // `readdirSync(..., { recursive: true })` reports platform separators, so an
  // unnormalised path leaks every locale file into the English list and turns
  // `guides\index` into a bogus route on Windows.
  it("never leaks locale files or platform separators into a route", () => {
    for (const url of config.sitemap.urls) {
      expect(url).not.toContain("\\");
      expect(url).not.toContain("locales");
      expect(url).not.toContain("index");
    }
  });

  it("keeps the pre-2.4 /concepts/wallets redirects for every locale", () => {
    // Redirects are never in the sitemap (no content file backs them), so this
    // has to be asserted separately or the old inbound URLs 404.
    for (const locale of ["", "/de", "/es", "/fr", "/ja", "/ko", "/zh"]) {
      expect(config.routeRules[`${locale}/concepts/wallets`]?.redirect).toBe(
        `${locale}/guides/wallets`,
      );
    }
  });

  it("redirects the examples section root and the App.vue code filename for every locale", () => {
    for (const locale of ["", "/de", "/es", "/fr", "/ja", "/ko", "/zh"]) {
      expect(config.routeRules[`${locale}/examples`]?.redirect).toEqual({
        to: `${locale}/showcase`,
        statusCode: 301,
      });
      expect(config.routeRules[`${locale}/App.vue`]?.redirect).toEqual({
        to: `${locale}/demo`,
        statusCode: 301,
      });
    }
  });
});

describe("docs prerendering", () => {
  it("prerenders every sitemap page but keeps the live OpenAPI route", () => {
    expect(config.nitro.prerender.routes).toEqual(config.sitemap.urls);
    expect(config.nitro.prerender.crawlLinks).toBe(true);
    expect(config.nitro.prerender.ignore).toContain("/openapi.json");
  });

  // Prerendered pages are served by Vercel's static layer, which runs before
  // the markdown-negotiation middleware. This route sends markdown requests to
  // the server function first — but only for page paths, because dotted static
  // files (`/llms.txt`, `/_nuxt/*.js`) are not in the function bundle.
  it("routes markdown requests for page paths to the server function", () => {
    const [rewrite] = config.nitro.vercel.config.routes;
    expect(rewrite?.dest).toBe("/__fallback");

    const src = new RegExp(rewrite!.src);
    for (const path of ["/", "/guides/wallets", "/de/guides/wallets", "/de", "/guides/"]) {
      expect(src.test(path), path).toBe(true);
    }
    for (const path of [
      "/llms.txt",
      "/de/llms.txt",
      "/_nuxt/entry.js",
      "/sitemap.xml",
      "/.well-known/api-catalog",
    ]) {
      expect(src.test(path), path).toBe(false);
    }

    const accept = new RegExp(`^${rewrite!.has![0]!.value}$`);
    expect(accept.test("text/markdown")).toBe(true);
    expect(accept.test("text/x-markdown, */*")).toBe(true);
    expect(accept.test("text/html,application/xhtml+xml,*/*;q=0.8")).toBe(false);
  });
});
