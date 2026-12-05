// Extraction accuracy report: `npm run eval:extract` (rules only, free)
//                              `npm run eval:extract -- --ai` (also the AI extractor; costs a few cents per listing)
//                              prefix UNDERWRITE_MODEL_EXTRACT=claude-sonnet-5-5 (or claude-haiku-5-5) to test a cheaper model
//                              add `--user-only` to score only the real listings in research/extraction-eval/cases/
import fs from "fs";
import path from "path";
import { heuristicExtract } from "../src/lib/server/heuristic";
import { scoreCase, summarize, syntheticCases, userCases, type EvalCase } from "../research/extraction-eval/cases";
import type { DealFacts } from "../src/lib/types";

const args = new Set(process.argv.slice(2));
const useAi = args.has("--ai");
const cases: EvalCase[] = [...(args.has("--user-only") ? [] : syntheticCases()), ...userCases(path.resolve("research/extraction-eval/cases"))];
if (!cases.length) {
  console.error("No cases. Add real listings to research/extraction-eval/cases/ (see README.md).");
  process.exit(1);
}

type Extractor = { name: string; run: (c: EvalCase) => Promise<Partial<DealFacts>> };
const extractors: Extractor[] = [{ name: "rules", run: async (c) => heuristicExtract(c.text, null) }];
if (useAi) {
  const { aiExtractFacts, aiErrorMessage } = await import("../src/lib/server/ai");
  const { config } = await import("dotenv");
  const { modelFor } = await import("../src/lib/aiModels");
  config({ path: "config.env", quiet: true });
  // Compare models: UNDERWRITE_MODEL_EXTRACT=claude-haiku-5-5 npm run eval:extract -- --ai
  extractors.push({
    name: `ai (${modelFor("extract", process.env)})`,
    run: async (c) => {
      try {
        return await aiExtractFacts(c.text, null);
      } catch (e) {
        console.error(`  ✗ ${c.id}: ${aiErrorMessage(e)}`);
        return {};
      }
    },
  });
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(5);
const report: Record<string, unknown> = { at: new Date().toISOString(), cases: cases.length };

for (const ex of extractors) {
  for (const origin of ["synthetic", "user"] as const) {
    const subset = cases.filter((c) => c.origin === origin);
    if (!subset.length) continue;
    const results = [];
    for (const c of subset) results.push({ id: c.id, fields: scoreCase(c.expected, await ex.run(c)) });
    const s = summarize(results);
    report[`${ex.name}:${origin}`] = s;
    console.log(`\n== ${ex.name} extractor · ${origin} listings (${subset.length}) ==`);
    console.log(`overall ${pct(s.overall)}   price/revenue/SDE ${pct(s.money)}`);
    for (const [field, v] of Object.entries(s.byField)) console.log(`  ${field.padEnd(26)} ${pct(v.accuracy)}  (n=${v.n})`);
    if (s.misses.length) {
      console.log(`  misses (first 15 of ${s.misses.length}):`);
      for (const m of s.misses.slice(0, 15)) console.log(`   - ${m.id} ${m.field}: expected ${JSON.stringify(m.expected)}, got ${JSON.stringify(m.actual)}`);
    }
  }
}

const outDir = path.resolve("research/extraction-eval/results");
fs.mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
fs.writeFileSync(file, JSON.stringify(report, null, 2));
console.log(`\nSaved ${path.relative(process.cwd(), file)}`);
