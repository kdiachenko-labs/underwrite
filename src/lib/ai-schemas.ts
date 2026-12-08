import { z } from "zod";
import { BENCHMARKS } from "./config/benchmarks";
import type { DealFacts } from "./types";

const INDUSTRY_KEYS = BENCHMARKS.map((b) => b.key) as [string, ...string[]];
const triState = () => z.enum(["yes", "no", "unknown"]);

/**
 * Full DealFacts schema (used by MCP tools and internal validation).
 */
export const FactsSchema = z.object({
  title: z.string().describe("Short descriptive title, e.g. 'Established HVAC company in Austin'"),
  industry: z.enum(INDUSTRY_KEYS),
  industryLabel: z.string().describe("Specific industry in plain words, e.g. 'Residential HVAC service'"),
  city: z.string().nullable(),
  state: z.string().nullable().describe("2-letter US state code"),
  askingPrice: z.number().nullable(),
  revenue: z.number().nullable().describe("Most recent annual gross revenue"),
  sde: z.number().nullable().describe("Seller's discretionary earnings / 'cash flow' (annual)"),
  ebitda: z.number().nullable(),
  yearEstablished: z.number().nullable(),
  employees: z.number().nullable(),
  realEstateIncluded: z.boolean().nullable(),
  inventoryIncluded: z.boolean().nullable().describe("Is inventory included in the asking price"),
  inventoryValue: z.number().nullable(),
  ffeValue: z.number().nullable().describe("Furniture, fixtures & equipment value"),
  sellerFinancingOffered: z.boolean().nullable(),
  sellerFinancingNotes: z.string().nullable(),
  reasonForSelling: z.string().nullable(),
  ownerInvolvement: z.enum(["full_time", "part_time", "absentee", "unknown"]),
  revenueTrend: z.enum(["growing", "stable", "declining", "unknown"]),
  recurringRevenue: z.boolean().nullable(),
  customerConcentrationPct: z.number().nullable().describe("% of revenue from the largest customer, or from the top few customers if that's all that's stated"),
  homeBased: z.boolean().nullable(),
  franchise: z.boolean().nullable(),
  leaseInfo: z.string().nullable(),
  summary: z.string().describe("2-3 neutral sentences: what the business does, who its customers are, how it makes money"),
  listedBy: z.string().nullable().describe("Broker or brokerage name if present"),
});

/**
 * Compact extraction schema for Anthropic Structured Outputs.
 *
 * Anthropic caps strict JSON schemas at 16 union-type parameters (each `.nullable()`
 * compiles to a union). FactsSchema has 21 nullable fields, which triggers HTTP 400
 * ("Schema is too complex" / union limit exceeded). Here strings use "" when unknown
 * and booleans use "yes" | "no" | "unknown", leaving only 9 nullable numbers.
 */
export const FactsExtractionSchema = z.object({
  title: z.string(),
  industry: z.enum(INDUSTRY_KEYS),
  industryLabel: z.string(),
  city: z.string(),
  state: z.string(),
  askingPrice: z.number().nullable(),
  revenue: z.number().nullable(),
  sde: z.number().nullable(),
  ebitda: z.number().nullable(),
  yearEstablished: z.number().nullable(),
  employees: z.number().nullable(),
  realEstateIncluded: triState(),
  inventoryIncluded: triState(),
  inventoryValue: z.number().nullable(),
  ffeValue: z.number().nullable(),
  sellerFinancingOffered: triState(),
  sellerFinancingNotes: z.string(),
  reasonForSelling: z.string(),
  ownerInvolvement: z.enum(["full_time", "part_time", "absentee", "unknown"]),
  revenueTrend: z.enum(["growing", "stable", "declining", "unknown"]),
  recurringRevenue: triState(),
  customerConcentrationPct: z.number().nullable(),
  homeBased: triState(),
  franchise: triState(),
  leaseInfo: z.string(),
  summary: z.string(),
  listedBy: z.string(),
});

export type RawExtractedFacts = z.infer<typeof FactsExtractionSchema>;

const triToBool = (v: "yes" | "no" | "unknown"): boolean | null => (v === "yes" ? true : v === "no" ? false : null);
const blankToNull = (v: string): string | null => {
  const t = v.trim();
  return t ? t : null;
};

/** Normalize the compact structured-output payload back into DealFacts. */
export function normalizeExtractedFacts(raw: RawExtractedFacts, sourceUrl: string | null): DealFacts {
  const state = blankToNull(raw.state);
  return {
    title: raw.title.trim(),
    industry: raw.industry,
    industryLabel: raw.industryLabel.trim(),
    city: blankToNull(raw.city),
    state: state ? state.toUpperCase().slice(0, 2) : null,
    askingPrice: raw.askingPrice,
    revenue: raw.revenue,
    sde: raw.sde,
    ebitda: raw.ebitda,
    yearEstablished: raw.yearEstablished,
    employees: raw.employees,
    realEstateIncluded: triToBool(raw.realEstateIncluded),
    inventoryIncluded: triToBool(raw.inventoryIncluded),
    inventoryValue: raw.inventoryValue,
    ffeValue: raw.ffeValue,
    sellerFinancingOffered: triToBool(raw.sellerFinancingOffered),
    sellerFinancingNotes: blankToNull(raw.sellerFinancingNotes),
    reasonForSelling: blankToNull(raw.reasonForSelling),
    ownerInvolvement: raw.ownerInvolvement,
    revenueTrend: raw.revenueTrend,
    recurringRevenue: triToBool(raw.recurringRevenue),
    customerConcentrationPct: raw.customerConcentrationPct,
    homeBased: triToBool(raw.homeBased),
    franchise: triToBool(raw.franchise),
    leaseInfo: blankToNull(raw.leaseInfo),
    summary: raw.summary.trim(),
    listedBy: blankToNull(raw.listedBy),
    sourceUrl,
  };
}

export const ReviewSchema = z.object({
  summary: z.string().describe("2-3 sentence bottom line for this buyer"),
  plainEnglish: z.string().describe("For first-time buyers: explain this deal like a mentor would, 4-6 sentences, no jargon without explanation. For experienced buyers: one terse sentence."),
  strengths: z.array(z.string()),
  risks: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      severity: z.enum(["critical", "high", "medium", "low"]),
    }),
  ),
  missingInfo: z.array(z.string()).describe("Specific documents or numbers needed before an LOI"),
  brokerQuestions: z.array(z.string()).describe("The 6-10 most useful questions to ask the broker, specific to this listing"),
  nextSteps: z.array(z.string()).describe("3-5 concrete next steps for this buyer"),
});

