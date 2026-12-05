# Extraction accuracy eval

Measures how well listing text is turned into numbers: price, revenue, SDE,
industry, location, year, staff, seller financing, owner role and concentration.
Every verdict depends on these, so this is the first thing to measure once the AI
is live.

```bash
npm run eval:extract              # rules-only extractor, free
npm run eval:extract -- --ai      # also the AI extractor (needs API credits; a few cents per listing)
npm run eval:extract -- --ai --user-only   # only your real listings
```

Results print per field and are saved to `results/` (git-ignored).

## Test sets

- **Synthetic (24):** the fictional sample listings rendered as a listing page, a
  broker email and a one-line teaser. Ground truth is exact, but the text was
  written by us, so a high score here doesn't prove much. It guards against
  regressions (`eval.test.ts` runs in `npm test`).
- **Your real listings (the one that matters):** add 30–50 listings you're
  legitimately looking at as JSON files in `cases/`. These files are git-ignored
  so listing text never gets committed. Copy `cases/_example.json`, paste the
  listing text, and fill in only the fields the text actually states:

```json
{
  "id": "hvac-savannah-bbs",
  "text": "…the listing text exactly as you received it…",
  "expected": { "askingPrice": 1150000, "revenue": 1600000, "sde": 360000, "industry": "hvac_plumbing",
                "city": "Savannah", "state": "GA", "yearEstablished": 2003, "employees": 9,
                "sellerFinancingOffered": true, "ownerInvolvement": "full_time" }
}
```

Industry keys are listed in `src/lib/config/benchmarks.ts`. Money must match
within ±2%; counts, years and percentages must match exactly.

**Target before relying on AI verdicts:** price, revenue and SDE ≥ 95% on real
listings, and no field below 85%.

## Baseline (2026-11-25)

| Extractor | Set | Overall | Price / revenue / SDE |
|---|---|---|---|
| Rules | Synthetic, before fixes | 75% | 78% |
| Rules | Synthetic, after fixes | 100% | 100% |
| AI | — | not run (no API credits) | — |

The first run found 5 real bugs in the rules-only extractor, the path the app
uses whenever the AI is unavailable (today, always):
- In broker emails, revenue was read as SDE ("$640k of SDE ($2.3M in revenue)").
- "Founded in 2009" was missed.
- "Seller Financing: Available" was missed.
- City names picked up stray words ("Agreements San Antonio").
- "Managed IT Services" was classed as healthcare.

All are fixed.
