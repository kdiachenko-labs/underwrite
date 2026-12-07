import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { EXAMPLES } from "../data/examples";
import { heuristicExtract } from "./heuristic";

describe("heuristicExtract", () => {
  it("handles bugs found by virtual-user testing", () => {
    const pool = heuristicExtract("Pool Service Route — Tampa, FL. Asking $640,000. Cash flow $228,000. Owner runs one route himself. Reason for selling: Retirement", null);
    expect(pool.industry).toBe("pool_service");
    expect(pool.ownerInvolvement).toBe("full_time");
    const elec = heuristicExtract("Commercial Electrical Contractor, San Antonio, TX. Asking $3,600,000. Est. 1999. Top 2 GCs ~45% of revenue.", null);
    expect(elec.yearEstablished).toBe(1999);
    expect(elec.customerConcentrationPct).toBe(45);
    expect(heuristicExtract("Car wash. Opened 2020. Asking $1M.", null).yearEstablished).toBe(2020);
  });

  it("makes a short title from a one-line paste", () => {
    const f = heuristicExtract("HVAC company, Dallas, TX. Asking $2,100,000. Cash flow $620,000.", null);
    expect(f.title).toBe("HVAC company");
    expect(f.city).toBe("Dallas");
    expect(f.state).toBe("TX");
  });

  it("parses a typical listing page", () => {
    const f = heuristicExtract(EXAMPLES[0].text, null);
    expect(f.askingPrice).toBe(1_250_000);
    expect(f.title).toBe("Profitable Plumbing & Drain Company");
    expect(f.sde).toBe(412_000);
    expect(f.revenue).toBe(1_780_000);
    expect(f.ebitda).toBe(318_000);
    expect(f.yearEstablished).toBe(2007);
    expect(f.employees).toBe(10);
    expect(f.state).toBe("FL");
    expect(f.industry).toBe("hvac_plumbing");
    expect(f.sellerFinancingOffered).toBe(true);
    expect(f.ownerInvolvement).toBe("full_time");
    expect(f.revenueTrend).toBe("growing");
  });

  it("parses a terse broker email", () => {
    const f = heuristicExtract(EXAMPLES[1].text, null);
    expect(f.askingPrice).toBe(2_300_000);
    expect(f.sde).toBe(690_000);
    expect(f.revenue).toBe(3_100_000);
    expect(f.state).toBe("TX");
    expect(f.industry).toBe("cleaning");
    expect(f.ownerInvolvement).toBe("part_time");
    expect(f.sellerFinancingOffered).toBe(true);
    expect(f.yearEstablished).toBe(new Date().getFullYear() - 22);
    expect(f.customerConcentrationPct).toBe(48);
    expect(f.title.length).toBeLessThanOrEqual(90);
  });

  it("parses a short teaser", () => {
    const f = heuristicExtract(EXAMPLES[2].text, null);
    expect(f.askingPrice).toBe(395_000);
    expect(f.sde).toBe(290_000);
    expect(f.state).toBe("GA");
    expect(f.city).toBe("Atlanta");
    expect(f.sellerFinancingOffered).toBe(false);
    expect(f.yearEstablished).toBe(2023);
  });
});

describe("teaser formats", () => {
  it("reads a year in brackets after the label, and a stable trend", () => {
    const f = heuristicExtract("Gross Revenue (2025): $2,100,000\nSeller's Discretionary Earnings: $310,000\nRevenue has been stable for three years.", null);
    expect(f.revenue).toBe(2_100_000);
    expect(f.revenueTrend).toBe("stable");
  });

  it("does not steal the next field when SDE/EBITDA say Not Disclosed and ignores Contractors in employee counts", () => {
    const f = heuristicExtract(
      [
        "Indoor Family Play Center",
        "Irvine, CA",
        "Asking Price:",
        "$680,000",
        "Cash Flow (SDE):",
        "Not Disclosed",
        "EBITDA:",
        "Not Disclosed",
        "Gross Revenue:",
        "$620,000",
        "Established:",
        "2024",
        "Inventory:",
        "$10,000",
        "Included in asking price",
        "Employees:",
        "4 (2 Full-time, 1 Part-time, 1 Contractors)",
        "Reason for Selling:",
        "Relocating out of state",
        "Business Location",
        "Location:",
        "Irvine, CA",
      ].join("\n"),
      null,
    );
    expect(f.industry).toBe("other");
    expect(f.askingPrice).toBe(680_000);
    expect(f.revenue).toBe(620_000);
    expect(f.sde).toBeNull();
    expect(f.ebitda).toBeNull();
    expect(f.inventoryIncluded).toBe(true);
    expect(f.inventoryValue).toBe(10_000);
    expect(f.recurringRevenue).toBeNull();
    expect(f.reasonForSelling).toBe("Relocating out of state");
  });
});
