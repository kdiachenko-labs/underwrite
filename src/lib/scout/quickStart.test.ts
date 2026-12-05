import { describe, expect, it } from "vitest";
import { STARTER_BUY_BOX } from "../data/samples";
import { affordability } from "../engine/financing";
import { criteriaFromBuyBox } from "./criteria";
import { hardFilter } from "./engine";
import { assumptionsFor, buyBoxFromAnswers } from "./quickStart";
import type { ScoutListing } from "./types";

describe("three-question start", () => {
  it("fills a full buy box from what, where and cash, keeping the buyer's other settings", () => {
    const base = { ...STARTER_BUY_BOX, personalReserve: 30_000, ownerSalary: 95_000, lenderName: "First Coast Bank" };
    const bb = buyBoxFromAnswers({ boughtBefore: false, industries: ["pool_service", "cleaning"], states: ["FL", "GA"], cashIn: 110_000 }, base);
    expect(bb).toMatchObject({ experience: "first_time", liquidCash: 140_000, personalReserve: 30_000, ownerSalary: 95_000, lenderName: "First Coast Bank", industries: ["pool_service", "cleaning"], states: ["FL", "GA"] });
    // The price ceiling is what the cash can buy with an SBA loan.
    expect(Math.abs(bb.maxPrice - affordability(bb).maxPrice)).toBeLessThanOrEqual(25_000);
    expect(bb.maxPrice).toBeLessThan(1_100_000); // ~10% down on $110k, not the seller-note stretch
    expect(bb.minPrice).toBeLessThan(bb.maxPrice);
    expect(bb.minSde).toBeGreaterThanOrEqual(75_000);
    expect(assumptionsFor(bb).map((a) => a.label)).toContain("Cash flow you need");
  });

  it("uses a conventional down payment when the buyer can't use SBA", () => {
    const bb = buyBoxFromAnswers({ boughtBefore: false, industries: ["car_wash"], states: ["WA"], cashIn: 300_000 }, { ...STARTER_BUY_BOX, sbaEligible: false });
    expect(bb.maxPrice).toBeLessThan(1_000_000);
    expect(assumptionsFor(bb)[0].value).toMatch(/30% down/);
  });

  it("drops an industry from the excluded list when the buyer picks it", () => {
    const bb = buyBoxFromAnswers({ boughtBefore: true, industries: ["restaurant"], states: [], cashIn: 300_000 }, { ...STARTER_BUY_BOX, excludedIndustries: ["restaurant", "retail"] });
    expect(bb.excludedIndustries).toEqual(["retail"]);
    expect(bb.experience).toBe("experienced");
  });
});

describe("location: regions and relocatable businesses", () => {
  const listing = (state: string | null, text: string): ScoutListing => ({
    key: "x", sourceId: "smb_deal_hunter", sourceRef: "X", market: "on", daysAgo: 1, estimated: false, signals: [], contact: null, listingText: text,
    facts: { title: "Feed Mill", industry: "manufacturing", industryLabel: "Manufacturing", city: null, state, askingPrice: 2_000_000, revenue: 5_000_000, sde: 600_000, ebitda: null, yearEstablished: 1950, employees: null, realEstateIncluded: null, inventoryIncluded: null, inventoryValue: null, ffeValue: null, sellerFinancingOffered: null, sellerFinancingNotes: null, reasonForSelling: null, ownerInvolvement: "unknown", revenueTrend: "unknown", recurringRevenue: null, customerConcentrationPct: null, homeBased: false, franchise: false, leaseInfo: null, summary: "", sourceUrl: null, listedBy: null },
  });
  const c = { ...criteriaFromBuyBox({ ...STARTER_BUY_BOX, industries: [], states: ["OH", "PA"], minPrice: 0, maxPrice: 5_000_000, minSde: 0 }), minYears: null };
  it("matches a deal placed only by region when the region covers the buyer's states", () => {
    expect(hardFilter(listing(null, "Location: Midwest"), c)).not.toContain("Location outside search");
    expect(hardFilter(listing(null, "Location: West Coast"), c)).toContain("Location outside search");
  });
  it("counts a relocatable business anywhere", () => {
    expect(hardFilter(listing("FL", "Location: Florida (relocatable)"), c)).not.toContain("Location outside search");
    expect(hardFilter(listing("FL", "Location: Florida"), c)).toContain("Location outside search");
  });
});
