import { beforeAll, describe, expect, it, vi } from "vitest";
import type { PermitRow } from "../scout/publicRecords";
import { createMockSupabaseStore } from "../../test/mockSupabase";

process.env.ANTHROPIC_API_KEY = "";

const store = createMockSupabaseStore();
vi.mock("../supabase/auth", () => ({
  requireAuth: async () => ({
    supabase: store.clientFor("user-tx"),
    user: { id: "user-tx", email: "tx@example.com", user_metadata: {} },
    userId: "user-tx",
  }),
  getCurrentUser: async () => ({ id: "user-tx", email: "tx@example.com", user_metadata: {} }),
}));

type Scout = typeof import("./scoutDb");
type Records = typeof import("./publicRecords");
let scout: Scout;
let records: Records;

beforeAll(async () => {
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
    const imp = (await scout.listImports()).filter((l) => l.publicRecord);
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

  it("sample listings are off by default; switching them on adds the fictional pool", async () => {
    expect(await scout.fictionalListingsOn()).toBe(false);
    const real = await scout.searchableListings();
    await scout.setFictionalListings(true);
    const all = (await scout.searchableListings()).length;
    expect(real.length).toBeLessThan(all);
    expect(real.every((l) => l.imported && !l.key.startsWith("pool"))).toBe(true);
    expect(real.filter((l) => l.publicRecord)).toHaveLength(2);
    await scout.setFictionalListings(false);
    expect(await scout.searchableListings()).toHaveLength(real.length);
  });
});
