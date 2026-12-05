import { beforeAll, describe, expect, it } from "vitest";
import type { PermitRow } from "../scout/publicRecords";

process.env.UNDERWRITE_DB = ":memory:";
process.env.ANTHROPIC_API_KEY = "";
type Db = typeof import("./db");
type Scout = typeof import("./scoutDb");
type Records = typeof import("./publicRecords");
let db: Db;
let scout: Scout;
let records: Records;

beforeAll(async () => {
  db = await import("./db");
  scout = await import("./scoutDb");
  records = await import("./publicRecords");
});

const rows: PermitRow[] = [
  { taxpayer_number: "11", taxpayer_name: "LONE STAR PEST, INC.", outlet_name: "LONE STAR PEST INC", outlet_address: "1 ELM ST", outlet_city: "DALLAS", outlet_state: "TX", outlet_zip_code: "75201", outlet_naics_code: "561710", outlet_first_sales_date: "1988-01-01T00:00:00.000" },
  { taxpayer_number: "12", taxpayer_name: "BLUEBONNET AIR LLC", outlet_name: "BLUEBONNET AIR", outlet_address: "2 OAK ST", outlet_city: "HOUSTON", outlet_state: "TX", outlet_zip_code: "77002", outlet_naics_code: "238220", outlet_first_sales_date: "1999-05-01T00:00:00.000" },
];

describe("public-record import", () => {
  it("imports real records once, as estimated off-market targets", async () => {
    let where = "";
    const fake = async (w: string) => { where = w; return rows; };
    const first = await records.importTexasRecords({ industries: ["pest_control", "hvac_plumbing"], cities: ["Dallas", "Houston"], minYears: 15 }, fake);
    if ("error" in first) throw new Error(first.error);
    expect(where).toContain("outlet_city in ('DALLAS', 'HOUSTON')");
    expect(first.imported.map((x) => x.title)).toEqual(["Lone Star Pest, Inc. — Dallas", "Bluebonnet Air LLC — Houston"]);
    const imp = scout.listImports().filter((l) => l.publicRecord);
    expect(imp).toHaveLength(2);
    expect(imp[0]).toMatchObject({ sourceId: "tx_permits", market: "off", estimated: true, extraction: "estimate" });
    const again = await records.importTexasRecords({ industries: [], cities: [], minYears: 15 }, fake);
    if ("error" in again) throw new Error(again.error);
    expect(again.imported).toHaveLength(0);
    expect(again.alreadyHad).toBe(2);
  });

  it("reports a portal failure instead of throwing", async () => {
    const out = await records.importTexasRecords({ industries: [], cities: [], minYears: 0 }, async () => { throw new Error("503"); });
    expect(out).toMatchObject({ error: expect.stringMatching(/Texas open-data portal \(503\)/) });
  });

  it("sample listings are off by default; switching them on adds the fictional pool", () => {
    expect(scout.fictionalListingsOn()).toBe(false);
    const real = scout.searchableListings();
    scout.setFictionalListings(true);
    const all = scout.searchableListings().length;
    expect(real.length).toBeLessThan(all);
    expect(real.every((l) => l.imported && !l.key.startsWith("pool"))).toBe(true);
    expect(real.filter((l) => l.publicRecord)).toHaveLength(2);
    scout.setFictionalListings(false);
    expect(scout.searchableListings()).toHaveLength(real.length);
    void db;
  });
});
