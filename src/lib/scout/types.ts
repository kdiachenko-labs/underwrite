// Deal Scout types. Pure TS, safe on server and client.
import type { Analysis, DealFacts, OwnerInvolvement, Verdict } from "../types";
import type { Financeability } from "./path";

/** One listing (on-market) or target company (off-market) Scout found. */
export interface ScoutListing {
  /** Stable key, unique across the pool and your imports. */
  key: string;
  sourceId: string;
  /** The source's own reference (fictional in the prototype). */
  sourceRef: string;
  market: "on" | "off";
  daysAgo: number;
  facts: DealFacts;
  /** Price / revenue / SDE are estimates (off-market targets), not stated by a seller. */
  estimated: boolean;
  /** Why an off-market target may be open to selling. */
  signals: string[];
  /** Broker or contact (fictional). */
  contact: string | null;
  listingText: string;
  /** Imported by you. */
  imported?: boolean;
  /** Fictional sample listing (built-in pool or sample inbox). */
  isSample?: boolean;
  /** A real business from a public record (not fictional): where to check it. */
  publicRecord?: { dataset: string; url: string; recordId: string };
}

export type Tri = "any" | "required" | "excluded";

/** Saved-search parameters. Empty arrays / nulls mean "no limit". */
export interface ScoutCriteria {
  keywords: string;
  excludeKeywords: string;
  industries: string[];
  excludedIndustries: string[];
  states: string[];
  cities: string[];
  includeRemote: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  minSde: number | null;
  minRevenue: number | null;
  maxRevenue: number | null;
  minMarginPct: number | null;
  maxMultiple: number | null;
  minYears: number | null;
  minEmployees: number | null;
  maxEmployees: number | null;
  ownerInvolvement: OwnerInvolvement[];
  sellerFinancing: "any" | "required";
  realEstate: Tri;
  recurringOnly: boolean;
  maxConcentrationPct: number | null;
  excludeDeclining: boolean;
  excludeFranchises: boolean;
  minDscr: number | null;
  verdicts: Verdict[];
  maxAgeDays: number | null;
  markets: ("on" | "off")[];
  /** Empty = every source you have enabled. */
  sourceIds: string[];
}

export interface ScoutReason {
  text: string;
  tone: "plus" | "minus";
}

export interface ScoutHit {
  listing: ScoutListing;
  analysis: Analysis;
  /** 0-100 ranking score (not the same as buy-box fit). */
  score: number;
  reasons: ScoutReason[];
  confidence: "high" | "medium" | "low";
  /** SBA 7(a) at the asking price, and the highest price that still works. */
  financeability: Financeability;
  /** Same business seen on other sources. */
  alsoOn: { sourceId: string; sourceRef: string; askingPrice: number | null; daysAgo: number }[];
  isNew?: boolean;
}

export interface ScoutExcluded {
  listing: ScoutListing;
  reasons: string[];
}

export interface ScoutFunnel {
  scanned: number;
  bySource: Record<string, number>;
  duplicatesMerged: number;
  afterDedup: number;
  dismissed: number;
  /** Passed the hard filters (before the verdict and debt-coverage checks). */
  passedFilters: number;
  excludedByReason: { reason: string; count: number }[];
  matched: number;
  onMarket: number;
  offMarket: number;
}

/** A business that failed exactly one check: shown when a search finds little, so the buyer knows what to loosen. */
export interface ScoutNearMiss {
  listing: ScoutListing;
  /** The one check it failed. */
  reason: string;
  /** Plain-English detail (e.g. the underwriting reason). */
  detail: string;
  fit: number;
  verdict: import("../types").Verdict;
}

export interface ScoutRun {
  funnel: ScoutFunnel;
  hits: ScoutHit[];
  excluded: ScoutExcluded[];
  nearMisses: ScoutNearMiss[];
  /** Single filters that, if loosened, would add the most businesses. */
  loosen: { reason: string; count: number }[];
}
