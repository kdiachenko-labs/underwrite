// Quality of earnings, the way a PE analyst reads a listing: how much of the
// stated cash flow is real, repeatable, and left over after paying a manager.

import { benchmarkFor } from "../config/benchmarks";
import { fmtMoney } from "../format";
import type { DealFacts } from "../types";
import { managerCost } from "./assumptions";

export type Tone = "plus" | "minus" | "neutral";
export interface Note { tone: Tone; text: string }

export interface QoeResult {
  reportedSde: number | null;
  reportedEbitda: number | null;
  /** Cost to replace the owner with a manager (salary + payroll costs). */
  managerCost: number;
  /** EBITDA as stated, or SDE minus the manager's cost. */
  normalizedEbitda: number | null;
  /** Share of SDE we don't underwrite (generous add-backs, decline, missing data). */
  haircutPct: number;
  haircutReasons: string[];
  /** SDE after the haircut: the number the PE stages use. */
  underwritableSde: number | null;
  underwritableEbitda: number | null;
  sdeMargin: number | null;
  marginVsIndustry: "below" | "within" | "above" | "unknown";
  completeness: { have: string[]; missing: string[]; pct: number };
  /** 1 (poor) to 5 (strong). */
  score: number;
  notes: Note[];
}

const KEY_FACTS: [keyof DealFacts, string][] = [
  ["askingPrice", "asking price"],
  ["revenue", "revenue"],
  ["sde", "cash flow (SDE)"],
  ["ebitda", "EBITDA"],
  ["yearEstablished", "year founded"],
  ["employees", "employees"],
  ["leaseInfo", "lease"],
  ["reasonForSelling", "reason for selling"],
  ["customerConcentrationPct", "customer concentration"],
  ["recurringRevenue", "recurring revenue"],
];

export function completeness(f: DealFacts, opts?: { sdeSynthesized?: boolean }) {
  const have: string[] = [];
  const missing: string[] = [];
  for (const [k, label] of KEY_FACTS) {
    const absent = (k === "sde" && opts?.sdeSynthesized) || f[k] == null || f[k] === "";
    (absent ? missing : have).push(label);
  }
  if (f.revenueTrend === "unknown") missing.push("revenue trend");
  else have.push("revenue trend");
  if (f.ownerInvolvement === "unknown") missing.push("owner's role");
  else have.push("owner's role");
  return { have, missing, pct: Math.round((have.length / (have.length + missing.length)) * 100) };
}

/** `runCost`: what running the business costs a year; the buyer's own salary when we know it, else an industry manager. */
export function assessQoe(f: DealFacts, runCost?: number, opts?: { sdeSynthesized?: boolean }): QoeResult {
  const mc = runCost != null && runCost > 0 ? runCost : managerCost(f);
  const b = benchmarkFor(f.industry);
  const sde = f.sde != null && f.sde > 0 ? f.sde : null;
  const margin = sde != null && f.revenue ? (sde / f.revenue) * 100 : null;
  const marginVs: QoeResult["marginVsIndustry"] = margin == null ? "unknown" : margin < b.sdeMargin.low ? "below" : margin > b.sdeMargin.high ? "above" : "within";
  const notes: Note[] = [];
  const reasons: string[] = [];
  let haircut = 0;

  if (margin != null && margin > b.sdeMargin.high + 5) {
    haircut += 0.1;
    reasons.push(`Margin ${margin.toFixed(0)}% is well above the ${b.sdeMargin.low}–${b.sdeMargin.high}% typical for ${b.label.toLowerCase()}: add-backs may be generous (−10%)`);
  }
  if (sde != null && f.ebitda != null && sde - f.ebitda > Math.max(mc * 1.6, sde * 0.35)) {
    haircut += 0.05;
    reasons.push(`Add-backs (${fmtMoney(sde - f.ebitda, { compact: true })}) are more than one owner's pay: each needs proof (−5%)`);
  }
  if (f.revenueTrend === "declining") {
    haircut += 0.05;
    reasons.push("Revenue is declining, so last year's cash flow overstates next year's (−5%)");
  }
  if (sde != null && f.revenue == null) {
    haircut += 0.05;
    reasons.push("Revenue isn't stated, so the margin can't be checked (−5%)");
  }
  haircut = Math.min(0.25, haircut);

  const normalizedEbitda = sde == null ? (f.ebitda ?? null) : f.ebitda != null && f.ebitda <= sde ? Math.min(f.ebitda, sde - mc) : sde - mc;
  const underwritableSde = sde == null ? null : Math.round(sde * (1 - haircut));
  const underwritableEbitda = underwritableSde == null ? normalizedEbitda : Math.min(normalizedEbitda ?? Infinity, underwritableSde - mc);

  let score = 3;
  if (f.recurringRevenue) { score += 1; notes.push({ tone: "plus", text: "Recurring revenue: earnings repeat without re-selling every year." }); }
  if (marginVs === "within") { score += 0.5; notes.push({ tone: "plus", text: `Margin ${margin!.toFixed(0)}% is normal for the industry.` }); }
  if (marginVs === "above") { score -= 1; notes.push({ tone: "minus", text: `Margin ${margin!.toFixed(0)}% is above the industry's ${b.sdeMargin.high}%: verify every add-back.` }); }
  if (marginVs === "below") { score -= 0.5; notes.push({ tone: "minus", text: `Margin ${margin!.toFixed(0)}% is below the industry's ${b.sdeMargin.low}%: costs or pricing need work.` }); }
  if (f.revenueTrend === "growing") { score += 0.5; notes.push({ tone: "plus", text: "Revenue is growing." }); }
  if (f.revenueTrend === "declining") { score -= 1; notes.push({ tone: "minus", text: "Revenue is declining." }); }
  if (f.customerConcentrationPct != null && f.customerConcentrationPct > 25) { score -= 1; notes.push({ tone: "minus", text: `${f.customerConcentrationPct}% of revenue from the top customer(s): losing one hurts.` }); }
  if (f.ebitda != null && !opts?.sdeSynthesized) { score += 0.25; notes.push({ tone: "neutral", text: "EBITDA is stated as well as SDE, so the add-backs can be seen." }); }
  const comp = completeness(f, opts);
  if (comp.pct < 50) { score -= 0.5; notes.push({ tone: "minus", text: `Only ${comp.pct}% of the key facts are in the listing.` }); }
  if (sde != null && normalizedEbitda != null && normalizedEbitda <= 0) notes.push({ tone: "minus", text: `After paying a manager (${fmtMoney(mc, { compact: true })} with payroll costs), nothing is left: this is a job, not an investment.` });

  return {
    reportedSde: sde,
    reportedEbitda: f.ebitda,
    managerCost: mc,
    normalizedEbitda,
    haircutPct: Math.round(haircut * 100),
    haircutReasons: reasons,
    underwritableSde,
    underwritableEbitda: underwritableEbitda === Infinity ? null : underwritableEbitda,
    sdeMargin: margin,
    marginVsIndustry: marginVs,
    completeness: comp,
    score: Math.max(1, Math.min(5, Math.round(score * 2) / 2)),
    notes,
  };
}
