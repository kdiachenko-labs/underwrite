import { describe, expect, it } from "vitest";
import { DEMO_PROFILES } from "../data/samples";
import { criteriaFromBuyBox, EMPTY_CRITERIA, parseQuery, sanitizeCriteria } from "./criteria";
import { dedupe, hardFilter, isSameBusiness, runScout } from "./engine";
import { buildDealPath, financeability, nextBestAction, type Tone } from "./path";
import { scoutPool } from "./pool";
import { SOURCES } from "./sources";
import { analyzeDeal } from "../engine/analyze";

const jess = DEMO_PROFILES[0].buyBox;
const mark = DEMO_PROFILES[1].buyBox;
const ALL = SOURCES.map((s) => s.id);

describe("scout pool", () => {
  const pool = scoutPool();
  it("is deterministic and mixes on- and off-market listings from many sources", () => {
    expect(scoutPool()).toBe(pool);
    expect(pool.length).toBeGreaterThan(150);
    expect(new Set(pool.map((l) => l.key)).size).toBe(pool.length);
    expect(new Set(pool.map((l) => l.sourceId)).size).toBeGreaterThanOrEqual(12);
    expect(pool.some((l) => l.market === "off" && l.estimated && l.signals.length)).toBe(true);
  });
  it("every listing points at a catalogued source", () => {
    for (const l of pool) expect(ALL).toContain(l.sourceId);
  });
});

describe("de-duplication", () => {
  const pool = scoutPool();
  it("merges re-posts of the same business across marketplaces", () => {
    const reposts = pool.filter((l) => l.key.endsWith("d"));
    expect(reposts.length).toBeGreaterThan(3);
    const groups = dedupe(pool);
    for (const r of reposts) {
      const g = groups.find((x) => [x.lead, ...x.copies].some((c) => c.key === r.key))!;
      expect(g.copies.length).toBeGreaterThanOrEqual(1);
    }
  });
  it("never merges off-market targets or listings from the same source", () => {
    const off = pool.filter((l) => l.market === "off");
    expect(isSameBusiness(off[0], off[0])).toBe(false);
  });
});

describe("hard filters", () => {
  const l = scoutPool().find((x) => x.key === "s01")!; // San Antonio HVAC, $3.4M
  it("explains why a listing is excluded", () => {
    expect(hardFilter(l, { ...EMPTY_CRITERIA, states: ["FL"], includeRemote: false })).toContain("Location outside search");
    expect(hardFilter(l, { ...EMPTY_CRITERIA, maxPrice: 2_000_000 })).toContain("Price above range");
    expect(hardFilter(l, { ...EMPTY_CRITERIA, industries: ["pest_control"] })).toContain("Industry not in search");
    expect(hardFilter(l, { ...EMPTY_CRITERIA, keywords: "maintenance agreements" })).toEqual([]);
    expect(hardFilter(l, { ...EMPTY_CRITERIA, markets: ["off"] })).toContain("Listed deals not included");
  });
});

describe("runScout", () => {
  it("finds a ranked shortlist for each persona that respects their buy box", () => {
    for (const bb of [jess, mark]) {
      const run = runScout({ criteria: criteriaFromBuyBox(bb), buyBox: bb, listings: scoutPool(), enabledSources: ALL });
      expect(run.hits.length).toBeGreaterThan(3);
      expect(run.funnel.scanned).toBe(scoutPool().length);
      expect(run.funnel.duplicatesMerged).toBeGreaterThan(0);
      for (const h of run.hits) {
        if (h.listing.facts.state) expect(bb.states).toContain(h.listing.facts.state);
        expect(bb.excludedIndustries).not.toContain(h.listing.facts.industry);
        expect(h.analysis.verdict).not.toBe("pass");
        expect(h.reasons.length).toBeGreaterThan(0);
      }
      const scores = run.hits.map((h) => h.score);
      expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    }
  });
  it("explains an empty result with near misses and what to loosen", () => {
    const run = runScout({ criteria: { ...EMPTY_CRITERIA, industries: ["car_wash"], states: ["WA"], includeRemote: false }, buyBox: mark, listings: scoutPool(), enabledSources: ALL });
    expect(run.hits).toHaveLength(0);
    expect(run.nearMisses.length).toBeGreaterThan(0);
    expect(run.nearMisses.every((m) => m.reason === "Location outside search")).toBe(true);
    expect(run.loosen[0].reason).toBe("Location outside search");
  });
  it("only scans enabled sources", () => {
    const run = runScout({ criteria: EMPTY_CRITERIA, buyBox: mark, listings: scoutPool(), enabledSources: ["bizbuysell"] });
    expect(Object.keys(run.funnel.bySource)).toEqual(["bizbuysell"]);
  });
  it("hides dismissed listings and marks new ones", () => {
    const base = { criteria: criteriaFromBuyBox(mark), buyBox: mark, listings: scoutPool(), enabledSources: ALL };
    const first = runScout(base);
    const top = first.hits[0].listing.key;
    const second = runScout({ ...base, dismissed: new Set([top]), seenKeys: new Set(first.hits.slice(1).map((h) => h.listing.key)) });
    expect(second.hits.some((h) => h.listing.key === top)).toBe(false);
    expect(second.funnel.dismissed).toBe(1);
    expect(second.hits.every((h) => h.isNew === false)).toBe(true);
  });
  it("ranks off-market targets with low confidence", () => {
    const run = runScout({ criteria: { ...criteriaFromBuyBox(mark), markets: ["off"] }, buyBox: mark, listings: scoutPool(), enabledSources: ALL });
    expect(run.hits.length).toBeGreaterThan(0);
    expect(run.hits.every((h) => h.confidence === "low" && h.listing.market === "off")).toBe(true);
  });
});

describe("parseQuery", () => {
  it("reads a typed search", () => {
    const { patch } = parseQuery("HVAC or pest control in Texas, OK under $3M with seller financing, $500k+ SDE, recurring");
    expect(patch.industries).toEqual(expect.arrayContaining(["hvac_plumbing", "pest_control"]));
    expect(patch.states).toEqual(expect.arrayContaining(["TX", "OK"]));
    expect(patch.maxPrice).toBe(3_000_000);
    expect(patch.minSde).toBe(500_000);
    expect(patch.sellerFinancing).toBe("required");
    expect(patch.recurringOnly).toBe(true);
  });
  it("handles ranges, exclusions and off-market", () => {
    const { patch } = parseQuery("home services in the southeast $1-2.5M, no restaurants, include off-market, 10+ years");
    expect(patch.minPrice).toBe(1_000_000);
    expect(patch.maxPrice).toBe(2_500_000);
    expect(patch.excludedIndustries).toContain("restaurant");
    expect(patch.industries).toContain("landscaping");
    expect(patch.states).toContain("GA");
    expect(patch.markets).toEqual(["on", "off"]);
    expect(patch.minYears).toBe(10);
  });
  it("doesn't read SDE amounts as prices or English words as states", () => {
    const { patch } = parseQuery("machine shop over $300k SDE or more");
    expect(patch.minPrice).toBeUndefined();
    expect(patch.minSde).toBe(300_000);
    expect(patch.industries).toEqual(["manufacturing"]);
    expect(patch.states).toBeUndefined();
  });
});

describe("sanitizeCriteria", () => {
  it("drops unknown values from untrusted input", () => {
    const c = sanitizeCriteria({ industries: ["hvac_plumbing", "<script>"], states: ["TX", "ZZ"], minPrice: -5, verdicts: ["bogus"], markets: [] });
    expect(c.industries).toEqual(["hvac_plumbing"]);
    expect(c.states).toEqual(["TX"]);
    expect(c.minPrice).toBeNull();
    expect(c.verdicts).toEqual(["pursue", "dig_deeper"]);
    expect(c.markets).toEqual(["on", "off"]);
  });
});

describe("deal path", () => {
  const listing = scoutPool().find((x) => x.key === "s02")!;
  const a = analyzeDeal(listing.facts, mark);
  it("drafts broker, seller and lender messages for a listed deal, and tracks the stage", () => {
    const path = buildDealPath({ analysis: a, buyBox: mark, buyerName: "Mark — experienced acquirer", market: "on", status: "contacted" });
    expect(path.map((s) => s.key)).toEqual(["contact", "review", "lender", "loi", "diligence", "close"]);
    expect(path.find((s) => s.state === "current")!.key).toBe("lender");
    const drafts = path.flatMap((s) => s.drafts);
    expect(drafts.map((d) => d.id)).toEqual(["broker_intro", "broker_followup", "doc_request", "seller_questions", "lender_precheck"]);
    expect(drafts[0].body).toContain("Mark");
    expect(drafts[0].body).not.toContain("experienced acquirer");
  });
  it("starts off-market deals with an owner letter that includes an opt-out", () => {
    const off = scoutPool().find((x) => x.market === "off")!;
    const path = buildDealPath({ analysis: analyzeDeal(off.facts, mark), buyBox: mark, buyerName: "Mark", market: "off" });
    expect(path[0].key).toBe("approach");
    expect(path[0].state).toBe("current");
    expect(path[0].drafts[1].body).toMatch(/no thanks/);
  });
});

describe("outreach tone", () => {
  const listing = scoutPool().find((x) => x.key === "s02")!;
  const a = analyzeDeal(listing.facts, mark);
  const intro = (tone: Tone) => buildDealPath({ analysis: a, buyBox: mark, buyerName: "Mark", market: "on", tone })[0].drafts[0].body;
  it("changes the wording but never the numbers", () => {
    const [warm, direct, formal] = (["warm", "direct", "formal"] as Tone[]).map(intro);
    expect(new Set([warm, direct, formal]).size).toBe(3);
    expect(formal).toMatch(/^Dear \[Name\],/);
    expect(direct).toMatch(/I'm interested in/);
    const money = (t: string) => t.match(/\$[\d,.]+[kM]?/g);
    expect(money(direct)).toEqual(money(warm));
    expect(money(formal)).toEqual(money(warm));
  });
  it("keeps the opt-out in every tone of the owner follow-up", () => {
    const off = scoutPool().find((x) => x.market === "off")!;
    for (const tone of ["warm", "direct", "formal"] as Tone[]) {
      const path = buildDealPath({ analysis: analyzeDeal(off.facts, mark), buyBox: mark, buyerName: "Mark", market: "off", tone });
      expect(path[0].drafts.find((d) => d.id === "owner_followup")!.body).toMatch(/no thanks/);
      expect(path[1].drafts[0].id).toBe("owner_nda");
    }
  });
  it("leaves internal import references and inbox source names out of broker emails", () => {
    const d = buildDealPath({ analysis: a, buyBox: mark, buyerName: "Mark", market: "on", sourceLabel: "Broker email inbox", sourceRef: "IMPORT-7" })[0].drafts[0];
    expect(d.subject).not.toMatch(/IMPORT/);
    expect(d.body).not.toMatch(/inbox/i);
  });
});

describe("financeability", () => {
  it("says whether SBA works at the asking price and the highest price that does", () => {
    const listing = scoutPool().find((x) => x.key === "s02")!;
    const ok = financeability(analyzeDeal(listing.facts, mark));
    expect(ok.status === "financeable" || ok.status === "tight").toBe(true);
    expect(ok.maxPrice!).toBeGreaterThanOrEqual(listing.facts.askingPrice!);
    const pricey = analyzeDeal({ ...listing.facts, askingPrice: listing.facts.sde! * 7 }, mark);
    const no = financeability(pricey);
    expect(no.status).toBe("not_at_asking");
    expect(no.maxPrice!).toBeLessThan(pricey.structure.purchasePrice);
    expect(analyzeDeal({ ...listing.facts, askingPrice: no.maxPrice! }, mark).financing.dscr!).toBeGreaterThanOrEqual(1.25);
    expect(financeability(analyzeDeal({ ...listing.facts, sde: null }, mark)).status).toBe("unknown");
  });
  it("never suggests a price whose SBA loan would exceed the $5M 7(a) cap", () => {
    const listing = scoutPool().find((x) => x.key === "s01")!;
    const rich = analyzeDeal({ ...listing.facts, sde: 2_500_000, revenue: 9_000_000, askingPrice: 4_000_000 }, mark);
    const f = financeability(rich);
    expect(f.maxPrice).not.toBeNull();
    expect(analyzeDeal({ ...listing.facts, sde: 2_500_000, revenue: 9_000_000, askingPrice: f.maxPrice! }, mark).financing.withinSbaCap).toBe(true);
    expect(analyzeDeal({ ...listing.facts, sde: 2_500_000, revenue: 9_000_000, askingPrice: f.maxPrice! + 200_000 }, mark).financing.withinSbaCap).toBe(false);
  });
  it("is attached to every Scout hit", () => {
    const run = runScout({ criteria: criteriaFromBuyBox(mark), buyBox: mark, listings: scoutPool(), enabledSources: ALL });
    expect(run.hits.every((h) => h.financeability.label.length > 0)).toBe(true);
  });
});

describe("next best action", () => {
  const listing = scoutPool().find((x) => x.key === "s02")!;
  const a = analyzeDeal(listing.facts, mark);
  const next = (status: Parameters<typeof buildDealPath>[0]["status"], market: "on" | "off" = "on", an = a) =>
    nextBestAction(buildDealPath({ analysis: an, buyBox: mark, buyerName: "Mark", market, status, dealId: 1 }), an, market);
  it("follows the deal through its stages, pointing at the right draft", () => {
    expect(next("new")).toMatchObject({ stageKey: "contact", draftId: "broker_intro" });
    expect(next("reviewing")).toMatchObject({ stageKey: "review", draftId: "doc_request" });
    expect(next("contacted")).toMatchObject({ stageKey: "lender", draftId: "lender_precheck" });
    expect(next("loi")).toMatchObject({ stageKey: "loi", href: "/deals/1/loi" });
    expect(next("diligence")!.stageKey).toBe("diligence");
    expect(next("closed")).toBeNull();
    expect(next("new", "off")).toMatchObject({ stageKey: "approach", draftId: "owner_letter" });
    expect(next("reviewing", "off")).toMatchObject({ stageKey: "first_call", draftId: "owner_nda" });
  });
  it("tells the buyer to re-price when the deal can't be financed at asking", () => {
    const pricey = analyzeDeal({ ...listing.facts, askingPrice: listing.facts.sde! * 7 }, mark);
    const n = next("contacted", "on", pricey)!;
    expect(n.title).toMatch(/what price works/);
    expect(n.why).toMatch(/1\.25x/);
  });
});

describe("truthful drafts", () => {
  const listing = scoutPool().find((x) => x.key === "s02")!;
  const intro = (bb: typeof mark) => {
    const path = buildDealPath({ analysis: analyzeDeal(listing.facts, bb), buyBox: bb, buyerName: "Mark", market: "on", status: "new" });
    return path.flatMap((s) => s.drafts);
  };
  it("never claims a lender, past deals or proof of funds the buyer hasn't confirmed", () => {
    const body = intro(mark).find((d) => d.id === "broker_intro")!.body;
    expect(body).not.toMatch(/lender ready|bought and run|proof of funds available/i);
    expect(body).toContain("[One line about your background]");
    expect(body).not.toMatch(/tax returns/i);
  });
  it("uses what the buyer confirmed, and 'we' for a team", () => {
    const body = intro({ ...mark, lenderName: "First Coast Bank", acquisitionsDone: 2, proofOfFunds: true, buyingAsTeam: true }).find((d) => d.id === "broker_intro")!.body;
    expect(body).toContain("already working with First Coast Bank");
    expect(body).toContain("We've completed 2 acquisitions");
    expect(body).toContain("We're actively looking");
  });
  it("drops SBA wording for a buyer who isn't SBA-eligible", () => {
    const bb = { ...mark, sbaEligible: false };
    const a = analyzeDeal(listing.facts, bb);
    expect(financeability(a).status).toBe("not_eligible");
    const drafts = intro(bb);
    expect(drafts.find((d) => d.id === "broker_intro")!.body).toContain("not SBA");
    expect(drafts.find((d) => d.id === "lender_precheck")!.subject).not.toMatch(/SBA/);
  });
  it("has no lender pre-check on estimates", () => {
    const off = scoutPool().find((x) => x.market === "off")!;
    const path = buildDealPath({ analysis: analyzeDeal(off.facts, mark), buyBox: mark, buyerName: "Mark", market: "off", status: "new" });
    expect(path.flatMap((s) => s.drafts).some((d) => d.id === "lender_precheck")).toBe(false);
  });
});
