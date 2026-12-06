import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { DEMO_PROFILES } from "../data/samples";
import { analyzeDeal } from "../engine/analyze";
import { buildDealPath, whereLooking } from "../scout/path";
import { heuristicExtract, ownerHours } from "../server/heuristic";
import { completeFacts, runDealCheck } from "./index";

// Found by walking through the app as a first-time buyer: Check a deal said "1.31x, bankable"
// while the same deal's pipeline page said "not SBA-financeable" (a $72k manager vs the buyer's $90k salary).
const pool = completeFacts({ title: "Established Pool Service Company", industry: "pool_service", city: "Sarasota", state: "FL", askingPrice: 875_000, revenue: 690_000, sde: 248_000, yearEstablished: 2011, employees: 6, sellerFinancingOffered: true, recurringRevenue: true, revenueTrend: "growing" });
const buyer = { ...DEMO_PROFILES[0].buyBox, ownerSalary: 90_000 };

describe("one deal, one set of numbers", () => {
  it("Check a deal uses the buyer's own salary everywhere once a buy box exists", () => {
    const c = runDealCheck(pool, { buyBox: buyer });
    const a = analyzeDeal(pool, buyer);
    expect(c.pe.qoe.managerCost).toBe(90_000);
    expect(c.numbers.financing.dscr).toBeCloseTo(a.financing.dscr!, 6);
    expect(c.pe.lbo!.years[0].dscr).toBeCloseTo(a.financing.dscr!, 1);
  });

  it("without a buy box it still uses an industry manager", () => {
    expect(runDealCheck(pool).pe.qoe.managerCost).toBeLessThan(90_000);
  });

  it("the deal path's opening offer matches Check a deal", () => {
    const c = runDealCheck(pool, { buyBox: buyer });
    const stages = buildDealPath({ analysis: analyzeDeal(pool, buyer), buyBox: buyer, buyerName: "Test Buyer", market: "on" });
    const text = stages.find((s) => s.key === "loi")!.tasks.join(" ");
    expect(text).toContain("open near");
    expect(text).toContain(`$${Math.round(c.suggestions.openingOffer! / 1000)}k`);
  });
});

describe("reading the listing", () => {
  it("reads the owner's weekly hours", () => {
    expect(ownerHours("Owner handles sales and scheduling, about 30 hours a week, and wants to retire.")).toBe(30);
    expect(ownerHours("The seller works 50 hrs/week on site.")).toBe(50);
    expect(ownerHours("Open 60 hours a week.")).toBeNull();
    expect(heuristicExtract("Pool company. Asking $875,000. Cash flow $248,000. Owner handles sales, about 30 hours a week.", null).ownerInvolvement).toBe("part_time");
    expect(heuristicExtract("Pool company. Asking $875,000. Cash flow $248,000. Owner works 55 hours a week.", null).ownerInvolvement).toBe("full_time");
  });

  it("drafts say regions, not nine state codes", () => {
    expect(whereLooking(["FL", "GA", "AL", "SC", "NC", "TN", "MS", "KY", "VA"])).toBe("the Southeast");
    expect(whereLooking(["FL", "GA", "AL", "SC", "NC", "TN", "MS", "KY", "VA", "TX", "OK", "LA", "AR"])).toBe("the Southeast or Texas and the South Central states");
    expect(whereLooking(["TX", "FL"])).toBe("TX or FL");
    expect(whereLooking([])).toBe("the US");
  });
});
