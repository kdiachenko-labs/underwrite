// Runs every virtual user's own deal through the real Underwrite engine
// (rules mode — the same path the app uses without AI credits).
// Usage: npx vitest run research/virtual-users/run.test.ts
import fs from "fs";
import path from "path";
import { it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { analyzeDeal } from "@/lib/engine/analyze";
import { maxPriceForDscr, affordability } from "@/lib/engine/financing";
import { buildPlaybook } from "@/lib/engine/playbook";
import { heuristicExtract } from "@/lib/server/heuristic";
import type { BuyBox } from "@/lib/types";

const dir = path.join(process.cwd(), "research/virtual-users");

it("runs virtual users through the engine", () => {
  const personas = JSON.parse(fs.readFileSync(path.join(dir, "personas.json"), "utf8")) as { id: string; name: string; buyBox: BuyBox; deal: string }[];
  const out = personas.map((p) => {
    const facts = heuristicExtract(p.deal, null);
    const a = analyzeDeal(facts, p.buyBox);
    const pb = buildPlaybook(a, p.buyBox);
    const aff = affordability(p.buyBox);
    return {
      id: p.id,
      name: p.name,
      affordability: aff,
      extracted: { title: facts.title, industry: facts.industry, city: facts.city, state: facts.state, askingPrice: facts.askingPrice, sde: facts.sde, revenue: facts.revenue, year: facts.yearEstablished, employees: facts.employees, owner: facts.ownerInvolvement, concentration: facts.customerConcentrationPct, sellerFinancing: facts.sellerFinancingOffered },
      verdict: a.verdict,
      reasons: a.verdictReasons,
      fit: a.fit.score,
      fitChecks: a.fit.checks.map((c) => `${c.status.toUpperCase()} ${c.label}: ${c.detail}`),
      multiple: a.valuation.sdeMultiple,
      benchmark: a.valuation.benchmark,
      dscr: a.financing.dscr,
      cashToClose: Math.round(a.financing.buyerCash),
      sbaLoan: Math.round(a.financing.sbaLoan),
      annualDebtService: Math.round(a.financing.annualDebtService),
      cashAfterDebt: Math.round(a.financing.annualCashAfterDebt),
      maxPriceAt125: maxPriceForDscr(a.structure, facts.sde, facts.revenue, 1.25),
      flags: a.flags.map((f) => `[${f.severity}] ${f.title}: ${f.detail}`),
      summary: pb.summary,
      plainEnglish: pb.plainEnglish,
      brokerQuestions: pb.brokerQuestions,
      nextSteps: pb.nextSteps,
    };
  });
  fs.writeFileSync(path.join(dir, "engine-outputs.json"), JSON.stringify(out, null, 2));
  for (const o of out) console.log(o.id.padEnd(7), o.verdict.padEnd(10), String(o.fit).padStart(3), (o.dscr ?? 0).toFixed(2), JSON.stringify(o.extracted));
});
