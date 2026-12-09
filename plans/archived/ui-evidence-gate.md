# UI Evidence Gate

**Archived:** Phase 6 is complete. The decision is recorded in `plans/archived/feature-queue-phases.md` and the user-facing feedback path is `.github/ISSUE_TEMPLATE/ui-recipe-request.yml`.

This phase decided whether the earlier “recipes, not a library” conclusion still holds after Phases 1–5. No UI implementation was committed.

## Decision

Close the UI-package question for this cycle. Keep copyable recipes in the wallets and transactions guides as the default answer, and collect UI recipe requests through the new GitHub issue form. Do not create `@vue-solana/ui`, a fourth package, CSS files, tokens, icons, modal portals, focus traps, toast queues, QR camera components, token inputs, or mobile-handoff guarantees.

## Evidence

Checked on 2026-12-01 with the GitHub REST API for `vue-solana/vue-solana`:

- `has_issues: true`, `has_discussions: false`, `open_issues_count: 0`.
- `GET /issues?state=all` excluding pull requests returned an empty list; there are no open or closed issues to count as requests.
- Search for `repo:vue-solana/vue-solana is:issue UI OR component OR button OR wallet picker` returned `total_count: 0`.
- No two independent apps were found maintaining materially identical DOM/CSS/interaction markup for a component that belongs in the library.
- No named owner accepted keyboard/focus behavior, theming, translated strings, and real Android/iOS/desktop validation.
- Phases 1–5 shipped in core 4.6.0–4.10.0, so release stability alone does not block this gate; the demand and ownership conditions do.

The demand condition is not satisfied: zero unsolicited component requests is not “three requests for the same component”, and no two-app duplication signal was found. No named owner accepted the UI responsibilities either.

## Feedback Path

- Add `.github/ISSUE_TEMPLATE/ui-recipe-request.yml` with the existing `enhancement` label and a `[UI recipe]` title prefix.
- The form asks for one component or pattern, where the recipe should live, what the requester would copy, which composables it would use, and whether existing recipes and issues were checked.
- Docs pages link to the form with an absolute GitHub URL so locale rewriting does not mangle it.
- The issue form is a demand signal, not a commitment to build a component.

## Default Recipes

The answers to UI requests remain the copyable recipes already documented in the wallets and transactions guides:

- Connect button.
- Wallet list.
- Account chip.
- Transaction status badge.
- Read-only activity list.

If a request is covered by one of these recipes, respond with the recipe link and close the request. If a request extends one of them, update the recipe in English and all six locale mirrors.

## Reopening Trigger

Open a dedicated UI plan only when the demand condition (1 OR 2) and the readiness conditions (3 and 4) are all true:

1. Three unsolicited issues request the same component.
2. Two independent apps, one external, maintain materially identical DOM/CSS/interaction markup for the same component.
3. The underlying composables have been stable for one release.
4. A named owner accepts keyboard/focus, theming, translated strings, and real Android/iOS/desktop validation.

If the trigger fires, scope the first package as opt-in, unstyled, slot-driven `@vue-solana/ui@0.x`: `ActivityList` first, `WalletConnect` second, wallet picker last. Keep the exclusions from Phase 6 intact and use a new plan file; do not reopen this archived record.

## Release Metadata

No changeset is needed: no published package source, export, or dependency changed. This phase changed plan records, a GitHub issue template, and documentation links only.

## Verification

Verified on `plan/feature-queue-phase-6`; no commit was made.

- `pnpm format`, `pnpm lint`, `pnpm test` (114 files / 1315 tests), `pnpm typecheck`, `pnpm --filter docs typecheck`, and `pnpm --filter docs build` (398 prerendered routes, 0 link errors) all passed.
- `pnpm --filter docs llms` regenerated the tracked `apps/docs/public/llms-full.txt`; the locale structure and LLM-output tests pass.
- No published package surface, dependency, or export changed. No changeset was added.
