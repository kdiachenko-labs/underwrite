// Verifies the AI integration end to end: `npm run ai:check`
// Shows the model for each step, then reads one example listing twice through the app's own
// extraction code. The second call should show cached input tokens. Costs a few cents.
import { config } from "dotenv";
import { AI_STEPS, modelFor, supportsServerFallback } from "../src/lib/aiModels";
import { EXAMPLES } from "../src/lib/data/examples";

config({ path: "config.env", quiet: true });
config({ path: ".env", quiet: true });

console.log("Models by step (set in config.env):");
for (const s of AI_STEPS) {
  const m = modelFor(s.step, process.env);
  console.log(`  ${s.label.padEnd(48)} ${m}${process.env[s.env] ? "" : "  (default)"}${supportsServerFallback(m) ? "" : "  (no refusal fallback)"}`);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("\n✗ No ANTHROPIC_API_KEY in config.env");
  process.exit(1);
}

const { aiExtractFacts, aiErrorMessage, recentAiCalls } = await import("../src/lib/server/ai");
try {
  console.log("\nReading an example listing twice…");
  const facts = await aiExtractFacts(EXAMPLES[0].text, null);
  await aiExtractFacts(EXAMPLES[0].text, null);
  const [a, b] = recentAiCalls();
  console.log(`✓ ${a.model} answered: ${facts.title} · ${facts.industry} · price ${facts.askingPrice ?? "—"} · SDE ${facts.sde ?? "—"}`);
  for (const [i, c] of [a, b].entries()) {
    console.log(`  call ${i + 1}: ${c.inputTokens} new input tokens, ${c.cacheWriteTokens} written to cache, ${c.cacheReadTokens} read from cache, ${c.outputTokens} output`);
  }
  if (b.cacheReadTokens > 0) console.log("✓ Prompt caching works: the instructions were reused on the second call.");
  else if (a.cacheWriteTokens === 0) console.log("· Nothing cached: the fixed instructions are below this model's minimum cacheable size. That's harmless.");
  else console.log("· The first call wrote the cache but the second didn't read it. Run again; if it repeats, something in the instructions changes between calls.");
} catch (e) {
  console.error("✗ AI call failed:", aiErrorMessage(e));
  process.exit(1);
}
