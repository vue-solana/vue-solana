---
type: Reference
title: Agent Skill
description: Installable Agent Skill for AI coding agents that provides Vue Solana setup patterns, wallet flow guidance, and verification commands.
tags:
  - agent-skill
  - AI
  - claude
  - setup
resource: https://github.com/vue-solana/vue-solana
timestamp: 2026-12-24T00:00:00Z
---

# Agent Skill

Vue Solana ships an installable Agent Skill for AI coding agents that support the Agent Skills format. The skill gives agents Vue Solana setup patterns, package selection rules, wallet flow guidance, RPC retry and failover, Solana Pay, Sign In With Solana, error-code handling, Nuxt SSR caveats, a project audit checklist, and verification commands.

Use it when asking an agent to build, debug, review, or document apps that use:

- `@vue-solana/core`
- `@vue-solana/vue`
- `@vue-solana/nuxt`
- `@vue-solana/vue/kit` and `@vue-solana/nuxt/kit` Kit primitives (`address`, `lamports`, types) in Vue or Nuxt apps

## Install

Install from the GitHub repository with the Skills CLI:

```sh
# Install all skills
npx skills add vue-solana/vue-solana

# Install the Vue Solana skill
npx skills add vue-solana/vue-solana --skill vue-solana

# List available skills
npx skills add vue-solana/vue-solana --list

# Install globally
npx skills add vue-solana/vue-solana --global
```

The CLI installs skills into `.claude/skills/` for the current project, or `~/.claude/skills/` when `--global` is used.

## What The Skill Covers

- When to use `@vue-solana/core`, `@vue-solana/vue`, `@vue-solana/vue/kit`, `@vue-solana/nuxt`, and `@vue-solana/nuxt/kit`.
- Vue plugin setup and preferred direct composable imports.
- Nuxt module setup and auto-imported composables.
- Unified wallet discovery and connection through `useWallets()` and `useWallet()`.
- Browser extension wallets, Android Mobile Wallet Adapter support, iOS browser wallet support, and current desktop native wallet limits.
- RPC, balance, account, program-client, token portfolio, and transaction history reads, plus the reactive request/subscription/tracked-data layer and SWR adapters.
- Opt-in HTTP retry and endpoint failover (`endpoints` / `transport`) and their Nuxt public-config boundaries.
- Transactions, simulation, compute-budget and send policy, client capabilities, payer/identity, transaction planning, Solana Pay, and Sign In With Solana.
- Stable `SolanaError` codes, a project audit checklist, and `installSolanaBufferPolyfill()` browser polyfill guidance.
- The v2.0.0 removal of `@solana/web3-compat` and the `web3` subpaths (see the Kit Migration guide).
- Repository verification commands for changes to Vue Solana itself.

## Source

The skill source is [`skills/vue-solana/SKILL.md`](../../skills/vue-solana/SKILL.md).
