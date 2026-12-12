import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { AREA_REGISTRIES } from "./areaRegistries";
import { LIVE_BROKERS, marketplaceLaunchLinks } from "./brokerDirectory";
import { assessSuccession, ownerVerificationLinks } from "./succession";
import {
  detectState,
  parseBenjaminRossHtml,
  parseCalderHtml,
  parseDollar,
  parseGenericBrokerHtml,
  parseSynergyHtml,
  parseVikingHtml,
  parseWebsiteClosersHtml,
} from "../server/brokerSearch";

describe("retirement & succession readiness scoring", () => {
  it("flags explicit retirement listings as high tier", () => {
    const res = assessSuccession({ text: "Profitable HVAC company, owner is ready to retire after 22 years.", currentYear: 2026 });
    expect(res.explicitRetirement).toBe(true);
    expect(res.tier).toBe("high");
    expect(res.label).toBe("Retiring owner");
    expect(res.score).toBeGreaterThanOrEqual(60);
  });

  it("scores 35-year independent companies with public officer as high retirement likelihood", () => {
    const res = assessSuccession({
      yearEstablished: 1991,
      outlets: 1,
      officerName: "Joseph G. Petrush",
      currentYear: 2026,
    });
    expect(res.tier).toBe("high");
    expect(res.score).toBe(75);
    expect(res.impliedOwnerStage).toContain("35 yrs");
    expect(res.impliedOwnerStage).toContain("60–75+");
    expect(res.signals.some((s) => s.includes("Joseph G. Petrush"))).toBe(true);
  });

  it("keeps young businesses low tier without retirement clues", () => {
    const res = assessSuccession({ yearEstablished: 2022, outlets: 1, currentYear: 2026 });
    expect(res.tier).toBe("low");
    expect(res.score).toBeLessThan(40);
  });

  it("builds legal Google and LinkedIn owner verification links", () => {
    const links = ownerVerificationLinks("Acme Heating & Cooling, Inc.", "Albany", "NY", "John Doe");
    expect(links.googleOwner).toContain("google.com/search");
    expect(links.googleOwner).toContain("John%20Doe");
    expect(links.linkedIn).toContain("linkedin.com");
  });
});

describe("broker HTML parsers and marketplace links", () => {
  it("parses dollar formats cleanly and ignores non-disclosed labels", () => {
    expect(parseDollar("$1,400,000")).toBe(1_400_000);
    expect(parseDollar("$1.25M")).toBe(1_250_000);
    expect(parseDollar("$450k")).toBe(450_000);
    expect(parseDollar("Market Price")).toBeNull();
    expect(parseDollar("Open")).toBeNull();
  });

  it("detects US states from full names and comma abbreviations", () => {
    expect(detectState("Camden County, NJ")).toBe("NJ");
    expect(detectState("North Carolina")).toBe("NC");
    expect(detectState("Midwest")).toBeNull();
  });

  it("parses Synergy Business Brokers HTML cards", () => {
    const html = `
      <a href="https://synergybb.com/listings/hvac-ny/" class="sale-list-item-title">Established Commercial HVAC Contractor in New York</a>
      <div class="sale-list-item-price">$1,800,000</div>
      <h5><span>Annual Revenue: <strong>$3,200,000</strong></span><span>Net Cash Flow: <strong>$520,000</strong></span></h5>
      <div class="sale-list-item-content-dsec">Owner is looking to retire after 32 years in business serving NY commercial clients.</div>
    `;
    const items = parseSynergyHtml(html, "https://synergybb.com/businesses-for-sale/");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      brokerId: "synergy",
      industry: "hvac_plumbing",
      state: "NY",
      askingPrice: 1_800_000,
      revenue: 3_200_000,
      cashFlow: 520_000,
    });
    expect(items[0].succession.explicitRetirement).toBe(true);
    expect(items[0].succession.tier).toBe("high");
  });

  it("parses Benjamin Ross Group HTML cards including age detection", () => {
    const html = `
      <div class="listing__card">
        <div class="listing__card-header">#2826 – 42 Year Old Plumbing &amp; Heating Business in Bucks County, PA</div>
        <div class="listing__card-body">
          <table><tbody><tr>
            <td data-label="Location">Bucks County, PA</td>
            <td data-label="Price">$1,400,000</td>
            <td data-label="Cash Flow">$446,000</td>
            <td data-label="Gross Revenue">$1,574,000</td>
          </tr></tbody></table>
          <p>Consistent profits and loyal customer base built over four decades.</p>
        </div>
      </div>
    `;
    const items = parseBenjaminRossHtml(html, "https://www.benjaminrossgroup.com/businesses-for-sale/");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      state: "PA",
      city: "Bucks County",
      askingPrice: 1_400_000,
      cashFlow: 446_000,
      revenue: 1_574_000,
      industry: "hvac_plumbing",
    });
    expect(items[0].succession.score).toBeGreaterThanOrEqual(60);
  });

  it("parses Calder Capital, Viking M&A, Website Closers, and generic broker cards", () => {
    const calder = parseCalderHtml(
      `<div class="business-listing-container"><div class="listing-status for-sale">For Sale</div><p class="location">Michigan</p><h3><a href="/business_listing/1/">Precision Machine Shop</a></h3><span class="fin-detail">Revenue: $2,100,000</span><span class="fin-detail">Cash Flow: $510,000</span></div>`,
      "https://www.caldergr.com/businesses-for-sale/",
    );
    expect(calder).toHaveLength(1);
    expect(calder[0]).toMatchObject({ state: "MI", revenue: 2_100_000, cashFlow: 510_000, industry: "manufacturing" });

    const viking = parseVikingHtml(
      `<div class="jet-listing-grid__item"><h3>Commercial Pest Control Service</h3><div>Price:</div><div>$950,000</div><div>Revenues:</div><div>$1,200,000</div><div>Cash Flow:</div><div>$310,000</div><div>Location:</div><div>North Carolina</div><a href="https://www.vikingmergers.com/business/pest/">More Info</a></div>`,
      "https://www.vikingmergers.com/businesses-for-sale/",
    );
    expect(viking).toHaveLength(1);
    expect(viking[0]).toMatchObject({ state: "NC", askingPrice: 950_000, cashFlow: 310_000, industry: "pest_control" });

    const wc = parseWebsiteClosersHtml(
      `<article class="listing listing--available"><h2><a href="/exposure/saas-1/" data-card-link>B2B SaaS Scheduling Platform</a></h2><p class="listing__excerpt">Recurring SaaS revenue with low churn.</p><dl><dt>Asking price</dt><dd>$1,500,000</dd><dt>Cash flow</dt><dd>$420,000</dd></dl></article>`,
      "https://websiteclosers.com/businesses-for-sale/",
    );
    expect(wc).toHaveLength(1);
    expect(wc[0]).toMatchObject({ askingPrice: 1_500_000, cashFlow: 420_000, industry: "saas_digital" });

    const generic = parseGenericBrokerHtml(
      `<div class="listing-card"><a href="/deal/1">Austin HVAC Service Company</a><p>Austin, TX. Asking Price: $850,000. Gross Revenue: $1,500,000. Cash Flow: $290,000. Owner retiring.</p></div>
       <div class="listing-card"><a href="/deal/2">Dallas Auto Repair Shop</a><p>Dallas, TX. Asking Price: $600,000. Gross Revenue: $900,000. Cash Flow: $210,000.</p></div>`,
      "https://examplebroker.com/listings",
      "examplebroker.com",
    );
    expect(generic).toHaveLength(2);
    expect(generic[0].succession.explicitRetirement).toBe(true);
  });

  it("includes 5 live brokers, 7 public state registries, and pre-filtered marketplace links", () => {
    expect(LIVE_BROKERS.length).toBeGreaterThanOrEqual(5);
    expect(AREA_REGISTRIES.map((r) => r.state)).toEqual(["NY", "TX", "CT", "CO", "OR", "IL", "CA"]);
    const links = marketplaceLaunchLinks({ industry: "hvac_plumbing", state: "NY", maxPrice: 1_100_000, retirementOnly: true });
    expect(links[0].url).toContain("new-york-businesses-for-sale");
    expect(links[0].url).toContain("retirement");
    expect(links[0].url).toContain("pmax=1100000");
  });
});
