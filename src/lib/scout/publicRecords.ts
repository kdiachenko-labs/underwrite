// Real off-market businesses from public records. Pure TS: builds the query and
// turns records into Scout facts. The server module does the fetching.
//
// First connector: the Texas Comptroller's "Active Sales Tax Permit Holders"
// dataset on the Texas Open Data Portal (data.texas.gov). It is public, free and
// needs no key. Each row is one business location ("outlet") with its legal
// name, address, NAICS industry code and the date it first made sales.
// It has no revenue, profit or headcount, so Scout estimates those and says so.

import { benchmarkFor } from "../config/benchmarks";
import type { DealFacts } from "../types";
import { estimateFromHeadcount } from "./pool";

export const TX_PERMITS = {
  sourceId: "tx_permits",
  datasetName: "Texas Comptroller: Active Sales Tax Permit Holders",
  datasetPage: "https://data.texas.gov/dataset/Active-Sales-Tax-Permit-Holders/jrea-zgmq",
  api: "https://data.texas.gov/resource/jrea-zgmq.json",
};

/** NAICS code prefixes for each Underwrite industry. Longest prefix wins when mapping back. */
export const NAICS_BY_INDUSTRY: Record<string, string[]> = {
  hvac_plumbing: ["238220", "238210"],
  landscaping: ["561730"],
  cleaning: ["561720", "561740"],
  pool_service: ["561790"],
  pest_control: ["561710"],
  construction: ["2361", "2362", "238110", "238130", "238140", "238150", "238160", "238170", "238190", "238290", "238310", "238320", "238330", "238340", "238350", "238390", "238910", "238990"],
  auto_repair: ["811111", "811114", "811118", "811121", "811122", "811191", "811198"],
  car_wash: ["811192"],
  laundromat: ["812310", "812320"],
  salon_spa: ["812111", "812112", "812113", "812199"],
  fitness: ["713940"],
  childcare: ["624410", "611110", "611610", "611699"],
  restaurant: ["7225", "722410", "722320"],
  retail: ["44", "45"],
  saas_digital: ["5112", "513210", "518210", "541511", "541512"],
  b2b_services: ["541613", "541810", "541430", "561320", "561621", "541380", "541990"],
  insurance_agency: ["524210"],
  accounting: ["541211", "541214", "541219"],
  healthcare: ["6211", "6212", "6213", "541940"],
  home_health: ["621610", "624120"],
  manufacturing: ["31", "32", "33"],
  distribution: ["42"],
  transportation: ["484", "4885", "492"],
};

/** Industries searched when the buy box leaves industry open. Retail, restaurants and broad wholesale/manufacturing codes would bury everything else. */
export const DEFAULT_INDUSTRIES = Object.keys(NAICS_BY_INDUSTRY).filter((k) => !["retail", "restaurant", "manufacturing", "distribution"].includes(k));

export function industryForNaics(code: string | null | undefined): string | null {
  if (!code) return null;
  let best: { key: string; len: number } | null = null;
  for (const [key, prefixes] of Object.entries(NAICS_BY_INDUSTRY))
    for (const p of prefixes) if (code.startsWith(p) && (!best || p.length > best.len)) best = { key, len: p.length };
  return best?.key ?? null;
}

/** One row of the Texas dataset (only the fields Scout uses). */
export interface PermitRow {
  taxpayer_number?: string;
  taxpayer_name?: string;
  taxpayer_state?: string;
  taxpayer_organization_type?: string;
  outlet_number?: string;
  outlet_name?: string;
  outlet_address?: string;
  outlet_city?: string;
  outlet_state?: string;
  outlet_zip_code?: string;
  outlet_naics_code?: string;
  outlet_permit_issue_date?: string;
  outlet_first_sales_date?: string;
}

export interface RecordQuery {
  industries: string[];
  cities: string[];
  minYears: number;
  /** ISO date used as "today" (tests pass a fixed one). */
  today: string;
}

const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;
/** City names as the dataset stores them: upper case, letters, spaces, dots, hyphens and apostrophes only. */
export const cleanCity = (c: string) => c.toUpperCase().replace(/[^A-Z .'-]/g, "").replace(/\s+/g, " ").trim();

/** The dataset stores NAICS as a 6-digit number, so a prefix becomes a numeric range. */
export function naicsClause(prefix: string): string {
  if (!/^\d{2,6}$/.test(prefix)) throw new Error(`Bad NAICS prefix ${prefix}`);
  if (prefix.length === 6) return `outlet_naics_code=${prefix}`;
  const scale = 10 ** (6 - prefix.length);
  const lo = Number(prefix) * scale;
  return `outlet_naics_code between ${lo} and ${lo + scale - 1}`;
}

/**
 * SoQL filter for the Texas dataset. Corporations and LLCs only (organization
 * types starting with C): sole proprietors are filed under a person's name, and
 * Scout doesn't list individuals. Headquarters in Texas, to skip national chains.
 */
export function buildTxWhere(q: RecordQuery): string {
  const industries = q.industries.filter((k) => NAICS_BY_INDUSTRY[k]);
  const prefixes = [...new Set((industries.length ? industries : DEFAULT_INDUSTRIES).flatMap((k) => NAICS_BY_INDUSTRY[k]))];
  const parts = [
    "outlet_state='TX'",
    "taxpayer_state='TX'",
    "starts_with(taxpayer_organization_type, 'C')",
    `(${prefixes.map(naicsClause).join(" OR ")})`,
  ];
  const cities = q.cities.map(cleanCity).filter(Boolean);
  if (cities.length) parts.push(`outlet_city in (${cities.map(quote).join(", ")})`);
  if (q.minYears > 0) {
    const d = new Date(q.today);
    d.setUTCFullYear(d.getUTCFullYear() - q.minYears);
    parts.push(`outlet_first_sales_date <= ${quote(d.toISOString().slice(0, 10) + "T00:00:00")}`);
  }
  return parts.join(" AND ");
}

const SMALL_WORDS = new Set(["and", "of", "the", "a", "an", "in", "on", "at", "for", "by", "to"]);
const KEEP_UPPER = new Set(["LLC", "LLP", "LP", "PLLC", "PC", "USA", "US", "TX", "HVAC", "AC", "A/C", "II", "III", "IV", "DFW", "CPA", "MD", "DDS"]);

/** "S & B PEST CONTROL, INC." -> "S & B Pest Control, Inc." */
export function titleCase(s: string): string {
  return s
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w, i) => {
      const bare = w.replace(/[^A-Za-z/]/g, "");
      if (KEEP_UPPER.has(bare.toUpperCase())) return w.toUpperCase();
      if (bare.length <= 1) return w.toUpperCase();
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.replace(/[a-z]/, (c) => c.toUpperCase());
    })
    .join(" ");
}

export interface RecordTarget {
  /** Taxpayer number: one per company. */
  recordId: string;
  business: string;
  industry: string;
  naics: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  /** First sales date, YYYY-MM-DD. */
  since: string;
  years: number;
  /** Locations with this taxpayer number among the rows fetched. */
  outlets: number;
  url: string;
}

const letters = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** The location name, unless the state cut it short and the company's legal name is the full version. */
export function fullName(outlet?: string, taxpayer?: string): string {
  const o = (outlet ?? "").trim();
  const t = (taxpayer ?? "").trim();
  if (!o) return t;
  if (t.length > o.length && letters(t).startsWith(letters(o))) return t;
  return o;
}

const yearsBetween =(from: string, today: string) => Math.floor((Date.parse(today) - Date.parse(from)) / (365.25 * 86_400_000));

/**
 * One target per company: rows sharing a taxpayer number are grouped, the
 * oldest location leads. Companies with many locations are dropped (chains,
 * not owner-run businesses). Oldest first: a long-running business is the
 * strongest public sign that an owner may be near retirement.
 */
export function groupPermitRows(rows: PermitRow[], today: string, maxOutlets = 5): RecordTarget[] {
  const byTaxpayer = new Map<string, PermitRow[]>();
  for (const r of rows) {
    if (!r.taxpayer_number || !r.outlet_first_sales_date) continue;
    const list = byTaxpayer.get(r.taxpayer_number) ?? [];
    list.push(r);
    byTaxpayer.set(r.taxpayer_number, list);
  }
  const out: RecordTarget[] = [];
  for (const [id, list] of byTaxpayer) {
    if (list.length > maxOutlets) continue;
    const lead = [...list].sort((a, b) => (a.outlet_first_sales_date ?? "").localeCompare(b.outlet_first_sales_date ?? ""))[0];
    const industry = industryForNaics(lead.outlet_naics_code);
    if (!industry) continue;
    const since = lead.outlet_first_sales_date!.slice(0, 10);
    const name = fullName(lead.outlet_name, lead.taxpayer_name);
    if (!name) continue;
    out.push({
      recordId: id,
      business: titleCase(name),
      industry,
      naics: lead.outlet_naics_code!,
      address: titleCase(lead.outlet_address ?? ""),
      city: titleCase(lead.outlet_city ?? ""),
      state: "TX",
      zip: (lead.outlet_zip_code ?? "").slice(0, 5),
      since,
      years: yearsBetween(since, today),
      outlets: list.length,
      url: `${TX_PERMITS.api}?taxpayer_number=${encodeURIComponent(id)}`,
    });
  }
  return out.sort((a, b) => a.since.localeCompare(b.since));
}

/** Assumed headcount per location when there's no buy box to size against. */
export const ASSUMED_EMPLOYEES_PER_LOCATION = 8;

/** The buyer's target: what a business they'd want would earn and cost. */
export interface TargetSize {
  minPrice: number;
  /** The lower of the buyer's max price and what they can afford. */
  maxPrice: number;
  minSde: number;
}

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/**
 * Public records hold no revenue or headcount, so Scout can't know a company's
 * size. Rather than invent one (and then filter on it), it shows the company at
 * the buyer's target size: mid-range price at the industry's median multiple,
 * never below the buyer's minimum cash flow. The numbers answer "how would a
 * deal for a business like this finance?", and are labelled that way.
 */
export function sizeAtTarget(industry: string, t: TargetSize): { revenue: number; sde: number; value: number } {
  const b = benchmarkFor(industry);
  const hi = Math.max(t.minPrice, t.maxPrice);
  const midPrice = (t.minPrice + hi) / 2;
  const sde = roundTo(Math.max(t.minSde, midPrice / b.sdeMultiple.median), 10_000);
  const margin = (b.sdeMargin.low + b.sdeMargin.high) / 200;
  return { sde, revenue: roundTo(sde / margin, 50_000), value: roundTo(sde * b.sdeMultiple.median, 50_000) };
}

export function recordFacts(t: RecordTarget, target?: TargetSize): { facts: DealFacts; signals: string[]; text: string } {
  const b = benchmarkFor(t.industry);
  const kind = b.label.split(" (")[0].split(" / ")[0].toLowerCase();
  const assumed = Math.min(30, ASSUMED_EMPLOYEES_PER_LOCATION * t.outlets);
  const est = target ? sizeAtTarget(t.industry, target) : estimateFromHeadcount(t.industry, assumed);
  const year = Number(t.since.slice(0, 4));
  const where = [t.address, t.city, `${t.state} ${t.zip}`.trim()].filter(Boolean).join(", ");
  const signals = [
    `Real business: selling in Texas since ${year} (${t.years} years)${t.years >= 20 ? ", so the owner may be thinking about succession" : ""}`,
    t.outlets > 1 ? `${t.outlets} locations on the state record` : null,
  ].filter((x): x is string => !!x);
  const sizeNote = target
    ? `Size unknown: the record has no revenue or headcount. Underwrite shows it at your target size (about $${Math.round(est.sde / 1000)}k cash flow) so you can see how a deal would finance. Find out the real size before you write.`
    : `The record has no revenue or headcount: value, revenue and SDE are estimates for a ${assumed}-person ${kind} business at industry margins.`;
  const facts: DealFacts = {
    title: `${t.business}${t.city ? ` — ${t.city}` : ""}`,
    industry: t.industry, industryLabel: b.label, city: t.city || null, state: t.state,
    askingPrice: est.value, revenue: est.revenue, sde: est.sde, ebitda: null,
    yearEstablished: year, employees: null, realEstateIncluded: null, inventoryIncluded: null, inventoryValue: null, ffeValue: null,
    sellerFinancingOffered: null, sellerFinancingNotes: null, reasonForSelling: null, ownerInvolvement: "full_time", revenueTrend: "unknown",
    recurringRevenue: null, customerConcentrationPct: null, homeBased: false, franchise: false, leaseInfo: null,
    summary: `A real Texas business found in public records (${TX_PERMITS.datasetName}). It is not for sale. Business address: ${where}. NAICS ${t.naics}. ${sizeNote}`,
    sourceUrl: t.url, listedBy: "Texas public record (off-market)",
  };
  const text = `${TX_PERMITS.datasetName}, taxpayer ${t.recordId}: ${t.business}, ${where}. NAICS ${t.naics}. First sales ${t.since}. ${t.outlets} location(s).`;
  return { facts, signals, text };
}
