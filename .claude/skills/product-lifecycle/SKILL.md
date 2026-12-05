---
name: product-lifecycle
description: Run a product idea through the full lifecycle for Underwrite's three products (Scout, Deal Check, MCP) - ideation, research, spec, build, verify, release. Use when the user says "new feature", "new product", "take this from idea to shipped", "what's next for product N", or names a lifecycle phase without saying which skill.
---

# Product lifecycle (idea → shipped)

Underwrite is three products on one engine. Read `src/lib/products.ts` first: it lists each
product's users, job, stage, code, spec and how to verify it. `SHARED_CORE` lists the engine
all three share. A change to the core changes every product, so check all three.

| # | Product | For | Where |
|---|---|---|---|
| 1 | Underwrite Scout | weekly triage for active buyers | `/start`, `/scout/[id]` |
| 2 | Deal Check | one deal in, a PE analyst's answer out | `/check`, `POST /api/check` |
| 3 | Underwrite MCP | PE math for AI agents | `mcp/server.ts` |

## The phases (one skill each)

1. **Ideate** → `ideate` skill. Output: `docs/ideas/<slug>.md` (problem, who, job, evidence, bet, kill criteria).
2. **Research** → `user-research` skill. Output: `research/<slug>/` (real evidence with links + labelled role-play).
3. **Spec** → `product-spec` skill. Output: `docs/NN-<slug>.md` + a row in `DECISIONS.md`.
4. **Build** → `build-feature` skill. Code + tests, on the shared core where possible.
5. **Verify** → `verify-release` skill. Tests, type-check, lint, browser, MCP smoke, persona re-test.
6. **Release** → `verify-release` skill, release half. `PROGRESS.md` entry, update `stage` in `src/lib/products.ts`, commit. **Never push or open a PR unless the user asks.**

## How to run it

- Ask which product (1, 2, 3, or "new") only if the request doesn't say. Otherwise go.
- Do the phases in order. Skip a phase only when its output already exists and is current; say so.
- After each phase, write its output file and give one line of status. Don't wait for approval between phases unless the next one is expensive or irreversible (a dependency, a schema change, anything outward-facing).
- Keep the gates honest: if research says "nobody wants this", stop and say so. Kill criteria from the idea brief are binding.

## House rules (apply to every phase)

- Role-played users are hypotheses, never evidence. Label them every time. Real evidence needs a link.
- The LLM never does money math. Numbers come from `src/lib/engine` or `src/lib/pe`; the AI writes words.
- Everything works without an AI key (rules-based fallback, clearly labelled).
- No scraping listing sites (`NO_FETCH_HOSTS` in `src/lib/server/dealCheck.ts`). Humans approve anything sent.
- Never commit `config.env` or other secrets. Don't edit the pitch deck.
- Plain English in the UI. Jargon only in small print, explained.
