import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { DEMO_PROFILES } from "../data/samples";
import { analyzeDeal } from "../engine/analyze";
import { buildDealPath, financeability, whereLooking } from "../scout/path";
import { heuristicExtract, ownerHours } from "../server/heuristic";
import { looksLikeCsv, splitImport } from "../server/scoutImport";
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

  it("QoE EBITDA, LBO Year 1 EBITDA and Stress base EBITDA agree when stated EBITDA is lower than SDE minus salary", () => {
    const plumbing = completeFacts({
      title: "Plumbing & Drain Company",
      industry: "hvac_plumbing",
      city: "Tampa",
      state: "FL",
      askingPrice: 1_250_000,
      revenue: 1_780_000,
      sde: 412_000,
      ebitda: 318_000,
      yearEstablished: 2007,
      employees: 10,
      ownerInvolvement: "full_time",
      revenueTrend: "growing",
    });
    const c = runDealCheck(plumbing, { buyBox: buyer });
    expect(c.pe.qoe.underwritableEbitda).toBe(318_000);
    expect(c.pe.lbo!.years[0].ebitda).toBe(318_000);
    expect(c.pe.stress!.cases[0].ebitda).toBe(318_000);
  });

  it("Check a deal lender limit matches deal path financeability ceiling", () => {
    const landscaping = completeFacts({
      title: "Commercial Landscaping & Irrigation",
      industry: "landscaping",
      city: "Austin",
      state: "TX",
      askingPrice: 1_100_000,
      revenue: 1_650_000,
      sde: 340_000,
      yearEstablished: 2011,
      employees: 12,
      ownerInvolvement: "part_time",
      sellerFinancingOffered: true,
      customerConcentrationPct: 30,
    });
    const txBuyer = { ...buyer, industries: ["hvac_plumbing", "pest_control"], states: ["TX"] };
    const c = runDealCheck(landscaping, { buyBox: txBuyer });
    const lenderAnchor = c.suggestions.anchors.find((a) => a.label.includes("1.25x"))!.price;
    const fin = financeability(analyzeDeal(landscaping, txBuyer));
    expect(lenderAnchor).toBe(fin.maxPrice);
  });

  it("broker intro draft uses the deal's own industry when outside buy-box industries", () => {
    const landscaping = completeFacts({
      title: "Commercial Landscaping & Irrigation",
      industry: "landscaping",
      industryLabel: "Landscaping / Lawn care",
      city: "Austin",
      state: "TX",
      askingPrice: 1_100_000,
      revenue: 1_650_000,
      sde: 340_000,
    });
    const txBuyer = { ...buyer, industries: ["hvac_plumbing", "pest_control"], states: ["TX"] };
    const stages = buildDealPath({ analysis: analyzeDeal(landscaping, txBuyer), buyBox: txBuyer, buyerName: "Alex Morgan", market: "on" });
    const intro = stages[0].drafts.find((d) => d.id === "broker_intro")!.body;
    expect(intro).toContain("landscaping business");
    expect(intro).not.toContain("HVAC or pest control");
  });
});

describe("pasted listing imports and classification", () => {
  it("does not misclassify single-paragraph listings with commas and dollar amounts as CSV", () => {
    const single = "Alamo City HVAC & Duct Services, San Antonio, TX. Asking $950,000, Revenue $1,500,000, Cash Flow $310,000.";
    expect(looksLikeCsv(single)).toBe(false);
    expect(splitImport(single)).toHaveLength(1);
    const two = `${single}\n---\nSunset Taco Bistro, Austin, TX. Asking $400,000, Revenue $850,000, SDE $130,000.`;
    expect(looksLikeCsv(two)).toBe(false);
    expect(splitImport(two)).toHaveLength(2);
    expect(heuristicExtract("Sunset Taco Bistro, Austin, TX. Asking $400,000, SDE $130,000.", null).industry).toBe("restaurant");
  });

  it("never produces an empty title when the first line starts with a location separator", () => {
    const f = heuristicExtract(", Austin, TX. Asking $900,000, SDE $280,000. HVAC company.", null);
    expect(f.title.trim().length).toBeGreaterThan(0);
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
