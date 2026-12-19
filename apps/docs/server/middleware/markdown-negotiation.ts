import { stringify } from "minimark/stringify";

import {
  API_VERSION,
  agentLinkHeader,
  createAgent404Markdown,
  createProblemDetails,
  isNegotiablePageRequest,
  markdownNegotiationVary,
  markdownPagePath,
  negotiateFormat,
  rateLimitHeaders,
} from "~/utils/agentRecovery";

/**
 * Markdown content negotiation and agent-friendly 404s in one handler.
 *
 * Nitro runs server middleware in a single pass before route rules and the
 * renderer, so page resolution and the 404 fallback must live here together:
 * splitting them into two middleware files would let whichever runs first
 * answer every request (middleware cannot observe that the renderer would
 * later 404, nor that a later middleware would have found the page).
 *
 * Every documentation page can be requested as markdown, two ways. The landing
 * page is not a content document, so root requests resolve to `/overview`:
 * - `Accept: text/markdown` header (acceptmarkdown.com contract)
 * - appending `.md` to the page URL (e.g. `/getting-started.md`)
 *
 * HTML pages are prerendered, and Vercel serves them before this middleware can
 * run. `markdownToServerFunction` in `nuxt.config.ts` routes `Accept:
 * text/markdown` requests for page paths to the server function, so they still
 * reach this handler.
 *
 * Page resolution happens in middleware only when the client asked for a
 * non-default representation (markdown or .md suffix) or cannot be served
 * the branded HTML error page (wildcard/API accepts get RFC 9457
 * problem+json instead). Browser navigations take the zero-cost early
 * return and are rendered normally.
 *
 * Unmatched paths get a real HTTP 404 — a markdown recovery body for
 * markdown agents, problem+json for API clients, the branded error page for
 * browsers. Every response carries `Vary: Accept, Accept-Encoding` so CDNs
 * never mix variants, and 404s are `no-store` so a missing path is never
 * cached as a 200.
 *
 * All responses also carry the version and RFC rate-limit headers documented
 * in openapi.json, so agents can self-throttle and pin the surface version.
 */
export default defineEventHandler(async (event) => {
  const requestUrl = getRequestURL(event);
  let path = requestUrl.pathname.replace(/\/+$/, "") || "/";

  const rateLimit = rateLimitHeaders(600, (Math.floor(Date.now() / 1000 / 3600) + 1) * 3600);

  for (const [header, value] of Object.entries(rateLimit)) {
    setResponseHeader(event, header, value);
  }

  setResponseHeader(event, "X-Api-Version", API_VERSION);

  const acceptHeader = getRequestHeader(event, "accept");
  const hasMdSuffix = path.endsWith(".md");

  if (!isNegotiablePageRequest(path, acceptHeader)) {
    return;
  }

  if (hasMdSuffix) {
    path = path.slice(0, -3) || "/";
  }

  const acceptsMarkdown = negotiateFormat(acceptHeader) === "markdown";

  // `getResponseHeader` hands back whatever Node stored, so an array Vary arrives
  // as a string only after coercion; a multi-value Vary joins with "," as it wants.
  setResponseHeader(
    event,
    "Vary",
    markdownNegotiationVary(String(getResponseHeader(event, "Vary") ?? "")),
  );

  // llmstxt.org v2: pair every negotiated page with the most specific
  // llms.txt index and with its markdown URL, so an agent that lands on a
  // page can discover both without guessing.
  setResponseHeader(event, "Link", agentLinkHeader(path));

  const page = await queryCollection(event, "content").path(markdownPagePath(path)).first();

  if (page?.body) {
    if (!acceptsMarkdown && !hasMdSuffix) {
      return;
    }

    // `page.body` is a MinimarkTree, so it goes straight back to markdown. The
    // previous `stringifyMarkdown(toHast(page.body))` bridged through hast, which
    // `@nuxtjs/mdc` no longer stringifies from and no longer ships `toHast` for.
    const markdown = stringify(page.body);

    setResponseHeader(event, "Content-Type", "text/markdown; charset=utf-8");
    setResponseStatus(event, 200, "OK");

    return markdown;
  }

  setResponseHeader(event, "Cache-Control", "no-store");

  if (acceptsMarkdown || hasMdSuffix) {
    setResponseHeader(event, "Content-Type", "text/markdown; charset=utf-8");
    setResponseStatus(event, 404, "Not Found");

    return createAgent404Markdown(requestUrl.pathname);
  }

  setResponseHeader(event, "Content-Type", "application/problem+json; charset=utf-8");
  setResponseStatus(event, 404, "Not Found");

  return createProblemDetails(requestUrl.pathname);
});
