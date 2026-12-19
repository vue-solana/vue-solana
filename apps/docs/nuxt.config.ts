// https://nuxt.com/docs/api/configuration/nuxt-config
import { readdirSync } from "node:fs";
import { join } from "node:path";

import { API_VERSION } from "./app/utils/agentRecovery";

/** The sitemap and the prerender list both need every content route. Derive
 *  them from the content tree instead of listing them — the hand-maintained
 *  copy rotted once already. */
function contentUrls(dir: string): string[] {
  return (
    readdirSync(join(import.meta.dirname, "content", dir), { recursive: true })
      .map(String)
      // `recursive: true` reports platform separators, so normalise first: the
      // `locales/` filter and the `index` rule below are both written for `/`.
      .map((entry) => entry.replaceAll("\\", "/"))
      .filter((entry) => entry.endsWith(".md") && !entry.startsWith("locales/"))
      .map((entry) => entry.replace(/\.md$/, "").replace(/(^|\/)index$/, ""))
      .map((route) => (route ? `/${route}` : "/"))
  );
}

const sitemapUrls = ["", "de", "es", "fr", "ja", "ko", "zh"].flatMap((locale) => {
  const routes = contentUrls(locale ? `locales/${locale}` : "").map((route) =>
    locale ? (route === "/" ? `/${locale}` : `/${locale}${route}`) : route,
  );
  const home = locale ? `/${locale}` : "/";
  if (!routes.includes(home)) routes.unshift(home);
  return routes;
});

/**
 * Static files are served before any server middleware runs, so the markdown
 * negotiation in `server/middleware/markdown-negotiation.ts` would never see an
 * `Accept: text/markdown` request for a prerendered page. This Vercel route
 * sends those requests to the server function before the filesystem check.
 * Only extension-less paths qualify: `/llms.txt`, `/_nuxt/*` and the other
 * dotted static files are not in the function bundle and must stay on the
 * static layer. `.md` URLs never match a static file, so they reach the
 * function without this rule. The server function receives the original URL,
 * as it does for Nitro's own catch-all `/__fallback` route.
 *
 * Declared outside the config literal because Nitro's `VercelBuildConfigV3`
 * type omits `has`, which the Build Output API supports.
 */
const markdownToServerFunction = {
  src: "^/((?:[^/.]+/)*[^/.]*)$",
  has: [{ type: "header", key: "accept", value: ".*text/(x-)?markdown.*" }],
  dest: "/__fallback",
};

export default defineNuxtConfig({
  modules: [
    "@nuxt/ui",
    "@nuxt/content",
    "@nuxtjs/i18n",
    "@vue-solana/nuxt",
    "@vercel/analytics",
    "@nuxtjs/seo",
  ],
  css: ["~/assets/css/main.css"],
  app: {
    head: {
      link: [
        { rel: "icon", type: "image/png", href: "/favicon.png" },
        { rel: "apple-touch-icon", href: "/favicon.png" },
      ],
    },
  },
  site: {
    url: "https://vue-solana-docs.vercel.app",
    name: "Vue Solana",
    description: "Documentation for Vue and Nuxt libraries that help developers use Solana.",
    defaultLocale: "en",
  },
  sitemap: {
    urls: sitemapUrls,
    exclude: ["/demo"],
  },
  robots: {
    disallow: ["/demo"],
    sitemap: ["/sitemap.xml"],
  },
  ogImage: {
    defaults: {
      width: 1200,
      height: 630,
    },
  },
  // Icons ship with the deployment. With no collection installed, `@nuxt/icon`
  // fetched every icon from api.iconify.design while rendering — hundreds of
  // calls a day from the server function, and the browser's own lookups went
  // through `/api/_nuxt_icon` too. The scan puts the icons the app uses in the
  // client bundle; the server bundle covers any name the scan cannot see.
  icon: {
    clientBundle: {
      scan: true,
      sizeLimitKb: 512,
    },
    serverBundle: {
      collections: ["lucide", "ph", "simple-icons", "mdi"],
    },
  },
  compatibilityDate: "2024-04-03",
  // Every documentation page (and its OG image) is prerendered at build time
  // and served from Vercel's static layer, so browsers and crawlers never run
  // the server function. Rendering each request on demand cost Fluid Active
  // CPU on every cache miss — and every deploy emptied the CDN cache.
  nitro: {
    prerender: {
      routes: sitemapUrls,
      crawlLinks: true,
      // The crawler finds the spec through the about pages. It stays a live
      // route because it sends `X-Api-Version` and a rolling `RateLimit-Reset`,
      // which a static file cannot carry; it is cheap and CDN-cached anyway.
      ignore: ["/openapi.json"],
    },
    vercel: {
      config: {
        // `defu` prepends these routes to the ones Nitro generates, so they
        // run ahead of `{ handle: "filesystem" }`.
        routes: [markdownToServerFunction],
      },
    },
  },
  solana: {
    cluster: "devnet",
    // MWA wallets bind the authorization to this identity and re-send it before
    // every signing request, so it must be the same on every page and locale.
    // Pinned rather than defaulted: before 4.1.4 the default was
    // `document.title`, and Phantom opened without a sign prompt.
    mobileWallet: {
      appIdentity: {
        name: "Vue Solana",
        uri: "https://vue-solana-docs.vercel.app",
        icon: "favicon.png",
      },
    },
  },
  content: {
    experimental: {
      sqliteConnector: "native",
    },
    build: {
      markdown: {
        // Shiki defaults to `material-theme-palenight`, a *dark* theme with pale
        // tokens (#BABED8, #89DDFF, #C3E88D…). `assets/css/main.css` paints the
        // light-mode `pre` background itself, so light mode was rendering
        // pale-on-pale at 1.3–2.7:1, far below WCAG AA. Of the bundled light
        // themes, only the high-contrast GitHub one clears 4.5:1 on `#f8fafc`
        // (min 4.81); its dark half clears 4.5:1 on `#020617` (min 9.51).
        highlight: {
          theme: {
            // `default` satisfies the content-module type; `light` is the key
            // shiki's implicit `defaultColor` looks for.
            default: "github-light-high-contrast",
            light: "github-light-high-contrast",
            dark: "github-dark-high-contrast",
          },
        },
      },
    },
  },
  i18n: {
    defaultLocale: "en",
    strategy: "prefix_except_default",
    detectBrowserLanguage: false,
    vueI18n: "./i18n.config.ts",
    locales: [
      { code: "en", name: "English", language: "en-US" },
      { code: "de", name: "Deutsch", language: "de-DE" },
      { code: "es", name: "Español", language: "es-ES" },
      { code: "fr", name: "Français", language: "fr-FR" },
      { code: "ja", name: "日本語", language: "ja-JP" },
      { code: "ko", name: "한국어", language: "ko-KR" },
      { code: "zh", name: "中文", language: "zh-CN" },
    ],
  },
  routeRules: {
    "/openapi.json": {
      headers: {
        vary: "Accept, Accept-Encoding",
        "cache-control": "public, max-age=3600",
      },
    },
    // `@nuxt/ui`'s ULink localizes every internal markdown link on locale
    // pages (via i18n's `$localePath`), so the OpenAPI link on a locale
    // about page resolves to `/de/openapi.json` and so on — but the spec is
    // a single unlocalized server route. Redirect the localized spellings to
    // the canonical URL instead of 404ing; `nuxt generate`'s link crawler
    // follows those hrefs and accepts 3xx responses, so this also keeps the
    // prerender green.
    "/de/openapi.json": { redirect: "/openapi.json" },
    "/es/openapi.json": { redirect: "/openapi.json" },
    "/fr/openapi.json": { redirect: "/openapi.json" },
    "/ja/openapi.json": { redirect: "/openapi.json" },
    "/ko/openapi.json": { redirect: "/openapi.json" },
    "/zh/openapi.json": { redirect: "/openapi.json" },
    "/demo": { ssr: false, prerender: false },
    "/de/demo": { ssr: false, prerender: false },
    "/es/demo": { ssr: false, prerender: false },
    "/fr/demo": { ssr: false, prerender: false },
    "/ja/demo": { ssr: false, prerender: false },
    "/ko/demo": { ssr: false, prerender: false },
    "/zh/demo": { ssr: false, prerender: false },
    // Not in the sitemap (they are redirects, so `contentUrls` never derives
    // them) but they are still live inbound links from the pre-2.4 docs.
    "/concepts/wallets": { redirect: "/guides/wallets" },
    "/de/concepts/wallets": { redirect: "/de/guides/wallets" },
    "/es/concepts/wallets": { redirect: "/es/guides/wallets" },
    "/fr/concepts/wallets": { redirect: "/fr/guides/wallets" },
    "/ja/concepts/wallets": { redirect: "/ja/guides/wallets" },
    "/ko/concepts/wallets": { redirect: "/ko/guides/wallets" },
    "/zh/concepts/wallets": { redirect: "/zh/guides/wallets" },
    // `/examples` is a section root, not a content page (only
    // `/examples/vue-vite` and `/examples/nuxt` exist). Search Console finds it
    // through the breadcrumb JSON-LD, which emits every path segment. Send the
    // section root to the showcase page instead of 404ing.
    "/examples": { redirect: { to: "/showcase", statusCode: 301 } },
    "/de/examples": { redirect: { to: "/de/showcase", statusCode: 301 } },
    "/es/examples": { redirect: { to: "/es/showcase", statusCode: 301 } },
    "/fr/examples": { redirect: { to: "/fr/showcase", statusCode: 301 } },
    "/ja/examples": { redirect: { to: "/ja/showcase", statusCode: 301 } },
    "/ko/examples": { redirect: { to: "/ko/showcase", statusCode: 301 } },
    "/zh/examples": { redirect: { to: "/zh/showcase", statusCode: 301 } },
    // `App.vue` is a filename inside the setup code samples, not a route. Agents
    // and crawlers that resolve the relative `./App.vue` import against the page
    // URL otherwise land on a 404. Send them to the runnable demo instead.
    "/App.vue": { redirect: { to: "/demo", statusCode: 301 } },
    "/de/App.vue": { redirect: { to: "/de/demo", statusCode: 301 } },
    "/es/App.vue": { redirect: { to: "/es/demo", statusCode: 301 } },
    "/fr/App.vue": { redirect: { to: "/fr/demo", statusCode: 301 } },
    "/ja/App.vue": { redirect: { to: "/ja/demo", statusCode: 301 } },
    "/ko/App.vue": { redirect: { to: "/ko/demo", statusCode: 301 } },
    "/zh/App.vue": { redirect: { to: "/zh/demo", statusCode: 301 } },
    // Not in the sitemap (they are redirects, so `contentUrls` never derives
    // them) but they are still live inbound links from the old docs.
    "/guides/kit-migration": { redirect: { to: "/guides/migration", statusCode: 301 } },
    "/de/guides/kit-migration": { redirect: { to: "/de/guides/migration", statusCode: 301 } },
    "/es/guides/kit-migration": { redirect: { to: "/es/guides/migration", statusCode: 301 } },
    "/fr/guides/kit-migration": { redirect: { to: "/fr/guides/migration", statusCode: 301 } },
    "/ja/guides/kit-migration": { redirect: { to: "/ja/guides/migration", statusCode: 301 } },
    "/ko/guides/kit-migration": { redirect: { to: "/ko/guides/migration", statusCode: 301 } },
    "/zh/guides/kit-migration": { redirect: { to: "/zh/guides/migration", statusCode: 301 } },
    // Pages are prerendered through `nitro.prerender.routes` (the sitemap
    // list plus crawled links), not a `/**` `prerender: true` rule: `nuxt
    // build` does not crawl, so that rule prerendered nothing and made the
    // client fetch a `_payload.json` per page that never existed. Responses
    // the server function still renders are cached at the CDN by
    // `server/plugins/cdn-cache.ts`.
    "/**": {
      headers: {
        // Pages are content-negotiated (Accept: text/markdown vs HTML), so
        // caches must key on Accept (acceptmarkdown.com contract).
        vary: "Accept, Accept-Encoding",
        // The middleware sets this on function responses; prerendered pages
        // skip it, so the static layer adds it here.
        "x-api-version": API_VERSION,
      },
    },
  },
});
