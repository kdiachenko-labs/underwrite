import { describe, expect, it } from "vitest";
import { heuristicExtract } from "../../src/lib/server/heuristic";
import { scoreCase, summarize, syntheticCases } from "./cases";

// Regression guard for the rules-only extractor (the path that runs when AI is unavailable).
// Real-world accuracy needs real listings: see README.md and `npm run eval:extract`.
describe("rules-only extraction on synthetic listings", () => {
  const cases = syntheticCases();
  const results = cases.map((c) => ({ id: c.id, fields: scoreCase(c.expected, heuristicExtract(c.text, null)) }));
  const s = summarize(results);

  it("covers all three listing styles", () => {
    expect(new Set(cases.map((c) => c.style)).size).toBe(3);
    expect(cases.length).toBe(24);
  });

  it("reads price, revenue and SDE reliably", () => {
    expect(s.money).toBeGreaterThanOrEqual(MONEY_MIN);
  });

  it("keeps overall field accuracy above the baseline", () => {
    expect(s.overall).toBeGreaterThanOrEqual(OVERALL_MIN);
  });
});

// Baselines measured 2026-11-25; raise them as the extractor improves.
const MONEY_MIN = 0.95;
const OVERALL_MIN = 0.95;
