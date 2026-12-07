import { beforeAll, describe, expect, it, vi } from "vitest";
import { createMockSupabaseStore } from "../../test/mockSupabase";

process.env.ANTHROPIC_API_KEY = "";

const store = createMockSupabaseStore();
let activeUserId = "user-a";

vi.mock("../supabase/auth", () => ({
  requireAuth: async () => ({
    supabase: store.clientFor(activeUserId),
    user: { id: activeUserId, email: `${activeUserId}@example.com`, user_metadata: {} },
    userId: activeUserId,
  }),
  getCurrentUser: async () => ({ id: activeUserId, email: `${activeUserId}@example.com`, user_metadata: {} }),
}));

type Db = typeof import("./db");
type Scout = typeof import("./scoutDb");
type Inbox = typeof import("./scoutInbox");
let db: Db;
let scout: Scout;
let inbox: Inbox;

beforeAll(async () => {
  db = await import("./db");
  scout = await import("./scoutDb");
  inbox = await import("./scoutInbox");
});

describe("sample inbox import", () => {
  it("imports the fictional inbox, marks it as sample, and re-running replaces it", async () => {
    const first = await inbox.runSampleInbox();
    const n = first.results.reduce((s, r) => s + r.imported.length, 0);
    expect(n).toBe(18); // 11 businesses from the emails (one is a referral) + 7 owner-list rows
    expect(first.results.find((r) => r.emailId === "s5")!.imported).toEqual([]);
    const imports = await scout.listImports();
    expect(imports).toHaveLength(n);
    expect(imports.every((i) => i.meta.sample)).toBe(true);
    expect(await scout.countRealImports()).toBe(0);
    const owner = imports.find((i) => i.meta.emailKind === "owner_list")!;
    expect(owner).toMatchObject({ market: "off", estimated: true, extraction: "estimate" });
    const referral = imports.find((i) => i.sourceId === "referrals")!;
    expect(referral.market).toBe("off");
    expect(referral.facts.askingPrice).toBeGreaterThan(0);
    expect(imports.find((i) => i.sourceId === "marketplace_alerts")!.contact).toMatch(/fictional/);
    const again = await inbox.runSampleInbox();
    expect(again.removed).toBe(n);
    expect(await scout.listImports()).toHaveLength(n);
    expect(await scout.deleteSampleImports()).toBe(n);
    expect(await scout.listImports()).toHaveLength(0);
  });

  it("splits a pasted email the same way as the sample inbox, as your own deal flow", async () => {
    const out = await inbox.importText("Subject: Two listings\n\n1) Pool Service Routes\nLocation: Phoenix, AZ\nAsking Price: $780,000 | Cash Flow: $265,000\n\n2) Laundromat with Wash-Dry-Fold\nLocation: Tucson, AZ\nAsking Price: $420,000 | Cash Flow: $140,000\n", "broker_inbox");
    expect("results" in out && out.results[0].imported.map((i) => i.title)).toEqual(["Pool Service Routes", "Laundromat with Wash-Dry-Fold"]);
    expect(await scout.countRealImports()).toBe(2);
  });

  it("uses EBITDA as cash flow when that's all a newsletter gives, and estimates a missing price", async () => {
    const csv = "Title,Location,Asking Price,EBITDA,Revenue,Established\nLandscaping Company,South Carolina,,375000,1300000,2012\nGasket Manufacturer,Texas,1600000,416131,2390000,1980";
    const out = await inbox.importText(csv, "smb_deal_hunter");
    if ("error" in out) throw new Error(out.error);
    const [land, gasket] = out.results.flatMap((r) => r.imported);
    expect(land).toMatchObject({ sde: 375_000, market: "off" });
    expect(land.price).toBeGreaterThan(0);
    expect(gasket).toMatchObject({ sde: 416_131, price: 1_600_000, market: "on" });
    const row = (await scout.listImports()).find((l) => l.importId === land.id)!;
    expect(row.estimated).toBe(true);
    expect(row.facts.summary).toMatch(/stated EBITDA/);
  });
});

describe("multi-user isolation and pipeline", () => {
  it("starts empty and not set up; the buy box and main search follow setup", async () => {
    expect(await db.isSetUp()).toBe(false);
    expect(await db.listDeals()).toEqual([]);
    const bb = { ...(await db.getBuyBox()), states: ["TX"], industries: ["hvac_plumbing"] };
    await db.saveBuyBox(bb);
    const id = await scout.ensureMainSearch(bb);
    expect(await db.isSetUp()).toBe(true);
    expect(await scout.ensureMainSearch(bb)).toBe(id);
    expect((await scout.getSearch(id))!.criteria).toMatchObject({ states: ["TX"], industries: ["hvac_plumbing"] });
  });

  it("buy-box searches follow the buy box; typed searches keep their own filters", async () => {
    const main = (await scout.mainSearch())!;
    const typed = await scout.createSearch({ name: "Pest in Houston", query: "pest control Houston", criteria: { ...main.criteria, industries: ["pest_control"] }, cadence: "weekly" });
    const before = (await scout.getSearch(typed))!;
    const n = await scout.syncBuyBoxSearches({ ...(await db.getBuyBox()), states: ["NV"], industries: ["car_wash"] });
    expect(n).toBe(1);
    expect((await scout.mainSearch())!.criteria).toMatchObject({ states: ["NV"], industries: ["car_wash"] });
    expect((await scout.getSearch(typed))!.criteria).toEqual(before.criteria);
  });

  it("sample deals load and remove cleanly, leaving your own deals", async () => {
    const mine = await db.createDeal({ sourceType: "text", sourceUrl: null, listingText: "x", facts: db.SAMPLE_LISTINGS[0].facts, extraction: "rules" });
    expect(await db.addSamplePipeline()).toBe(4);
    expect(await db.addSamplePipeline()).toBe(0);
    expect(await db.hasSampleDeals()).toBe(true);
    expect(await db.deleteSampleDeals()).toBe(4);
    expect((await db.listDeals()).map((d) => d.id)).toEqual([mine]);
  });

  it("isolates one user's deals, buy box and imports from another user", async () => {
    const userADeals = await db.listDeals();
    expect(userADeals.length).toBeGreaterThan(0);

    activeUserId = "user-b";
    expect(await db.isSetUp()).toBe(false);
    expect(await db.listDeals()).toEqual([]);
    expect(await scout.listImports()).toEqual([]);
    expect(await db.getDeal(userADeals[0].id)).toBeNull();

    const userBDeal = await db.createDeal({ sourceType: "text", sourceUrl: null, listingText: "b", facts: db.SAMPLE_LISTINGS[1].facts, extraction: "rules" });
    expect((await db.listDeals()).map((d) => d.id)).toEqual([userBDeal]);

    activeUserId = "user-a";
    expect(await db.getDeal(userBDeal)).toBeNull();
  });

  it("keeps a deal's activity, ticked tasks and drafts, and drops them with the deal", async () => {
    const id = (await db.listDeals())[0].id;
    await db.updateDeal(id, { status: "loi", doneTasks: ["loi:Ask for a seller note"] });
    await db.addDealEvent(id, "status", "Moved to Offer / LOI");
    expect(await db.getDeal(id)).toMatchObject({ status: "loi", doneTasks: ["loi:Ask for a seller note"] });
    expect((await db.listDealEvents(id)).map((e) => e.kind)).toEqual(["status", "created"]);
    await scout.saveDraft(id, { draftId: "broker_intro", subject: "S", body: "B", approved: true });
    expect((await scout.listDrafts(id)).broker_intro.approvedAt).not.toBeNull();
    expect(await scout.countApprovedDrafts()).toBe(1);
    await scout.saveDraft(id, { draftId: "broker_intro", subject: "S2", body: "B2", approved: false });
    expect((await scout.listDrafts(id)).broker_intro).toMatchObject({ body: "B2", approvedAt: null });
    await db.deleteDeal(id);
    expect(await scout.listDrafts(id)).toEqual({});
    expect(await db.listDealEvents(id)).toEqual([]);
  });
});
