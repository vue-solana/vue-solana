/**
 * Lets Vercel's CDN keep a successful page for an hour.
 *
 * HTML pages are prerendered and served from the static layer (see `nitro` in
 * `nuxt.config.ts`), so this covers what the server function still renders:
 * markdown representations, `.md` URLs, the agent routes, and `/demo`. A
 * response only changes when the docs are deployed, and every response already
 * carries `Vary: Accept`, so the CDN keeps one copy per representation and never
 * hands HTML to a markdown reader or the other way round.
 *
 * Only `GET`/`HEAD` 200s are cached. A 404 keeps the middleware's `no-store`, so
 * a missing path is never remembered — a page added by the next deploy is not
 * hidden behind an old miss. The hour also bounds how long a deploy can take to
 * show, should the CDN keep a copy across it.
 */
export const CDN_CACHE_CONTROL = "public, max-age=3600";

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook("beforeResponse", (event) => {
    if (event.method !== "GET" && event.method !== "HEAD") return;
    if (getResponseStatus(event) !== 200) return;
    // Nuxt renders its error page through an internal `/__nuxt_error` request
    // that answers 200, then copies that response's headers onto the 404.
    if (event.path.startsWith("/__nuxt_error")) return;
    if (getResponseHeader(event, "Vercel-CDN-Cache-Control")) return;
    setResponseHeader(event, "Vercel-CDN-Cache-Control", CDN_CACHE_CONTROL);
  });
});
