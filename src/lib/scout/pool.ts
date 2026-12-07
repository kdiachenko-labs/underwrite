// The prototype's Scout "universe": FICTIONAL listings attributed to sample
// sources, so the search, de-duplication and ranking can be shown end to end.
// None of these are real businesses or real listings on the named sites.
//
// Deterministic (seeded) so tests and demos are stable.

import { benchmarkFor } from "../config/benchmarks";
import { SAMPLE_LISTINGS } from "../data/samples";
import type { DealFacts, OwnerInvolvement, Trend } from "../types";
import type { ScoutListing } from "./types";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CITIES: [string, string, number][] = [
  // city, state, weight
  ["Dallas", "TX", 4], ["Houston", "TX", 4], ["Austin", "TX", 3], ["San Antonio", "TX", 3], ["El Paso", "TX", 1], ["Lubbock", "TX", 1],
  ["Tulsa", "OK", 2], ["Oklahoma City", "OK", 2], ["Baton Rouge", "LA", 1], ["Lafayette", "LA", 1], ["Little Rock", "AR", 1],
  ["Tampa", "FL", 3], ["Orlando", "FL", 3], ["Jacksonville", "FL", 2], ["Sarasota", "FL", 2], ["Pensacola", "FL", 1], ["Gainesville", "FL", 1],
  ["Atlanta", "GA", 3], ["Savannah", "GA", 2], ["Augusta", "GA", 1], ["Athens", "GA", 1],
  ["Charlotte", "NC", 2], ["Raleigh", "NC", 2], ["Greensboro", "NC", 1], ["Greenville", "SC", 1], ["Charleston", "SC", 1],
  ["Nashville", "TN", 2], ["Knoxville", "TN", 1], ["Phoenix", "AZ", 2], ["Tucson", "AZ", 1], ["Mesa", "AZ", 1],
  ["Denver", "CO", 1], ["Colorado Springs", "CO", 1], ["Columbus", "OH", 1], ["Indianapolis", "IN", 1], ["Kansas City", "MO", 1],
];

type Tpl = { titles: string[]; desc: string[]; recurring: number; revPerEmp: number };
const T: Record<string, Tpl> = {
  hvac_plumbing: { titles: ["Residential HVAC Service & Replacement", "Plumbing & Drain Service Company", "Commercial HVAC Maintenance Contractor", "Electrical Service Contractor", "Water Heater & Plumbing Repair", "Heating & Air Conditioning Company"], desc: ["{n} active maintenance agreements. Service manager dispatches {e} technicians.", "Mostly service and repair calls with a small replacement business. Owner runs estimates."], recurring: 0.6, revPerEmp: 160_000 },
  pest_control: { titles: ["Residential Pest Control Routes", "Commercial Pest & Termite Company", "Mosquito & Pest Control Franchise Resale"], desc: ["Quarterly service plans for {n} homes. Licensed operator on staff.", "Recurring commercial accounts (restaurants, property managers). Route density is high."], recurring: 0.95, revPerEmp: 120_000 },
  landscaping: { titles: ["Commercial Landscape Maintenance", "Residential Lawn Care Routes", "Irrigation & Landscape Services", "Tree Care & Landscaping Company"], desc: ["Annual contracts with HOAs and office parks. Crew leaders run {e} crews.", "Weekly maintenance for {n} homes. Equipment replaced recently."], recurring: 0.7, revPerEmp: 85_000 },
  cleaning: { titles: ["Commercial Janitorial Company", "Residential Cleaning Service", "Medical Facility Cleaning Contractor", "Office & Post-Construction Cleaning"], desc: ["Nightly office and medical cleaning under annual contracts.", "Recurring weekly and bi-weekly clients; online booking."], recurring: 0.85, revPerEmp: 45_000 },
  pool_service: { titles: ["Pool Service Routes", "Pool Maintenance & Repair Company"], desc: ["{n} weekly pool accounts on dense routes.", "Weekly service plus equipment repair and resurfacing."], recurring: 0.9, revPerEmp: 110_000 },
  construction: { titles: ["Roofing Contractor", "Commercial Concrete Contractor", "Remodeling Company"], desc: ["Project-based work with a 4-month backlog.", "Bonded contractor serving general contractors."], recurring: 0.1, revPerEmp: 180_000 },
  auto_repair: { titles: ["Auto Repair Shop — {b} Bays", "Collision Repair Center"], desc: ["General repair with strong online reviews. {e} certified techs.", "Insurance DRP relationships drive most of the work."], recurring: 0.1, revPerEmp: 150_000 },
  car_wash: { titles: ["Express Car Wash", "Full-Service Car Wash"], desc: ["Tunnel wash with {n} unlimited members.", "Full-service and detailing; site manager in place."], recurring: 0.6, revPerEmp: 95_000 },
  laundromat: { titles: ["Laundromat — Semi-Absentee", "Laundromat with Wash-Dry-Fold"], desc: ["{n} machines, card payments, attendants on site.", "Pickup and delivery service growing fast."], recurring: 0.1, revPerEmp: 130_000 },
  childcare: { titles: ["Childcare Center — Licensed for {n}", "Preschool & After-School Program"], desc: ["Director in place, waitlist for infants.", "State-licensed; part of enrollment is subsidised."], recurring: 0.9, revPerEmp: 60_000 },
  insurance_agency: { titles: ["Independent P&C Insurance Agency", "Commercial Insurance Book"], desc: ["Retention above 90%; licensed CSRs service the book.", "Small-commercial book with several carrier appointments."], recurring: 0.95, revPerEmp: 150_000 },
  accounting: { titles: ["Bookkeeping & Tax Practice", "CPA Firm — Small-Business Clients"], desc: ["Monthly bookkeeping clients plus individual returns.", "Seller will stay through tax season."], recurring: 0.85, revPerEmp: 140_000 },
  b2b_services: { titles: ["Managed IT Services Provider", "Fire & Life Safety Inspections", "Commercial Staffing Agency", "Digital Marketing Agency"], desc: ["Monthly recurring contracts with small businesses.", "Code-mandated recurring inspections; service manager in place."], recurring: 0.75, revPerEmp: 180_000 },
  home_health: { titles: ["Non-Medical Home Care Agency", "Senior Care Franchise Resale"], desc: ["Mostly private pay. Administrator in place.", "Caregiver team of {e}; strong referral relationships."], recurring: 0.9, revPerEmp: 40_000 },
  healthcare: { titles: ["Physical Therapy Clinic", "Dental Practice", "Veterinary Clinic"], desc: ["Two providers plus the owner.", "Established patient base; equipment updated."], recurring: 0.5, revPerEmp: 120_000 },
  manufacturing: { titles: ["Precision CNC Machine Shop", "Custom Metal Fabrication"], desc: ["ISO-certified; long-standing OEM customers.", "Fabrication for industrial customers; owner runs quoting."], recurring: 0.3, revPerEmp: 170_000 },
  distribution: { titles: ["Industrial Supply Distributor", "Specialty Food Distributor"], desc: ["Regional distribution with exclusive lines.", "Route-based delivery to restaurants and grocers."], recurring: 0.5, revPerEmp: 300_000 },
  transportation: { titles: ["Regional Trucking Company", "Last-Mile Delivery Contractor"], desc: ["Dry-van fleet; dispatcher in place.", "Dedicated routes for a national carrier."], recurring: 0.4, revPerEmp: 200_000 },
  restaurant: { titles: ["Neighborhood Restaurant & Bar", "Fast-Casual Restaurant"], desc: ["Owner works the floor most nights.", "Lunch-heavy location in a busy plaza."], recurring: 0, revPerEmp: 60_000 },
  retail: { titles: ["Specialty Retail Store", "Hardware Store"], desc: ["Loyal local customers; inventory included.", "Long-standing store with a good lease."], recurring: 0, revPerEmp: 120_000 },
  salon_spa: { titles: ["Hair Salon — {b} Chairs", "Med Spa"], desc: ["Booth renters and employees.", "Membership program and injector on staff."], recurring: 0.3, revPerEmp: 70_000 },
  fitness: { titles: ["Boutique Fitness Studio", "24-Hour Gym"], desc: ["{n} members on monthly plans.", "Key-fob access, low staffing."], recurring: 0.9, revPerEmp: 60_000 },
  ecommerce: { titles: ["E-commerce Brand — Home Goods", "Shopify Store — Pet Products"], desc: ["Most sales on Amazon; ads managed by an agency.", "DTC store with a repeat-customer base."], recurring: 0.2, revPerEmp: 500_000 },
  saas_digital: { titles: ["Vertical SaaS for Contractors", "Scheduling Software for Clinics"], desc: ["Monthly subscriptions; low churn.", "Founder-led sales; small dev team."], recurring: 1, revPerEmp: 200_000 },
};

const INDUSTRY_WEIGHTS: [string, number][] = [
  ["hvac_plumbing", 8], ["pest_control", 4], ["landscaping", 5], ["cleaning", 5], ["pool_service", 3], ["construction", 4],
  ["auto_repair", 4], ["car_wash", 2], ["laundromat", 3], ["childcare", 3], ["insurance_agency", 3], ["accounting", 3],
  ["b2b_services", 6], ["home_health", 3], ["healthcare", 3], ["manufacturing", 4], ["distribution", 2], ["transportation", 2],
  ["restaurant", 4], ["retail", 3], ["salon_spa", 2], ["fitness", 2], ["ecommerce", 2], ["saas_digital", 2],
];

const MARKETPLACES = ["bizbuysell", "bizbuysell", "bizbuysell", "bizquest", "businessesforsale", "dealstream", "broker_inbox", "broker_inbox", "local_brokers", "smb_deal_hunter"];
const BROKERS = [
  "Gulf Coast Business Advisors", "Prairie M&A Group", "Sunrise Business Brokers", "Peachtree Business Exchange", "Mesa Business Partners",
  "Carolina Main Street Advisors", "Bluebonnet Brokerage", "Riverbend Business Sales", "Harborline Advisors", "Summit Transition Partners",
]; // all fictional

function pick<T>(r: () => number, arr: T[]): T {
  return arr[Math.floor(r() * arr.length)];
}
function weighted<T>(r: () => number, arr: [T, number][]): T {
  const total = arr.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [v, w] of arr) if ((x -= w) < 0) return v;
  return arr[arr.length - 1][0];
}
const round = (v: number, to: number) => Math.round(v / to) * to;

function baseFacts(p: Partial<DealFacts> & Pick<DealFacts, "title" | "industry">): DealFacts {
  const b = benchmarkFor(p.industry);
  return {
    industryLabel: b.label, city: null, state: null, askingPrice: null, revenue: null, sde: null, ebitda: null,
    yearEstablished: null, employees: null, realEstateIncluded: null, inventoryIncluded: null, inventoryValue: null, ffeValue: null,
    sellerFinancingOffered: null, sellerFinancingNotes: null, reasonForSelling: null, ownerInvolvement: "unknown", revenueTrend: "unknown",
    recurringRevenue: null, customerConcentrationPct: null, homeBased: false, franchise: false, leaseInfo: null, summary: "",
    sourceUrl: null, listedBy: null, ...p,
  };
}

function text(f: DealFacts, header: string, estimated: boolean): string {
  const m = (v: number | null) => (v == null ? "Not disclosed" : `$${v.toLocaleString("en-US")}${estimated ? " (estimate)" : ""}`);
  return [
    header,
    f.title,
    `Location: ${f.city && f.state ? `${f.city}, ${f.state}` : "Online / remote"}`,
    `${estimated ? "Estimated value" : "Asking Price"}: ${m(f.askingPrice)}`,
    `${estimated ? "Estimated revenue" : "Gross Revenue"}: ${m(f.revenue)}`,
    `${estimated ? "Estimated SDE" : "Cash Flow (SDE)"}: ${m(f.sde)}`,
    f.yearEstablished ? `Established: ${f.yearEstablished}` : "",
    f.employees ? `Employees: ${f.employees}` : "",
    estimated ? "" : `Seller Financing: ${f.sellerFinancingOffered ? "Available" : "Not available"}`,
    "",
    f.summary,
  ].filter((l) => l !== "").join("\n");
}

function generateOnMarket(r: () => number, n: number): ScoutListing[] {
  const out: ScoutListing[] = [];
  for (let i = 0; i < n; i++) {
    const industry = weighted(r, INDUSTRY_WEIGHTS);
    const tpl = T[industry];
    const b = benchmarkFor(industry);
    const remote = industry === "ecommerce" || industry === "saas_digital";
    const [city, state] = remote ? [null, null] : weighted(r, CITIES.map(([c, s, w]) => [[c, s] as [string, string], w]));
    const tier = r();
    const sde = round(tier < 0.4 ? 120_000 + r() * 180_000 : tier < 0.8 ? 300_000 + r() * 400_000 : 700_000 + r() * 800_000, 5_000);
    const overpriced = r() < 0.18;
    const mult = b.sdeMultiple.low + r() * (b.sdeMultiple.high - b.sdeMultiple.low) * (overpriced ? 1.6 : 1) + (overpriced ? 0.6 : 0);
    const askingPrice = round(sde * mult, 10_000);
    const margin = (b.sdeMargin.low + r() * (b.sdeMargin.high - b.sdeMargin.low)) / 100;
    const revenue = round(sde / margin, 10_000);
    const employees = Math.max(1, Math.round(revenue / tpl.revPerEmp));
    const trend: Trend = weighted(r, [["growing", 4], ["stable", 5], ["declining", 2]]);
    const involvement: OwnerInvolvement = weighted(r, [["full_time", 5], ["part_time", 4], ["absentee", 1]]);
    const conc = r() < 0.2 ? Math.round(15 + r() * 55) : null;
    const year = 1984 + Math.floor(r() * 40);
    const lead = r() < 0.55 ? `${pick(r, ["Established", "Profitable", "Turnkey", "Growing", "Well-Run", "Long-Standing", "Highly Rated", "Owner-Retiring"])} ` : "";
    const title = lead + pick(r, tpl.titles).replace("{b}", String(4 + Math.floor(r() * 6))).replace("{n}", String(60 + Math.floor(r() * 90))) + (city ? ` — ${city}` : "");
    const desc = pick(r, tpl.desc).replace("{n}", String(200 + Math.floor(r() * 1200))).replace("{e}", String(employees));
    const sourceId = remote ? (r() < 0.5 ? "acquire" : "online_brokers") : pick(r, MARKETPLACES);
    const facts = baseFacts({
      title, industry, city, state, askingPrice, revenue, sde, yearEstablished: year, employees,
      ownerInvolvement: involvement, revenueTrend: trend, recurringRevenue: r() < tpl.recurring,
      sellerFinancingOffered: r() < 0.6, realEstateIncluded: ["car_wash", "laundromat", "auto_repair", "childcare"].includes(industry) ? r() < 0.3 : false,
      customerConcentrationPct: conc, franchise: /franchise/i.test(title) || r() < 0.06, homeBased: ["cleaning", "pool_service", "accounting"].includes(industry) && r() < 0.3,
      reasonForSelling: pick(r, ["Retirement", "Retirement", "Relocating", "Health", "Other business interests", "Partner buyout"]),
      summary: `${desc}${trend === "declining" ? " Revenue was down last year." : trend === "growing" ? " Revenue grew last year." : ""}${conc ? ` Largest customer is ${conc}% of revenue.` : ""}`,
      listedBy: "Fictional demo listing",
    });
    const broker = pick(r, BROKERS);
    out.push({
      key: `g${String(i + 1).padStart(3, "0")}`,
      sourceId, sourceRef: `${sourceId.slice(0, 3).toUpperCase()}-${100000 + Math.floor(r() * 899999)}`,
      market: "on", daysAgo: 1 + Math.floor(r() * 75), facts, estimated: false, signals: [],
      contact: `${broker} (fictional)`, listingText: text(facts, `Listing via ${broker}`, false),
    });
  }
  return out;
}

/** Re-post some listings on a second marketplace, as brokers do, so de-duplication has work to do. */
function duplicates(r: () => number, on: ScoutListing[]): ScoutListing[] {
  const out: ScoutListing[] = [];
  const candidates = on.filter((l) => ["bizbuysell", "broker_inbox", "local_brokers"].includes(l.sourceId));
  for (const l of candidates) {
    if (r() > 0.3) continue;
    const sourceId = l.sourceId === "bizbuysell" ? pick(r, ["bizquest", "businessesforsale", "dealstream"]) : "bizbuysell";
    const price = l.facts.askingPrice != null ? round(l.facts.askingPrice * (1 + (r() - 0.5) * 0.03), 5_000) : null;
    const facts = { ...l.facts, title: `${l.facts.title.split(" — ")[0]}${r() < 0.5 ? " (Confidential)" : ""}${l.facts.city ? `, ${l.facts.city} area` : ""}`, askingPrice: price, sde: l.facts.sde != null ? round(l.facts.sde, 10_000) : null };
    out.push({ ...l, key: `${l.key}d`, sourceId, sourceRef: `${sourceId.slice(0, 3).toUpperCase()}-${100000 + Math.floor(r() * 899999)}`, daysAgo: l.daysAgo + Math.floor(r() * 5), facts, listingText: text(facts, `Listing (re-posted)`, false) });
  }
  return out;
}

function generateOffMarket(r: () => number, n: number): ScoutListing[] {
  const offInd: [string, number][] = [
    ["hvac_plumbing", 6], ["pest_control", 3], ["landscaping", 3], ["pool_service", 2], ["construction", 3], ["auto_repair", 2],
    ["insurance_agency", 2], ["accounting", 2], ["b2b_services", 3], ["manufacturing", 3], ["distribution", 2], ["cleaning", 2],
  ];
  const out: ScoutListing[] = [];
  const thisYear = 2026;
  for (let i = 0; i < n; i++) {
    const industry = weighted(r, offInd);
    const tpl = T[industry];
    const b = benchmarkFor(industry);
    const [city, state] = weighted(r, CITIES.map(([c, s, w]) => [[c, s] as [string, string], w]));
    const sourceId = industry === "hvac_plumbing" || industry === "pest_control" || industry === "construction"
      ? pick(r, ["license_boards", "license_boards", "sos_registry", "referrals"])
      : pick(r, ["sos_registry", "data_vendors", "trade_assoc", "referrals"]);
    const year = 1976 + Math.floor(r() * 30);
    const employees = 4 + Math.floor(r() * 40);
    const revenue = round(employees * tpl.revPerEmp * (0.8 + r() * 0.4), 50_000);
    const sde = round(revenue * ((b.sdeMargin.low + b.sdeMargin.high) / 200), 10_000);
    const askingPrice = round(sde * b.sdeMultiple.median, 50_000);
    const tenure = thisYear - year - Math.floor(r() * 8);
    const signals: string[] = [];
    if (sourceId === "license_boards") signals.push(`Licence holder of record for ${tenure} years`);
    if (sourceId === "sos_registry") signals.push(`Same registered officer for ${tenure} years; no new entities filed`);
    if (sourceId === "data_vendors") signals.push(`Headcount flat for 3 years (vendor estimate)`);
    if (sourceId === "trade_assoc") signals.push(`Association member since ${year}`);
    if (sourceId === "referrals") signals.push(`Introduced by a CPA referral partner: owner plans to retire within ~2 years`);
    if (r() < 0.5) signals.push("No succession plan or second-generation owner visible");
    if (r() < 0.35) signals.push("Website and listings not updated in 3+ years");
    const name = pick(r, ["Allied", "Benchmark", "Cardinal", "Heritage", "Keystone", "Liberty", "Pioneer", "Reliable", "Southern", "Tri-County", "Valley", "Westside"]);
    const title = `${name} ${pick(r, tpl.titles).replace(/ — .*$/, "").replace("{b}", "6").replace("{n}", "80")} — ${city}`;
    const facts = baseFacts({
      title, industry, city, state, askingPrice, revenue, sde, yearEstablished: year, employees,
      ownerInvolvement: "full_time", revenueTrend: "unknown", recurringRevenue: r() < tpl.recurring ? true : null,
      sellerFinancingOffered: null, realEstateIncluded: null,
      summary: `Off-market target (fictional). Not for sale today. ${signals[0]}. Financials are estimates from headcount and industry margins.`,
      listedBy: "Fictional off-market target",
    });
    out.push({
      key: `o${String(i + 1).padStart(3, "0")}`,
      sourceId, sourceRef: `${sourceId === "license_boards" ? "LIC" : sourceId === "sos_registry" ? "SOS" : "REF"}-${100000 + Math.floor(r() * 899999)}`,
      market: "off", daysAgo: Math.floor(r() * 20), facts, estimated: true, signals, contact: "Owner (contact via letter)",
      listingText: text(facts, "Off-market target", true),
    });
  }
  return out;
}

function fromSamples(): ScoutListing[] {
  const srcFor = (i: number, f: DealFacts) =>
    f.industry === "ecommerce" ? "online_brokers" : f.realEstateIncluded ? "loopnet_biz" : ["bizbuysell", "broker_inbox", "local_brokers", "bizquest", "smb_deal_hunter", "bizbuysell"][i % 6];
  return SAMPLE_LISTINGS.map((s, i) => ({
    key: s.id, sourceId: srcFor(i, s.facts), sourceRef: `SAMPLE-${s.id.toUpperCase()}`, market: "on" as const, daysAgo: s.daysAgo,
    facts: s.facts, estimated: false, signals: [], contact: `${BROKERS[i % BROKERS.length]} (fictional)`, listingText: s.listingText,
  }));
}

/**
 * Rough numbers for a business that isn't for sale: revenue from headcount x industry
 * revenue per employee, SDE from the industry's mid margin, value at the median multiple.
 * Always shown as estimates.
 */
export function estimateFromHeadcount(industry: string, employees: number): { revenue: number; sde: number; value: number } {
  const b = benchmarkFor(industry);
  const revenue = round(Math.max(1, employees) * (T[industry]?.revPerEmp ?? 120_000), 50_000);
  const sde = round(revenue * ((b.sdeMargin.low + b.sdeMargin.high) / 200), 10_000);
  return { revenue, sde, value: round(sde * b.sdeMultiple.median, 50_000) };
}

let cached: ScoutListing[] | null = null;

/** The full fictional universe: 24 samples + generated on-market listings, re-posts and off-market targets. */
export function scoutPool(): ScoutListing[] {
  if (cached) return cached;
  const r = rng(20261126);
  const on = generateOnMarket(r, 130);
  cached = [...fromSamples(), ...on, ...duplicates(r, on), ...generateOffMarket(r, 40)].map((l) => ({ ...l, isSample: true }));
  return cached;
}
