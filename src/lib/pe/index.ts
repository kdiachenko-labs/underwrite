// The Deal Check pipeline, shared by all three products:
//   1. read the deal (facts)  →  2. the numbers (SBA underwriting, deterministic)
//   →  3. PE analyst (earnings quality, returns, stress, scorecard)  →  4. PE suggestions.
// Pure and deterministic. The optional AI memo (server only) adds words, never numbers.

import { analyzeDeal } from "../engine/analyze";
import { buildPlaybook } from "../engine/playbook";
import { fmtMoney } from "../format";
import type { Analysis, BuyBox, DealFacts, Experience } from "../types";
import { assumptionList, managerCost, PE, round5k } from "./assumptions";
import { medianMultiple, runLbo, type LboResult } from "./lbo";
import { assessQoe, type QoeResult } from "./qoe";
import { recommend, type Recommendations } from "./recommend";
import { DECISION_META, decide, scorecard, type Decision, type Scorecard } from "./scorecard";
import { runStress, type StressResult } from "./stress";

export { PE, assumptionList, managerCost } from "./assumptions";
export { DECISION_META } from "./scorecard";
export type { Decision, Scorecard } from "./scorecard";
export type { QoeResult } from "./qoe";
export type { LboResult } from "./lbo";
export type { StressResult } from "./stress";
export type { Recommendations } from "./recommend";

export interface PeMemo {
  thesis: string;
  bull: string[];
  bear: string[];
  questions: string[];
  source: "rules" | "ai";
  model?: string;
}

export interface DealCheckOptions {
  /** Cash the buyer can put in. Unset: assume the standard 10% down. */
  cash?: number | null;
  /** Use a real buyer's buy box instead of the neutral investor. */
  buyBox?: BuyBox;
  experience?: Experience;
}

export interface DealCheck {
  version: 1;
  facts: DealFacts;
  /** What we filled in before analysing (e.g. no asking price: valued at the industry median). */
  adjustments: string[];
  /** The asking price was missing and is our estimate. */
  priceEstimated: boolean;
  decision: Decision;
  decisionLabel: string;
  decisionWhy: string[];
  numbers: Analysis;
  pe: { qoe: QoeResult; lbo: LboResult | null; stress: StressResult | null; scorecard: Scorecard };
  suggestions: Recommendations;
  memo: PeMemo;
  assumptions: string[];
}

/** A neutral investor: standard SBA structure, a paid manager, no personal preferences. */
export function neutralBuyBox(f: DealFacts, o: DealCheckOptions = {}): BuyBox {
  const price = f.askingPrice ?? 0;
  const cash = o.cash ?? Math.round(price * 1.08 * 0.1);
  return {
    experience: o.experience ?? "experienced",
    liquidCash: Math.max(cash, 0),
    personalReserve: 0,
    minPrice: 0,
    maxPrice: Math.max(price, 1),
    minSde: 0,
    ownerSalary: managerCost(f),
    industries: [],
    excludedIndustries: [],
    states: [],
    ownerRole: "owner_operator",
    riskAppetite: 2,
    notes: "",
  };
}

/** Fill any facts an agent or a parser left out with "unknown". */
export function completeFacts(p: Partial<DealFacts>): DealFacts {
  return {
    title: p.title ?? "Business for sale",
    industry: p.industry ?? "other",
    industryLabel: p.industryLabel ?? p.industry ?? "Other",
    city: p.city ?? null,
    state: p.state ? p.state.toUpperCase().slice(0, 2) : null,
    askingPrice: p.askingPrice ?? null,
    revenue: p.revenue ?? null,
    sde: p.sde ?? null,
    ebitda: p.ebitda ?? null,
    yearEstablished: p.yearEstablished ?? null,
    employees: p.employees ?? null,
    realEstateIncluded: p.realEstateIncluded ?? null,
    inventoryIncluded: p.inventoryIncluded ?? null,
    inventoryValue: p.inventoryValue ?? null,
    ffeValue: p.ffeValue ?? null,
    sellerFinancingOffered: p.sellerFinancingOffered ?? null,
    sellerFinancingNotes: p.sellerFinancingNotes ?? null,
    reasonForSelling: p.reasonForSelling ?? null,
    ownerInvolvement: p.ownerInvolvement ?? "unknown",
    revenueTrend: p.revenueTrend ?? "unknown",
    recurringRevenue: p.recurringRevenue ?? null,
    customerConcentrationPct: p.customerConcentrationPct ?? null,
    homeBased: p.homeBased ?? null,
    franchise: p.franchise ?? null,
    leaseInfo: p.leaseInfo ?? null,
    summary: p.summary ?? "",
    sourceUrl: p.sourceUrl ?? null,
    listedBy: p.listedBy ?? null,
  };
}

const m = (n: number | null | undefined) => (n == null ? "—" : fmtMoney(n, { compact: true }));

/** The analyst memo written from the numbers alone (used when there's no AI, and as the AI's starting point). */
export function rulesMemo(c: Omit<DealCheck, "memo">, questions: string[]): PeMemo {
  const { facts: f, pe, suggestions: r } = c;
  const lbo = pe.lbo;
  const strong = pe.scorecard.lines.filter((l) => l.score >= 4);
  const weak = pe.scorecard.lines.filter((l) => l.score <= 2).sort((x, y) => x.score - y.score);
  const middling = pe.scorecard.lines.filter((l) => l.score === 3 && ["valuation", "debt", "downside", "transfer"].includes(l.key));
  const breaks = (pe.stress?.cases ?? []).filter((x) => x.result === "fails").map((x) => `${x.name} (${x.what.toLowerCase()}) would leave the loans uncovered: ${x.dscr?.toFixed(2) ?? "–"}x`);
  const unknown = pe.qoe.completeness.missing.length ? [`Not in the listing: ${pe.qoe.completeness.missing.slice(0, 4).join(", ")}`] : [];
  const uniq = (xs: string[]) => [...new Set(xs)];
  const thesis = !lbo
    ? `We can't value this yet: ${c.decisionWhy.join("; ").toLowerCase() || "key numbers are missing"}. Get the asking price and the cash flow first.`
    : `${f.title}: ${m(f.askingPrice)} for ${m(pe.qoe.underwritableSde)} of adjusted cash flow (${lbo.entrySdeMultiple.toFixed(1)}x). ` +
      `With an SBA loan, after paying ${m(pe.qoe.managerCost)} a year to run it, it ${(lbo.years[0].dscr ?? 0) >= 1.25 ? "covers its loans" : "does not cover its loans"} (${(lbo.years[0].dscr ?? 0).toFixed(2)}x) and returns about ${lbo.irr != null ? Math.round(lbo.irr * 100) + "%" : "—"} a year on ${m(lbo.equity)} of your cash. ` +
      (r.openingOffer != null ? `Open around ${m(r.openingOffer)}; walk away above ${m(r.walkAway)}.` : "");
  return {
    thesis,
    bull: uniq(strong.map((l) => `${l.label}: ${l.why}`)).slice(0, 5),
    bear: uniq([...weak.map((l) => `${l.label}: ${l.why}`), ...breaks, ...middling.map((l) => `Only average on ${l.label.toLowerCase()}: ${l.why}`), ...pe.qoe.haircutReasons, ...pe.qoe.notes.filter((n) => n.tone === "minus").map((n) => n.text), ...unknown]).slice(0, 6),
    questions: questions.slice(0, 8),
    source: "rules",
  };
}

/** Listings often give EBITDA but no SDE, or no price at all. Fill what a PE analyst would, and say so. */
export function normalizeFacts(input: DealFacts, runCost?: number): { facts: DealFacts; adjustments: string[]; priceEstimated: boolean; sdeSynthesized: boolean } {
  let f = input;
  const adjustments: string[] = [];
  let sdeSynthesized = false;
  if (f.sde == null && f.ebitda != null && f.ebitda > 0) {
    const mc = runCost != null && runCost > 0 ? runCost : managerCost(f);
    f = { ...f, sde: f.ebitda + mc };
    sdeSynthesized = true;
    const costLabel = runCost != null && runCost > 0 ? "your salary" : "a manager's cost";
    adjustments.push(`No SDE stated: used EBITDA plus ${costLabel} (${m(f.ebitda)} + ${m(mc)} = ${m(f.sde)}).`);
  }
  let priceEstimated = false;
  if (f.askingPrice == null && f.sde != null && f.sde > 0) {
    const p = round5k(f.sde * medianMultiple(f, f.sde));
    f = { ...f, askingPrice: p };
    priceEstimated = true;
    adjustments.push(`No asking price: modelled at the industry median, ${m(p)}. Use the offer range as the answer.`);
  }
  return { facts: f, adjustments, priceEstimated, sdeSynthesized };
}

export function runDealCheck(input: DealFacts, o: DealCheckOptions = {}): DealCheck {
  const { facts, adjustments, priceEstimated, sdeSynthesized } = normalizeFacts(input, o.buyBox?.ownerSalary);
  const bb = o.buyBox ?? neutralBuyBox(facts, o);
  const numbers = analyzeDeal(facts, bb);
  const qoe = assessQoe(facts, o.buyBox ? bb.ownerSalary : undefined, { sdeSynthesized });
  const lbo = runLbo(facts, numbers.structure, numbers.financing, qoe);
  const stress = runStress(facts, numbers.structure, numbers.financing, qoe);
  const card = scorecard(facts, numbers, qoe, lbo, stress);
  const suggestions = recommend(facts, numbers, qoe, lbo, stress);
  const d = decide(numbers, card, lbo, suggestions.walkAway, facts.askingPrice);
  const base: Omit<DealCheck, "memo"> = {
    version: 1,
    facts,
    adjustments,
    priceEstimated,
    decision: d.decision,
    decisionLabel: priceEstimated && d.decision === "good" ? "Worth pursuing: the numbers work at a typical price" : priceEstimated && d.decision === "good_at_lower_price" ? "Worth pursuing, but only below a typical price" : DECISION_META[d.decision].label,
    decisionWhy: d.why,
    numbers,
    pe: { qoe, lbo, stress, scorecard: card },
    suggestions,
    assumptions: assumptionList(),
  };
  return { ...base, memo: rulesMemo(base, buildPlaybook(numbers, bb).brokerQuestions) };
}

export const HOLD_YEARS = PE.holdYears;
