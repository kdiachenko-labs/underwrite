import { describe, expect, it } from "vitest";
import { completeFacts, runDealCheck } from "./index";
import { irr, schedule } from "./lbo";

const hvac = completeFacts({ title: "HVAC service company, Tampa", industry: "hvac_plumbing", state: "FL", askingPrice: 1_400_000, revenue: 2_600_000, sde: 520_000, yearEstablished: 2004, employees: 14, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, customerConcentrationPct: 6, leaseInfo: "5 years left plus a 5-year option", reasonForSelling: "Retirement" });
const overpriced = completeFacts({ title: "Boutique retail store", industry: "retail", askingPrice: 900_000, revenue: 1_000_000, sde: 160_000, ownerInvolvement: "full_time", revenueTrend: "declining" });

describe("PE math", () => {
  it("IRR and loan schedules are right", () => {
    expect(irr([-100, 0, 0, 0, 0, 161.051])!).toBeCloseTo(0.1, 4);
    const s = schedule(1_000_000, 10, 10, true, 10);
    expect(s[9].end).toBeLessThan(1);
    expect(s.reduce((a, y) => a + y.principal, 0)).toBeCloseTo(1_000_000, -1);
    const standby = schedule(100_000, 6, 10, false, 2);
    expect(standby[1].end).toBeGreaterThan(112_000); // accrues, no payments
  });
});

describe("Deal Check pipeline", () => {
  it("rates a fairly priced, recurring HVAC business as a good deal and explains the returns", () => {
    const c = runDealCheck(hvac);
    expect(["good", "good_at_lower_price"]).toContain(c.decision);
    const lbo = c.pe.lbo!;
    // The bridge explains the whole gain.
    const gain = lbo.years.reduce((a, y) => a + y.cashToEquity, 0) + lbo.exitEquity - lbo.equity;
    expect(lbo.bridge.reduce((a, b) => a + b.value, 0)).toBeCloseTo(gain, 0);
    expect(lbo.exitSdeMultiple).toBeLessThanOrEqual(lbo.entrySdeMultiple + 1e-9);
    expect(c.suggestions.openingOffer!).toBeLessThanOrEqual(c.suggestions.walkAway!);
    expect(c.memo.thesis).toMatch(/Open around/);
  });

  it("passes on an overpriced, declining store and haircuts its cash flow", () => {
    const c = runDealCheck(overpriced);
    expect(c.pe.qoe.haircutPct).toBeGreaterThan(0);
    expect(c.decision).toBe("pass");
  });

  it("says it can't judge without the asking price or cash flow", () => {
    const c = runDealCheck(completeFacts({ title: "Mystery", industry: "cleaning", revenue: 800_000 }));
    expect(c.decision).toBe("insufficient");
    expect(c.pe.lbo).toBeNull();
    expect(c.memo.thesis).toMatch(/can't value/);
  });
});

describe("listings with gaps", () => {
  it("values an EBITDA-only, unpriced newsletter deal instead of giving up", () => {
    const c = runDealCheck(completeFacts({ title: "Refrigerated trucking", industry: "transportation", state: "UT", revenue: 10_000_000, ebitda: 3_750_000 }));
    expect(c.priceEstimated).toBe(true);
    expect(c.adjustments.join(" ")).toMatch(/No SDE stated.*No asking price/);
    expect(c.decision).not.toBe("insufficient");
    expect(c.pe.lbo).not.toBeNull();
  });
});

describe("money format", () => {
  it("keeps the zeros in $10M and $20M", async () => {
    const { fmtMoney } = await import("../format");
    expect(fmtMoney(10_000_000, { compact: true })).toBe("$10M");
    expect(fmtMoney(20_400_000, { compact: true })).toBe("$20M");
    expect(fmtMoney(1_500_000, { compact: true })).toBe("$1.5M");
    expect(fmtMoney(2_000_000, { compact: true })).toBe("$2M");
  });
});
