// PE suggestions: what to offer, how to structure it, what to check first,
// and how the business could be worth more. All numbers computed here.

import { benchmarkFor } from "../config/benchmarks";
import { SBA_RULES } from "../config/sba";
import { sizePremium } from "../engine/analyze";
import { maxPriceForDscr } from "../engine/financing";
import { fmtMoney } from "../format";
import type { Analysis, DealFacts, Structure } from "../types";
import { PE, round5k } from "./assumptions";
import { atPrice, medianMultiple, runLbo, type LboResult } from "./lbo";
import type { QoeResult } from "./qoe";
import type { StressResult } from "./stress";

export interface PriceAnchor { label: string; price: number | null; why: string }
export interface Term { term: string; suggestion: string; why: string }
export interface DiligenceItem { item: string; why: string; when: "before_loi" | "diligence" }

export interface Recommendations {
  ask: number | null;
  openingOffer: number | null;
  walkAway: number | null;
  anchors: PriceAnchor[];
  structure: Term[];
  diligence: DiligenceItem[];
  levers: string[];
  mustBeTrue: string[];
}

const money = (n: number | null) => (n == null ? "—" : fmtMoney(n, { compact: true }));

/** Highest price that still earns `target` IRR (bisection over price). */
export function priceForIrr(f: DealFacts, s: Structure, q: QoeResult, target: number): number | null {
  const at = (p: number) => {
    const { s: s2, fin } = atPrice(s, p, q.underwritableSde, f.revenue);
    return runLbo(f, s2, fin, q)?.irr ?? -1;
  };
  if (q.underwritableSde == null || at(25_000) < target) return null;
  let lo = 25_000;
  let hi = Math.max(50_000, q.underwritableSde * 12);
  if (at(hi) >= target) return round5k(hi);
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) >= target) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo / 5_000) * 5_000;
}

const LEVERS: Record<string, string[]> = {
  hvac_plumbing: ["Sell maintenance agreements to every install customer", "Raise service-call pricing to market", "Add a second shift or on-call premium"],
  pest_control: ["Convert one-time jobs to quarterly plans", "Tighten route density", "Add termite and mosquito services"],
  landscaping: ["Shift mix to annual commercial contracts", "Route density by neighbourhood", "Add snow or irrigation for off-season revenue"],
  cleaning: ["Win longer contracts with notice periods", "Price per-visit jobs up to market", "Add day-porter or specialty services"],
  laundromat: ["Add wash-and-fold and pickup/delivery", "Card or app payments with pricing by cycle", "Replace oldest machines to cut utilities"],
  car_wash: ["Grow the unlimited-wash membership base", "Raise prices on top packages", "Cut water and chemical cost per car"],
  restaurant: ["Menu engineering on the top 10 items", "Catering and online ordering", "Labour scheduling to demand"],
  retail: ["Cut slow-moving inventory", "Add online sales", "Renegotiate the lease at renewal"],
  ecommerce: ["Lower ad cost per sale", "Add channels beyond one marketplace", "Raise prices on best sellers"],
  saas_digital: ["Annual plans and price increases", "Reduce churn with onboarding", "Sell to the existing base"],
  b2b_services: ["Turn projects into retainers", "Price increases on legacy clients", "Add a second service line for the same buyers"],
  insurance_agency: ["Cross-sell to raise policies per household", "Improve retention with annual reviews", "Add commercial lines"],
  accounting: ["Move clients to monthly fixed fees", "Advisory services on top of compliance", "Software to raise clients per staff"],
  healthcare: ["Improve payer mix", "Extend hours or add a provider", "Billing and collections clean-up"],
  home_health: ["Grow private-pay share", "Cut caregiver turnover", "Referral partnerships with hospitals"],
  childcare: ["Fill to licensed capacity", "Price to the local market", "Before/after-school programs"],
  auto_repair: ["Raise labour rate to market", "Fleet accounts", "Digital inspections to raise ticket size"],
  manufacturing: ["Price increases on low-margin parts", "Diversify away from the top customer", "Fix bottleneck machines"],
  distribution: ["Cut slow inventory", "Add private-label lines", "Better payment terms with suppliers"],
  transportation: ["Contract freight over spot", "Fuel surcharges in every contract", "Newer trucks to cut maintenance"],
  construction: ["Bid discipline on margins", "Service and repair work between projects", "Bonding capacity for bigger jobs"],
};

export function recommend(f: DealFacts, a: Analysis, q: QoeResult, lbo: LboResult | null, st: StressResult | null): Recommendations {
  const ask = f.askingPrice;
  const s = a.structure;
  const sde = q.underwritableSde;
  const mm = medianMultiple(f, sde);
  const anchors: PriceAnchor[] = [];
  let opening: number | null = null;
  let walk: number | null = null;
  if (sde != null && ask) {
    // Use QoE's underwritable EBITDA (so a lower stated EBITDA caps lender debt capacity consistently with LBO/Stress).
    const dscrSde = q.underwritableEbitda != null ? q.underwritableEbitda + s.ownerSalary : sde;
    const careful = dscrSde > s.ownerSalary ? maxPriceForDscr(s, dscrSde, f.revenue, PE.comfortDscr) : 0;
    const lender = dscrSde > s.ownerSalary ? maxPriceForDscr(s, dscrSde, f.revenue, SBA_RULES.dscrLenderTarget) : 0;
    const irrGood = priceForIrr(f, s, q, PE.targetIrr);
    const irrFloor = priceForIrr(f, s, q, PE.minIrr);
    const fair = round5k(sde * mm);
    const highMult = benchmarkFor(f.industry).sdeMultiple.high + sizePremium(sde);
    anchors.push(
      { label: "Industry median price", price: fair, why: `${mm.toFixed(1)}x the adjusted cash flow of ${money(sde)}` },
      { label: `Careful debt coverage (${PE.comfortDscr}x)`, price: careful, why: "Room for a bad year after the loan payments" },
      { label: `${Math.round(PE.targetIrr * 100)}% return on your cash`, price: irrGood, why: `What a ${PE.holdYears}-year owner should earn for the risk` },
      { label: "Lender's limit (1.25x)", price: lender, why: "Above this the SBA loan usually won't approve at this structure" },
      { label: `${Math.round(PE.minIrr * 100)}% return floor`, price: irrFloor, why: "Below this return, an index fund is close for far less work" },
    );
    const unbankable = lender === 0 || (q.underwritableEbitda != null && q.underwritableEbitda <= 0);
    if (!unbankable) {
      const open = [fair, careful, irrGood].filter((x): x is number => x != null && x > 0);
      const walkC = [lender, irrFloor, round5k(sde * highMult)].filter((x): x is number => x != null && x > 0);
      walk = walkC.length ? Math.min(...walkC) : null;
      opening = open.length ? Math.min(...open) : null;
      if (opening != null && walk != null) opening = Math.min(opening, walk);
      if (opening != null && opening >= ask) opening = round5k(ask * 0.95);
      if (walk != null && walk > ask) walk = ask;
    }
  }

  const structure: Term[] = [];
  const owner = f.ownerInvolvement === "full_time" || f.ownerInvolvement === "unknown";
  const conc = (f.customerConcentrationPct ?? 0) > 20;
  const notePct = owner || conc || q.haircutPct >= 10 ? 15 : 10;
  if (ask) structure.push({ term: "Seller note", suggestion: `${notePct}% of the price (${money(round5k(((opening ?? ask) * notePct) / 100))}), 10 years at ${s.sellerNoteRate}%`, why: "Keeps the seller invested in a smooth handover; part of it can count toward the SBA down payment if on full standby." });
  structure.push({ term: "Earnout", suggestion: "Not allowed with an SBA loan. With conventional financing, tie part of the price to next year's revenue", why: "Bridges a gap between your price and the seller's when the future is uncertain." });
  const role = f.ownerInvolvement;
  structure.push({
    term: "Seller transition",
    suggestion: owner ? "Seller stays 6–12 months, then consults; customer and supplier introductions in writing" : role === "part_time" ? "Seller stays 3–6 months, then consults; hands over the work they still do" : "Seller stays 60–90 days",
    why: role === "full_time" ? "The owner works full-time in the business: relationships and know-how have to move to you." : role === "unknown" ? "The listing doesn't say how much the owner works: plan as if relationships and know-how sit with them until you learn otherwise." : role === "part_time" ? "The owner still works part-time in it: whatever they do (often sales and key relationships) has to move to you or a hire." : "A team already runs it; you need the handover, not the person.",
  });
  structure.push({ term: "Working capital", suggestion: `Normal working capital stays in the business (a "peg"); budget ${money(s.workingCapital)} of your own on top`, why: "Without a peg the seller can collect receivables and leave you short in month one." });
  if (conc) structure.push({ term: "Key customer", suggestion: "Close only after the top customer confirms they'll stay (or the contract is assignable)", why: `${f.customerConcentrationPct}% of revenue depends on it.` });
  structure.push({ term: "Non-compete", suggestion: "Seller and family: 5 years, within the market area", why: "Protects the goodwill you are paying for." });

  const diligence: DiligenceItem[] = [
    { item: "3 years of tax returns and monthly P&Ls, tied to bank statements", why: "The only way to prove the cash flow", when: "before_loi" },
    { item: "Add-back schedule with receipts", why: q.haircutPct > 0 ? `We already cut cash flow ${q.haircutPct}%; the schedule decides whether that's fair` : "Every add-back must be real and won't continue under you", when: "before_loi" },
  ];
  if (f.customerConcentrationPct == null || conc) diligence.push({ item: "Revenue by customer (top 10) for 3 years", why: "Concentration and churn", when: "before_loi" });
  if (!f.leaseInfo) diligence.push({ item: "Lease: term, options, rent, assignment clause", why: "Most small-business failures after a sale are lease surprises", when: "before_loi" });
  if (ask && ask >= SBA_RULES.qoeRequiredFromPrice) diligence.push({ item: "Quality of Earnings report", why: `The SBA requires one from ${money(SBA_RULES.qoeRequiredFromPrice)}`, when: "diligence" });
  else if (ask && ask >= 1_000_000) diligence.push({ item: "Quality of Earnings review (a light one is fine)", why: "Worth it above $1M: it usually pays for itself in price", when: "diligence" });
  diligence.push({ item: "Payroll, key employees and their plans to stay", why: "People risk after the owner leaves", when: "diligence" });
  diligence.push({ item: "Licences, permits and contracts: do they transfer?", why: "Some don't, or need approval", when: "diligence" });
  for (const fl of a.flags.filter((x) => x.severity === "high" || x.severity === "critical").slice(0, 3)) diligence.push({ item: `Clear the flag: ${fl.title}`, why: fl.detail, when: "before_loi" });

  const rawLevers = LEVERS[f.industry] ?? ["Raise prices to market", "Turn one-off customers into contracts", "Document processes so the business runs without you"];
  const textBlob = `${f.title} ${f.summary}`.toLowerCase();
  const levers = rawLevers.map((l) =>
    f.industry === "landscaping" && /irrigation/i.test(textBlob) && /irrigation/i.test(l)
      ? "Add complementary off-season or enhancement work (lighting, hardscaping, drainage) to smooth cash flow"
      : l,
  );

  const mustBeTrue: string[] = [];
  if (sde != null) mustBeTrue.push(`Cash flow of at least ${money(sde)} a year is real and repeatable (tax returns agree).`);
  if (st?.breakevenRevenueDrop != null) mustBeTrue.push(`Revenue doesn't fall more than ${Math.round(st.breakevenRevenueDrop * 100)}% (that's where the loans stop being covered).`);
  mustBeTrue.push(`A manager (or you) can run it for about ${money(q.managerCost)} a year all-in.`);
  if (conc) mustBeTrue.push("The biggest customer stays after the sale.");
  if (lbo) mustBeTrue.push(`In ${PE.holdYears} years someone pays ${lbo.exitSdeMultiple.toFixed(1)}x cash flow for it, as buyers do today.`);

  return { ask, openingOffer: opening, walkAway: walk, anchors, structure, diligence, levers, mustBeTrue };
}
