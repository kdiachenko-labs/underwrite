import { benchmarkFor } from "../config/benchmarks";
import { SBA_RULES } from "../config/sba";
import type {
  Analysis,
  BuyBox,
  DealFacts,
  FinancingResult,
  FitCheck,
  FitResult,
  Flag,
  Structure,
  ValuationResult,
  Verdict,
} from "../types";
import { computeFinancing, defaultStructure } from "./financing";
import { fmtMoney, fmtX } from "../format";

export function comfortDscr(buyBox: BuyBox): number {
  return buyBox.riskAppetite === 1 ? 1.5 : buyBox.riskAppetite === 2 ? 1.35 : 1.25;
}

/** Larger businesses trade at higher multiples (lower risk, less owner-dependence). */
export function sizePremium(sde: number | null): number {
  if (sde == null) return 0;
  if (sde >= 1_000_000) return 1.0;
  if (sde >= 750_000) return 0.75;
  if (sde >= 500_000) return 0.4;
  return 0;
}

export function valuate(facts: DealFacts, s: Structure): ValuationResult {
  const base = benchmarkFor(facts.industry);
  const prem = sizePremium(facts.sde);
  const b = { ...base, sdeMultiple: { low: base.sdeMultiple.low + prem, median: base.sdeMultiple.median + prem, high: base.sdeMultiple.high + prem } };
  const price = s.purchasePrice;
  const sdeMultiple = facts.sde && facts.sde > 0 && price > 0 ? price / facts.sde : null;
  let position: ValuationResult["position"] = "unknown";
  if (sdeMultiple != null) {
    position =
      sdeMultiple < b.sdeMultiple.low ? "below" : sdeMultiple > b.sdeMultiple.high ? "above" : "within";
  }
  return {
    industryLabel: prem > 0 ? `${b.label} (size-adjusted +${prem.toFixed(2)}x)` : b.label,
    benchmark: b.sdeMultiple,
    sdeMultiple,
    position,
    fairPriceLow: facts.sde ? Math.round((facts.sde * b.sdeMultiple.low) / 1000) * 1000 : null,
    fairPriceHigh: facts.sde ? Math.round((facts.sde * b.sdeMultiple.high) / 1000) * 1000 : null,
    sdeMargin: facts.sde && facts.revenue ? (facts.sde / facts.revenue) * 100 : null,
    typicalMargin: b.sdeMargin,
  };
}

export function scoreFit(
  facts: DealFacts,
  s: Structure,
  fin: FinancingResult,
  buyBox: BuyBox,
): FitResult {
  const checks: FitCheck[] = [];
  let dealBreaker: string | null = null;
  const price = s.purchasePrice;

  // 1. Cash to close
  const usable = buyBox.liquidCash - buyBox.personalReserve;
  const cashWithStandby = fin.buyerCash - Math.min(fin.sellerNote, fin.projectCost * 0.05);
  if (!price) {
    checks.push({ key: "cash", label: "Cash to close", status: "unknown", detail: "No asking price in the listing.", weight: 20 });
  } else if (fin.buyerCash <= usable) {
    checks.push({ key: "cash", label: "Cash to close", status: "pass", detail: `Needs ${fmtMoney(fin.buyerCash)} down; you have ${fmtMoney(usable)} available after your reserve.`, weight: 20 });
  } else if (cashWithStandby <= usable && fin.sellerNote > 0) {
    checks.push({ key: "cash", label: "Cash to close", status: "warn", detail: `Needs ${fmtMoney(fin.buyerCash)} down — more than your ${fmtMoney(usable)}. Works only if the seller puts half the injection on a full-standby note.`, weight: 20 });
  } else {
    checks.push({ key: "cash", label: "Cash to close", status: "fail", detail: `Needs ${fmtMoney(fin.buyerCash)} down; you have ${fmtMoney(usable)} after your reserve.`, weight: 20 });
    if (cashWithStandby > usable * 1.25) dealBreaker = "Not enough cash to close, even with a standby seller note.";
  }

  // 2. Price range
  if (!price) {
    checks.push({ key: "price", label: "Price range", status: "unknown", detail: "No asking price.", weight: 10 });
  } else if (price >= buyBox.minPrice && price <= buyBox.maxPrice) {
    checks.push({ key: "price", label: "Price range", status: "pass", detail: `${fmtMoney(price)} is inside your ${fmtMoney(buyBox.minPrice)}–${fmtMoney(buyBox.maxPrice)} range.`, weight: 10 });
  } else if (price >= buyBox.minPrice * 0.85 && price <= buyBox.maxPrice * 1.15) {
    checks.push({ key: "price", label: "Price range", status: "warn", detail: `${fmtMoney(price)} is just outside your ${fmtMoney(buyBox.minPrice)}–${fmtMoney(buyBox.maxPrice)} range.`, weight: 10 });
  } else {
    checks.push({ key: "price", label: "Price range", status: "fail", detail: `${fmtMoney(price)} is outside your ${fmtMoney(buyBox.minPrice)}–${fmtMoney(buyBox.maxPrice)} range.`, weight: 10 });
  }

  // 3. Cash flow floor
  if (facts.sde == null) {
    checks.push({ key: "sde", label: "Cash flow (SDE)", status: "unknown", detail: "The listing doesn't state cash flow / SDE.", weight: 15 });
  } else if (facts.sde >= buyBox.minSde) {
    checks.push({ key: "sde", label: "Cash flow (SDE)", status: "pass", detail: `${fmtMoney(facts.sde)} meets your ${fmtMoney(buyBox.minSde)} minimum.`, weight: 15 });
  } else if (facts.sde >= buyBox.minSde * 0.85) {
    checks.push({ key: "sde", label: "Cash flow (SDE)", status: "warn", detail: `${fmtMoney(facts.sde)} is slightly below your ${fmtMoney(buyBox.minSde)} minimum.`, weight: 15 });
  } else {
    checks.push({ key: "sde", label: "Cash flow (SDE)", status: "fail", detail: `${fmtMoney(facts.sde)} is below your ${fmtMoney(buyBox.minSde)} minimum.`, weight: 15 });
  }

  // 4. Industry
  const label = benchmarkFor(facts.industry).label;
  if (buyBox.excludedIndustries.includes(facts.industry)) {
    checks.push({ key: "industry", label: "Industry", status: "fail", detail: `${label} is on your exclude list.`, weight: 15 });
    dealBreaker = dealBreaker ?? `${label} is an industry you excluded.`;
  } else if (buyBox.industries.length === 0) {
    checks.push({ key: "industry", label: "Industry", status: "pass", detail: `${label} — you're open to any industry.`, weight: 15 });
  } else if (buyBox.industries.includes(facts.industry)) {
    checks.push({ key: "industry", label: "Industry", status: "pass", detail: `${label} is one of your target industries.`, weight: 15 });
  } else {
    checks.push({ key: "industry", label: "Industry", status: "warn", detail: `${label} isn't one of your target industries.`, weight: 15 });
  }

  // 5. Location
  const remoteOk = facts.industry === "ecommerce" || facts.industry === "saas_digital";
  if (buyBox.states.length === 0) {
    checks.push({ key: "location", label: "Location", status: "pass", detail: "You're open to anywhere in the US.", weight: 10 });
  } else if (remoteOk) {
    checks.push({ key: "location", label: "Location", status: "pass", detail: "Online business — can be run from anywhere.", weight: 10 });
  } else if (!facts.state) {
    checks.push({ key: "location", label: "Location", status: "unknown", detail: "Location not stated in the listing.", weight: 10 });
  } else if (buyBox.states.includes(facts.state)) {
    checks.push({ key: "location", label: "Location", status: "pass", detail: `${facts.city ? facts.city + ", " : ""}${facts.state} is in your target area.`, weight: 10 });
  } else {
    checks.push({ key: "location", label: "Location", status: "fail", detail: `${facts.state} is outside your target states (${buyBox.states.join(", ")}).`, weight: 10 });
  }

  // 6. Owner role
  const inv = facts.ownerInvolvement;
  if (inv === "unknown") {
    checks.push({ key: "role", label: "Owner role", status: "unknown", detail: "The listing doesn't say how involved the owner is.", weight: 10 });
  } else if (buyBox.ownerRole === "owner_operator") {
    checks.push({ key: "role", label: "Owner role", status: "pass", detail: "You plan to run it yourself.", weight: 10 });
  } else if (buyBox.ownerRole === "absentee") {
    const st = inv === "absentee" ? "pass" : inv === "part_time" ? "warn" : "fail";
    checks.push({ key: "role", label: "Owner role", status: st, detail: inv === "absentee" ? "Already runs without the owner." : inv === "part_time" ? "Owner is part-time — you'd need to replace those hours with a manager." : "Owner works full-time in it — hard to run absentee without hiring a GM.", weight: 10 });
  } else {
    const st = inv === "full_time" ? "warn" : "pass";
    checks.push({ key: "role", label: "Owner role", status: st, detail: inv === "full_time" ? "Owner is full-time; semi-absentee needs a manager in place." : "Compatible with a semi-absentee owner.", weight: 10 });
  }

  // 7. Financeability
  const target = comfortDscr(buyBox);
  if (buyBox.sbaEligible === false) {
    checks.push({ key: "dscr", label: "SBA financeable", status: "fail", detail: "You're not SBA-eligible (100% U.S.-citizen ownership required since March 2026). The model assumes SBA terms for comparison only — plan on conventional bank debt, more seller financing or a U.S.-citizen co-owner structure reviewed by counsel.", weight: 20 });
  } else if (fin.dscr == null) {
    checks.push({ key: "dscr", label: "SBA financeable", status: "unknown", detail: "Can't compute debt coverage without price and cash flow.", weight: 20 });
  } else if (fin.dscr >= target) {
    checks.push({ key: "dscr", label: "SBA financeable", status: "pass", detail: `DSCR ${fmtX(fin.dscr)} — above your ${fmtX(target)} comfort level.`, weight: 20 });
  } else if (fin.dscr >= SBA_RULES.dscrFloor) {
    checks.push({ key: "dscr", label: "SBA financeable", status: "warn", detail: `DSCR ${fmtX(fin.dscr)} — meets the SBA's ${fmtX(SBA_RULES.dscrFloor)} minimum, but it's below your ${fmtX(target)} comfort level.`, weight: 20 });
  } else if (fin.dscr >= SBA_RULES.dscrCantPay) {
    checks.push({ key: "dscr", label: "SBA financeable", status: "fail", detail: `DSCR ${fmtX(fin.dscr)} — under the SBA's ${fmtX(SBA_RULES.dscrFloor)} minimum for acquisitions (SOP 50 10 8.1). Works only at a lower price or with more seller financing on standby.`, weight: 20 });
  } else {
    checks.push({ key: "dscr", label: "SBA financeable", status: "fail", detail: `DSCR ${fmtX(fin.dscr)} — cash flow doesn't cover the debt after your salary.`, weight: 20 });
    dealBreaker = dealBreaker ?? "Cash flow doesn't cover debt payments after your salary at this price.";
  }
  if (!fin.withinSbaCap) dealBreaker = dealBreaker ?? "The SBA 7(a) loan would exceed the $5M program cap.";

  const total = checks.reduce((a, c) => a + c.weight, 0);
  const got = checks.reduce(
    (a, c) => a + c.weight * (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : c.status === "unknown" ? 0.4 : 0),
    0,
  );
  return { score: Math.round((got / total) * 100), checks, dealBreaker };
}

export function ruleFlags(
  facts: DealFacts,
  s: Structure,
  fin: FinancingResult,
  val: ValuationResult,
  buyBox: BuyBox,
): Flag[] {
  const f: Flag[] = [];
  const add = (severity: Flag["severity"], title: string, detail: string) =>
    f.push({ severity, title, detail, source: "rules" });

  if (!s.purchasePrice) add("critical", "No asking price", "The listing has no price, so the deal can't be underwritten yet. Ask the broker.");
  if (facts.sde == null) add("critical", "No cash flow figure", "Without SDE / cash flow you can't check value or financing. Ask for 3 years of P&Ls and tax returns.");
  if (facts.revenue == null) add("medium", "Revenue not disclosed", "Ask for revenue by year to see the trend and the margin.");

  if (fin.dscr != null) {
    if (fin.dscr < SBA_RULES.dscrCantPay)
      add("critical", "Debt not covered", `After paying yourself ${fmtMoney(s.ownerSalary)}, cash flow covers debt only ${fmtX(fin.dscr)}. The price, the structure or the salary has to change.`);
    else if (fin.dscr < SBA_RULES.dscrFloor)
      add("high", "Below SBA minimum coverage", `DSCR ${fmtX(fin.dscr)} is under the ${fmtX(SBA_RULES.dscrFloor)} the SBA requires for acquisitions since Oct 1, 2026 (SOP 50 10 8.1), measured on last year's actual cash flow, not projections. Negotiate the price down or put more of the seller note on full standby.`);
  }
  if (s.purchasePrice && s.purchasePrice >= SBA_RULES.qoeRequiredFromPrice && buyBox.sbaEligible !== false)
    add("medium", "Quality of Earnings required", `At ${fmtMoney(s.purchasePrice)}, SBA lenders must order a Quality of Earnings report (SOP 50 10 8.1, deals of ${fmtMoney(SBA_RULES.qoeRequiredFromPrice)}+), and its earnings — not the listing's SDE — set your debt coverage. Budget for it and expect add-backs to be cut.`);
  if (buyBox.sbaEligible === false)
    add("high", "Not SBA-eligible", `Your buy box is set to non-SBA-eligible ownership. ${SBA_RULES.citizenshipRule} Expect conventional terms: typically 20–30% down, shorter amortization and higher payments — this deal needs re-underwriting on that basis. (If all owners are U.S. citizens or nationals, update this in My buy box.)`);
  if (!fin.withinSbaCap) add("critical", "Above SBA loan cap", "The SBA 7(a) portion exceeds $5M. You'd need conventional debt, a lot more equity, or — if real estate or equipment is included — a 504 loan alongside (up to $10M combined since July 2026).");

  if (val.position === "above" && val.sdeMultiple != null)
    add("high", "Priced above market", `${fmtX(val.sdeMultiple)} SDE vs a typical ${fmtX(val.benchmark.low)}–${fmtX(val.benchmark.high)} for ${val.industryLabel}. Fair range on stated SDE: ${fmtMoney(val.fairPriceLow)}–${fmtMoney(val.fairPriceHigh)}.`);
  else if (val.sdeMultiple != null && val.sdeMultiple > val.benchmark.median * 1.1)
    add("medium", "Upper end of the price range", `${fmtX(val.sdeMultiple)} SDE is above the ~${fmtX(val.benchmark.median)} median for ${val.industryLabel}.`);
  else if (val.position === "below" && (fin.dscr == null || fin.dscr >= SBA_RULES.dscrCantPay))
    add("medium", "Unusually cheap", `${val.sdeMultiple != null ? fmtX(val.sdeMultiple) : ""} SDE is below the usual range. Cheap deals often hide declining revenue, a lease problem or inflated add-backs.`);

  if (val.sdeMargin != null && val.sdeMargin > val.typicalMargin.high + 10)
    add("medium", "Margin looks too good", `SDE is ${Math.round(val.sdeMargin)}% of revenue vs a typical ${val.typicalMargin.low}–${val.typicalMargin.high}%. Check the add-backs line by line.`);

  if (facts.customerConcentrationPct != null && facts.customerConcentrationPct >= 40)
    add("high", "Customer concentration", `${facts.customerConcentrationPct}% of revenue comes from the largest customer(s). Losing one would break the debt coverage — lenders will ask about it.`);
  else if (facts.customerConcentrationPct != null && facts.customerConcentrationPct >= 20)
    add("medium", "Customer concentration", `${facts.customerConcentrationPct}% of revenue from the largest customer(s). Check contract terms and change-of-control clauses.`);
  if (facts.revenueTrend === "declining") add("high", "Revenue declining", "Buyers pay for future cash flow. Get monthly revenue for 36 months and find out why.");

  // Professional practices: many states only let licensed professionals own them (corporate-practice rules).
  const practice = `${facts.title} ${facts.summary}`.match(/\b(dental (?:practice|office|clinic)|dentist(?:ry)? practice|veterinary (?:clinic|hospital|practice)|vet clinic|animal hospital|medical practice|physician practice|optometry practice|chiropractic (?:practice|clinic)|law firm|cpa firm)\b/i);
  if (practice)
    add("high", "Licensed-owner rules", `This looks like a ${practice[1].toLowerCase()}: in many states only a licensed professional may own or control it, or a management-company structure is needed. Check your state's rules and plan for a licensed partner before spending on diligence.`);

  if (facts.yearEstablished) {
    const age = new Date().getFullYear() - facts.yearEstablished;
    if (age < 3) add("high", "Young business", `Only ~${age} years old. SBA lenders and buyers want 3+ years of tax returns.`);
    else if (age < 5) add("medium", "Limited history", `~${age} years of history — barely enough tax returns for an SBA lender. Make sure the trend holds across all years.`);
  }

  if (facts.ownerInvolvement === "full_time" && ["accounting", "insurance_agency", "b2b_services", "healthcare", "saas_digital"].includes(facts.industry))
    add("medium", "Key-person / relationship risk", "Clients may be loyal to the owner personally. Ask which relationships the owner holds, plan a long transition, and consider an earn-in via a seller note (earnouts aren't allowed with SBA).");
  if (buyBox.ownerRole !== "owner_operator" && facts.ownerInvolvement === "full_time")
    add("medium", "Owner-dependent", "The seller works full-time in the business. Budget for a manager's salary and a long transition.");

  if (facts.sellerFinancingOffered === false)
    add("low", "No seller financing", "The seller isn't offering a note. Seller notes keep the seller invested in a smooth handover — ask anyway.");

  const online = facts.industry === "ecommerce" || facts.industry === "saas_digital";
  if (online && facts.recurringRevenue !== true)
    add("medium", "Platform-dependent revenue", "Online revenue can shift with platform algorithms, ad costs and competitors. SBA lenders are stricter on e-commerce; check channel and SKU concentration.");
  if (facts.realEstateIncluded !== true && !facts.leaseInfo && !facts.homeBased && !online)
    add("medium", "Lease terms unknown", "Lenders want the lease term to match the 10-year loan. Ask for the lease, remaining term and renewal options.");

  if (facts.homeBased) add("low", "Home-based", "Check what actually transfers: customers, phone numbers, licences, vendor accounts.");
  if (facts.franchise) add("low", "Franchise resale", "Needs franchisor approval; expect transfer fees and possible required remodels.");

  if (["retail", "distribution", "manufacturing", "restaurant"].includes(facts.industry) && facts.inventoryIncluded == null)
    add("low", "Inventory unclear", "Confirm whether inventory is included in the price or paid on top at closing.");

  if (s.purchasePrice && s.purchasePrice > buyBox.maxPrice * 1.15)
    add("medium", "Above your budget", `Asking ${fmtMoney(s.purchasePrice)} vs your max of ${fmtMoney(buyBox.maxPrice)}.`);

  return f;
}

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

const BLOCKING_FLAGS = new Set(["Customer concentration", "Revenue declining", "Not SBA-eligible", "Below SBA minimum coverage", "Young business"]);

const RISK_POINTS = { critical: 100, high: 3, medium: 1, low: 0.25 } as const;

/** How much flagged risk a buyer tolerates before "pursue" becomes "dig deeper". */
export function riskBudget(buyBox: BuyBox): number {
  const base = buyBox.riskAppetite === 1 ? 2 : buyBox.riskAppetite === 2 ? 3 : 4.5;
  return buyBox.experience === "first_time" ? base : base + 0.5;
}

export function decideVerdict(fit: FitResult, fin: FinancingResult, flags: Flag[], buyBox: BuyBox): { verdict: Verdict; reasons: string[] } {
  const reasons: string[] = [];
  const critical = flags.filter((f) => f.severity === "critical");
  const high = flags.filter((f) => f.severity === "high");
  const medium = flags.filter((f) => f.severity === "medium");
  const risk = flags.reduce((a, f) => a + RISK_POINTS[f.severity], 0);

  if (fit.dealBreaker) reasons.push(fit.dealBreaker);
  critical.forEach((c) => reasons.push(c.title));
  if (fit.dealBreaker || critical.length > 0) return { verdict: "pass", reasons };
  const missed = fit.checks.filter((c) => c.status === "fail");
  if (missed.length >= 3) {
    reasons.push(`Outside your buy box on ${missed.length} criteria (${missed.map((m) => m.label.toLowerCase()).join(", ")})`);
    return { verdict: "pass", reasons };
  }

  const financeable = (fin.dscr ?? 0) >= SBA_RULES.dscrLenderTarget;
  const misses = fit.checks.filter((c) => c.status === "fail");
  // Some risks can't be negotiated away on price — they block "pursue" until answered.
  const blocking = high.filter((h) => BLOCKING_FLAGS.has(h.title));
  if (fit.score >= 70 && financeable && misses.length === 0 && blocking.length === 0 && risk <= riskBudget(buyBox)) {
    reasons.push(`Fits your buy box (${fit.score}/100)`);
    reasons.push(`Financeable: DSCR ${fmtX(fin.dscr)}`);
    if (high.length) reasons.push(`Watch: ${high[0].title.toLowerCase()}`);
    else if (medium.length) reasons.push(`Watch: ${medium[0].title.toLowerCase()}`);
    return { verdict: "pursue", reasons };
  }
  if (misses.length) reasons.push(`Misses your buy box on ${misses.map((m) => m.label.toLowerCase()).join(", ")}`);
  else if (fit.score < 70) reasons.push(`Partial fit with your buy box (${fit.score}/100)`);
  if (!financeable) reasons.push("Financing is tight at the asking price");
  high.forEach((h) => reasons.push(h.title));
  if (financeable && fit.score >= 70 && !misses.length && high.length === 0) reasons.push(`${medium.length} open questions to clear first`);
  return { verdict: "dig_deeper", reasons };
}

/** Full deterministic analysis. `structure` overrides the defaults when given. */
export function analyzeDeal(facts: DealFacts, buyBox: BuyBox, structure?: Partial<Structure>): Analysis {
  const s: Structure = { ...defaultStructure(facts, buyBox), ...(structure ?? {}) };
  const financing = computeFinancing(s, facts.sde, facts.revenue);
  const valuation = valuate(facts, s);
  const fit = scoreFit(facts, s, financing, buyBox);
  const flags = ruleFlags(facts, s, financing, valuation, buyBox).sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  const { verdict, reasons } = decideVerdict(fit, financing, flags, buyBox);
  return { facts, structure: s, financing, valuation, fit, flags, verdict, verdictReasons: reasons };
}
