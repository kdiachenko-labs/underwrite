// Extraction accuracy evaluation: test cases and scoring.
//
// Two kinds of cases:
//  - "synthetic": the 24 fictional sample listings rendered as listing text in three
//    styles (listing page, broker email, one-line teaser). Ground truth is known exactly.
//  - "user": real listings you add as JSON files in research/extraction-eval/cases/
//    (git-ignored; see README.md). This is the set that tells you real-world accuracy.

import fs from "fs";
import path from "path";
import { SAMPLE_LISTINGS, type SampleListing } from "../../src/lib/data/samples";
import type { DealFacts } from "../../src/lib/types";

export type Scored = Pick<
  DealFacts,
  | "askingPrice" | "revenue" | "sde" | "industry" | "city" | "state" | "yearEstablished" | "employees"
  | "ownerInvolvement" | "revenueTrend" | "realEstateIncluded" | "sellerFinancingOffered" | "customerConcentrationPct"
>;
export type Field = keyof Scored;
export const NUMERIC_FIELDS: Field[] = ["askingPrice", "revenue", "sde", "yearEstablished", "employees", "customerConcentrationPct"];
export const MONEY_FIELDS: Field[] = ["askingPrice", "revenue", "sde"];

export interface EvalCase {
  id: string;
  origin: "synthetic" | "user";
  style?: string;
  text: string;
  /** Only the fields the text actually states. Omitted fields are not scored. */
  expected: Partial<Scored>;
}

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const short = (n: number) => (n >= 1_000_000 ? `$${+(n / 1_000_000).toFixed(2)}M` : `$${Math.round(n / 1_000)}k`);
const involvement = { full_time: "Full-time", part_time: "Part-time", absentee: "Absentee", unknown: "Not stated" } as const;

function render(s: SampleListing, style: number): Pick<EvalCase, "text" | "expected" | "style"> {
  const f = s.facts;
  const where = f.city && f.state ? `${f.city}, ${f.state}` : "Online / remote";
  const base: Partial<Scored> = {
    askingPrice: f.askingPrice, revenue: f.revenue, sde: f.sde, industry: f.industry,
    city: f.city, state: f.state, yearEstablished: f.yearEstablished, employees: f.employees,
  };
  if (f.customerConcentrationPct != null) base.customerConcentrationPct = f.customerConcentrationPct;

  if (style === 0) {
    return {
      style: "listing page",
      text: [
        f.title, where, "",
        `Asking Price: ${money(f.askingPrice!)}`,
        `Cash Flow (SDE): ${money(f.sde!)}`,
        `Gross Revenue: ${money(f.revenue!)}`,
        `Established: ${f.yearEstablished}`,
        `Employees: ${f.employees}`,
        `Real Estate: ${f.realEstateIncluded ? "Included" : "Leased"}`,
        `Seller Financing: ${f.sellerFinancingOffered ? "Available" : "Not available"}`,
        `Owner involvement: ${involvement[f.ownerInvolvement]}`,
        "", "Business Description", f.summary, "",
        `Reason for Selling: ${f.reasonForSelling ?? "Not stated"}`,
      ].join("\n"),
      expected: {
        ...base,
        realEstateIncluded: f.realEstateIncluded, sellerFinancingOffered: f.sellerFinancingOffered,
        ownerInvolvement: f.ownerInvolvement,
      },
    };
  }
  if (style === 1) {
    return {
      style: "broker email",
      text: [
        `Subject: New listing — ${f.title}`, "", "Hi,", "",
        `Sharing a new confidential listing in ${where}. Asking ${short(f.askingPrice!)} on ${short(f.sde!)} of SDE (${short(f.revenue!)} in revenue). Founded in ${f.yearEstablished}, ${f.employees} employees.`,
        f.summary,
        f.sellerFinancingOffered ? "Seller will consider a note for a qualified buyer." : "No seller financing on this one.",
        f.realEstateIncluded ? "Real estate is included in the price." : "",
        "", `Reason for sale: ${f.reasonForSelling ?? "n/a"}. Reply for the NDA.`, "— Broker",
      ].join("\n"),
      expected: { ...base, sellerFinancingOffered: f.sellerFinancingOffered },
    };
  }
  return {
    style: "one-line teaser",
    text: `${f.title} | ${where} | Price ${short(f.askingPrice!)} | Revenue ${short(f.revenue!)} | SDE ${short(f.sde!)} | Est. ${f.yearEstablished} | ${f.employees} staff. ${f.summary}`,
    expected: { ...base },
  };
}

export function syntheticCases(): EvalCase[] {
  return SAMPLE_LISTINGS.map((s, i) => ({ id: `${s.id}-${["page", "email", "teaser"][i % 3]}`, origin: "synthetic" as const, ...render(s, i % 3) }));
}

export function userCases(dir = path.join(__dirname, "cases")): EvalCase[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((f) => {
      const c = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Omit<EvalCase, "origin">;
      return { ...c, id: c.id || f.replace(/\.json$/, ""), origin: "user" as const };
    });
}

export interface FieldResult { field: Field; expected: unknown; actual: unknown; ok: boolean }

/** Numbers match within ±2% (money) or exactly (counts, years, %); text case-insensitively. */
export function scoreCase(expected: Partial<Scored>, actual: Partial<DealFacts>): FieldResult[] {
  return (Object.keys(expected) as Field[]).map((field) => {
    const e = expected[field];
    const a = actual[field];
    let ok: boolean;
    if (e == null) ok = a == null || (field === "ownerInvolvement" && a === "unknown");
    else if (MONEY_FIELDS.includes(field)) ok = typeof a === "number" && Math.abs(a - (e as number)) <= Math.abs(e as number) * 0.02;
    else if (NUMERIC_FIELDS.includes(field)) ok = typeof a === "number" && Math.round(a) === Math.round(e as number);
    else if (typeof e === "string") ok = typeof a === "string" && a.trim().toLowerCase() === e.trim().toLowerCase();
    else ok = a === e;
    return { field, expected: e, actual: a, ok };
  });
}

export function summarize(results: { id: string; fields: FieldResult[] }[]) {
  const byField = new Map<Field, { ok: number; n: number }>();
  for (const r of results)
    for (const f of r.fields) {
      const s = byField.get(f.field) ?? { ok: 0, n: 0 };
      s.n++;
      if (f.ok) s.ok++;
      byField.set(f.field, s);
    }
  const all = { ok: 0, n: 0 };
  const moneyAll = { ok: 0, n: 0 };
  for (const [field, s] of byField) {
    all.ok += s.ok;
    all.n += s.n;
    if (MONEY_FIELDS.includes(field)) {
      moneyAll.ok += s.ok;
      moneyAll.n += s.n;
    }
  }
  return {
    overall: all.n ? all.ok / all.n : 0,
    money: moneyAll.n ? moneyAll.ok / moneyAll.n : 0,
    byField: Object.fromEntries([...byField].map(([k, s]) => [k, { accuracy: s.ok / s.n, n: s.n }])),
    misses: results.flatMap((r) => r.fields.filter((f) => !f.ok).map((f) => ({ id: r.id, ...f }))),
  };
}
