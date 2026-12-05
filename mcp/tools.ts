// Underwrite MCP: private-equity math for AI agents (product 3).
// Every tool is deterministic. The agent reads documents and talks to people;
// these tools do the money math an LLM shouldn't do in its head.
// Pure handlers (testable without a transport); server.ts wires them to MCP.

import { readFile } from "node:fs/promises";
import { z } from "zod";
import { FactsSchema } from "../src/lib/ai-schemas";
import { BENCHMARKS, benchmarkFor } from "../src/lib/config/benchmarks";
import { SBA_RULES } from "../src/lib/config/sba";
import { analyzeDeal } from "../src/lib/engine/analyze";
import { affordability } from "../src/lib/engine/financing";
import { assumptionList, completeFacts, neutralBuyBox, PE, runDealCheck, type DealCheck } from "../src/lib/pe";
import { atPrice, runLbo } from "../src/lib/pe/lbo";
import { assessQoe, completeness } from "../src/lib/pe/qoe";
import { runStress } from "../src/lib/pe/stress";
import { criteriaFromBuyBox } from "../src/lib/scout/criteria";
import { hardFilter } from "../src/lib/scout/engine";
import { heuristicExtract } from "../src/lib/server/heuristic";
import { STARTER_BUY_BOX } from "../src/lib/data/samples";
import type { BuyBox, DealFacts } from "../src/lib/types";

export const VERSION = "0.1.0";

/** Facts as an agent passes them: every field optional; unknowns stay unknown. */
export const factsInput = FactsSchema.partial().extend({
  industry: z.enum(BENCHMARKS.map((b) => b.key) as [string, ...string[]]).optional().describe("Industry key from industry_benchmarks; 'other' if unsure"),
});
export type FactsInput = z.infer<typeof factsInput>;

const buyBoxInput = z
  .object({
    liquidCash: z.number().describe("Cash the buyer has (USD)"),
    personalReserve: z.number().optional(),
    minPrice: z.number().optional(),
    maxPrice: z.number().optional(),
    minSde: z.number().optional(),
    ownerSalary: z.number().optional().describe("What the buyer needs to pay themselves"),
    industries: z.array(z.string()).optional(),
    excludedIndustries: z.array(z.string()).optional(),
    states: z.array(z.string()).optional().describe("2-letter state codes; empty = anywhere"),
    experience: z.enum(["first_time", "experienced"]).optional(),
    riskAppetite: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    sbaEligible: z.boolean().optional(),
  })
  .describe("The buyer's criteria. Missing fields use sensible defaults.");

export function toBuyBox(b: z.infer<typeof buyBoxInput>): BuyBox {
  return { ...STARTER_BUY_BOX, excludedIndustries: [], minPrice: 0, maxPrice: 50_000_000, minSde: 0, ...b } as BuyBox;
}

const facts = (p: FactsInput): DealFacts => completeFacts(p as Partial<DealFacts>);
const r0 = (n: number | null | undefined) => (n == null ? null : Math.round(n));
const r2 = (n: number | null | undefined) => (n == null ? null : Math.round(n * 100) / 100);

/** A compact, agent-friendly view of a full Deal Check. */
export function summarizeCheck(c: DealCheck) {
  const l = c.pe.lbo;
  return {
    decision: c.decision,
    decisionLabel: c.decisionLabel,
    adjustments: c.adjustments,
    why: c.decisionWhy,
    grade: c.pe.scorecard.grade,
    scorecard: c.pe.scorecard.lines.map((x) => ({ dimension: x.label, score: x.score, why: x.why })),
    qualityOfEarnings: {
      statedSde: c.pe.qoe.reportedSde,
      haircutPct: c.pe.qoe.haircutPct,
      haircutReasons: c.pe.qoe.haircutReasons,
      underwritableSde: c.pe.qoe.underwritableSde,
      managerCost: c.pe.qoe.managerCost,
      underwritableEbitda: r0(c.pe.qoe.underwritableEbitda),
      missingFacts: c.pe.qoe.completeness.missing,
    },
    sbaFinancing: {
      buyerCash: r0(c.numbers.financing.buyerCash),
      sbaLoan: r0(c.numbers.financing.sbaLoan),
      sbaRatePct: r2(c.numbers.financing.sbaRate),
      sellerNote: r0(c.numbers.financing.sellerNote),
      annualDebtService: r0(c.numbers.financing.annualDebtService),
      dscr: r2(c.numbers.financing.dscr),
      flags: c.numbers.flags.map((f) => ({ severity: f.severity, title: f.title })),
    },
    returns: l && {
      equity: r0(l.equity),
      irr: r2(l.irr),
      moic: r2(l.moic),
      entrySdeMultiple: r2(l.entrySdeMultiple),
      exitSdeMultiple: r2(l.exitSdeMultiple),
      year1Dscr: r2(l.years[0].dscr),
      cashToEquityByYear: l.years.map((y) => r0(y.cashToEquity)),
    },
    stress: c.pe.stress && {
      breakevenRevenueDrop: r2(c.pe.stress.breakevenRevenueDrop),
      cases: c.pe.stress.cases.map((s) => ({ case: s.name, dscr: r2(s.dscr), result: s.result })),
    },
    offer: {
      ask: c.suggestions.ask,
      openingOffer: c.suggestions.openingOffer,
      walkAway: c.suggestions.walkAway,
      anchors: c.suggestions.anchors.map((a) => ({ anchor: a.label, price: a.price })),
    },
    structure: c.suggestions.structure,
    diligence: c.suggestions.diligence,
    questions: c.memo.questions,
    mustBeTrue: c.suggestions.mustBeTrue,
    valueCreation: c.suggestions.levers,
  };
}

// ---------- handlers ----------

export async function extractDealFacts(a: { text?: string; pdf_path?: string }) {
  let text = a.text ?? "";
  if (a.pdf_path) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(await readFile(a.pdf_path)));
    const out = await extractText(pdf, { mergePages: true });
    text = String(out.text);
  }
  if (text.trim().length < 20) throw new Error("Give the listing text (or a PDF path with selectable text).");
  const f = heuristicExtract(text.slice(0, 100_000), null);
  return {
    facts: f,
    missing: completeness(f).missing,
    note: "Rules-based extraction. Check the numbers against the source, fix any you can read better yourself, then pass the facts to analyze_deal.",
  };
}

export function analyzeDealTool(a: { facts: FactsInput; cash?: number }) {
  return summarizeCheck(runDealCheck(facts(a.facts), { cash: a.cash ?? null }));
}

export function underwriteSba(a: { facts: FactsInput; buy_box?: z.infer<typeof buyBoxInput>; price?: number; seller_note_pct?: number; buyer_cash_pct?: number }) {
  const f = facts(a.facts);
  const bb = a.buy_box ? toBuyBox(a.buy_box) : neutralBuyBox(f);
  const an = analyzeDeal(f, bb, { ...(a.price ? { purchasePrice: a.price } : {}), ...(a.seller_note_pct != null ? { sellerNotePct: a.seller_note_pct } : {}), ...(a.buyer_cash_pct != null ? { buyerCashPct: a.buyer_cash_pct } : {}) });
  return { verdict: an.verdict, reasons: an.verdictReasons, structure: an.structure, financing: an.financing, valuation: an.valuation, fit: a.buy_box ? an.fit : undefined, flags: an.flags };
}

export function returnsModel(a: { facts: FactsInput; price?: number; cash?: number }) {
  const f = facts(a.facts);
  const an = analyzeDeal(f, neutralBuyBox(f, { cash: a.cash ?? null }));
  const q = assessQoe(f);
  const { s, fin } = a.price ? atPrice(an.structure, a.price, q.underwritableSde, f.revenue) : { s: an.structure, fin: an.financing };
  const lbo = runLbo(f, s, fin, q);
  if (!lbo) throw new Error("Need an asking price (or price) and cash flow (sde) that leaves something after a manager's pay.");
  return { ...lbo, assumptions: assumptionList() };
}

export function stressTest(a: { facts: FactsInput }) {
  const f = facts(a.facts);
  const an = analyzeDeal(f, neutralBuyBox(f));
  const r = runStress(f, an.structure, an.financing, assessQoe(f));
  if (!r) throw new Error("Need an asking price and cash flow (sde).");
  return r;
}

export function offerPrice(a: { facts: FactsInput }) {
  const c = runDealCheck(facts(a.facts));
  return { ...c.suggestions, decision: c.decisionLabel };
}

export function screenDeals(a: { deals: FactsInput[]; buy_box: z.infer<typeof buyBoxInput> }) {
  const bb = toBuyBox(a.buy_box);
  const criteria = criteriaFromBuyBox(bb);
  const rows = a.deals.map((d, i) => {
    const f = facts(d);
    const reasons = hardFilter({ key: String(i), sourceId: "agent", sourceRef: String(i), market: "on", daysAgo: 0, facts: f, estimated: false, signals: [], contact: null, listingText: f.summary }, { ...criteria, markets: ["on", "off"] });
    const an = analyzeDeal(f, bb);
    if (an.verdict === "pass" && reasons.length === 0) reasons.push(`Underwriting says pass: ${an.verdictReasons[0] ?? ""}`.trim());
    const pile: "worth_a_look" | "close" | "not_for_you" = reasons.length === 0 ? "worth_a_look" : reasons.length === 1 ? "close" : "not_for_you";
    return { index: i, title: f.title, pile, missedOn: reasons, verdict: an.verdict, fit: an.fit.score, dscr: r2(an.financing.dscr), sdeMultiple: r2(an.valuation.sdeMultiple) };
  });
  const order = { worth_a_look: 0, close: 1, not_for_you: 2 } as const;
  return { deals: rows.sort((x, y) => order[x.pile] - order[y.pile] || y.fit - x.fit), counts: { worth_a_look: rows.filter((r) => r.pile === "worth_a_look").length, close: rows.filter((r) => r.pile === "close").length, not_for_you: rows.filter((r) => r.pile === "not_for_you").length } };
}

export function sbaAffordability(a: { cash: number; reserve?: number; salary?: number }) {
  return affordability({ ...STARTER_BUY_BOX, liquidCash: a.cash, personalReserve: a.reserve ?? 0, ownerSalary: a.salary ?? STARTER_BUY_BOX.ownerSalary });
}

export function industryBenchmarks(a: { industry?: string }) {
  if (a.industry) return benchmarkFor(a.industry);
  return BENCHMARKS.map((b) => ({ key: b.key, label: b.label, sdeMultiple: b.sdeMultiple, sdeMargin: b.sdeMargin }));
}

export function methodology(): string {
  return [
    "# Underwrite methodology",
    "",
    "Deterministic. Same input, same output. No AI does any of this math.",
    "",
    "## SBA 7(a) rules used (as of " + SBA_RULES.asOf + ")",
    `- Minimum equity injection ${SBA_RULES.minEquityPct}% of project cost; a full-standby seller note can cover up to half of it.`,
    `- Lenders want DSCR ≥ ${SBA_RULES.dscrLenderTarget}x. Max loan $${SBA_RULES.maxLoan.toLocaleString()}. ${SBA_RULES.termYearsNoRealEstate}-year term without real estate.`,
    `- Prime rate ${SBA_RULES.primeRate}%; spread at the SBA maximum for the loan size.`,
    "",
    "## PE assumptions (as of " + PE.asOf + ")",
    ...assumptionList().map((x) => `- ${x}`),
    "",
    "## Pipeline",
    "1. Facts: extract_deal_facts (rules) or the agent's own reading.",
    "2. underwrite_sba: SBA structure, payments, DSCR, valuation vs industry, rule-based red flags.",
    "3. PE analyst: quality of earnings (haircut, manager cost), 5-year returns (IRR, MOIC), stress tests, a 7-line scorecard.",
    "4. Suggestions: opening offer, walk-away price, structure, diligence list, value-creation levers.",
    "",
    "Educational analysis, not investment, legal or tax advice.",
  ].join("\n");
}

export const schemas = { factsInput, buyBoxInput };
