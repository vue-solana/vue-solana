import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { format } from "prettier";

import manifest from "../app/utils/llms-manifest.json" with { type: "json" };

const docsDir = dirname(dirname(fileURLToPath(import.meta.url)));
const repoRoot = dirname(dirname(docsDir));
const contentDir = join(docsDir, "content");
const publicDir = join(docsDir, "public");
const outputPath = join(publicDir, "api-surface.json");

const PACKAGES = ["core", "vue", "nuxt"];
const EXTRA_SYMBOLS = [
  "createSolanaClient",
  "createReadOnlySolanaClient",
  "createServerSolanaClient",
  "useServerSolanaClient",
  "createSolanaRpcTransport",
  "createSolanaPlugin",
  "installSolanaBufferPolyfill",
  "resolveFeePolicy",
  "verifySolanaPayPayment",
  "getTokenPortfolio",
  "getTokenPortfolio2022",
];

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function readText(path) {
  return readFile(path, "utf8");
}

async function walkMarkdown(dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "locales" || entry.name === "versions") {
      continue;
    }
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkMarkdown(path, out);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push(path);
    }
  }
  return out;
}

function routeFromFile(filePath) {
  const path = relative(contentDir, filePath).split(sep).join("/").replace(/\.md$/, "");
  return path === "index" ? "/" : `/${path.replace(/\/index$/, "")}`;
}

/**
 * Stable `SolanaError` codes live in one union in `packages/core/src/errors/base.ts`.
 * The regex terminates on `;\n` rather than any `;` so semicolons in comments
 * inside the union cannot truncate the list.
 */
function errorCodesFromSource(source) {
  const union = source.match(/export type SolanaErrorCode =([\s\S]*?);\n/)?.[1] ?? "";
  return [...union.matchAll(/"([A-Z_]+)"/g)].map((match) => match[1]).sort();
}

const PROJECT_ROUTES = new Set(["/showcase", "/roadmap", "/about", "/contact", "/privacy"]);

function routePriority(route) {
  if (PROJECT_ROUTES.has(route)) return 4;
  if (route === "/guides/migration") return 3;
  if (route.startsWith("/guides/")) return 0;
  if (route === "/getting-started") return 1;
  if (route.startsWith("/packages/")) return 2;
  return 3;
}

/**
 * Parses the `[name, as]` pairs and the three explicit SWR exports from
 * `packages/nuxt/src/imports.ts`. `apps/docs/agent-surface-consistency.test.ts`
 * checks the result against the real TypeScript functions.
 */
function parseNuxtImports(source) {
  const pairs = [...source.matchAll(/^\s*\["([^"]+)",\s*"([^"]+)"\],?$/gm)].map((match) => [
    match[1],
    match[2],
  ]);
  const names = new Set(pairs.map(([, as]) => as));
  const aliasToOriginal = new Map(pairs.map(([name, as]) => [as, name]));
  for (const name of ["tryUseSolana", "clearSwrCache", "deleteSwrKey"]) {
    if (source.includes(`"${name}"`)) {
      names.add(name);
    }
  }
  // Explicit entry not represented as a [name, as] pair in the arrays.
  if (names.has("tryUseSolana")) {
    aliasToOriginal.set("tryUseSolana", "useSolana");
  }
  return { names, pairs, aliasToOriginal };
}

function nuxtAutoImportsFromSource(names, vueExports, aliasToOriginal) {
  const result = {};
  for (const name of [...names].sort()) {
    const original = aliasToOriginal.get(name) ?? name;
    const directExport = `./${original}`;
    if (vueExports.includes(directExport)) {
      result[name] = `@vue-solana/vue/${original}`;
    } else if (
      original.endsWith("Swr") ||
      original === "clearSwrCache" ||
      original === "deleteSwrKey"
    ) {
      result[name] = "@vue-solana/vue/swr";
    } else {
      result[name] = "@vue-solana/vue";
    }
  }
  return result;
}

/**
 * Go from a known API symbol to the English doc page that mentions it most
 * often, preferring guide/package pages over project pages so a passing mention
 * in the roadmap does not win. Exact backticked mentions avoid prose matches.
 * Nuxt aliases fall back to the direct composable's page.
 */
async function symbolDocsFromContent(files, symbols, aliasToDirect) {
  const wanted = new Set(symbols);
  const counts = new Map();

  for (const filePath of files.sort()) {
    const body = (await readText(filePath)).replace(/^---\n[\s\S]*?\n---\n?/, "");
    const route = routeFromFile(filePath);
    for (const match of body.matchAll(/`([A-Za-z_][A-Za-z0-9_]*)(?:\([^`]*\))?`/g)) {
      const symbol = match[1];
      if (!wanted.has(symbol)) continue;
      const byRoute = counts.get(symbol) ?? new Map();
      byRoute.set(route, (byRoute.get(route) ?? 0) + 1);
      counts.set(symbol, byRoute);
    }
  }

  const found = new Map();
  for (const [symbol, byRoute] of counts) {
    const [best] = [...byRoute].sort(
      ([routeA, countA], [routeB, countB]) =>
        routePriority(routeA) - routePriority(routeB) ||
        countB - countA ||
        routeA.length - routeB.length ||
        routeA.localeCompare(routeB),
    );
    found.set(symbol, best[0]);
  }

  for (const [alias, direct] of aliasToDirect) {
    if (!found.has(alias) && found.has(direct)) {
      found.set(alias, found.get(direct));
    }
  }

  return Object.fromEntries([...found].sort(([a], [b]) => a.localeCompare(b)));
}

export async function buildApiSurface() {
  const docsPackage = await readJson(join(docsDir, "package.json"));
  const version = docsPackage.dependencies["@vue-solana/nuxt"];
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(
      `apps/docs must pin an exact published @vue-solana/nuxt version, received "${version}"`,
    );
  }

  const packages = {};
  for (const name of PACKAGES) {
    const pkg = await readJson(join(repoRoot, "packages", name, "package.json"));
    packages[`@vue-solana/${name}`] = {
      version: pkg.version,
      exports: Object.keys(pkg.exports).sort(),
    };
  }

  const errorCodes = errorCodesFromSource(
    await readText(join(repoRoot, "packages/core/src/errors/base.ts")),
  );
  const nuxtImportsSource = await readText(join(repoRoot, "packages/nuxt/src/imports.ts"));
  const parsedImports = parseNuxtImports(nuxtImportsSource);
  const nuxtAutoImports = nuxtAutoImportsFromSource(
    parsedImports.names,
    packages["@vue-solana/vue"].exports,
    parsedImports.aliasToOriginal,
  );
  const aliasToDirect = new Map(
    parsedImports.pairs.filter(([name, as]) => name !== as).map(([name, as]) => [as, name]),
  );
  if (parsedImports.aliasToOriginal.has("tryUseSolana")) {
    aliasToDirect.set("tryUseSolana", parsedImports.aliasToOriginal.get("tryUseSolana"));
  }

  const files = await walkMarkdown(contentDir);
  const symbols = [
    ...parsedImports.names,
    ...parsedImports.pairs.map(([name]) => name),
    ...errorCodes,
    ...EXTRA_SYMBOLS,
  ];
  const symbolDocs = await symbolDocsFromContent(files, symbols, aliasToDirect);

  const siteUrl = manifest.siteUrl;
  const sections = Object.fromEntries(
    manifest.sections.map((section) => [section.key, `${siteUrl}/${section.key}/llms.txt`]),
  );

  return {
    version,
    scope:
      `Published @vue-solana/* ${version} pinned by apps/docs. ` +
      "Derived from workspace sources; check the installed package version before relying on a newly added API.",
    workspaceVersion: packages["@vue-solana/core"].version,
    docs: {
      root: `${siteUrl}/llms.txt`,
      full: `${siteUrl}/llms-full.txt`,
      openapi: `${siteUrl}/openapi.json`,
      sections,
    },
    exports: Object.fromEntries(
      Object.entries(packages).map(([name, entry]) => [name, entry.exports]),
    ),
    nuxtAutoImports,
    errorCodes,
    symbolDocs,
  };
}

export async function writeApiSurface() {
  const catalog = await buildApiSurface();
  // Format with the workspace Prettier settings so `pnpm --filter docs llms`
  // writes a file that already passes `pnpm format` with no second pass.
  const text = await format(`${JSON.stringify(catalog, null, 2)}\n`, {
    parser: "json",
    printWidth: 100,
  });
  await mkdir(publicDir, { recursive: true });
  await writeFile(outputPath, text, "utf8");
  return catalog;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await writeApiSurface();
}
