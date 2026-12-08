// The PE scorecard: seven things an investment committee asks, each scored 1–5,
// rolled up into a grade and one decision.

import type { Analysis, DealFacts } from "../types";
import type { LboResult } from "./lbo";
import type { QoeResult } from "./qoe";
import type { StressResult } from "./stress";
import { PE } from "./assumptions";

export interface ScoreLine {
  key: string;
  label: string;
  score: number; // 1–5
  weight: number;
  why: string;
}

export type Decision = "good" | "good_at_lower_price" | "risky" | "pass" | "insufficient";

export const DECISION_META: Record<Decision, { label: string; tone: "good" | "ok" | "warn" | "bad" | "none" }> = {
  good: { label: "Good deal at the asking price", tone: "good" },
  good_at_lower_price: { label: "Good deal, but only at a lower price", tone: "ok" },
  risky: { label: "Risky: only with answers to the open questions", tone: "warn" },
  pass: { label: "Pass", tone: "bad" },
  insufficient: { label: "Not enough information to judge", tone: "none" },
};

export interface Scorecard {
  lines: ScoreLine[];
  overall: number;
  grade: "A" | "B" | "C" | "D" | "F" | "–";
}

const band = (v: number, cuts: [number, number, number, number]) => (v >= cuts[0] ? 5 : v >= cuts[1] ? 4 : v >= cuts[2] ? 3 : v >= cuts[3] ? 2 : 1);
const pct = (v: number) => `${Math.round(v * 100)}%`;

export function scorecard(f: DealFacts, a: Analysis, q: QoeResult, lbo: LboResult | null, st: StressResult | null): Scorecard {
  const lines: ScoreLine[] = [];
  const v = a.valuation;
  const m = lbo?.entrySdeMultiple ?? null;
  if (m != null) {
    const s = m <= v.benchmark.low ? 5 : m <= v.benchmark.median ? 4 : m <= v.benchmark.high ? 3 : m <= v.benchmark.high + 0.75 ? 2 : 1;
    lines.push({ key: "valuation", label: "Price", score: s, weight: 2, why: `${m.toFixed(2)}x adjusted cash flow vs ${v.benchmark.low.toFixed(1)}–${v.benchmark.high.toFixed(1)}x for the industry (median ${v.benchmark.median.toFixed(1)}x)` });
  }
  lines.push({ key: "earnings", label: "Quality of earnings", score: q.score, weight: 2, why: q.notes[0]?.text ?? `${q.completeness.pct}% of key facts stated` });
  if (lbo) {
    const d1 = lbo.years[0].dscr ?? 0;
    lines.push({ key: "debt", label: "Pays its loans", score: band(d1, [2, 1.6, 1.35, 1.15]), weight: 2, why: `Year-1 debt coverage ${d1.toFixed(2)}x after paying whoever runs it (lenders want 1.25x, careful buyers ${PE.comfortDscr}x)` });
  }
  if (st?.breakevenRevenueDrop != null) {
    lines.push({ key: "downside", label: "Survives a bad year", score: band(st.breakevenRevenueDrop, [0.3, 0.2, 0.12, 0.06]), weight: 1.5, why: `Revenue can fall ${pct(st.breakevenRevenueDrop)} before cash flow stops covering the loans` });
  }
  if (lbo?.irr != null) {
    lines.push({ key: "returns", label: "Returns on your cash", score: band(lbo.irr, [0.35, 0.25, 0.18, 0.1]), weight: 1.5, why: `${pct(lbo.irr)} a year (${lbo.moic!.toFixed(1)}x your money) over ${PE.holdYears} years, no multiple expansion` });
  } else if (lbo) {
    lines.push({ key: "returns", label: "Returns on your cash", score: 1, weight: 1.5, why: `You'd lose money: over ${PE.holdYears} years the cash paid out plus the sale doesn't return what you put in` });
  }
  let dur = 3;
  const durWhy: string[] = [];
  if (f.recurringRevenue) { dur += 1; durWhy.push("recurring revenue"); }
  if (f.revenueTrend === "growing") { dur += 0.5; durWhy.push("growing"); }
  if (f.revenueTrend === "declining") { dur -= 1.5; durWhy.push("declining"); }
  const age = f.yearEstablished ? new Date().getFullYear() - f.yearEstablished : null;
  if (age != null && age >= 15) { dur += 0.5; durWhy.push(`${age} years old`); }
  if (age != null && age < 3) { dur -= 1; durWhy.push(`only ${age} years old`); }
  if (f.customerConcentrationPct != null && f.customerConcentrationPct > 25) { dur -= 1; durWhy.push(`${f.customerConcentrationPct}% customer concentration`); }
  lines.push({ key: "durability", label: "Durability", score: Math.max(1, Math.min(5, Math.round(dur))), weight: 1, why: durWhy.length ? durWhy.join(", ") : "No signs either way in the listing" });
  let tr = 3;
  const trWhy: string[] = [];
  if (f.ownerInvolvement === "absentee") { tr += 1.5; trWhy.push("owner is absentee: a team already runs it"); }
  if (f.ownerInvolvement === "part_time") { tr += 0.5; trWhy.push("owner is part-time"); }
  if (f.ownerInvolvement === "full_time") { tr -= 0.5; trWhy.push("owner works full-time in it"); }
  if (f.employees != null && f.employees >= 10) { tr += 0.5; trWhy.push(`${f.employees} employees`); }
  if (f.employees != null && f.employees <= 2) { tr -= 0.5; trWhy.push("very small team"); }
  if (f.franchise) { tr += 0.5; trWhy.push("franchise system and playbook"); }
  lines.push({ key: "transfer", label: "Runs without the seller", score: Math.max(1, Math.min(5, Math.round(tr))), weight: 1, why: trWhy.length ? trWhy.join(", ") : "Owner's role not stated" });

  const w = lines.reduce((s, l) => s + l.weight, 0);
  const overall = lines.reduce((s, l) => s + l.score * l.weight, 0) / w;
  const grade = !lbo ? "–" : overall >= 4.2 ? "A" : overall >= 3.6 ? "B" : overall >= 3.0 ? "C" : overall >= 2.4 ? "D" : "F";
  return { lines, overall: Math.round(overall * 10) / 10, grade };
}

export function decide(a: Analysis, card: Scorecard, lbo: LboResult | null, walkAway: number | null, ask: number | null): { decision: Decision; why: string[] } {
  const why: string[] = [];
  if (!lbo || !ask) {
    if (!a.facts.askingPrice) why.push("No asking price");
    if (!a.facts.sde) why.push("No cash flow (SDE) stated");
    if (a.facts.sde && a.facts.askingPrice) why.push("Cash flow after a manager's pay is zero or less");
    return { decision: a.facts.sde && a.facts.askingPrice ? "pass" : "insufficient", why };
  }
  const critical = a.flags.filter((f) => f.severity === "critical");
  critical.forEach((c) => why.push(c.title));
  const notSbaEligible = a.flags.some((f) => f.title === "Not SBA-eligible");
  const d1 = lbo.years[0].dscr ?? 0;
  const worksAtAsk = d1 >= 1.25 && (lbo.irr ?? -1) >= PE.minIrr;
  if (critical.length || card.grade === "F") return { decision: "pass", why: why.length ? why : [`Scorecard ${card.overall}/5`] };
  if (notSbaEligible) {
    if (walkAway != null && walkAway < ask * 0.7) return { decision: "pass", why: [`Only works below $${Math.round(walkAway / 1000)}k: more than 30% under the $${Math.round(ask / 1000)}k ask`] };
    return { decision: "risky", why: ["Not SBA-eligible: numbers assume SBA 10%-down terms for comparison only", `Grade ${card.grade} (${card.overall}/5) on SBA assumptions`] };
  }
  if (worksAtAsk && (card.grade === "A" || card.grade === "B")) return { decision: "good", why: [`Grade ${card.grade} (${card.overall}/5)`, `Pays its loans ${d1.toFixed(2)}x`, `${Math.round(lbo.irr! * 100)}% a year on your cash`] };
  if (walkAway != null && walkAway < ask && walkAway >= ask * 0.7 && card.grade !== "D") return { decision: "good_at_lower_price", why: [`Works up to about $${Math.round(walkAway / 1000)}k, vs $${Math.round(ask / 1000)}k asked`, `Grade ${card.grade} (${card.overall}/5)`] };
  if (walkAway != null && walkAway < ask * 0.7) return { decision: "pass", why: [`Only works below $${Math.round(walkAway / 1000)}k: more than 30% under the $${Math.round(ask / 1000)}k ask`] };
  return { decision: "risky", why: [`Grade ${card.grade} (${card.overall}/5)`, ...card.lines.filter((l) => l.score <= 2).map((l) => `${l.label}: ${l.why}`)] };
}
