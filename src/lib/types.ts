// Shared domain types. Pure TS — safe to import on server and client.

export type Experience = "first_time" | "experienced";
export type OwnerRole = "owner_operator" | "semi_absentee" | "absentee";
export type OwnerInvolvement = "full_time" | "part_time" | "absentee" | "unknown";
export type Trend = "growing" | "stable" | "declining" | "unknown";

/** What the buyer is looking for and what they can bring. */
export interface BuyBox {
  experience: Experience;
  /** Liquid cash available for the down payment (USD). */
  liquidCash: number;
  /** Cash the buyer wants to keep in reserve after closing (USD). */
  personalReserve: number;
  minPrice: number;
  maxPrice: number;
  /** Minimum seller's discretionary earnings (cash flow) wanted. */
  minSde: number;
  /** Salary the buyer needs (or the cost of a manager, if absentee). */
  ownerSalary: number;
  industries: string[]; // benchmark industry keys; empty = open to anything
  excludedIndustries: string[];
  states: string[]; // 2-letter codes; empty = anywhere in US
  ownerRole: OwnerRole;
  /** 1 = conservative, 3 = aggressive. Drives DSCR target and flag severity. */
  riskAppetite: 1 | 2 | 3;
  /** All owners are US citizens/nationals (SBA 7(a) requirement since 2026-03-01). Default true. */
  sbaEligible?: boolean;
  // What the buyer has confirmed about themselves. Drafts only claim what's set here.
  /** Lender they're already talking to (name), if any. */
  lenderName?: string;
  /** Businesses they have bought before. */
  acquisitionsDone?: number;
  /** Where the equity comes from. */
  fundsSource?: "personal" | "investors" | "mixed";
  /** Can share proof of funds on request. */
  proofOfFunds?: boolean;
  /** Buying with partners or investors: drafts say "we". */
  buyingAsTeam?: boolean;
  /** One line about their background, in their own words. */
  background?: string;
  notes: string;
}

/** Facts about a business for sale, extracted from a listing. null = unknown. */
export interface DealFacts {
  title: string;
  industry: string; // benchmark key
  industryLabel: string;
  city: string | null;
  state: string | null; // 2-letter
  askingPrice: number | null;
  revenue: number | null;
  sde: number | null; // seller's discretionary earnings / "cash flow"
  ebitda: number | null;
  yearEstablished: number | null;
  employees: number | null;
  realEstateIncluded: boolean | null;
  inventoryIncluded: boolean | null;
  inventoryValue: number | null;
  ffeValue: number | null;
  sellerFinancingOffered: boolean | null;
  sellerFinancingNotes: string | null;
  reasonForSelling: string | null;
  ownerInvolvement: OwnerInvolvement;
  revenueTrend: Trend;
  recurringRevenue: boolean | null;
  /** % of revenue from the largest customer (or top few, as stated). */
  customerConcentrationPct: number | null;
  homeBased: boolean | null;
  franchise: boolean | null;
  leaseInfo: string | null;
  summary: string;
  sourceUrl: string | null;
  listedBy: string | null;
}

/** Deal-structure assumptions the user can tweak on the report. */
export interface Structure {
  purchasePrice: number;
  /** Buyer cash as % of total project cost. */
  buyerCashPct: number;
  /** Seller note as % of purchase price. */
  sellerNotePct: number;
  /** Seller note on full standby (no payments during the SBA term; counts toward equity). */
  sellerNoteStandby: boolean;
  sellerNoteRate: number; // annual %
  sellerNoteYears: number;
  /** Working capital added to the project (USD). */
  workingCapital: number;
  /** Closing costs (legal, QoE, appraisal, etc.) as % of price. */
  closingCostPct: number;
  primeRate: number; // annual %
  /** Override the SBA spread; null = use the SBA max for the loan size. */
  sbaSpread: number | null;
  sbaYears: number;
  ownerSalary: number;
  /** Annual capex / maintenance reserve deducted from cash flow. */
  capexReserve: number;
}

export interface FinancingResult {
  projectCost: number;
  closingCosts: number;
  buyerCash: number;
  sellerNote: number;
  sellerNoteCountsAsEquity: number;
  sbaLoanBase: number;
  guaranteeFee: number;
  sbaLoan: number; // including financed guarantee fee
  sbaRate: number;
  sbaMonthlyPayment: number;
  sellerNoteMonthlyPayment: number; // 0 when on standby
  annualDebtService: number;
  adjustedCashFlow: number; // SDE - owner salary - capex
  dscr: number | null;
  annualCashAfterDebt: number;
  cashOnCash: number | null;
  paybackYears: number | null;
  equityInjectionPct: number; // effective, incl. standby note credit
  meetsEquityRule: boolean;
  withinSbaCap: boolean;
  sdeMultiple: number | null;
  revenueMultiple: number | null;
}

export type CheckStatus = "pass" | "fail" | "warn" | "unknown";

export interface FitCheck {
  key: string;
  label: string;
  status: CheckStatus;
  detail: string;
  weight: number;
}

export interface FitResult {
  score: number; // 0-100
  checks: FitCheck[];
  dealBreaker: string | null;
}

export type FlagSeverity = "critical" | "high" | "medium" | "low";

export interface Flag {
  title: string;
  detail: string;
  severity: FlagSeverity;
  source: "rules" | "ai";
}

export interface ValuationResult {
  industryLabel: string;
  benchmark: { low: number; median: number; high: number };
  sdeMultiple: number | null;
  position: "below" | "within" | "above" | "unknown";
  fairPriceLow: number | null;
  fairPriceHigh: number | null;
  sdeMargin: number | null;
  typicalMargin: { low: number; high: number };
}

export type Verdict = "pursue" | "dig_deeper" | "pass";

export interface AiReview {
  summary: string;
  plainEnglish: string;
  strengths: string[];
  risks: { title: string; detail: string; severity: FlagSeverity }[];
  missingInfo: string[];
  brokerQuestions: string[];
  nextSteps: string[];
  model: string;
  generatedAt: string;
  forExperience: Experience;
}

export interface Analysis {
  facts: DealFacts;
  structure: Structure;
  financing: FinancingResult;
  valuation: ValuationResult;
  fit: FitResult;
  flags: Flag[];
  verdict: Verdict;
  verdictReasons: string[];
}

export type DealStatus =
  | "new"
  | "reviewing"
  | "contacted"
  | "loi"
  | "diligence"
  | "closing"
  | "closed"
  | "passed";

/** The deal journey, in order. "passed" sits outside it. */
export const DEAL_STATUSES: { key: DealStatus; label: string; hint: string }[] = [
  { key: "new", label: "Found", hint: "Saved to look at" },
  { key: "reviewing", label: "Screening", hint: "Checking the numbers and the fit" },
  { key: "contacted", label: "In talks", hint: "Broker or owner contacted; NDA, CIM, first calls" },
  { key: "loi", label: "Offer / LOI", hint: "Offer made or LOI being negotiated" },
  { key: "diligence", label: "Due diligence", hint: "LOI signed; QoE, legal, lender underwriting" },
  { key: "closing", label: "Financing & closing", hint: "Loan approved; purchase agreement and closing" },
  { key: "closed", label: "Owned", hint: "You bought it" },
  { key: "passed", label: "Passed", hint: "Not pursuing" },
];

export const ACTIVE_STATUSES: DealStatus[] = ["new", "reviewing", "contacted", "loi", "diligence", "closing"];

export const statusLabel = (s: DealStatus) => DEAL_STATUSES.find((x) => x.key === s)?.label ?? s;
