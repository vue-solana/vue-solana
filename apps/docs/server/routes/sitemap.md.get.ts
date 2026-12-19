import { queryCollection } from "@nuxt/content/nitro";
import { defineEventHandler, setResponseHeader } from "h3";

import manifest from "~/utils/llms-manifest.json";
import { API_VERSION, SITE_URL, rateLimitHeaders } from "~/utils/agentRecovery";

type ContentPage = {
  path?: string;
  title?: string;
  description?: string;
};

const LOCALES = new Set(manifest.locales.map((locale) => locale.code));

function localeFromPath(path: string): string | undefined {
  const segment = path.split("/").filter(Boolean)[0];
  return segment && LOCALES.has(segment) ? segment : undefined;
}

function pagePath(path: string): string {
  const locale = localeFromPath(path);
  return locale ? path.slice(locale.length + 1) || "/" : path;
}

function sectionFromPath(path: string): string {
  const segments = path.split("/").filter(Boolean);
  const first = segments[0];
  return segments.length > 1 && first ? first : "root";
}

function fullUrl(path: string): string {
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

function sortPages(a: ContentPage, b: ContentPage): number {
  return (a.path ?? "").localeCompare(b.path ?? "");
}

export default defineEventHandler(async (event) => {
  const query = (
    queryCollection as (event: unknown, collection: string) => { all: () => Promise<ContentPage[]> }
  )(event, "content");
  const pages = (await query.all())
    .filter((page): page is ContentPage & { path: string } => typeof page.path === "string")
    .sort(sortPages);

  const english = pages.filter((page) => !localeFromPath(page.path));
  const groups = new Map<string, Array<ContentPage & { path: string }>>();

  for (const page of english) {
    const section = sectionFromPath(pagePath(page.path));
    const list = groups.get(section) ?? [];
    list.push(page);
    groups.set(section, list);
  }

  const lines: string[] = [
    "# Vue Solana — Sitemap",
    "",
    "> Markdown sitemap of the English documentation pages.",
    "",
    `Canonical site: ${SITE_URL}`,
    `Machine index: ${SITE_URL}/llms.txt`,
    `OpenAPI spec: ${SITE_URL}/openapi.json`,
    "",
  ];

  const sectionTitles = new Map(manifest.sections.map((section) => [section.key, section.title]));
  const orderedKeys = ["root", ...manifest.sections.map((section) => section.key)].filter((key) =>
    groups.has(key),
  );

  for (const key of orderedKeys) {
    const title = key === "root" ? "Start Here" : (sectionTitles.get(key) ?? key);
    lines.push(`## ${title}`, "");

    for (const page of groups.get(key) ?? []) {
      const label = page.title ?? page.path;
      const description = page.description ? `: ${page.description}` : "";
      lines.push(`- [${label}](${fullUrl(page.path)})${description}`);
    }

    lines.push("");
  }

  lines.push("## Translations", "");
  for (const locale of manifest.locales) {
    lines.push(`- [${locale.name}](${SITE_URL}/${locale.code}/llms.txt): ${locale.summary}`);
  }
  lines.push("");

  const rateLimit = rateLimitHeaders(600, (Math.floor(Date.now() / 1000 / 3600) + 1) * 3600);
  for (const [header, value] of Object.entries(rateLimit)) {
    setResponseHeader(event, header, value);
  }

  setResponseHeader(event, "Content-Type", "text/markdown; charset=utf-8");
  setResponseHeader(event, "Cache-Control", "public, max-age=3600");
  setResponseHeader(event, "X-Api-Version", API_VERSION);
  setResponseHeader(event, "Vary", "Accept, Accept-Encoding");

  return lines.join("\n");
});
