import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { solanaAutoImports, solanaSetupAutoImports } from "../../packages/nuxt/src/imports";

/**
 * The installable Agent Skill is loaded verbatim into coding agents, so a stale
 * code list, auto-import list, or option claim causes incorrect code to be
 * generated. These checks are intentionally narrow set/string assertions against
 * the source of truth, in the same style as `packages/core/src/locale-docs.test.ts`.
 */
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SKILL_PATH = join(REPO_ROOT, "skills/vue-solana/SKILL.md");
const ERRORS_PATH = join(REPO_ROOT, "packages/core/src/errors/base.ts");
const AGENT_SKILL_DOC = join(REPO_ROOT, "apps/docs/content/agent-skill.md");

function readRepoFile(path: string): string {
  return readFileSync(path, "utf8");
}

function sourceErrorCodes(): string[] {
  const source = readRepoFile(ERRORS_PATH);
  const union = source.match(/export type SolanaErrorCode =([\s\S]*?);\n/)?.[1] ?? "";
  return [...union.matchAll(/"([A-Z_]+)"/g)].map((match) => match[1]);
}

function sourceNuxtAutoImports(): string[] {
  return [...solanaAutoImports(undefined), ...solanaSetupAutoImports(undefined)].map(
    (item) => item.as,
  );
}

describe("agent surface consistency", () => {
  const skill = readRepoFile(SKILL_PATH);

  it("lists every stable SolanaError code and no removed codes", () => {
    const codes = sourceErrorCodes();
    expect(codes.length).toBeGreaterThan(0);

    const listed = [...skill.matchAll(/^- \x60([A-Z_]+)\x60$/gm)].map((match) => match[1]);
    expect(listed.sort()).toEqual([...codes].sort());
  });

  it("lists every Nuxt auto-imported name and no removed names", () => {
    const block = skill.match(/Nuxt auto-imports these composables[^\n]*\n\n([\s\S]*?)\n\n/)?.[1];
    expect(block).toBeTruthy();
    const listed = [...block!.matchAll(/\x60([A-Za-z_][A-Za-z0-9_]*)\(\)\x60/g)].map(
      (match) => match[1],
    );
    expect(listed.sort()).toEqual(sourceNuxtAutoImports().sort());
  });

  it("does not repeat the stale getSignatureStatuses commitment claim", () => {
    expect(skill).not.toContain("getSignatureStatuses takes none");
    expect(skill).toContain("minContextSlot");
    expect(skill).toContain("Project Audit Checklist");
  });

  it("keeps the docs agent-skill page pointing at the real skill", () => {
    expect(existsSync(SKILL_PATH)).toBe(true);
    expect(readRepoFile(AGENT_SKILL_DOC)).toContain("skills/vue-solana/SKILL.md");
  });
});
