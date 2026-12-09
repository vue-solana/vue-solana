# Versioned Docs Plan

Add versioned documentation so users on older major/minor API lines (notably v3/v4-era behavior and pre-migration references) can read docs that match the package version they run, while `latest` continues to track `main`.

Roadmap status: "Later — keep here until each has a dedicated plan." This file is that plan. This is infra/docs work, not a library runtime feature.

## Why

The docs app (`apps/docs`) is a Nuxt app pinned to the published package and deployed as the live reference. Today it serves one "latest" doc set. As the API evolves (Kit migration, module API changes, subpath/behavior changes), users on an older installed version cannot reliably use latest docs. The roadmap already calls for an archived legacy docs build under `/v1/` with a `v1 | latest` dropdown and old-URL redirects.

## Goals / Non-goals

- Goals: publish `latest` plus at least one archived version line (`/v1/` or the agreed version label) with a version switcher, stable URLs, redirects for moved old URLs, and a maintenance process that does not slow normal docs work.
- Non-goals: no per-patch versioning, no versioned API reference generated from source per commit, no runtime feature flags in `@vue-solana/*` packages, no changes to package publish process beyond documenting the version cut.

## Scope / Versioning Policy

- Version only at meaningful doc/API boundaries (major line, or one explicit legacy line). Start with `latest` + `v1` legacy snapshot as roadmap states, unless implementation finds a better label (e.g. `v3`) — decide and document once.
- `latest` = current docs from `main` (current behavior).
- Archived version = frozen snapshot; receives no feature docs, only critical link/fix corrections if absolutely necessary.
- The docs app package pin policy remains (`apps/docs` depends on published `@vue-solana/nuxt`, exact pin). An archived snapshot must state which package version line it documents.

## [ ] Architecture Decision

Choose one approach before implementation (record decision in this plan):

- **Option A — Separate archived build (recommended by roadmap):** build the legacy docs as a static artifact and serve under `/v1/` (separate deploy or copied artifact). Lowest risk to current docs; frozen by construction.
- **Option B — Same app, versioned content roots:** support `/v1/` content tree inside one Nuxt app with version-prefixed routes and shared theme. Easier switcher UX, but increases app complexity and build size.
- **Option C — External archive (separate repo/tag deploy):** deploy a tagged old docs build to a subdomain/path. Simple isolation, more deploy plumbing.

Default recommendation: Option A for the first archived line, because it matches roadmap wording and avoids complicating the live docs app.

## [ ] URL / Routing Contract

- `latest` keeps current URLs (no `/latest` prefix required unless chosen deliberately).
- Archived docs live under `/v1/` (or chosen label) preserving page slugs where possible.
- Version switcher links equivalent pages across versions; if a page has no equivalent, fall back to the version home.
- Old unversioned URLs that belonged to the legacy line redirect to the correct `/v1/` page (or to latest when appropriate) with permanent/temporary status chosen deliberately.
- Locale routes must work for archived pages (`/de/...` interaction defined): either archive English-only initially or include locales — decide explicitly (prefer including locales if snapshot is taken from a locale-complete state).
- Canonical URLs set correctly so search engines index latest, not duplicated stale pages (or mark archived as canonical to itself with clear version labeling).

## [ ] UX

- Add a `v1 | latest` (or chosen labels) dropdown in docs header/nav.
- Show a visible banner on archived pages: "You are viewing docs for vX. See latest."
- Keep search scoped to the active version (or clearly labeled).
- Do not break the llms agent surface (`llms.txt`, `llms-full.txt`, section/locale files): define whether archived versions are excluded (recommended) or included under versioned paths.

## [ ] Content Snapshot Process

- Define the snapshot source: git tag/commit or release version that represents the archived line.
- Capture the docs content set (`apps/docs/content/**`, relevant config/nav/i18n strings) and the package-version label it documents.
- Add a short maintenance note in `AGENTS.md` / docs README: how to cut a new archived version and what not to edit in frozen snapshots.
- Ensure locale mirror integrity for the snapshot (the locale structure tests must remain meaningful for latest; archived snapshot tests scoped appropriately).

## [ ] Infra / Deploy

- Vercel (or current host) routing: serve `/v1/**` from archived artifact/build.
- Verify redirects do not conflict with existing locale/openapi redirect rules in `apps/docs/nuxt.config.ts`.
- Ensure `nuxt generate/build` for latest remains green; archived build is reproducible from its snapshot.
- Add CI check for broken links on latest; optionally smoke-check archived `/v1/` landing page.

## [ ] SEO / Agent Surface

- `sitemap`/robots: include latest; handle archived per canonical policy.
- `llmstxt` generation (`apps/docs/scripts/generate-llms.mjs`) remains latest-only unless deliberately extended; avoid blowing up `llms-full.txt` size budgets.
- Markdown negotiation / `Link` headers keep pointing to latest agent surface by default.

## [ ] Tests / Verification

- Manual/automated checks: version switcher navigation, redirect correctness, locale pages under chosen policy, archived banner, canonical tags.
- `pnpm --filter docs build` (latest) passes.
- If archived is a separate build artifact, document its build command and add a smoke check.
- Link-check or crawler pass on latest (and archived landing) has no unexpected 404s.

## [ ] Docs / Roadmap Updates

- Update `apps/docs/content/roadmap.md` and all locale mirrors when shipped (mark versioned docs as shipped with link/label).
- Add a short "Docs versions" note in getting-started or about page if helpful.

## Acceptance Criteria

- Users can switch between `latest` and archived `v1` docs.
- Archived docs are clearly labeled and do not silently present as latest.
- Old URLs redirect or land correctly (no 404 for previously published doc URLs covered by the redirect map).
- Latest docs build/publish flow is unchanged for normal doc edits.
- Locale structure tests still pass for latest docs.
- Agent/llms surface remains correct and within existing size budgets.

## Open Decisions (resolve before implementation)

- Version label: `v1` (roadmap) vs actual package-line label.
- Archive locales or English-only for the first snapshot.
- Option A/B/C hosting strategy.
- Which historical version to snapshot first (current latest-at-cut vs an older reconstructed line).
- Redirect status codes and canonical policy for archived pages.
