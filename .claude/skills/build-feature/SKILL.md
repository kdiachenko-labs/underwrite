---
name: build-feature
description: Implement an Underwrite feature from its spec - shared core first, then the product surfaces (web page, API route, MCP tool), with tests. Use for "build it", "implement the spec", "add this to Deal Check / Scout / the MCP", or phase 4 of product-lifecycle.
---

# Build a feature

Stack: Next.js 15 App Router, TypeScript, Tailwind v4 (`card`, `btn-brand`, `btn-ghost`, `input`, `section-title` utilities), better-sqlite3, zod 4, vitest. MCP: `@modelcontextprotocol/sdk` over stdio, run with tsx.

## Order of work

1. **Core first, pure.** Put logic in `src/lib/` as pure functions (no `server-only`, no DB) so the web app, the API and the MCP server can all use it. Money math belongs in `src/lib/engine` or `src/lib/pe`, with its assumptions in one constants object (see `src/lib/pe/assumptions.ts`).
2. **Tests next to it.** `*.test.ts` beside the module. Test the math with known answers (IRR of a known series, a loan that pays off), and one realistic deal per outcome.
3. **Server glue.** Anything with I/O (AI, fetch, files, DB) goes in `src/lib/server/` with `import "server-only"`. AI calls go through `src/lib/server/ai.ts` with a zod schema, and always have a rules-based fallback.
4. **Surfaces.**
   - Web: a page in `src/app/<route>/page.tsx`, client parts in `src/components/<area>/`. Phone width must work (no sideways scroll).
   - API: `src/app/api/<route>/route.ts`, `runtime = "nodejs"`. Public routes that can call paid AI get a rate limit.
   - MCP: a handler in `mcp/tools.ts` (pure, returns JSON) plus a `registerTool` in `mcp/server.ts` with a clear description and `readOnlyHint`. Add it to `mcp/server.test.ts`.
5. **Register it.** Update `src/lib/products.ts` (code paths, surfaces, `stage: "build"`).

## Rules

- The LLM never computes numbers. Prompts pass the model's numbers and say "use only these".
- Works with no `ANTHROPIC_API_KEY`: say "read by rules" in the UI.
- Don't fetch `NO_FETCH_HOSTS`; ask for a PDF, screenshot or pasted text instead.
- New dependencies: exact version, at least two weeks old, compatible with Node 20 (check `engines`).
- Never touch `config.env`. Don't edit the pitch deck.
- Run `npx tsc --noEmit -p .`, `npx eslint src mcp --quiet` and `npm test` before calling it done.
