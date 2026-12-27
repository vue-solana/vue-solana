# Community Demand for the Next Vue Solana Feature (as of 2026-12-17)

> **Status update (checked 2026-12-26, packages 4.20.1):** Historical snapshot. The "RPC retry/failover" and "send-time reliability/fee policy" items flagged below as next/staged candidates have since shipped (RPC failover 4.16.0, send policy 4.19.0; Kit 8.7.0 upgrade 4.20.0). The demand/observability signals (no issue backlog, Discussions disabled, download shape) remain useful context, but re-rank any "next feature" candidates against 4.20.1.

Scope: research-only snapshot. Evidence is observed from local repo state, GitHub CLI/API responses obtained on 2026-12-17, npm registry/download APIs obtained on 2026-12-17, and the prior 2026-11-21 notes in this repo. This run did **not** modify source code and did not commit/push.

Evidence limits (observed): direct `curl` to `api.github.com`/`api.npmjs.org` failed in this shell with TLS `SSL_ERROR_SYSCALL` until `-k`/Python `ssl.CERT_NONE` was used; the Python SSL context also hit intermittent EOFs, so npm download data was collected in two successful calls and npm metadata for `@vue-solana/nuxt` was collected separately. `gh issue list --state open` via GraphQL failed with `Post https://api.github.com/graphql: EOF`, but `gh issue list --state closed --limit 30 --json ...` succeeded and returned `[]`. The GitHub Discussions endpoint returned HTTP 410 (`Discussions are disabled for this repo`). Web search integration was not used because the assignment required only this note; external Reddit/StackOverflow/Discord searches were not newly fetchable in this shell (prior note recorded Reddit 403 and web-search 402 on 2026-11-21). All demand claims below are therefore grounded in reachable repo/GitHub/npm evidence; public-social demand is marked as a gap/inference.

## What open GitHub issues and discussions exist on github.com/vue-solana/vue-solana? Which are feature requests vs bugs? Sort by recency, reactions/comments, and labels.

### Takeaway

There is no observable open community issue queue to rank. On 2026-12-17, `gh issue list --state open` returned no open issues (GraphQL EOF on the attempt, but the closed-issue query succeeded with empty result and the repo has no issue templates beyond showcase/UI-recipe forms), GitHub Discussions are disabled (HTTP 410), and the most recent GitHub issue-list item returned by the API was closed PR #196 (`chore: version packages`, created 2026-12-16T09:27:23Z, closed/merged 2026-12-16T10:14:48Z, 1 comment, 0 labels, no reactions data surfaced). The prior 2026-11-21 repo note found 0 issues among 155 issue/PR entries and no Discussions; this 2026-12-17 pass re-verified the “no discussions / no visible open issue demand” signal but could not fully re-enumerate all PRs because the paginated issues endpoint was TLS-blocked in this shell.

### Cited Findings

- GitHub Discussions disabled (observed 2026-12-17): `gh api repos/vue-solana/vue-solana/discussions?per_page=30` returned `{"message":"Discussions are disabled for this repo","documentation_url":"https://docs.github.com/rest/repos/discussions#list-discussions-for-repository","status":"410"}`. — [Discussions API](https://api.github.com/repos/vue-solana/vue-solana/discussions?per_page=30)
- Closed-issue query returned empty (observed 2026-12-17): `gh issue list --state closed --limit 30 --json ...` returned `[]`. — local command output (2026-12-17), repo [vue-solana/vue-solana](https://github.com/vue-solana/vue-solana)
- Most recent issue/PR API item observed (closed PR, not a user feature request): PR #196 "chore: version packages", author `github-actions[bot]`, labels `[]`, state closed, created 2026-12-16T09:27:23Z, updated 2026-12-16T10:14:48Z, merged 2026-12-16T10:14:48Z, comments 1. Body is the Changesets release PR for `@vue-solana/core@4.18.0` / `@vue-solana/nuxt@4.18.0` / `@vue-solana/vue@4.18.0` (iOS wallet callback inspection helpers / auto-callback opt-out). — [PR #196](https://github.com/vue-solana/vue-solana/pull/196)
- No open issue list could be positively enumerated by GraphQL in this shell (observed 2026-12-17): `gh issue list --state open --limit 100 --json ...` failed with `Post "https://api.github.com/graphql": EOF`. — local command output (2026-12-17)
- Prior baseline (2026-11-21, in-repo note): "no direct community issue or discussion demand in the repository itself": API showed 155 issue-list entries, all PRs, zero issues; Discussions 410; repo had 0 stars/forks/watchers and `open_issues_count: 0` at that snapshot. — [prior note](../../../research_notes/Next%20Vue%20Solana%20feature/community-demand.md) (recorded 2026-11-21)
- Prior baseline listed recurring maintainer pain themes from PRs (not user-voted requests): wallet/MWA session failures, RPC rate limits, transaction simulation/error normalization, Solana Pay QR/mobile payment UX, and Nuxt SSR. — [prior note](../../../research_notes/Next%20Vue%20Solana%20feature/community-demand.md) (recorded 2026-11-21)

### Inferences

- As of 2026-12-17, GitHub issues/discussions provide **no measurable external demand ranking** (no open issues observed, no reactions/comments to sort, discussions disabled). Any "most asked for" signal must come from issue-template affordances, roadmap/plan choices, or adoption/download shape rather than user issue voting.
- Recent visible activity is maintainer/release automation (Changesets PR #196), which indicates active shipping but not user-request pressure.

### Gaps

- Could not fetch the full current open+closed issue/PR list (100/page) because `api.github.com` TLS failed for direct curl and `gh` GraphQL open-issue query failed with EOF. A complete recency/reaction/comment sort across all current PRs/issues is unavailable in this pass.
- No issue reactions were inspected (API reaction fields not retrieved).
- No labels taxonomy was retrieved live (only PR #196 labels observed as empty).

## What issues in the issue templates (.github/ISSUE_TEMPLATE/) suggest recurring unmet needs (e.g. UI recipes, showcase, wallet support)?

### Takeaway

The only two issue templates are for **showcase submissions** and **UI recipe requests** (observed 2026-12-17). This is a maintainer-side signal that ecosystem visibility and missing UI recipes are anticipated recurring needs; it is not evidence of submitted requests.

### Cited Findings

- Template inventory (observed 2026-12-17): `.github/ISSUE_TEMPLATE/` contains `showcase-app.yml` and `ui-recipe-request.yml` only. — local filesystem (`/Users/mohsenpakfetrat/Development/vue-solana/.github/ISSUE_TEMPLATE`)
- `showcase-app.yml` (observed 2026-12-17): title `"Showcase: <app name>"`, label `["showcase"]`, asks for app name, URL, short description (including "which Vue Solana features it uses"), logo, packages used (`@vue-solana/core|vue|nuxt`), optional card tag; body says "Fill in this form and we will add your app to the [showcase page](https://vue-solana-docs.vercel.app/showcase)". — [showcase-app.yml](../../../.github/ISSUE_TEMPLATE/showcase-app.yml)
- `ui-recipe-request.yml` (observed 2026-12-17): title `"[UI recipe] "`, label `["enhancement"]`, states "Vue Solana documents copyable UI recipes instead of shipping a component library for now" and asks for a single component/pattern, target guide (Wallets/Transactions/Account reads/A new guide), use case, confirmation that existing recipes/issues were checked, and why existing recipe is insufficient. — [ui-recipe-request.yml](../../../.github/ISSUE_TEMPLATE/ui-recipe-request.yml)
- Roadmap/UI decision context (observed 2026-12-17): roadmap says "UI component package" is "Closed for this cycle; no `@vue-solana/ui` package" and directs users to copyable recipes + the UI recipe request form; decision record referenced at `plans/archived/ui-evidence-gate.md`. — [roadmap](../../../apps/docs/content/roadmap.md)

### Inferences

- The templates suggest maintainers expect two recurring asks: "list my app / prove ecosystem adoption" (showcase) and "give me a copy-paste UI pattern for wallet/transaction flows" (UI recipe). The UI-recipe form is the stronger product-demand proxy because it captures missing component/pattern needs.
- Because Discussions are disabled and no open issues were observed, these templates are currently **latent-demand channels**, not evidence of volume.

### Gaps

- No submission counts were retrieved for either template (issue search by label was not available after TLS/GraphQL failures).
- No evidence of actual showcase or UI-recipe issues being filed as of 2026-12-17.

## Are there public discussions, Reddit/X/StackOverflow/Discord mentions, or blog posts asking for Vue/Nuxt Solana features?

### Takeaway

No new public discussions were verifiably observed in this 2026-12-17 pass due network/search constraints. The prior 2026-11-21 in-repo note (reused as baseline, not re-verified live) found direct Vue/Nuxt Solana demand to be thin/fragmented, with older `solana-wallets-vue` issues highlighting mobile-wallet/iOS/wallet-state pain and Stack Exchange showing only small Vue/Nuxt signal; Reddit/Discord were not accessible then.

### Cited Findings

- Prior note (2026-11-21): "Direct Vue/Nuxt Solana demand is **thin and fragmented**." It cited `solana-wallets-vue` issues #50 (MWA support blocker, 2023-04-02), #49/#59/#70/#72 (disconnect/state/iOS multi-tab issues), Stack Exchange #14828 (iOS Wallet Standard empty wallet list), and 0 Stack Overflow API results for "vue solana"/"nuxt solana" since 2024; Reddit search returned HTTP 403 and web search returned HTTP 402. — [prior note](../../../research_notes/Next%20Vue%20Solana%20feature/community-demand.md)
- Prior note (2026-11-21): Nuxt modules listing request `nuxt/modules#1506` (opened 2026-06-08, 4 comments) asked to list `@vue-solana/nuxt` — ecosystem discoverability demand, not an API feature request. — [nuxt/modules#1506](https://github.com/nuxt/modules/issues/1506) via prior note
- Prior note (2026-11-21): 1Password open-source applications (#1608 2026-07-13, #1703 2026-09-26) were adoption/team signals, not feature requests. — [1Password #1608](https://github.com/1Password/for-open-source/issues/1608), [1Password #1703](https://github.com/1Password/for-open-source/issues/1703) via prior note
- Current-run constraint (observed 2026-12-17): no new Reddit/X/StackOverflow/Discord/blog fetches succeeded; GitHub/npm TLS issues and no dedicated web-search tool use in this pass prevented fresh verification. — local command outputs (2026-12-17)

### Inferences

- The absence of fresh public mentions in this pass is **not** evidence of no demand; it is an observability gap caused by environment/network limits.
- The strongest still-relevant external pain themes from the prior baseline are mobile wallet/iOS wallet compatibility, reconnect/account-state correctness, and Vue/Nuxt integration ergonomics — but they are mostly from adjacent/older projects, not current vue-solana issue reporters.

### Gaps

- No fresh Reddit, X, Stack Overflow, Discord, blog, or newsletter scan was completed on 2026-12-17.
- The nuxt/modules and 1Password items were not re-fetched live on 2026-12-17 (kept as prior-note references).

## What do npm download trends for @vue-solana/core, @vue-solana/vue, @vue-solana/nuxt suggest about adoption stage and therefore whether breadth (more composables) or depth (polish, DX, docs) matters more?

### Takeaway

npm shows **early, low-absolute but real and recently rising adoption** (latest 4.18.0 for all packages, published 2026-12-16). For 2025-12-17..2026-12-16 (npm API, observed 2026-12-17), totals were core 16,291 / vue 16,799 / nuxt 18,471; last-30-day downloads were 4,817 / 4,872 / 6,567 versus previous-30-day 4,491 / 4,437 / 4,124. Nuxt is the strongest package by recent downloads, and all three move together. This favors **depth/DX/polish and Nuxt-first reliability/docs** over breadth of new composables: the audience is still small, there are no user-voted feature requests, and adoption is growing enough that rough edges (wallet/session/RPC/SSR/docs) will dominate perceived quality.

### Cited Findings

- npm registry metadata (observed 2026-12-17):
  - `@vue-solana/core`: created 2026-06-03T14:06:25.512Z, modified 2026-12-16T10:23:26.982Z, latest 4.18.0 (published 2026-12-16). Recent versions: 4.18.0 (2026-12-16), 4.17.0 (2026-12-14), 4.16.0 (2026-12-12), 4.15.0 (2026-12-10), 4.14.0 (2026-12-07). — [core registry](https://registry.npmjs.org/@vue-solana%2fcore)
  - `@vue-solana/vue`: created 2026-06-03T14:48:34.991Z, modified 2026-12-16T10:22:55.567Z, latest 4.18.0 (2026-12-16). Recent versions same cadence through 4.14.0. — [vue registry](https://registry.npmjs.org/@vue-solana%2fvue)
  - `@vue-solana/nuxt`: created 2026-06-03T14:49:01.676Z, modified 2026-12-16T10:23:26.702Z, latest 4.18.0 (2026-12-16). Recent versions same cadence through 4.14.0. — [nuxt registry](https://registry.npmjs.org/@vue-solana%2fnuxt)
- npm downloads API (observed 2026-12-17, range 2025-12-17..2026-12-16):
  - `@vue-solana/core`: total 16,291; last 30 days 4,817; previous 30 days 4,491; peak day 648 on 2026-11-08. Monthly: 2026-06 2,407; 2026-07 1,411; 2026-08 341; 2026-09 1,910; 2026-10 2,038; 2026-11 5,460; 2026-12 2,724 (partial month in range). — [core downloads](https://api.npmjs.org/downloads/range/2025-12-17:2026-12-16/@vue-solana/core)
  - `@vue-solana/vue`: total 16,799; last 30 4,872; prev 30 4,437; peak 581 on 2026-11-08. Monthly: 2026-06 2,873; 2026-07 1,558; 2026-08 343; 2026-09 1,817; 2026-10 2,053; 2026-11 5,412; 2026-12 2,743. — [vue downloads](https://api.npmjs.org/downloads/range/2025-12-17:2026-12-16/@vue-solana/vue)
  - `@vue-solana/nuxt`: total 18,471; last 30 6,567; prev 30 4,124; peak 783 on 2026-12-14. Monthly: 2026-06 2,910; 2026-07 1,968; 2026-08 366; 2026-09 1,754; 2026-10 1,794; 2026-11 5,150; 2026-12 4,529. — [nuxt downloads](https://api.npmjs.org/downloads/range/2025-12-17:2026-12-16/@vue-solana/nuxt)
- Release cadence from registry (observed 2026-12-17): 10 versions published between 2026-11-29 (4.9.0) and 2026-12-16 (4.18.0) for core/vue (nuxt similar), indicating rapid iteration. — [core registry](https://registry.npmjs.org/@vue-solana%2fcore), [vue registry](https://registry.npmjs.org/@vue-solana%2fvue), [nuxt registry](https://registry.npmjs.org/@vue-solana%2fnuxt)

### Inferences

- **Adoption stage:** early/small but active (thousands/month, not tens/hundreds of thousands). The Nov 2026 spike and Dec growth suggest release/interest bursts rather than mature steady-state adoption.
- **Breadth vs depth:** depth wins now. With ~4.8k-6.6k downloads/30 days and no public issue backlog, adding more composables risks surface-area churn; polish, docs, and failure-mode reliability (wallet/mobile, RPC, SSR, transaction diagnosis) are more likely to convert/retain the small user base. The Nuxt package's higher recent downloads (6,567 last 30 days, peak 2026-12-14) specifically argues for Nuxt DX/SSR/docs polish.
- The near-lockstep package totals imply most installs are framework-package-driven (Nuxt/Vue users pulling core transitively), so ecosystem-facing work (Nuxt module listing/docs/showcase) can matter as much as new APIs.

### Gaps

- npm downloads do not distinguish CI, bots, mirrors, or monorepo installs; no retention/churn metric exists.
- No download data by version, region, or referrer was available.
- The 2026-12 monthly counts are partial (range ends 2026-12-16) and should not be compared as full months.

## What changesets/CHANGELOG entries and docs roadmap "shipped" notes imply about what the maintainers prioritize?

### Takeaway

Maintainers are prioritizing **production-hardening and mobile/wallet reliability**, then developer-facing diagnostics/transaction ergonomics, then SSR/Nuxt integration. The latest shipped change (4.18.0, 2026-12-16) is iOS wallet callback inspection/opt-out plus docs clarifications; the roadmap shows 4.6.0–4.10.0 already shipped fee policy, transaction diagnostics, token portfolios, program-client reactivity, and bundle/SSR polish. The only explicitly queued "next" items are opt-in RPC retry/failover (changeset staged, not yet marked shipped in roadmap) and deferred/larger items (versioned docs, additional iOS wallets, Anchor helpers, desktop native wallets, advanced indexing).

### Cited Findings

- Latest release PR observed (2026-12-16): PR #196 releases 4.18.0 and describes "Add iOS wallet callback inspection helpers and an opt-out for automatic callback handling..." plus docs clarifying iOS deep-link wallets do not expose `signMessage` and silent connect is restore-only. — [PR #196](https://github.com/vue-solana/vue-solana/pull/196)
- Roadmap "Current Audit And Next Steps" (observed 2026-12-17): marks shipped in 4.6.0 fee/compute-budget policy; 4.7.0 transaction diagnostics join; 4.8.0 token/portfolio reads; 4.9.0 program-client reactivity; 4.10.0 bundle and SSR polish; 4.3.0 transaction simulation; 4.4.0 Nuxt server RPC utilities; 4.5.0 transaction history. UI component package is "Closed for this cycle". "Later" items: versioned docs, additional iOS wallets, Anchor helpers, desktop native wallets, advanced indexing. — [roadmap](../../../apps/docs/content/roadmap.md)
- Roadmap prioritization note (observed 2026-12-17): "Work on the remaining items below only after a dedicated plan exists..." and "SWR adapters stay dependency-free; a TanStack Query adapter is not planned unless apps start duplicating the same cache and refresh wiring." — [roadmap](../../../apps/docs/content/roadmap.md)
- Roadmap resilience item (observed 2026-12-17): "RPC Provider Failover" section states opt-in HTTP retry and endpoint failover exists (`endpoints`, `transport`, bounded retry/backoff, ordered/round-robin, mutations not replayed by default, WS subscriptions keep single `wsEndpoint`) and points to RPC guide. — [roadmap](../../../apps/docs/content/roadmap.md)
- AGENTS/repo handoff (observed 2026-12-17): "The opt-in RPC retry/failover plan is complete and archived at `plans/archived/rpc-failover-rate-limit-plan.md`. The `.changeset/rpc-failover-rate-limit.md` minor is staged for the next release; when it ships, update the roadmap's "RPC Provider Failover" entry..." Also notes native-wallet plan is complete except "Future iOS Wallet Support". — [AGENTS.md](../../../AGENTS.md)
- Recent maintainer pain themes from prior merged PRs (2026-11-21 baseline, maintainer/demo/CI-driven): MWA sign/connect hangs (`#122/#125/#128/#137/#119`), RPC 429/rate-limit (`#149/#151`), Solana Pay scanner/device issues (`#131/#134`), simulation helpers (`#152`), SSR server RPC (`#154`). — [prior note](../../../research_notes/Next%20Vue%20Solana%20feature/community-demand.md)

### Inferences

- **Maintainer priority (observed from shipped work):** reliability/correctness on real wallets and mobile paths > transaction safety/diagnostics > SSR/Nuxt parity > ecosystem breadth. This is stronger evidence than community voting because there is no community vote data.
- **Most plausible next feature by maintainer trajectory (inferred at 4.18.0):** ship the staged RPC retry/failover release and/or continue iOS/additional-wallet polish. **Update (4.20.1):** RPC failover shipped in 4.16.0, iOS callback/storage polish in 4.17.0/4.18.0, send policy in 4.19.0, and Kit 8.7.0 upgrade in 4.20.0. The "staged failover" signal is stale; re-rank next work from the remaining open items (versioned docs, additional iOS wallets/Trust Wallet, Anchor/advanced indexing) rather than this note's old trajectory.
- **What not to prioritize now (inferred):** a UI component package (explicitly closed), TanStack Query adapter (explicitly not planned unless duplication appears), or protocol-specific flows (no evidence).

### Gaps

- Could not read `.changeset/rpc-failover-rate-limit.md` or recent CHANGELOG files in this pass (not fetched); the "staged for next release" claim is based on AGENTS.md and roadmap text.
- No maintainer issue triage labels/milestones were available to independently confirm priorities.

## Ranked Demand List (evidence-weighted, observed + inferred)

Ranking method (explicit): score = direct user-request evidence (highest) + recurrence in adjacent ecosystem/prior Vue wallet projects + maintainer pain/ship frequency + adoption fit (Nuxt/downloads). Because GitHub has no open issue demand signal, ranks 1-3 are **inferred** from strongest available evidence; none are proven by user votes.

| Rank | Candidate next feature                                                                                                                                     | Demand signal                                                                                                          | Evidence (observed/inferred)                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Confidence                                                                    |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1    | **Wallet/mobile session reliability + iOS/additional wallet polish** (reconnect/account-state consistency, iOS callback/restore flows, more iOS providers) | Highest recurring pain across shipped fixes and adjacent Vue wallet issues; latest release is iOS-wallet callback work | Observed: 4.18.0 shipped iOS callback inspection/auto-handle opt-out ([PR #196](https://github.com/vue-solana/vue-solana/pull/196)). Observed roadmap: "Additional iOS Wallet Providers" still later ([roadmap](../../../apps/docs/content/roadmap.md)). Prior baseline: Vue MWA/iOS/reconnect issues (`solana-wallets-vue` #50/#49/#59/#70/#72) and vue-solana MWA fixes (#122/#125/#128/#137/#119). Inferred: still the most adoption-critical risk for real mobile users. | Medium (strong indirect evidence, weak direct vue-solana user-issue evidence) |
| 2    | **RPC retry/failover/rate-limit ergonomics (ship/polish staged work)**                                                                                     | Repeated 429/rate-limit pain in prior CI/demo and common Solana dev pain; already planned/staged                       | Observed: roadmap documents opt-in HTTP retry/failover ([roadmap](../../../apps/docs/content/roadmap.md)); AGENTS says plan archived and changeset staged for next release ([AGENTS.md](../../../AGENTS.md)). Prior baseline: vue-solana #149/#151 and StackExchange rate-limit questions. Inferred: high value for small teams hitting public RPC limits.                                                                                                                   | Medium (maintainer+ecosystem evidence; no user issue votes)                   |
| 3    | **Nuxt DX/docs/SSR hardening + ecosystem visibility (showcase/listing recipes)**                                                                           | Nuxt has highest recent npm downloads; only issue templates are showcase/UI recipe                                     | Observed: nuxt downloads last30 6,567 vs core 4,817/vue 4,872 ([nuxt downloads](https://api.npmjs.org/downloads/range/2025-12-17:2026-12-16/@vue-solana/nuxt)); templates are `showcase-app.yml` and `ui-recipe-request.yml` ([templates](../../../.github/ISSUE_TEMPLATE/)); roadmap says UI package closed, use recipes ([roadmap](../../../apps/docs/content/roadmap.md)). Prior baseline: nuxt/modules listing request #1506.                                            | Medium-low (adoption/discoverability signal, not explicit feature requests)   |
| 4    | **Transaction diagnostics/error-decoding UX extensions** (build on shipped simulation/diagnostics)                                                         | Frequent Solana-wide confusion; vue-solana already shipped core pieces                                                 | Observed shipped: simulation 4.3.0, diagnostics 4.7.0 ([roadmap](../../../apps/docs/content/roadmap.md)). Prior baseline: custom-program-error/simulation questions and web3.js simulation issues. Inferred: next step is better UI-facing explanations/examples, not new primitives.                                                                                                                                                                                        | Medium-low (ecosystem recurrent, but local primitives already shipped)        |
| 5    | **Token portfolio/account-read polish (Token-2022 UX, examples)**                                                                                          | Useful but recently shipped baseline exists; no direct user request observed                                           | Observed shipped: token portfolio 4.8.0, Token-2022 opt-in subpath ([roadmap](../../../apps/docs/content/roadmap.md)). No open issues/templates requesting it.                                                                                                                                                                                                                                                                                                               | Low                                                                           |
| 6    | **UI component package / TanStack adapter / protocol-specific helpers**                                                                                    | Explicitly deprioritized or no evidenced demand                                                                        | Observed: UI package closed this cycle; TanStack adapter not planned unless duplication appears; Anchor/helpers/indexing/versioned docs deferred ([roadmap](../../../apps/docs/content/roadmap.md), [ui-recipe-request.yml](../../../.github/ISSUE_TEMPLATE/ui-recipe-request.yml)).                                                                                                                                                                                         | Low as "next" (clear non-priority signal)                                     |

## Bottom Line

- **Observed:** no open GitHub issue/discussion demand queue; npm adoption is small but rising (Nuxt strongest recent growth); maintainers are actively shipping reliability-focused releases (latest 4.18.0 iOS wallet callback/opt-out).
- **Inferred:** the next user-visible feature with best evidence is **wallet/mobile reliability (especially iOS/additional wallet flows)**, followed by **shipping/polishing RPC retry/failover** and **Nuxt DX/docs/showcase polish**. A breadth push (many new composables/UI package) is not supported by observable demand.
- **Biggest uncertainty:** public community asks outside GitHub/npm (Reddit/X/Discord/StackOverflow/blogs) were not freshly verifiable in this run.
