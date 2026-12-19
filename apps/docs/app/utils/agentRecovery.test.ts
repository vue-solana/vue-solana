import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  acceptsHtml,
  agentLinkHeader,
  API_VERSION,
  createAgent404Markdown,
  createProblemDetails,
  isMachineReadablePath,
  isNegotiablePageRequest,
  isWildcardishAccept,
  llmsIndexForPath,
  markdownNegotiationVary,
  markdownPagePath,
  negotiateFormat,
  PROBLEM_JSON_MEDIA_TYPE,
  rateLimitHeaders,
  SITE_URL,
} from "./agentRecovery";

describe("negotiateFormat", () => {
  it("keeps HTML for browsers sending */*", () => {
    expect(negotiateFormat("*/*")).toBe("html");
    expect(negotiateFormat("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(
      "html",
    );
  });

  it("keeps HTML when the header is missing or empty", () => {
    expect(negotiateFormat(undefined)).toBe("html");
    expect(negotiateFormat(null)).toBe("html");
    expect(negotiateFormat("")).toBe("html");
  });

  it("keeps HTML for unrelated accept types", () => {
    expect(negotiateFormat("application/json")).toBe("html");
    expect(negotiateFormat("text/plain")).toBe("html");
  });

  it("prefers markdown when text/markdown outranks text/html", () => {
    expect(negotiateFormat("text/markdown")).toBe("markdown");
    expect(negotiateFormat("text/markdown, text/html")).toBe("markdown");
    expect(negotiateFormat("text/markdown;q=1.0, text/html;q=0.8")).toBe("markdown");
  });

  it("prefers markdown against wildcard HTML defaults", () => {
    expect(negotiateFormat("text/markdown,*/*;q=0.8")).toBe("markdown");
  });

  it("keeps HTML when text/html has the higher quality", () => {
    expect(negotiateFormat("text/markdown;q=0.5, text/html;q=0.9")).toBe("html");
  });

  it("treats text/x-markdown as markdown", () => {
    expect(negotiateFormat("text/x-markdown")).toBe("markdown");
  });

  it("is case-insensitive", () => {
    expect(negotiateFormat("TEXT/MARKDOWN")).toBe("markdown");
  });
});

describe("isMachineReadablePath", () => {
  it("lets server routes and static machine files pass through untouched", () => {
    for (const path of [
      "/openapi.json",
      "/api/openapi.yaml",
      "/llms.txt",
      "/robots.txt",
      "/sitemap.xml",
      "/sitemap.md",
      "/sitemap",
      "/.well-known/api-catalog",
      "/site.webmanifest",
      "/api/anything",
      "/_payload.json",
      "/__nuxt_content/content/query",
      "/specs.yml",
    ]) {
      expect(isMachineReadablePath(path)).toBe(true);
    }
  });

  it("lets the problem-type documentation routes pass through untouched", () => {
    expect(isMachineReadablePath("/problems/not-found")).toBe(true);
  });

  it("treats documentation pages and audit probes as negotiable", () => {
    for (const path of [
      "/",
      "/getting-started",
      "/guides/wallets",
      "/agent-skill",
      "/roadmap",
      "/__ora-404-probe-pe3wy5tm",
      "/__ora-probe-not-machine-readable",
    ]) {
      expect(isMachineReadablePath(path)).toBe(false);
    }
  });
});

describe("llmsIndexForPath", () => {
  it("uses the section index for pages under an indexed section", () => {
    expect(llmsIndexForPath("/guides/wallets")).toBe(`${SITE_URL}/guides/llms.txt`);
    expect(llmsIndexForPath("/packages/core")).toBe(`${SITE_URL}/packages/llms.txt`);
    expect(llmsIndexForPath("/concepts/clusters")).toBe(`${SITE_URL}/concepts/llms.txt`);
    expect(llmsIndexForPath("/examples/nuxt")).toBe(`${SITE_URL}/examples/llms.txt`);
  });

  it("uses the locale index for translated pages", () => {
    expect(llmsIndexForPath("/de")).toBe(`${SITE_URL}/de/llms.txt`);
    expect(llmsIndexForPath("/de/guides/wallets")).toBe(`${SITE_URL}/de/llms.txt`);
    expect(llmsIndexForPath("/zh/packages/core")).toBe(`${SITE_URL}/zh/llms.txt`);
  });

  it("uses the section index for a section root with no page", () => {
    expect(llmsIndexForPath("/guides")).toBe(`${SITE_URL}/guides/llms.txt`);
    expect(llmsIndexForPath("/examples")).toBe(`${SITE_URL}/examples/llms.txt`);
    expect(llmsIndexForPath("/de")).toBe(`${SITE_URL}/de/llms.txt`);
  });

  it("falls back to the root index for pages outside a section", () => {
    expect(llmsIndexForPath("/")).toBe(`${SITE_URL}/llms.txt`);
    expect(llmsIndexForPath("/getting-started")).toBe(`${SITE_URL}/llms.txt`);
    expect(llmsIndexForPath("/showcase")).toBe(`${SITE_URL}/llms.txt`);
  });
});

describe("markdownPagePath", () => {
  it("resolves the landing root to the documentation overview", () => {
    expect(markdownPagePath("/")).toBe("/overview");
  });

  it("resolves locale roots to their translated overview", () => {
    expect(markdownPagePath("/de")).toBe("/de/overview");
    expect(markdownPagePath("/zh")).toBe("/zh/overview");
  });

  it("keeps content pages unchanged", () => {
    expect(markdownPagePath("/getting-started")).toBe("/getting-started");
    expect(markdownPagePath("/de/guides/wallets")).toBe("/de/guides/wallets");
  });
});

describe("agentLinkHeader", () => {
  it("links the most specific index and the markdown representation", () => {
    expect(agentLinkHeader("/guides/wallets")).toBe(
      `<${SITE_URL}/guides/llms.txt>; rel="describedby", ` +
        `<${SITE_URL}/guides/wallets.md>; rel="alternate"; type="text/markdown"`,
    );
  });

  it("keeps the locale prefix on both links", () => {
    expect(agentLinkHeader("/de/getting-started")).toBe(
      `<${SITE_URL}/de/llms.txt>; rel="describedby", ` +
        `<${SITE_URL}/de/getting-started.md>; rel="alternate"; type="text/markdown"`,
    );
  });

  it("uses the fetchable markdown form of the homepage", () => {
    expect(agentLinkHeader("/")).toContain(`<${SITE_URL}/.md>`);
  });
});

describe("isNegotiablePageRequest", () => {
  it("resolves explicit .md suffix requests regardless of Accept", () => {
    expect(isNegotiablePageRequest("/getting-started.md", "*/*")).toBe(true);
    expect(isNegotiablePageRequest("/getting-started.md", undefined)).toBe(true);
    expect(isNegotiablePageRequest("/getting-started.md", "text/html")).toBe(true);
    expect(isNegotiablePageRequest("/de/guides/wallets.md", "*/*")).toBe(true);
  });

  it("never negotiates machine-readable paths, even with a .md suffix", () => {
    expect(isNegotiablePageRequest("/robots.txt.md", "*/*")).toBe(false);
    expect(isNegotiablePageRequest("/__nuxt_content/x.md", "*/*")).toBe(false);
    expect(isNegotiablePageRequest("/api/x.md", "*/*")).toBe(false);
  });

  it("keeps browser and wildcard navigations on the HTML path", () => {
    expect(isNegotiablePageRequest("/getting-started", "*/*")).toBe(false);
    expect(isNegotiablePageRequest("/getting-started", undefined)).toBe(false);
    expect(isNegotiablePageRequest("/getting-started", "text/html")).toBe(false);
  });

  it("resolves markdown and non-HTML API accepts so they get the right error body", () => {
    expect(isNegotiablePageRequest("/getting-started", "text/markdown")).toBe(true);
    expect(isNegotiablePageRequest("/getting-started", "application/json")).toBe(true);
  });

  it("resolves an explicit markdown preference that also allows a wildcard", () => {
    expect(isNegotiablePageRequest("/getting-started", "text/markdown, */*")).toBe(true);
    expect(isNegotiablePageRequest("/getting-started", "text/markdown, text/html;q=0.9, */*")).toBe(
      true,
    );
    expect(isNegotiablePageRequest("/getting-started", "text/markdown;q=1, */*;q=0.1")).toBe(true);
  });
});

describe("markdownNegotiationVary", () => {
  it("returns the full vary list when no header exists", () => {
    expect(markdownNegotiationVary(undefined)).toBe("accept, accept-encoding");
    expect(markdownNegotiationVary("")).toBe("accept, accept-encoding");
  });

  it("keeps existing tokens and appends the required ones", () => {
    expect(markdownNegotiationVary("User-Agent")).toBe("user-agent, accept, accept-encoding");
    expect(markdownNegotiationVary("Accept-Encoding")).toBe("accept-encoding, accept");
  });

  it("does not duplicate tokens already present", () => {
    expect(markdownNegotiationVary("Accept, Accept-Encoding")).toBe("accept, accept-encoding");
    expect(markdownNegotiationVary("accept")).toBe("accept, accept-encoding");
  });
});

describe("createAgent404Markdown", () => {
  it("starts with an H1 404 heading and echoes the missing path", () => {
    const markdown = createAgent404Markdown("/does-not-exist");

    expect(markdown.startsWith("# 404")).toBe(true);
    expect(markdown).toContain("`/does-not-exist`");
  });

  it("links the recovery resources agents need", () => {
    const markdown = createAgent404Markdown("/does-not-exist");

    for (const resource of [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/sitemap.md`,
      `${SITE_URL}/llms.txt`,
      `${SITE_URL}/llms-full.txt`,
      `${SITE_URL}/openapi.json`,
      `${SITE_URL}/getting-started`,
      `${SITE_URL}/agent-skill`,
    ]) {
      expect(markdown).toContain(resource);
    }
  });

  it("builds every link from SITE_URL instead of a hardcoded domain", () => {
    const links = [
      ...createAgent404Markdown("/does-not-exist").matchAll(/\]\((https?:\/\/[^)]+)\)/g),
    ].map((match) => match[1]!);

    expect(links.length).toBeGreaterThan(0);

    for (const link of links) {
      expect(link.startsWith(`${SITE_URL}/`)).toBe(true);
    }
  });

  it("mentions the markdown negotiation affordance", () => {
    expect(createAgent404Markdown("/x")).toContain("Accept: text/markdown");
  });

  it("links the trust anchor pages and developer portal", () => {
    const markdown = createAgent404Markdown("/x");

    for (const resource of [`${SITE_URL}/about`, `${SITE_URL}/contact`, `${SITE_URL}/developers`]) {
      expect(markdown).toContain(resource);
    }
  });
});

describe("acceptsHtml", () => {
  it("treats browser navigations as HTML clients", () => {
    expect(acceptsHtml("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")).toBe(
      true,
    );
    expect(acceptsHtml("text/html")).toBe(true);
  });

  it("treats wildcard, empty, and API accepts as non-HTML", () => {
    expect(acceptsHtml(undefined)).toBe(false);
    expect(acceptsHtml(null)).toBe(false);
    expect(acceptsHtml("")).toBe(false);
    expect(acceptsHtml("*/*")).toBe(false);
    expect(acceptsHtml("application/json")).toBe(false);
    expect(acceptsHtml("text/markdown;q=0.5, text/html;q=0.4")).toBe(false);
  });
});

describe("isWildcardishAccept", () => {
  it("flags missing, empty, and wildcard accepts", () => {
    expect(isWildcardishAccept(undefined)).toBe(true);
    expect(isWildcardishAccept(null)).toBe(true);
    expect(isWildcardishAccept("")).toBe(true);
    expect(isWildcardishAccept("*/*")).toBe(true);
    expect(
      isWildcardishAccept("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"),
    ).toBe(true);
  });

  it("does not flag explicit single-format accepts", () => {
    expect(isWildcardishAccept("text/markdown")).toBe(false);
    expect(isWildcardishAccept("text/html")).toBe(false);
    expect(isWildcardishAccept("application/json")).toBe(false);
    expect(isWildcardishAccept("text/markdown;q=0.5, text/html;q=0.4")).toBe(false);
  });
});

describe("createProblemDetails", () => {
  it("returns an RFC 9457 problem document with required members", () => {
    const problem = createProblemDetails("/missing/page");

    expect(problem["type"]).toBe(`${SITE_URL}/problems/not-found`);
    expect(problem["title"]).toBe("Page Not Found");
    expect(problem["status"]).toBe(404);
    expect(problem["detail"]).toContain("/missing/page");
    expect(problem["instance"]).toBe("/missing/page");
  });

  it("includes the recovery extension with canonical agent resources", () => {
    const problem = createProblemDetails("/missing/page") as { recovery: Record<string, string> };

    expect(problem.recovery.index).toBe(`${SITE_URL}/llms.txt`);
    expect(problem.recovery.corpus).toBe(`${SITE_URL}/llms-full.txt`);
    expect(problem.recovery.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(problem.recovery.spec).toBe(`${SITE_URL}/openapi.json`);
  });
});

describe("rateLimitHeaders", () => {
  it("returns the three RFC rate-limit headers", () => {
    const headers = rateLimitHeaders(599, 1_800_000_000);

    expect(headers["RateLimit-Limit"]).toBe("600");
    expect(headers["RateLimit-Remaining"]).toBe("599");
    expect(headers["RateLimit-Reset"]).toBe("1800000000");
  });

  it("never reports negative remaining and never a reset in the past", () => {
    const now = Math.floor(Date.now() / 1000);
    const headers = rateLimitHeaders(-5, now - 100);

    expect(headers["RateLimit-Remaining"]).toBe("0");
    expect(Number(headers["RateLimit-Reset"])).toBeGreaterThan(now);
  });
});

describe("api versioning constants", () => {
  it("pins the current major version and problem media type", () => {
    expect(API_VERSION).toBe("1");
    expect(PROBLEM_JSON_MEDIA_TYPE).toBe("application/problem+json");
  });
});

describe("site url", () => {
  it("keeps nuxt.config.ts site.url in sync with the llms manifest", () => {
    // The site URL lives in two places (the Nuxt `site` config for sitemap/SEO
    // and the manifest the agent surface is generated from). A domain move that
    // updates only one of them silently breaks sitemap or recovery links.
    const config = readFileSync(join(process.cwd(), "apps/docs/nuxt.config.ts"), "utf8");
    const match = /site:\s*\{[^}]*?url:\s*"([^"]+)"/.exec(config);

    expect(match?.[1]).toBe(SITE_URL);
  });
});
