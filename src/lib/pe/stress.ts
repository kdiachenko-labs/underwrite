// Downside tests: does the deal still pay its loans when things go wrong?

import { monthlyPayment } from "../engine/financing";
import type { DealFacts, FinancingResult, Structure } from "../types";
import { PE } from "./assumptions";
import type { QoeResult } from "./qoe";

export interface StressCase {
  name: string;
  what: string;
  ebitda: number;
  debtService: number;
  dscr: number | null;
  cashAfterDebt: number;
  /** bankable ≥ 1.25x, survives ≥ 1.0x, fails < 1.0x */
  result: "bankable" | "survives" | "fails";
}

export interface StressResult {
  cases: StressCase[];
  /** Revenue drop at which cash flow just covers the loans (DSCR 1.0), as a fraction. null when revenue is unknown and can't be estimated. */
  breakevenRevenueDrop: number | null;
  /** Cash-flow drop at which DSCR hits 1.0, as a fraction. */
  breakevenCashFlowDrop: number | null;
}

const resultFor = (dscr: number | null): StressCase["result"] => (dscr == null ? "fails" : dscr >= 1.25 ? "bankable" : dscr >= 1 ? "survives" : "fails");

export function runStress(f: DealFacts, s: Structure, fin: FinancingResult, q: QoeResult): StressResult | null {
  const sde = q.underwritableSde;
  if (sde == null || fin.annualDebtService <= 0) return null;
  const ebitda0 = q.underwritableEbitda ?? sde - q.managerCost;
  const ds0 = fin.annualDebtService;
  const rev = f.revenue != null && f.sde ? f.revenue * (sde / f.sde) : null;
  // Contribution margin can never be lower than the business's own EBITDA margin (losing 100% of revenue loses >= 100% of EBITDA).
  const cm = rev != null && rev > 0 ? Math.min(1, Math.max(PE.contributionMargin, ebitda0 / rev)) : PE.contributionMargin;
  /** Profit lost when revenue falls by `pct`. */
  const lost = (pct: number) => (rev != null ? rev * pct * cm : sde * pct * PE.operatingLeverage);
  const mk = (name: string, what: string, ebitda: number, ds = ds0): StressCase => {
    const dscr = ds > 0 ? ebitda / ds : null;
    return { name, what, ebitda, debtService: ds, dscr, cashAfterDebt: ebitda - ds, result: resultFor(dscr) };
  };
  const dsAtRate = (bump: number) => 12 * (monthlyPayment(fin.sbaLoan, fin.sbaRate + bump, s.sbaYears) + fin.sellerNoteMonthlyPayment);

  const cases: StressCase[] = [
    mk("Base case", "Cash flow after the haircut, a paid manager, today's rates", ebitda0),
    mk("Revenue −10%", "A soft year", ebitda0 - lost(0.1)),
    mk("Revenue −20%", "A recession year", ebitda0 - lost(0.2)),
    mk("Rates +2 points", "The SBA loan floats with prime", ebitda0, dsAtRate(2)),
    mk("Manager costs 25% more", "Hard to hire, or the owner did two jobs", ebitda0 - q.managerCost * 0.25),
  ];
  if (f.customerConcentrationPct != null && f.customerConcentrationPct >= 10)
    cases.push(mk("Lose the biggest customer", `${f.customerConcentrationPct}% of revenue walks`, ebitda0 - lost(f.customerConcentrationPct / 100)));
  cases.push(mk("Combined downside", "Revenue −15% and rates +2 points", ebitda0 - lost(0.15), dsAtRate(2)));

  const room = ebitda0 - ds0; // profit that can disappear before DSCR = 1.0
  const breakevenCashFlowDrop = sde > 0 ? Math.max(0, room) / sde : null;
  const rawRevDrop = rev != null && rev > 0 ? Math.max(0, room) / (rev * cm) : breakevenCashFlowDrop != null ? breakevenCashFlowDrop / PE.operatingLeverage : null;
  const breakevenRevenueDrop = rawRevDrop != null ? Math.min(1, rawRevDrop) : null;
  return { cases, breakevenRevenueDrop, breakevenCashFlowDrop };
}
