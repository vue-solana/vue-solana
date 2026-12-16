# Vue Solana Docs

Nuxt Content documentation site for the Vue Solana ecosystem.

The source content lives in `apps/docs/content`. Default English pages live at the content root, and translated pages live in `apps/docs/content/locales`. The root `knowledge-bundle/` directory contains OKF-formatted reference material for AI agents.

## Run

From the repository root:

```sh
pnpm install
pnpm dev:docs
```

## Build

```sh
pnpm build:docs
```

## Generate Static Site

```sh
pnpm generate:docs
```

The app uses Nuxt Content and prerenders routes for static deployment.

## Docs versions

The live docs app is the `latest` line (current `main` behavior). Versioned legacy docs are planned as a separate frozen static build served under a version prefix (Option A, see `plans/versioned-docs-plan.md`).

- Version labels/config live in `app/utils/docsVersions.ts`. The header version switcher renders only when more than one version is `available: true`.
- When cutting an archive: snapshot the docs app at the chosen commit/tag, keep the version switcher/banner code, build/deploy that snapshot under `/v1/` (or the chosen label), then mark that version `available: true` in both the archive and latest.
- Do not add a latest-app catch-all redirect for the archived prefix; the host (Vercel) must route that prefix to the archived deployment.
- `pnpm llms` generates the latest agent surface only; archived versions are excluded.
