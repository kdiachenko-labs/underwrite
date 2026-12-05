import { describe, expect, it } from "vitest";
import { heuristicExtract } from "../server/heuristic";
import { DEMO_PROFILES } from "../data/samples";
import { criteriaFromBuyBox } from "./criteria";
import { runScout } from "./engine";
import {
  classifyEmail, cleanSubject, dealMetrics, hasDealNumbers, looksLikeEmail, looksLikeOwnerList, ownerRowFacts, parseEmail, parseOwnerList,
  SAMPLE_INBOX, SAMPLE_OWNER_LIST, sourceForKind, splitEmail, splitListingBlocks,
} from "./inbox";
import { SOURCES } from "./sources";
import type { ScoutListing } from "./types";

const byId = (id: string) => SAMPLE_INBOX.find((e) => e.id === id)!.raw;

describe("parseEmail", () => {
  it("reads headers and the sender's name and address", () => {
    const e = parseEmail(byId("s3"));
    expect(e.fromName).toBe("Marcus Lee, Prairie M&A Group (fictional)");
    expect(e.fromAddress).toBe("marcus@prairie-ma.example");
    expect(e.subject).toMatch(/^Teaser:/);
    expect(e.body.startsWith("Hi,")).toBe(true);
  });
  it("treats text without headers as the body", () => {
    const e = parseEmail("Pool route in Phoenix, AZ. Asking $780,000, cash flow $265,000.");
    expect(e.subject).toBe("");
    expect(e.body).toMatch(/^Pool route/);
    expect(looksLikeEmail("Asking price $1M")).toBe(false);
    expect(looksLikeEmail(byId("s1"))).toBe(true);
  });
});

describe("deal numbers", () => {
  it("needs two of price, revenue and earnings to count as a business", () => {
    expect(dealMetrics("Asking Price: $2.3M | Revenue: $4.1M | Cash Flow (SDE): $720k")).toEqual(["price", "revenue", "earnings"]);
    expect(hasDealNumbers("revenue of $3.2M and $810k of SDE")).toBe(true);
    expect(hasDealNumbers("The median sale price was $640,000.")).toBe(false);
  });
  it("cleans teaser subjects into titles", () => {
    expect(cleanSubject("Fwd: Teaser: Fire & Life Safety Inspection Company — Dallas, TX (NDA for CIM)")).toBe("Fire & Life Safety Inspection Company — Dallas, TX");
    expect(cleanSubject("Re: New listing — Pool Routes")).toBe("Pool Routes");
  });
});

describe("splitting emails into listings", () => {
  it("splits a numbered broker blast and drops the greeting and signature", () => {
    const s = splitEmail(byId("s1"));
    expect(s.kind).toBe("broker_blast");
    expect(s.chunks).toHaveLength(3);
    expect(s.chunks[0].text.startsWith("Commercial HVAC Maintenance Contractor")).toBe(true);
    expect(s.chunks.every((c) => !/Unsubscribe|Best,/.test(c.text))).toBe(true);
    expect(s.chunks[0].contact).toMatch(/Gulf Coast/);
  });
  it("splits an alert digest on separator lines and takes each broker from its block", () => {
    const s = splitEmail(byId("s2"));
    expect(s.kind).toBe("alert");
    expect(s.chunks).toHaveLength(4);
    expect(s.chunks[0].text).not.toMatch(/saved search has/);
    expect(s.chunks.map((c) => c.contact)).toEqual([
      "Gulf Coast Business Advisors (fictional)", "Prairie M&A Group (fictional)", "Bluebonnet Brokerage (fictional)", "Bluebonnet Brokerage (fictional)",
    ]);
    expect(sourceForKind(s.kind)).toBe("marketplace_alerts");
  });
  it("uses the subject as the title of a single teaser", () => {
    const s = splitEmail(byId("s3"));
    expect(s.kind).toBe("teaser");
    expect(heuristicExtract(s.chunks[0].text, null)).toMatchObject({ title: "Fire & Life Safety Inspection Company", city: "Dallas", askingPrice: 2_900_000, sde: 810_000, revenue: 3_200_000 });
  });
  it("splits newsletter sections and strips their headings", () => {
    const s = splitEmail(byId("s4"));
    expect(s.kind).toBe("newsletter");
    expect(s.chunks.map((c) => heuristicExtract(c.text, null).title)).toEqual(["Residential Pest Control Routes", "Precision CNC Machine Shop"]);
  });
  it("ignores an email with no business in it", () => {
    const s = splitEmail(byId("s5"));
    expect(s.kind).toBe("not_listing");
    expect(s.chunks).toEqual([]);
  });
  it("files a referral with no price as off-market", () => {
    const s = splitEmail(byId("s6"));
    expect(s.kind).toBe("referral");
    expect(sourceForKind(s.kind)).toBe("referrals");
    const f = heuristicExtract(s.chunks[0].text, null);
    expect(f).toMatchObject({ industry: "cleaning", state: "FL", askingPrice: null, sde: 260_000 });
    expect(f.title).toMatch(/referral/);
  });
  it("classifies by content when headers are missing", () => {
    expect(classifyEmail(parseEmail("x"), [])).toBe("not_listing");
    expect(splitListingBlocks("Hello there.\n\nAsking $1M, cash flow $300k.")).toEqual(["Asking $1M, cash flow $300k."]);
  });
  it("reads every sample listing with the rules parser (no AI)", () => {
    const facts = SAMPLE_INBOX.flatMap((e) => splitEmail(e.raw).chunks).map((c) => heuristicExtract(c.text, null));
    expect(facts).toHaveLength(11);
    for (const f of facts) {
      expect(f.state).toMatch(/^[A-Z]{2}$/);
      expect(f.sde).toBeGreaterThan(100_000);
      expect(f.industry).not.toBe("other");
    }
  });
});

describe("owner lists", () => {
  const rows = parseOwnerList(SAMPLE_OWNER_LIST);
  it("parses rows and maps sources and industries", () => {
    expect(looksLikeOwnerList(SAMPLE_OWNER_LIST)).toBe(true);
    expect(looksLikeOwnerList("Title,City,State,Asking Price,Revenue")).toBe(false);
    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({ industry: "hvac_plumbing", state: "TX", founded: 1988, employees: 22, sourceId: "license_boards" });
    expect(rows[2].sourceId).toBe("sos_registry");
    expect(rows[3]).toMatchObject({ industry: "b2b_services", sourceId: "trade_assoc" });
    const ids = SOURCES.map((s) => s.id);
    for (const r of rows) expect(ids).toContain(r.sourceId);
  });
  it("turns a row into estimated facts with signals", () => {
    const { facts, signals } = ownerRowFacts(rows[0]);
    expect(facts.askingPrice).toBeGreaterThan(facts.sde!);
    expect(facts.revenue).toBeGreaterThan(facts.sde!);
    expect(facts.summary).toMatch(/estimates/);
    expect(signals[0]).toMatch(/Licence held/);
  });
});

describe("sample inbox through the Scout engine", () => {
  it("merges the same business from a broker email and an alert, and ranks the imports for Mark", () => {
    const mark = DEMO_PROFILES[1].buyBox;
    let n = 0;
    const listings: ScoutListing[] = SAMPLE_INBOX.flatMap((e) => {
      const s = splitEmail(e.raw);
      return s.chunks.map((c) => ({
        key: `imp-${++n}`, sourceId: sourceForKind(s.kind), sourceRef: `IMPORT-${n}`, market: "on" as const, daysAgo: 0,
        facts: heuristicExtract(c.text, null), estimated: false, signals: [], contact: c.contact, listingText: c.text, imported: true,
      }));
    }).filter((l) => l.facts.askingPrice != null);
    const run = runScout({ criteria: criteriaFromBuyBox(mark), buyBox: mark, listings, enabledSources: SOURCES.map((s) => s.id) });
    expect(run.funnel.duplicatesMerged).toBe(1);
    const hvac = run.hits.find((h) => h.listing.facts.city === "Houston")!;
    expect(hvac.alsoOn).toHaveLength(1);
    const titles = run.hits.map((h) => h.listing.facts.title);
    expect(titles).toEqual(expect.arrayContaining(["Fire & Life Safety Inspection Company", "Residential Pest Control Routes", "Commercial Landscape Maintenance"]));
    expect(titles).not.toContain("Neighborhood Restaurant & Bar");
    expect(run.excluded.find((e) => e.listing.facts.city === "Fort Worth")!.reasons).toContain("Underwriting says pass");
  });
});
