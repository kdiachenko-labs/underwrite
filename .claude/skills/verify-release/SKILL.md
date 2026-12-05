---
name: verify-release
description: Verify an Underwrite change end to end and release it locally - tests, type-check, lint, browser check of the web products, MCP smoke test, a persona re-test, then PROGRESS/DECISIONS/products.ts updates and a commit. Use for "verify", "is it done", "ship it locally", "release notes", or phases 5-6 of product-lifecycle.
---

# Verify and release

## Verify (all must pass, report failures with output)

1. `npm test` (includes `research/` and `mcp/` tests), `npx tsc --noEmit -p .`, `npx eslint src mcp --quiet`.
2. **Web products in the browser pane** (dev server: `preview_start` with the `underwrite` config in `.claude/launch.json`, port 3100):
   - Scout: open `/scout/<id>` (load sample data in Settings first); the three piles and "Add deals" render.
   - Deal Check: `/check` → "Try an example" → "Check this deal": verdict, grade and the four steps appear. Also try a PDF (`curl -F file=@x.pdf http://localhost:3100/api/check`) and a blocked link (a bizbuysell.com URL must be refused politely).
   - Phone width (`resize_window` mobile): no sideways scroll. Reset to desktop after.
3. **MCP:** `npm run mcp:smoke` (starts the real stdio server, lists tools, runs `analyze_deal`).
4. **No-AI path:** everything above works with no `ANTHROPIC_API_KEY` (the default here).
5. **Persona re-test** for user-facing changes: rerun the relevant round from the research file on the new build; record the delta, labelled as role-play.
6. Leave the database as you found it (restore anything you changed to test).

## Release (local only)

1. `PROGRESS.md`: a dated entry on top: what changed, for whom, checks run, what's still open.
2. `DECISIONS.md`: rows for any real decision made while building.
3. `src/lib/products.ts`: move `stage` forward; update `surfaces`, `code` and `verify`.
4. Docs: update the product's spec "Next" list.
5. Commit with a plain-English message. **Don't push, open a PR, deploy, or send any email or message** unless the user explicitly asks.
