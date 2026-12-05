// Deal Scout engine: gather -> de-duplicate -> hard filters -> underwrite -> rank.
// Pure and deterministic; the same engine runs on the fictional pool and on
// listings you import.

import { analyzeDeal } from "../engine/analyze";
import { fmtMoney, fmtX } from "../format";
import type { BuyBox } from "../types";
import { financeability } from "./path";
import { SOURCE_BY_ID } from "./sources";
import { regionStates, RELOCATABLE } from "../config/regions";
import type { ScoutCriteria, ScoutExcluded, ScoutHit, ScoutListing, ScoutNearMiss, ScoutReason, ScoutRun } from "./types";

const near = (a: number | null, b: number | null, tol: number) => a != null && b != null && Math.abs(a - b) <= Math.max(a, b) * tol;

/** Same business on two sources: same industry and place, price within 3%, SDE within 5%. */
export function isSameBusiness(a: ScoutListing, b: ScoutListing): boolean {
  if (a.sourceId === b.sourceId || a.market !== b.market || a.market === "off") return false;
  if (a.facts.industry !== b.facts.industry || a.facts.state !== b.facts.state) return false;
  if (a.facts.city && b.facts.city && a.facts.city !== b.facts.city) return false;
  return near(a.facts.askingPrice, b.facts.askingPrice, 0.03) && near(a.facts.sde, b.facts.sde, 0.05);
}

/** Group listings of the same business; the most complete / newest copy leads. */
export function dedupe(listings: ScoutListing[]): { lead: ScoutListing; copies: ScoutListing[] }[] {
  const groups: { lead: ScoutListing; copies: ScoutListing[] }[] = [];
  for (const l of listings) {
    const g = groups.find((x) => isSameBusiness(x.lead, l) || x.copies.some((c) => isSameBusiness(c, l)));
    if (g) g.copies.push(l);
    else groups.push({ lead: l, copies: [] });
  }
  for (const g of groups) {
    const all = [g.lead, ...g.copies].sort((a, b) => Number(!!b.imported) - Number(!!a.imported) || a.daysAgo - b.daysAgo);
    g.lead = all[0];
    g.copies = all.slice(1);
  }
  return groups;
}

const yearsOld = (l: ScoutListing) => (l.facts.yearEstablished ? 2026 - l.facts.yearEstablished : null);

/** Hard filters. Returns the reasons a listing fails (empty = passes). Unknown values pass, except where the buyer requires them. */
export function hardFilter(l: ScoutListing, c: ScoutCriteria): string[] {
  const f = l.facts;
  const out: string[] = [];
  if (!c.markets.includes(l.market)) out.push(l.market === "off" ? "Off-market not included" : "Listed deals not included");
  if (c.industries.length && !c.industries.includes(f.industry)) out.push("Industry not in search");
  if (c.excludedIndustries.includes(f.industry)) out.push("Excluded industry");
  // A business that can move, or one placed only by region ("Midwest"), counts if it can be in the buyer's states.
  const movable = RELOCATABLE.test(`${f.summary} ${l.listingText}`);
  const region = f.state ? [] : regionStates(`${f.city ?? ""} ${f.summary} ${l.listingText}`);
  if (c.states.length) {
    if (movable) { /* passes */ }
    else if (!f.state) { if (!c.includeRemote && !region.some((s) => c.states.includes(s))) out.push("Location outside search"); }
    else if (!c.states.includes(f.state)) out.push("Location outside search");
  } else if (!f.state && !c.includeRemote && !movable && !region.length) out.push("Location outside search");
  if (c.cities.length && f.city && !c.cities.some((x) => x.toLowerCase() === f.city!.toLowerCase())) out.push("Location outside search");
  if (c.minPrice != null && f.askingPrice != null && f.askingPrice < c.minPrice) out.push("Price below range");
  if (c.maxPrice != null && f.askingPrice != null && f.askingPrice > c.maxPrice) out.push("Price above range");
  if (c.minSde != null && f.sde != null && f.sde < c.minSde) out.push("Cash flow (SDE) too low");
  if (c.minRevenue != null && f.revenue != null && f.revenue < c.minRevenue) out.push("Revenue outside range");
  if (c.maxRevenue != null && f.revenue != null && f.revenue > c.maxRevenue) out.push("Revenue outside range");
  if (c.minMarginPct != null && f.sde != null && f.revenue) { if ((f.sde / f.revenue) * 100 < c.minMarginPct) out.push("Margin too thin"); }
  if (c.maxMultiple != null && f.sde && f.askingPrice) { if (f.askingPrice / f.sde > c.maxMultiple) out.push("Multiple too high"); }
  const yrs = yearsOld(l);
  if (c.minYears != null && yrs != null && yrs < c.minYears) out.push("Too young");
  if (c.minEmployees != null && f.employees != null && f.employees < c.minEmployees) out.push("Team size outside range");
  if (c.maxEmployees != null && f.employees != null && f.employees > c.maxEmployees) out.push("Team size outside range");
  if (c.ownerInvolvement.length && l.market === "on" && !c.ownerInvolvement.includes(f.ownerInvolvement)) out.push("Owner role doesn't fit");
  if (c.sellerFinancing === "required" && l.market === "on" && f.sellerFinancingOffered !== true) out.push("No seller financing");
  if (c.realEstate === "required" && f.realEstateIncluded !== true) out.push("Real estate not included");
  if (c.realEstate === "excluded" && f.realEstateIncluded === true) out.push("Includes real estate");
  if (c.recurringOnly && f.recurringRevenue === false) out.push("No recurring revenue");
  if (c.maxConcentrationPct != null && f.customerConcentrationPct != null && f.customerConcentrationPct > c.maxConcentrationPct) out.push("Customer concentration too high");
  if (c.excludeDeclining && f.revenueTrend === "declining") out.push("Revenue declining");
  if (c.excludeFranchises && f.franchise) out.push("Franchise");
  if (c.maxAgeDays != null && l.market === "on" && l.daysAgo > c.maxAgeDays) out.push("Listed too long ago");
  const hay = `${f.title} ${f.summary} ${f.industryLabel} ${f.city ?? ""}`.toLowerCase();
  const words = (s: string) => s.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
  if (words(c.keywords).length && !words(c.keywords).some((w) => hay.includes(w))) out.push("Keywords not found");
  if (words(c.excludeKeywords).some((w) => hay.includes(w))) out.push("Contains excluded keyword");
  return out;
}

/** Industries where someone in the business must hold a licence; a buyer can keep a licensed employee, but must plan for it. */
export const LICENCE_GATED = new Set(["hvac_plumbing", "pest_control", "home_health", "childcare", "construction"]);
export const LICENCE_NOTE: Record<string, string> = {
  hvac_plumbing: "Licensed trade: a licensed contractor must hold the licence after the sale",
  pest_control: "A certified pest-control operator must hold the licence after the sale",
  home_health: "State licence needed; transfer can take months",
  childcare: "State childcare licence must transfer; check staff ratios",
  construction: "Contractor licence and bonding must transfer",
};

/** Ranking score (0-100) with the reasons behind it. Separate from buy-box fit: it also weighs financing headroom, price, freshness and exclusivity. */
export function scoreHit(l: ScoutListing, a: ReturnType<typeof analyzeDeal>, buyBox?: BuyBox): { score: number; reasons: ScoutReason[]; confidence: ScoutHit["confidence"] } {
  const reasons: ScoutReason[] = [];
  const f = l.facts;
  let s = a.fit.score * 0.5;
  const x1 = (n: number) => `${+n.toFixed(1)}x`;

  const d = a.financing.dscr;
  const sbaOk = !a.flags.some((fl) => fl.title === "Not SBA-eligible");
  if (!sbaOk) reasons.push({ tone: "minus", text: "Not SBA-eligible for this buyer: financing needs a conventional loan or more seller financing" });
  else if (d != null) {
    if (d >= 1.6) { s += 20; reasons.push({ tone: "plus", text: `Debt coverage ${fmtX(d)}: plenty of room above the SBA 1.25x minimum` }); }
    else if (d >= 1.35) { s += 14; reasons.push({ tone: "plus", text: `Debt coverage ${fmtX(d)} clears the SBA minimum` }); }
    else if (d >= 1.25) { s += 7; reasons.push({ tone: "minus", text: `Debt coverage ${fmtX(d)}: just above the SBA minimum` }); }
    else reasons.push({ tone: "minus", text: `Debt coverage ${fmtX(d)} is under the SBA 1.25x minimum at this price` });
  }
  const v = a.valuation;
  // Price vs industry means nothing for an estimate, and is weak where the benchmark lumps different businesses together.
  const broadBenchmark = ["b2b_services", "other"].includes(f.industry);
  if (l.estimated) {
    // no price signal
  } else if (v.position === "below") {
    s += broadBenchmark ? 4 : 10;
    if (!broadBenchmark) reasons.push({ tone: "plus", text: `Priced below the usual ${x1(v.benchmark.low)}–${x1(v.benchmark.high)} for ${v.industryLabel.split(" (")[0]}` });
  } else if (v.position === "within") s += 6;
  else if (v.position === "above") reasons.push({ tone: "minus", text: `Priced above the usual range (${fmtX(v.sdeMultiple)} vs ${x1(v.benchmark.low)}–${x1(v.benchmark.high)})` });

  if (l.market === "on") {
    const when = l.daysAgo === 0 ? "today" : `${l.daysAgo}d ago`;
    if (l.daysAgo <= 7) { s += 5; reasons.push({ tone: "plus", text: !l.imported ? `New: listed ${when}` : l.sourceId === "manual_import" ? `You added it ${when}` : `Added ${when} (${SOURCE_BY_ID[l.sourceId]?.name ?? "pasted in"})` }); }
    else if (l.daysAgo <= 30) s += 3;
    else if (l.daysAgo > 60) reasons.push({ tone: "minus", text: `On the market ${l.daysAgo} days: ask why it hasn't sold` });
  }
  if (f.sellerFinancingOffered) { s += 5; reasons.push({ tone: "plus", text: "Seller financing offered" }); }
  if (f.recurringRevenue) { s += 3; reasons.push({ tone: "plus", text: "Recurring revenue" }); }
  const ex = SOURCE_BY_ID[l.sourceId]?.exclusivity ?? 1;
  if (ex === 3) { s += 6; reasons.push({ tone: "plus", text: "Off-market: few or no competing buyers" }); }
  else if (ex === 2) s += 2;
  for (const sig of l.signals.slice(0, 2)) reasons.push({ tone: "plus", text: sig });
  // Off-market: the longer an owner has run it, the likelier a succession conversation.
  const age = yearsOld(l);
  if (l.market === "off" && age != null && age >= 20) s += Math.min(6, Math.floor((age - 15) / 5));

  const crit = a.flags.filter((x) => x.severity === "critical" || x.severity === "high");
  for (const fl of crit.slice(0, 2)) reasons.push({ tone: "minus", text: fl.title });
  if (a.fit.dealBreaker) reasons.push({ tone: "minus", text: a.fit.dealBreaker });

  const unknowns = [f.askingPrice, f.sde, f.revenue].filter((x) => x == null).length;
  let confidence: ScoutHit["confidence"] = unknowns === 0 ? "high" : unknowns === 1 ? "medium" : "low";
  if (l.estimated) {
    confidence = "low";
    s -= 8;
    reasons.push({ tone: "minus", text: "Numbers are estimates until the owner shares financials" });
  }
  // Cautious first-time buyers: push down businesses that are hard for a newcomer to own or run.
  if (buyBox && buyBox.experience === "first_time" && buyBox.riskAppetite <= 2) {
    if (a.flags.some((fl) => fl.title === "Licensed-owner rules")) { s -= 12; reasons.push({ tone: "minus", text: "Needs a licensed owner: hard for a first-time buyer" }); }
    else if (LICENCE_GATED.has(f.industry)) { s -= 4; reasons.push({ tone: "minus", text: LICENCE_NOTE[f.industry] }); }
    if (["retail", "restaurant"].includes(f.industry)) { s -= 6; reasons.push({ tone: "minus", text: "Retail and restaurants have thin margins and high failure rates for first-time owners" }); }
    if (f.revenueTrend === "declining") s -= 6;
  }
  if (a.verdict === "pass") s = Math.min(s, 40);
  return { score: Math.max(0, Math.min(100, Math.round(s))), reasons, confidence };
}

export interface RunInput {
  criteria: ScoutCriteria;
  buyBox: BuyBox;
  listings: ScoutListing[];
  /** Sources switched on. */
  enabledSources: string[];
  dismissed?: Set<string>;
  seenKeys?: Set<string>;
}

export function runScout({ criteria, buyBox, listings, enabledSources, dismissed, seenKeys }: RunInput): ScoutRun {
  const allowed = new Set(criteria.sourceIds.length ? criteria.sourceIds.filter((s) => enabledSources.includes(s)) : enabledSources);
  const scannedList = listings.filter((l) => allowed.has(l.sourceId));
  const bySource: Record<string, number> = {};
  for (const l of scannedList) bySource[l.sourceId] = (bySource[l.sourceId] ?? 0) + 1;

  const allGroups = dedupe(scannedList);
  const groups = allGroups.filter((g) => !dismissed?.has(g.lead.key));
  const excluded: ScoutExcluded[] = [];
  const reasonCount = new Map<string, number>();
  const hits: ScoutHit[] = [];
  let passedFilters = 0;

  for (const g of groups) {
    const l = g.lead;
    const reasons = hardFilter(l, criteria);
    let analysis: ReturnType<typeof analyzeDeal> | null = null;
    if (!reasons.length) {
      passedFilters++;
      analysis = analyzeDeal(l.facts, buyBox);
      if (criteria.minDscr != null && (analysis.financing.dscr ?? 0) < criteria.minDscr) reasons.push("Debt coverage below your minimum");
      if (!criteria.verdicts.includes(analysis.verdict)) reasons.push(analysis.verdict === "pass" ? "Underwriting says pass" : "Verdict not in search");
    }
    if (reasons.length) {
      excluded.push({ listing: l, reasons });
      reasonCount.set(reasons[0], (reasonCount.get(reasons[0]) ?? 0) + 1);
      continue;
    }
    const { score, reasons: why, confidence } = scoreHit(l, analysis!, buyBox);
    hits.push({
      listing: l, analysis: analysis!, score, reasons: why, confidence, financeability: financeability(analysis!, l.estimated),
      alsoOn: g.copies.map((c) => ({ sourceId: c.sourceId, sourceRef: c.sourceRef, askingPrice: c.facts.askingPrice, daysAgo: c.daysAgo })),
      isNew: seenKeys ? !seenKeys.has(l.key) : undefined,
    });
    if (g.copies.length) {
      const prices = [l, ...g.copies].map((x) => x.facts.askingPrice).filter((x): x is number => x != null);
      if (Math.max(...prices) - Math.min(...prices) > 0) hits[hits.length - 1].reasons.push({ tone: "minus", text: `Listed at different prices on different sites (${fmtMoney(Math.min(...prices), { compact: true })}–${fmtMoney(Math.max(...prices), { compact: true })})` });
    }
  }
  hits.sort((a, b) => b.score - a.score || a.listing.daysAgo - b.listing.daysAgo);

  // Near misses: failed exactly one check. Excluded industries and switched-off markets are deliberate, so skip them.
  const DELIBERATE = new Set(["Excluded industry", "Off-market not included", "Listed deals not included", "Contains excluded keyword", "Franchise"]);
  const single = excluded.filter((e) => e.reasons.length === 1 && !DELIBERATE.has(e.reasons[0]));
  const loosenCount = new Map<string, number>();
  for (const e of single) loosenCount.set(e.reasons[0], (loosenCount.get(e.reasons[0]) ?? 0) + 1);
  const nearMisses: ScoutNearMiss[] = single
    .map((e) => {
      const a = analyzeDeal(e.listing.facts, buyBox);
      const f = e.listing.facts;
      const r = e.reasons[0];
      const detail =
        r === "Underwriting says pass" ? a.verdictReasons[0] ?? "Doesn't work as listed"
        : r === "Location outside search" ? `In ${f.city ? `${f.city}, ` : ""}${f.state ?? "an unlisted state"}`
        : r === "Price above range" || r === "Price below range" ? `Asking ${fmtMoney(f.askingPrice, { compact: true })}`
        : r === "Industry not in search" ? f.industryLabel
        : r === "Cash flow (SDE) too low" ? `SDE ${fmtMoney(f.sde, { compact: true })}`
        : r;
      return { listing: e.listing, reason: r, detail, fit: a.fit.score, verdict: a.verdict };
    })
    .sort((a, b) => Number(b.verdict !== "pass") - Number(a.verdict !== "pass") || b.fit - a.fit)
    .slice(0, 6);

  return {
    funnel: {
      scanned: scannedList.length,
      bySource,
      duplicatesMerged: scannedList.length - allGroups.length,
      afterDedup: allGroups.length,
      dismissed: allGroups.length - groups.length,
      passedFilters,
      excludedByReason: [...reasonCount].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
      matched: hits.length,
      onMarket: hits.filter((h) => h.listing.market === "on").length,
      offMarket: hits.filter((h) => h.listing.market === "off").length,
    },
    hits,
    excluded,
    nearMisses,
    loosen: [...loosenCount].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count).slice(0, 4),
  };
}
