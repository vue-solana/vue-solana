import { defineEventHandler, setResponseHeader } from "h3";

import { API_VERSION, SITE_URL, rateLimitHeaders } from "~/utils/agentRecovery";

/**
 * RFC 9727 linkset describing the machine-readable surfaces of this docs site.
 * Kept narrow: it points at the OpenAPI spec and the llms indexes we already
 * generate, without taking ownership of negotiation or llms output.
 */
const catalog = {
  linkset: [
    {
      anchor: `${SITE_URL}/`,
      "service-desc": [
        {
          href: `${SITE_URL}/openapi.json`,
          type: "application/vnd.oai.openapi+json",
          title: "Vue Solana Docs OpenAPI specification",
        },
      ],
      describedby: [
        {
          href: `${SITE_URL}/llms.txt`,
          type: "text/plain",
          title: "Vue Solana llms.txt index",
        },
        {
          href: `${SITE_URL}/llms-full.txt`,
          type: "text/plain",
          title: "Vue Solana English documentation corpus",
        },
      ],
      "service-doc": [
        {
          href: `${SITE_URL}/developers`,
          type: "text/html",
          title: "Vue Solana developer portal",
        },
      ],
    },
  ],
} as const;

export default defineEventHandler((event) => {
  const rateLimit = rateLimitHeaders(600, (Math.floor(Date.now() / 1000 / 3600) + 1) * 3600);
  for (const [header, value] of Object.entries(rateLimit)) {
    setResponseHeader(event, header, value);
  }

  setResponseHeader(event, "Content-Type", "application/linkset+json; charset=utf-8");
  setResponseHeader(event, "Cache-Control", "public, max-age=3600");
  setResponseHeader(event, "X-Api-Version", API_VERSION);

  return catalog;
});
