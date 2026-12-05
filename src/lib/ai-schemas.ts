import { z } from "zod";
import { BENCHMARKS } from "./config/benchmarks";

const INDUSTRY_KEYS = BENCHMARKS.map((b) => b.key) as [string, ...string[]];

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

