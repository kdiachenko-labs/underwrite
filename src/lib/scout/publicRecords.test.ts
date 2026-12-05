import { describe, expect, it } from "vitest";
import { buildTxWhere, cleanCity, groupPermitRows, industryForNaics, recordFacts, titleCase, type PermitRow } from "./publicRecords";

// Row shape copied from the Texas Comptroller dataset (jrea-zgmq); names are made up.
const row = (o: Partial<PermitRow>): PermitRow => ({
  taxpayer_number: "100", taxpayer_name: "ACME PEST CONTROL, INC.", taxpayer_state: "TX", taxpayer_organization_type: "CT",
  outlet_number: "1", outlet_name: "ACME PEST CONTROL INC", outlet_address: "100 MAIN ST", outlet_city: "DALLAS", outlet_state: "TX",
  outlet_zip_code: "75216-1234", outlet_naics_code: "561710", outlet_first_sales_date: "1990-03-01T00:00:00.000", ...o,
});

describe("public records: Texas sales-tax permits", () => {
  it("maps NAICS codes to industries by longest prefix", () => {
    expect(industryForNaics("561710")).toBe("pest_control");
    expect(industryForNaics("238220")).toBe("hvac_plumbing");
    expect(industryForNaics("238160")).toBe("construction");
    expect(industryForNaics("722511")).toBe("restaurant");
    expect(industryForNaics("999999")).toBeNull();
    expect(industryForNaics(undefined)).toBeNull();
  });

  it("builds a filter that keeps companies only, in Texas, in the right industries, cities and age", () => {
    const w = buildTxWhere({ industries: ["pest_control"], cities: ["Dallas", "O'Donnell", "Fort Worth; DROP"], minYears: 15, today: "2026-11-30" });
    expect(w).toContain("starts_with(taxpayer_organization_type, 'C')");
    expect(w).toContain("taxpayer_state='TX'");
    expect(w).toContain("outlet_naics_code=561710");
    expect(w).not.toContain("238220");
    expect(w).toContain("outlet_city in ('DALLAS', 'O''DONNELL', 'FORT WORTH DROP')");
    expect(w).toContain("outlet_first_sales_date <= '2011-11-30T00:00:00'");
    const open = buildTxWhere({ industries: [], cities: [], minYears: 0, today: "2026-11-30" });
    expect(open).toContain("561710");
    expect(open).toContain("outlet_naics_code between 236100 and 236199");
    expect(open).not.toContain("440000"); // retail left out when industry is open
    expect(open).not.toContain("outlet_city");
    expect(cleanCity("  san   antonio ")).toBe("SAN ANTONIO");
  });

  it("groups locations per company, drops chains and unknown industries, oldest first", () => {
    const rows = [
      row({ taxpayer_number: "1", outlet_first_sales_date: "2001-01-01T00:00:00.000" }),
      row({ taxpayer_number: "1", outlet_number: "2", outlet_first_sales_date: "1995-06-01T00:00:00.000", outlet_city: "PLANO" }),
      row({ taxpayer_number: "2", outlet_name: "OLD HVAC CO", outlet_naics_code: "238220", outlet_first_sales_date: "1980-01-01T00:00:00.000" }),
      ...Array.from({ length: 6 }, (_, i) => row({ taxpayer_number: "3", outlet_number: String(i), outlet_name: "BIG CHAIN" })),
      row({ taxpayer_number: "4", outlet_naics_code: "999999" }),
      row({ taxpayer_number: "5", outlet_first_sales_date: undefined }),
    ];
    const t = groupPermitRows(rows, "2026-11-30");
    expect(t.map((x) => x.recordId)).toEqual(["2", "1"]);
    expect(t[1]).toMatchObject({ outlets: 2, city: "Plano", since: "1995-06-01", years: 31, zip: "75216", industry: "pest_control" });
    expect(t[0].business).toBe("Old HVAC Co");
  });

  it("turns a record into clearly estimated off-market facts", () => {
    const [t] = groupPermitRows([row({})], "2026-11-30");
    const { facts, signals, text } = recordFacts(t);
    expect(facts.title).toBe("Acme Pest Control, Inc. — Dallas");
    expect(facts).toMatchObject({ state: "TX", city: "Dallas", yearEstablished: 1990, employees: null, industry: "pest_control" });
    expect(facts.askingPrice).toBeGreaterThan(0);
    expect(facts.summary).toMatch(/not for sale/);
    expect(facts.summary).toMatch(/estimates/);
    expect(facts.sourceUrl).toContain("taxpayer_number=100");
    expect(signals[0]).toMatch(/since 1990 \(36 years\).*succession/);
    expect(text).toContain("taxpayer 100");
  });

  it("title-cases legal names", () => {
    expect(titleCase("S & B PEST CONTROL, INC.")).toBe("S & B Pest Control, Inc.");
    expect(titleCase("DFW HVAC SERVICES OF TEXAS LLC")).toBe("DFW HVAC Services of Texas LLC");
  });
});

describe("sizing a record at the buyer's target", () => {
  it("uses the middle of the price range at the industry multiple, never below the buyer's minimum cash flow", async () => {
    const { sizeAtTarget } = await import("./publicRecords");
    const s = sizeAtTarget("pest_control", { minPrice: 1_000_000, maxPrice: 3_000_000, minSde: 300_000 });
    expect(s.sde).toBe(570_000); // $2M mid / 3.5x
    expect(s.value).toBe(2_000_000);
    expect(sizeAtTarget("pest_control", { minPrice: 300_000, maxPrice: 500_000, minSde: 250_000 }).sde).toBe(250_000);
  });

  it("says so in the summary when sized at the target", () => {
    const [t] = groupPermitRows([row({})], "2026-11-30");
    const { facts } = recordFacts(t, { minPrice: 1_000_000, maxPrice: 3_000_000, minSde: 300_000 });
    expect(facts.summary).toMatch(/Size unknown.*your target size \(about \$570k cash flow\)/);
    expect(facts.askingPrice).toBe(2_000_000);
  });
});

describe("names", () => {
  it("restores a location name the state truncated from the legal name", async () => {
    const { fullName } = await import("./publicRecords");
    expect(fullName("BOB JAY HEATING, AIR CONDITIONING & PLUMBING SERVI", "BOB JAY HEATING, AIR CONDITIONING & PLUMBING SERVICES, INC.")).toBe("BOB JAY HEATING, AIR CONDITIONING & PLUMBING SERVICES, INC.");
    expect(fullName("ACME PEST", "SMITH HOLDINGS LLC")).toBe("ACME PEST");
    expect(fullName("", "SMITH HOLDINGS LLC")).toBe("SMITH HOLDINGS LLC");
  });
});
