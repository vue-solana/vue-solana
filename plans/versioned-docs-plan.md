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

## [x] Architecture Decision

Decision (2026-10-20, initial implementation pass): **Option A — separate archived build**, as recommended by the roadmap.

- `latest` stays the current `apps/docs` app on `main` (unprefixed URLs).
- Archived legacy docs are a frozen static build served under `/v1/` (Vercel rewrite/proxy to an archived deployment, or a copied static artifact). The live app does not render v1 content.
- The version switcher is data-driven (`app/utils/docsVersions.ts`). It renders only when more than one version is configured/enabled, so adding the v1 archive is a config + deploy change, not a UI rewrite.
- The archived build must be produced from a snapshot that includes the same version-switcher/banner code so users can navigate back to `latest`.

Options not chosen:

- **B (same app, versioned content roots):** rejected for the first line because it complicates content/query/llms/sitemap logic in the live app and risks latest regressions.
- **C (external subdomain):** kept as a fallback hosting detail; the URL contract is still `/v1/` on the docs origin.

## [x] URL / Routing Contract (implemented in latest app)

- `latest` keeps current unprefixed URLs. No `/latest` prefix.
- Archived docs are expected under `/v4/` (first frozen line, the pre-5.x Kit API line; see Open Decisions) preserving page slugs and locale prefixes (`/v4/getting-started`, `/v4/de/getting-started`).
- Version switcher links the equivalent page path across versions by rewriting the version prefix; unknown/archived-only cases naturally fall back because the archived build owns its own routes.
- The live app must NOT claim the archived prefix (`/v1/**` by default) on the latest deployment once Vercel routes that prefix to the archive. This pass does not add a catch-all redirect in `nuxt.config.ts` for that reason; reserve the prefix at the hosting layer when the archive is wired.
- No old unversioned URL is redirected to `/v4/` in this pass because latest URLs are still the canonical/current docs for the same slugs.
- Locale policy: archive locales together with English when a locale-complete snapshot is cut (preferred; matches current locale-complete state).

## [x] UX (implemented in latest app)

- Added a version dropdown in `DocsHeader` (desktop + mobile) driven by `app/utils/docsVersions.ts`. It renders only when more than one version is enabled (so no `v1/v4` noise until the archive is deployed/configured).
- Added `DocsVersionBanner.vue`, shown on archived-version pages: "You are viewing docs for vX..." with a link to latest.
- Search remains scoped to the active in-app locale (existing behavior). Archived versions are separate deployments and will carry their own search index.
- llms agent surface remains latest-only: `scripts/generate-llms.mjs` ignores `content/versions/**` and v4 is not added to `llms-manifest.json`.

## [ ] Content Snapshot Process

- Snapshot source for the first archive: the latest docs commit that documents the v4 line (record exact tag/commit when cutting). Package line: `@vue-solana/*` v4.x (latest published v4: see npm/git tag at cut time).
- Capture `apps/docs` (content, app, config, i18n, scripts) at that commit and build it with `baseURL`/deploy path `/v4/` (or serve under `/v4/` via host rewrite). The snapshot must include this version-switcher/banner code.
- Maintenance note added to `apps/docs/README.md` (this pass). AGENTS.md gets a short pointer when the first archive is actually published.
- Locale mirror integrity remains enforced for latest by `packages/core/src/locale-docs.test.ts`; archived snapshot keeps its own tests in its own build.

## [ ] Infra / Deploy

- Vercel routing to configure when publishing the archive: serve `/v4/**` from the archived static deployment/artifact; keep latest deployment owning all other routes.
- Verify `/v4/**` does not conflict with existing locale/openapi redirect rules (openapi redirects are exact `/de/openapi.json` style paths, not prefixes).
- `pnpm --filter docs build` for latest passes (verified in this pass).
- Add a smoke check for `/v4/` landing page once the archive is deployed.

## [x] SEO / Agent Surface

- `sitemap`/robots remain latest-only (current behavior unchanged). Archived deployment should canonicalize to its own `/v4/` URLs and carry `noindex` or a clear version banner policy as decided at deploy time.
- `llmstxt` generation remains latest-only and ignores `content/versions/**`.
- Markdown negotiation / `Link` headers continue to point at the latest agent surface by default.

## [x] Tests / Verification (latest-side)

- Added `apps/docs/docs-versioning.test.ts` covering version config, prefix matching, equivalent-path mapping, and the reserved v4 route rule.
- `pnpm --filter docs build` (latest) passes.
- Existing locale/i18n/navigation/llms/redirect tests remain green.
- Archived-build smoke/link checks are follow-up work when the `/v4/` artifact exists.

## [ ] Docs / Roadmap Updates

- Roadmap still lists versioned docs as "Later" until the `/v4/` archive is actually deployed and reachable. Do not mark shipped before the archive is live.
- Add a short "Docs versions" note in getting-started/about when the archive is live (or add a note now pointing to latest-only status) — deferred to avoid claiming a live archive.

## Acceptance Criteria

- Users can switch between `latest` and archived `v1` docs.
- Archived docs are clearly labeled and do not silently present as latest.
- Old URLs redirect or land correctly (no 404 for previously published doc URLs covered by the redirect map).
- Latest docs build/publish flow is unchanged for normal doc edits.
- Locale structure tests still pass for latest docs.
- Agent/llms surface remains correct and within existing size budgets.

## Open Decisions

- Version label: resolved for the first pass as `v1` to match the roadmap/URL contract. The snapshot's package line is recorded separately (`v4.x` at the time of this plan update) because "v1 docs" here means the legacy docs line, not package v1. Revisit naming only if the archived snapshot is actually a v4-labeled line and the mismatch confuses users.
- Archive locales or English-only: prefer full locale snapshot (repo is locale-complete now). English-only remains fallback only if snapshot source predates locale completeness.
- Hosting strategy: Option A selected. Vercel config is external to this repo; wire `/v1/**` to the archived deployment at publish time.
- Which historical version to snapshot first: snapshot the latest docs state that still documents the v4 package line (before/at the v5 cut) so the archive matches the "pre-v5" behavior users need. Record the exact commit/tag in the archive release notes.
- Redirect status codes and canonical policy for archived pages: use 301/308 for moved old URLs only when there is a true one-to-one replacement; do not redirect latest-current URLs to `/v1/`. Archived pages should canonicalize to themselves (`/v1/...`) and show the archive banner; latest canonicals remain unprefixed.
