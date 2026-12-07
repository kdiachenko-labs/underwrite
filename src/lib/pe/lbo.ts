// Five-year returns model (a small-business LBO): SBA loan + seller note + buyer
// equity, a manager paid market salary, taxes, capex, then a sale at the end.
// Deterministic; the AI never does this math.

import { benchmarkFor } from "../config/benchmarks";
import { sizePremium } from "../engine/analyze";
import { computeFinancing, monthlyPayment } from "../engine/financing";
import type { DealFacts, FinancingResult, Structure } from "../types";
import { PE } from "./assumptions";
import type { QoeResult } from "./qoe";

export interface LboYear {
  year: number;
  sde: number;
  ebitda: number;
  interest: number;
  principal: number;
  debtService: number;
  tax: number;
  capex: number;
  /** Cash left for the owner-investor after the manager, debt, tax and capex. */
  cashToEquity: number;
  debtEnd: number;
  dscr: number | null;
}

export interface LboResult {
  price: number;
  equity: number;
  debtStart: number;
  growth: number;
  entrySdeMultiple: number;
  entryEbitdaMultiple: number | null;
  exitSdeMultiple: number;
  exitValue: number;
  exitEquity: number;
  years: LboYear[];
  irr: number | null;
  moic: number | null;
  avgCashYield: number | null;
  /** Where the equity gain comes from. Sums to total gain. */
  bridge: { label: string; value: number }[];
}

/** Yearly interest and principal for an amortizing loan (or a standby note that only accrues). */
export function schedule(principal: number, ratePct: number, years: number, pays: boolean, horizon: number) {
  const out: { interest: number; principal: number; end: number }[] = [];
  let bal = principal;
  const pmt = pays ? monthlyPayment(principal, ratePct, years) : 0;
  const r = ratePct / 100 / 12;
  for (let y = 1; y <= horizon; y++) {
    let interest = 0;
    let princ = 0;
    for (let m = 0; m < 12; m++) {
      if (bal <= 0.005) break;
      const i = bal * r;
      if (!pays) { bal += i; continue; }
      const p = Math.min(bal, pmt - i);
      interest += i;
      princ += p;
      bal -= p;
    }
    out.push({ interest, principal: princ, end: Math.max(0, bal) });
  }
  return out;
}

export function irr(flows: number[]): number | null {
  if (!flows.some((f) => f < 0) || !flows.some((f) => f > 0)) return null;
  const npv = (r: number) => flows.reduce((a, f, t) => a + f / Math.pow(1 + r, t), 0);
  let lo = -0.99;
  let hi = 10;
  // Above 1,000% a year the exact number stops mattering: report the cap.
  if (npv(hi) > 0) return hi;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/** Industry median SDE multiple, adjusted for size. */
export function medianMultiple(f: DealFacts, sde: number | null): number {
  return benchmarkFor(f.industry).sdeMultiple.median + sizePremium(sde);
}

/** Structure and financing at another price, keeping everything else. */
export function atPrice(s: Structure, price: number, sde: number | null, revenue: number | null): { s: Structure; fin: FinancingResult } {
  const wcRatio = s.purchasePrice > 0 ? s.workingCapital / s.purchasePrice : 0.05;
  const s2 = { ...s, purchasePrice: price, workingCapital: Math.round(price * wcRatio) };
  return { s: s2, fin: computeFinancing(s2, sde, revenue) };
}

export function runLbo(f: DealFacts, s: Structure, fin: FinancingResult, q: QoeResult): LboResult | null {
  const sde0 = q.underwritableSde;
  const price = s.purchasePrice;
  if (sde0 == null || sde0 <= 0 || price <= 0) return null;
  const H = PE.holdYears;
  const g = PE.growth[f.revenueTrend];
  const sba = schedule(fin.sbaLoan, fin.sbaRate, s.sbaYears, true, H);
  const note = schedule(fin.sellerNote, s.sellerNoteRate, s.sellerNoteYears, !s.sellerNoteStandby, H);
  const amort = price / PE.amortYears;
  const revenue0 = f.revenue != null && f.sde ? f.revenue * (sde0 / f.sde) : f.revenue;
  // When stated EBITDA is lower than SDE − managerCost (e.g. non-salary add-backs or higher
  // actual management overhead), carry that gap so Year 1 matches QoE's underwritableEbitda.
  const ebitdaGap = q.underwritableEbitda != null ? Math.max(0, sde0 - q.managerCost - q.underwritableEbitda) : 0;

  const years: LboYear[] = [];
  for (let t = 1; t <= H; t++) {
    const k = Math.pow(1 + g, t - 1);
    const sde = sde0 * k;
    const ebitda = sde - q.managerCost * Math.pow(1 + PE.wageGrowth, t - 1) - ebitdaGap * k;
    const a = sba[t - 1];
    const n = note[t - 1];
    const interest = a.interest + (s.sellerNoteStandby ? 0 : n.interest);
    const principal = a.principal + n.principal;
    const debtService = interest + principal;
    const capex = revenue0 != null ? revenue0 * k * PE.capexPctOfRevenue : Math.max(0, ebitda) * PE.capexPctOfEbitdaFallback;
    const tax = Math.max(0, (ebitda - interest - amort) * PE.taxRate);
    years.push({
      year: t,
      sde,
      ebitda,
      interest,
      principal,
      debtService,
      tax,
      capex,
      cashToEquity: ebitda - capex - debtService - tax,
      debtEnd: a.end + n.end,
      dscr: debtService > 0 ? ebitda / debtService : null,
    });
  }

  const entrySdeMultiple = price / sde0;
  const exitSdeMultiple = Math.min(entrySdeMultiple, medianMultiple(f, sde0));
  const last = years[H - 1];
  const exitValue = last.sde * exitSdeMultiple;
  const exitCosts = exitValue * PE.exitCostPct;
  const exitEquity = exitValue - exitCosts - last.debtEnd;
  const equity = fin.buyerCash;
  const flows = [-equity, ...years.map((y, i) => y.cashToEquity + (i === H - 1 ? exitEquity : 0))];
  const totalIn = flows.slice(1).reduce((a, b) => a + b, 0);
  const debtStart = fin.sbaLoan + fin.sellerNote;
  const cash = years.reduce((a, y) => a + y.cashToEquity, 0);

  // Bridge: exit equity − entry equity, split by source.
  const earnings = (last.sde - sde0) * entrySdeMultiple;
  const multiple = last.sde * (exitSdeMultiple - entrySdeMultiple);
  const debtPaydown = debtStart - last.debtEnd;
  // Money that went in at the start but isn't part of the price (closing costs, fees, working capital).
  const friction = price - (equity + debtStart);
  const bridge = [
    { label: "Cash paid out over the hold", value: cash },
    { label: "Loans paid down", value: debtPaydown },
    { label: "Cash flow growth", value: earnings },
    { label: "Exit multiple change", value: multiple },
    { label: "Selling costs", value: -exitCosts },
    { label: "Closing costs, fees and working capital", value: friction },
  ];

  return {
    price,
    equity,
    debtStart,
    growth: g,
    entrySdeMultiple,
    entryEbitdaMultiple: q.underwritableEbitda && q.underwritableEbitda > 0 ? price / q.underwritableEbitda : null,
    exitSdeMultiple,
    exitValue,
    exitEquity,
    years,
    irr: equity > 0 ? irr(flows) : null,
    moic: equity > 0 ? totalIn / equity : null,
    avgCashYield: equity > 0 ? cash / H / equity : null,
    bridge,
  };
}
