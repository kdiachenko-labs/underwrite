import { describe, expect, it } from "vitest";
import { affordability, computeFinancing, defaultStructure, defaultWorkingCapital, maxPriceForDscr, monthlyPayment } from "./financing";
import { analyzeDeal } from "./analyze";
import type { BuyBox, DealFacts } from "../types";

const buyBox: BuyBox = {
  experience: "first_time",
  liquidCash: 200_000,
  personalReserve: 50_000,
  minPrice: 300_000,
  maxPrice: 1_500_000,
  minSde: 200_000,
  ownerSalary: 90_000,
  industries: ["hvac_plumbing"],
  excludedIndustries: ["restaurant"],
  states: ["TX"],
  ownerRole: "owner_operator",
  riskAppetite: 2,
  notes: "",
};

const facts: DealFacts = {
  title: "HVAC company",
  industry: "hvac_plumbing",
  industryLabel: "HVAC",
  city: "Austin",
  state: "TX",
  askingPrice: 1_000_000,
  revenue: 1_500_000,
  sde: 350_000,
  ebitda: null,
  yearEstablished: 2008,
  employees: 9,
  realEstateIncluded: false,
  inventoryIncluded: true,
  inventoryValue: null,
  ffeValue: null,
  sellerFinancingOffered: true,
  sellerFinancingNotes: null,
  reasonForSelling: "Retirement",
  ownerInvolvement: "full_time",
  revenueTrend: "stable",
  recurringRevenue: true,
  customerConcentrationPct: null,
  homeBased: false,
  franchise: false,
  leaseInfo: "5 years remaining",
  summary: "",
  sourceUrl: null,
  listedBy: null,
};

describe("monthlyPayment", () => {
  it("matches the standard amortization formula", () => {
    expect(monthlyPayment(100_000, 6, 10)).toBeCloseTo(1110.21, 1);
    expect(monthlyPayment(120_000, 0, 10)).toBeCloseTo(1000, 5);
    expect(monthlyPayment(0, 6, 10)).toBe(0);
  });
});

describe("computeFinancing", () => {
  const s = defaultStructure(facts, buyBox);
  const r = computeFinancing(s, facts.sde, facts.revenue);

  it("builds the project cost from price, working capital and closing costs", () => {
    expect(s.workingCapital).toBe(75_000);
    expect(r.projectCost).toBe(1_105_000);
    expect(r.buyerCash).toBeCloseTo(110_500, 0);
    expect(r.sellerNote).toBe(100_000);
  });

  it("finances the guarantee fee and uses prime + 3% for loans over $350k", () => {
    expect(r.sbaLoanBase).toBeCloseTo(894_500, 0);
    expect(r.guaranteeFee).toBeCloseTo(20_126, 0);
    expect(r.sbaRate).toBeCloseTo(10, 5);
  });

  it("computes DSCR after the owner's salary", () => {
    expect(r.annualDebtService).toBeGreaterThan(155_000);
    expect(r.annualDebtService).toBeLessThan(162_000);
    expect(r.dscr!).toBeGreaterThan(1.6);
    expect(r.dscr!).toBeLessThan(1.7);
    expect(r.meetsEquityRule).toBe(true);
  });

  it("excludes standby seller notes from debt service and credits them toward equity", () => {
    const st = computeFinancing({ ...s, sellerNoteStandby: true, buyerCashPct: 5 }, facts.sde, facts.revenue);
    expect(st.sellerNoteMonthlyPayment).toBe(0);
    expect(st.sellerNoteCountsAsEquity).toBeCloseTo(55_250, 0);
    expect(st.meetsEquityRule).toBe(true);
    const tooLittle = computeFinancing({ ...s, sellerNoteStandby: false, buyerCashPct: 5 }, facts.sde, facts.revenue);
    expect(tooLittle.meetsEquityRule).toBe(false);
  });
});

describe("maxPriceForDscr", () => {
  it("finds the price where DSCR hits the target", () => {
    const s = defaultStructure(facts, buyBox);
    const p = maxPriceForDscr(s, facts.sde, facts.revenue, 1.25)!;
    expect(p).toBeGreaterThan(1_100_000);
    const at = computeFinancing({ ...s, purchasePrice: p, workingCapital: defaultWorkingCapital(facts.revenue, p) }, facts.sde, facts.revenue);
    expect(at.dscr!).toBeGreaterThanOrEqual(1.25);
  });
});

describe("affordability", () => {
  it("turns usable cash into a max price", () => {
    const a = affordability(buyBox);
    expect(a.usableCash).toBe(150_000);
    expect(a.maxPrice).toBeGreaterThan(1_300_000);
    expect(a.maxPrice).toBeLessThan(1_420_000);
    expect(a.maxPriceWithStandbyNote).toBeGreaterThan(a.maxPrice);
    expect(a.sdeNeededForMaxPrice).toBeGreaterThan(250_000);
  });
});

describe("analyzeDeal", () => {
  it("recommends pursuing a financeable, on-thesis deal", () => {
    const a = analyzeDeal(facts, buyBox);
    expect(a.fit.score).toBeGreaterThanOrEqual(70);
    expect(a.verdict).toBe("pursue");
  });

  it("passes on an excluded industry", () => {
    const a = analyzeDeal({ ...facts, industry: "restaurant" }, buyBox);
    expect(a.verdict).toBe("pass");
    expect(a.fit.dealBreaker).toMatch(/excluded/);
  });

  it("flags an overpriced deal that doesn't cover debt", () => {
    const a = analyzeDeal({ ...facts, askingPrice: 2_200_000 }, buyBox);
    expect(a.flags.some((f) => f.title === "Priced above market")).toBe(true);
    expect(a.verdict).toBe("pass");
  });

  it("can't underwrite without cash flow", () => {
    const a = analyzeDeal({ ...facts, sde: null }, buyBox);
    expect(a.flags[0].severity).toBe("critical");
    expect(a.verdict).toBe("pass");
  });

  it("applies the SOP 50 10 8.1 1.25x minimum for acquisitions (Oct 2026)", () => {
    let found = false;
    for (let price = 900_000; price <= 2_000_000; price += 25_000) {
      const a = analyzeDeal({ ...facts, askingPrice: price }, buyBox);
      const d = a.financing.dscr ?? 0;
      if (d >= 1.0 && d < 1.25) {
        found = true;
        expect(a.flags.some((f) => f.title === "Below SBA minimum coverage")).toBe(true);
        expect(a.flags.some((f) => f.title === "Debt not covered")).toBe(false);
        expect(a.verdict).not.toBe("pursue");
        break;
      }
    }
    expect(found).toBe(true);
  });

  it("requires a Quality of Earnings report at $3M+", () => {
    const big = analyzeDeal({ ...facts, askingPrice: 3_200_000, sde: 1_150_000, revenue: 6_000_000 }, { ...buyBox, maxPrice: 4_000_000, liquidCash: 600_000 });
    expect(big.flags.some((f) => f.title === "Quality of Earnings required")).toBe(true);
    const small = analyzeDeal(facts, buyBox);
    expect(small.flags.some((f) => f.title === "Quality of Earnings required")).toBe(false);
  });

  it("flags professional practices that may need a licensed owner, but not a dental lab", () => {
    const vet = analyzeDeal({ ...facts, title: "Veterinary Clinic — Jacksonville" }, buyBox);
    expect(vet.flags.some((f) => f.title === "Licensed-owner rules")).toBe(true);
    const lab = analyzeDeal({ ...facts, title: "Dental Lab — Marietta, GA" }, buyBox);
    expect(lab.flags.some((f) => f.title === "Licensed-owner rules")).toBe(false);
  });
});
