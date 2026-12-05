// Scout search parameters: defaults, buy-box prefill, plain-English summary,
// and a rules-based parser for typed searches ("HVAC in Texas under $2M with
// seller financing"). Pure TS, safe on server and client.

import { BENCHMARKS, US_STATES, benchmarkFor } from "../config/benchmarks";
import { INDUSTRY_WORDS } from "../config/industryWords";
import { fmtMoney } from "../format";
import type { BuyBox, OwnerInvolvement, Verdict } from "../types";
import type { ScoutCriteria } from "./types";

export const EMPTY_CRITERIA: ScoutCriteria = {
  keywords: "", excludeKeywords: "", industries: [], excludedIndustries: [], states: [], cities: [], includeRemote: true,
  minPrice: null, maxPrice: null, minSde: null, minRevenue: null, maxRevenue: null, minMarginPct: null, maxMultiple: null,
  minYears: null, minEmployees: null, maxEmployees: null, ownerInvolvement: [], sellerFinancing: "any", realEstate: "any",
  recurringOnly: false, maxConcentrationPct: null, excludeDeclining: false, excludeFranchises: false, minDscr: null,
  verdicts: ["pursue", "dig_deeper"], maxAgeDays: null, markets: ["on", "off"], sourceIds: [],
};

/** Start a search from the buyer's buy box. */
export function criteriaFromBuyBox(bb: BuyBox): ScoutCriteria {
  const inv: OwnerInvolvement[] =
    bb.ownerRole === "absentee" ? ["absentee", "part_time"] : bb.ownerRole === "semi_absentee" ? ["absentee", "part_time", "unknown"] : [];
  return {
    ...EMPTY_CRITERIA,
    industries: [...bb.industries],
    excludedIndustries: [...bb.excludedIndustries],
    states: [...bb.states],
    includeRemote: bb.states.length === 0,
    minPrice: bb.minPrice || null,
    maxPrice: bb.maxPrice || null,
    minSde: bb.minSde || null,
    ownerInvolvement: inv,
    minYears: bb.experience === "first_time" ? 5 : 3,
    maxConcentrationPct: bb.riskAppetite === 1 ? 25 : bb.riskAppetite === 2 ? 35 : null,
  };
}

/** Merge a parsed query over a base: parsed fields win, untouched fields stay. */
export function mergeCriteria(base: ScoutCriteria, patch: Partial<ScoutCriteria>): ScoutCriteria {
  return { ...base, ...patch };
}

/** Short chips describing a search, for cards and headers. */
export function describeCriteria(c: ScoutCriteria): string[] {
  const out: string[] = [];
  const ind = (keys: string[]) => keys.map((k) => benchmarkFor(k).label.split(" (")[0].split(" / ")[0]).join(", ");
  if (c.industries.length) out.push(ind(c.industries));
  else out.push("Any industry");
  if (c.excludedIndustries.length) out.push(`not ${ind(c.excludedIndustries)}`);
  out.push(c.states.length ? c.states.join(", ") + (c.cities.length ? ` (${c.cities.join(", ")})` : "") : "Anywhere in US");
  if (c.minPrice || c.maxPrice)
    out.push(c.minPrice && c.maxPrice ? `${fmtMoney(c.minPrice, { compact: true })}–${fmtMoney(c.maxPrice, { compact: true })}` : c.maxPrice ? `under ${fmtMoney(c.maxPrice, { compact: true })}` : `over ${fmtMoney(c.minPrice, { compact: true })}`);
  if (c.minSde) out.push(`SDE ${fmtMoney(c.minSde, { compact: true })}+`);
  if (c.minRevenue || c.maxRevenue) out.push(`revenue ${c.minRevenue ? fmtMoney(c.minRevenue, { compact: true }) : "0"}–${c.maxRevenue ? fmtMoney(c.maxRevenue, { compact: true }) : "any"}`);
  if (c.minMarginPct) out.push(`margin ${c.minMarginPct}%+`);
  if (c.maxMultiple) out.push(`≤ ${c.maxMultiple}x SDE`);
  if (c.minYears) out.push(`${c.minYears}+ yrs old`);
  if (c.ownerInvolvement.length) out.push(c.ownerInvolvement.includes("full_time") ? "any owner role" : "owner not full-time");
  if (c.sellerFinancing === "required") out.push("seller financing");
  if (c.realEstate === "required") out.push("with real estate");
  if (c.realEstate === "excluded") out.push("no real estate");
  if (c.recurringOnly) out.push("recurring revenue");
  if (c.maxConcentrationPct) out.push(`top customer ≤ ${c.maxConcentrationPct}%`);
  if (c.excludeDeclining) out.push("not declining");
  if (c.excludeFranchises) out.push("no franchises");
  if (c.minDscr) out.push(`DSCR ${c.minDscr}x+`);
  if (c.maxAgeDays) out.push(`last ${c.maxAgeDays} days`);
  if (c.markets.length === 1) out.push(c.markets[0] === "on" ? "listed only" : "off-market only");
  if (c.keywords.trim()) out.push(`“${c.keywords.trim()}”`);
  return out;
}

// ---------- typed-search parser ----------

const MONEY = String.raw`\$?\s?(\d+(?:[.,]\d+)?)\s*(k|m|mm|million|thousand)?`;
/** Stops the regex engine backtracking into the middle of a number ("$300k" read as "$30"). */
const END = String.raw`(?!\d|[.,]\d|\s?(?:k|m|mm|million|thousand)\b)`;
function money(n: string, unit?: string): number {
  const v = parseFloat(n.replace(/,/g, ""));
  const u = (unit ?? "").toLowerCase();
  if (u === "k" || u === "thousand") return Math.round(v * 1_000);
  if (u === "m" || u === "mm" || u === "million") return Math.round(v * 1_000_000);
  return v < 100 ? Math.round(v * 1_000_000) : Math.round(v); // "$2" in a price context means $2M
}

const STATE_ALIASES: [RegExp, string[]][] = [
  [/\bsoutheast\b/i, ["FL", "GA", "NC", "SC", "TN", "AL"]],
  [/\bsun ?belt\b/i, ["TX", "FL", "GA", "AZ", "NC", "SC", "TN"]],
  [/\b(dfw|dallas|fort worth|houston|austin|san antonio)\b/i, ["TX"]],
  [/\b(atlanta|savannah)\b/i, ["GA"]],
  [/\b(tampa|orlando|miami|jacksonville|sarasota)\b/i, ["FL"]],
  [/\b(phoenix|tucson|scottsdale)\b/i, ["AZ"]],
  [/\b(charlotte|raleigh)\b/i, ["NC"]],
  [/\b(nashville|knoxville)\b/i, ["TN"]],
];

/** Parse a typed search into criteria fields. Only fields it recognises are returned. */
export function parseQuery(q: string): { patch: Partial<ScoutCriteria>; understood: string[] } {
  const t = ` ${q.replace(/\s+/g, " ")} `;
  const patch: Partial<ScoutCriteria> = {};
  const understood: string[] = [];

  // Industries (include / exclude)
  // Multi-word trades first, and each match is blanked out so "machine shop" isn't also "retail (shop)".
  const inc = new Set<string>();
  const exc = new Set<string>();
  const FIRST = new Set(["pool_service", "car_wash", "home_health", "insurance_agency", "manufacturing", "b2b_services", "auto_repair"]);
  const ordered = [...INDUSTRY_WORDS].sort((a, b) => Number(FIRST.has(b[0])) - Number(FIRST.has(a[0])));
  let rest = t;
  for (const [key, re] of ordered) {
    const neg = new RegExp(`\\b(?:no|not|except|excluding|without)\\s+(?:any\\s+)?(?:[a-z]+\\s+){0,2}?(?:${re.source})[a-z]*`, "i");
    const nm = rest.match(neg);
    if (nm) {
      exc.add(key);
      rest = rest.replace(nm[0], " ");
      continue;
    }
    const pm = rest.match(new RegExp(`(?:${re.source})[a-z]*`, "i"));
    if (pm) {
      inc.add(key);
      rest = rest.replace(pm[0], " ");
    }
  }
  if (/\bhome services?\b/i.test(t)) ["hvac_plumbing", "pest_control", "landscaping", "pool_service", "cleaning"].forEach((k) => inc.add(k));
  if (/\btrades?\b/i.test(t)) ["hvac_plumbing", "construction"].forEach((k) => inc.add(k));
  if (/\bb2b\b/i.test(t)) inc.add("b2b_services");
  if (inc.size) { patch.industries = [...inc]; understood.push(`industries: ${[...inc].map((k) => benchmarkFor(k).label).join(", ")}`); }
  if (exc.size) { patch.excludedIndustries = [...exc]; understood.push(`excluding ${[...exc].map((k) => benchmarkFor(k).label).join(", ")}`); }

  // States
  const states = new Set<string>();
  // Full names match in any case; 2-letter codes only in capitals. Codes that are also
  // English words (IN, OR, ME, HI) need a neighbouring comma or slash ("TX, OK, IN").
  const WORDY = new Set(["IN", "OR", "ME", "HI"]);
  for (const [code, name] of US_STATES) {
    if (new RegExp(`\\b${name}\\b`, "i").test(t)) states.add(code);
    else if (WORDY.has(code) ? new RegExp(`[,/]\\s*${code}\\b|\\b${code}\\s*[,/]`).test(t) : new RegExp(`\\b${code}\\b`).test(t)) states.add(code);
  }
  for (const [re, codes] of STATE_ALIASES) if (re.test(t)) codes.forEach((c) => states.add(c));
  if (states.size) { patch.states = [...states]; patch.includeRemote = false; understood.push(`states: ${[...states].join(", ")}`); }
  if (/\b(remote|online|anywhere)\b/i.test(t)) { patch.includeRemote = true; if (!states.size) patch.states = []; }

  // Price
  let m = t.match(new RegExp(`${MONEY}\\s*(?:-|–|to)\\s*${MONEY}${END}(?!\\s*(?:of\\s+)?(?:sde|cash flow|ebitda|revenue|sales))`, "i"));
  if (m && !/(sde|cash flow|ebitda|revenue)\s*$/i.test(t.slice(0, m.index))) {
    const unit = m[4] ?? m[2];
    patch.minPrice = money(m[1], m[2] ?? unit);
    patch.maxPrice = money(m[3], m[4] ?? unit);
    understood.push(`price ${fmtMoney(patch.minPrice, { compact: true })}–${fmtMoney(patch.maxPrice, { compact: true })}`);
  } else {
    m = t.match(new RegExp(`(?:under|below|less than|up to|max(?:imum)?|<)\\s*${MONEY}${END}(?!\\s*(?:of\\s+)?(?:sde|cash flow|ebitda|revenue|sales|employees))`, "i"));
    if (m) { patch.maxPrice = money(m[1], m[2]); understood.push(`price under ${fmtMoney(patch.maxPrice, { compact: true })}`); }
    m = t.match(new RegExp(`(?:over|above|more than|at least|min(?:imum)?|>)\\s*${MONEY}${END}(?!\\s*(?:of\\s+)?(?:sde|cash flow|ebitda|revenue|sales|employees))`, "i"));
    if (m) { patch.minPrice = money(m[1], m[2]); understood.push(`price over ${fmtMoney(patch.minPrice, { compact: true })}`); }
  }
  // SDE / cash flow
  m = t.match(new RegExp(`${MONEY}\\+?\\s*(?:of\\s+|in\\s+)?(?:sde|cash flow|ebitda|earnings|profit)`, "i")) ??
    t.match(new RegExp(`(?:sde|cash flow|ebitda|earnings|profit)\\s*(?:of\\s+|over\\s+|above\\s+|at least\\s+|>\\s*)?${MONEY}`, "i"));
  if (m) { patch.minSde = money(m[1], m[2] ?? "k"); understood.push(`SDE ${fmtMoney(patch.minSde, { compact: true })}+`); }
  // Revenue
  m = t.match(new RegExp(`(?:revenue|sales)\\s*(?:over|above|of|at least|>)?\\s*${MONEY}`, "i")) ?? t.match(new RegExp(`${MONEY}\\+?\\s*(?:in\\s+)?(?:revenue|sales)`, "i"));
  if (m) { patch.minRevenue = money(m[1], m[2] ?? "m"); understood.push(`revenue ${fmtMoney(patch.minRevenue, { compact: true })}+`); }

  // Terms & qualities
  if (/seller (financ|note|carry)|owner financ/i.test(t)) { patch.sellerFinancing = "required"; understood.push("seller financing"); }
  if (/\b(with|includes?|including) (the )?real estate|\bown(s|ed)? (the )?(building|property)/i.test(t)) { patch.realEstate = "required"; understood.push("real estate included"); }
  else if (/\bno real estate|without real estate/i.test(t)) { patch.realEstate = "excluded"; understood.push("no real estate"); }
  if (/recurring|subscription|contracts?\b|route/i.test(t)) { patch.recurringOnly = true; understood.push("recurring revenue"); }
  if (/semi[- ]?absentee|manager in place|not owner[- ]operat|passive/i.test(t)) { patch.ownerInvolvement = ["absentee", "part_time", "unknown"]; understood.push("owner not full-time"); }
  if (/\babsentee\b/i.test(t) && !/semi/i.test(t)) { patch.ownerInvolvement = ["absentee"]; understood.push("absentee owner"); }
  if (/off[- ]market/i.test(t) && !/no off[- ]market/i.test(t)) { patch.markets = /only|just/i.test(t) ? ["off"] : ["on", "off"]; understood.push(patch.markets.length === 1 ? "off-market only" : "include off-market"); }
  if (/\b(listed|on[- ]market) only\b/i.test(t)) { patch.markets = ["on"]; understood.push("listed deals only"); }
  if (/no franchise|not a franchise|non-franchise/i.test(t)) { patch.excludeFranchises = true; understood.push("no franchises"); }
  if (/growing|not declining|no decline/i.test(t)) { patch.excludeDeclining = true; understood.push("not declining"); }
  m = t.match(/(\d{1,2})\+?\s*(?:years?|yrs?)\s*(?:old|in business|history|established)?/i);
  if (m && !/days/i.test(m[0])) { patch.minYears = parseInt(m[1], 10); understood.push(`${patch.minYears}+ years in business`); }
  m = t.match(/(?:last|past|within)\s+(\d{1,3})\s*days/i);
  if (m) { patch.maxAgeDays = parseInt(m[1], 10); understood.push(`listed in the last ${patch.maxAgeDays} days`); }
  m = t.match(/dscr\s*(?:of\s*|over\s*|above\s*|>\s*)?(\d(?:\.\d+)?)/i);
  if (m) { patch.minDscr = parseFloat(m[1]); understood.push(`DSCR ${patch.minDscr}x+`); }
  m = t.match(/(?:under|below|max|≤|<)\s*(\d(?:\.\d+)?)\s*x/i);
  if (m) { patch.maxMultiple = parseFloat(m[1]); understood.push(`≤ ${patch.maxMultiple}x SDE`); }

  return { patch, understood };
}

export const ALL_INDUSTRIES = BENCHMARKS.map((b) => ({ key: b.key, label: b.label, group: b.group }));
export const VERDICT_OPTIONS: { key: Verdict; label: string }[] = [
  { key: "pursue", label: "Pursue" },
  { key: "dig_deeper", label: "Dig deeper" },
  { key: "pass", label: "Pass" },
];

/** Clean untrusted input (API bodies) into valid criteria. */
export function sanitizeCriteria(raw: unknown): ScoutCriteria {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const strs = (v: unknown, max = 60) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max).map((s) => s.slice(0, 60)) : []);
  const industryKeys = new Set(BENCHMARKS.map((b) => b.key));
  const stateKeys = new Set(US_STATES.map(([c]) => c));
  const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
  const verdicts = strs(r.verdicts).filter((v): v is Verdict => ["pursue", "dig_deeper", "pass"].includes(v));
  const markets = strs(r.markets).filter((v): v is "on" | "off" => v === "on" || v === "off");
  return {
    keywords: typeof r.keywords === "string" ? r.keywords.slice(0, 200) : "",
    excludeKeywords: typeof r.excludeKeywords === "string" ? r.excludeKeywords.slice(0, 200) : "",
    industries: strs(r.industries).filter((k) => industryKeys.has(k)),
    excludedIndustries: strs(r.excludedIndustries).filter((k) => industryKeys.has(k)),
    states: strs(r.states).filter((s) => stateKeys.has(s)),
    cities: strs(r.cities, 20),
    includeRemote: r.includeRemote !== false,
    minPrice: num(r.minPrice), maxPrice: num(r.maxPrice), minSde: num(r.minSde), minRevenue: num(r.minRevenue), maxRevenue: num(r.maxRevenue),
    minMarginPct: num(r.minMarginPct), maxMultiple: num(r.maxMultiple), minYears: num(r.minYears), minEmployees: num(r.minEmployees),
    maxEmployees: num(r.maxEmployees),
    ownerInvolvement: strs(r.ownerInvolvement).filter((v): v is OwnerInvolvement => ["full_time", "part_time", "absentee", "unknown"].includes(v)),
    sellerFinancing: oneOf(r.sellerFinancing, ["any", "required"] as const, "any"),
    realEstate: oneOf(r.realEstate, ["any", "required", "excluded"] as const, "any"),
    recurringOnly: r.recurringOnly === true,
    maxConcentrationPct: num(r.maxConcentrationPct),
    excludeDeclining: r.excludeDeclining === true,
    excludeFranchises: r.excludeFranchises === true,
    minDscr: num(r.minDscr),
    verdicts: verdicts.length ? verdicts : ["pursue", "dig_deeper"],
    maxAgeDays: num(r.maxAgeDays),
    markets: markets.length ? markets : ["on", "off"],
    sourceIds: strs(r.sourceIds),
  };
}
