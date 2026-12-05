---
name: product-spec
description: Write the product spec for an Underwrite feature or product from the idea brief and research - scope, flows, screens, data, acceptance criteria and decisions. Use for "write the spec", "plan this feature", "what exactly do we build", or phase 3 of product-lifecycle.
---

# Product spec

Write `docs/NN-<slug>.md` (next free number in `docs/`) and add a row to `DECISIONS.md`.

## Sections

1. **Promise.** One sentence the user would repeat ("Paste any deal; get a PE analyst's answer.").
2. **Who and when.** Person, moment, job (link the idea brief and research).
3. **The flow.** Numbered steps from the user's first action to the answer. Count the concepts a new user must learn; aim for 3 or fewer.
4. **What's deterministic vs AI.** A table: every number from `src/lib/engine` / `src/lib/pe`; AI only reads input and writes words. What happens with no AI key.
5. **Surfaces per product.** Web page, API route, MCP tool. If the logic is useful to more than one product, it goes in the shared core (`SHARED_CORE` in `src/lib/products.ts`).
6. **Data and privacy.** What is stored, for how long, where. Default: store nothing you don't need.
7. **Out of scope.** Say what you're not building.
8. **Acceptance criteria.** Testable, numbered. Each maps to a test or a verification step.
9. **Risks and rules.** No scraping (`NO_FETCH_HOSTS`), legal/advice disclaimers, rate limits for public endpoints that call paid AI.
10. **Decisions.** Each real choice → a `DECISIONS.md` row: date, decision, why.

Keep it short: a spec someone can build from in one sitting. Update `src/lib/products.ts` (`spec`, `stage: "spec"`).
