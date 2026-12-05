# Contributing to Underwrite

Thanks for helping. Underwrite is a single-user app for someone buying a small
business, so every change is judged by one question: does it help that one buyer
find a good business, or get it closed?

## Ways to help

- **Report a bug.** Open an issue with what you did, what you expected and what
  happened. Leave out real deal data: names, financials, broker emails.
- **Fix a wrong number.** If a financing, valuation or returns figure looks wrong,
  include the inputs. A failing unit test is the best bug report.
- **Update a rule or benchmark.** SBA rules and industry multiples live in
  `src/lib/config/`. Each value carries a date and a source; keep both current.
- **Add a parser case.** Listings the rules-based parser misreads are very welcome
  as test cases in `research/extraction-eval/` (fictional or anonymised only).

## Set up

```bash
npm install
npm run dev        # http://localhost:3000
```

No AI key is needed. Use **Try it with sample data** to get fictional deals to work with.

## Before you open a pull request

Run the same checks as CI:

```bash
npx tsc --noEmit
npm run lint
npm test
```

- Keep pull requests small and focused on one change.
- Add or update tests for engine changes (`src/lib/engine`, `src/lib/pe`, `src/lib/scout`).
- Write UI text in plain English for a first-time buyer: short sentences, no jargon
  without an explanation.
- Note any product decision in `DECISIONS.md` with its reason.

## House rules

These are part of the design, and pull requests that break them won't be merged:

1. **The AI never does the money math.** The model may read listings and write
   prose. Every number shown comes from deterministic code.
2. **It works without an AI key.** Every AI feature needs a rules-based fallback.
3. **Nothing is sent on the user's behalf.** Drafts are for the user to copy and send.
4. **No scraping.** Don't fetch sites whose terms forbid automated access, and don't
   work around bot protection.
5. **One user, local data.** No accounts, telemetry or calls home. Data stays in the
   user's SQLite file unless they turn on AI, and then only the deal text goes to
   the AI provider they chose.
6. **No secrets in the repo.** `config.env` is git-ignored; keep it that way.

## Licence

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
