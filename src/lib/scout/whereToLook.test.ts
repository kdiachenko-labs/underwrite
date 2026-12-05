import { describe, expect, it } from "vitest";
import type { ScoutListing } from "./types";
import { searchWords, whereToLook } from "./whereToLook";

const deal = (industry: string, state: string | null): ScoutListing => ({
  key: `${industry}-${state}`, sourceId: "smb_deal_hunter", sourceRef: "X", market: "on", daysAgo: 1, estimated: false, signals: [], contact: null, listingText: "",
  facts: { title: "Deal", industry, industryLabel: industry, city: null, state, askingPrice: 500_000, revenue: 1_000_000, sde: 200_000, ebitda: null, yearEstablished: 2000, employees: null, realEstateIncluded: null, inventoryIncluded: null, inventoryValue: null, ffeValue: null, sellerFinancingOffered: null, sellerFinancingNotes: null, reasonForSelling: null, ownerInvolvement: "unknown", revenueTrend: "unknown", recurringRevenue: null, customerConcentrationPct: null, homeBased: false, franchise: false, leaseInfo: null, summary: "", sourceUrl: null, listedBy: null },
});
const base = { industries: ["laundromat"], states: ["AZ"], minPrice: 250_000, maxPrice: 1_000_000, minSde: 75_000 };

describe("where to look when a list is thin", () => {
  it("blames the source when no deal is the right kind in the right place, and gives an exact alert", () => {
    const look = whereToLook({ ...base, seen: [deal("manufacturing", "OH"), deal("laundromat", "FL"), deal("hvac_plumbing", "AZ")] });
    expect(look.cause).toBe("source");
    expect(look.diagnosis).toMatch(/1 was the kind you want \(laundromat\) and 1 was in Arizona, but none were both/);
    const alert = Object.fromEntries(look.steps[0].settings!);
    expect(alert).toMatchObject({ "Search words": "laundromat", Location: "Arizona", "Asking price": "$250k to $1M", "Cash flow at least": "$75k" });
    expect(look.steps[0].detail).toContain("Add listings");
    expect(look.steps.some((st) => /Texas/.test(st.title))).toBe(false);
  });

  it("points at the criteria when right-kind, right-place deals exist but miss on money", () => {
    const look = whereToLook({ ...base, seen: [deal("laundromat", "AZ"), deal("retail", "AZ")] });
    expect(look.cause).toBe("criteria");
    expect(look.diagnosis).toMatch(/^1 of the 2 deals is the right kind/);
  });

  it("starts from zero with no deals, and offers Texas public records to Texas buyers", () => {
    const look = whereToLook({ ...base, states: ["TX"], seen: [] });
    expect(look.cause).toBe("none_yet");
    expect(look.steps.map((st) => st.title).join(" ")).toMatch(/Texas/);
  });

  it("uses plain search words for an industry", () => {
    expect(searchWords("hvac_plumbing")).toBe("hvac");
    expect(searchWords("pool_service")).toBe("pool service");
  });
});
