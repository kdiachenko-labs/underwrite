// Curated directory of independent US business brokerages whose public
// listing pages allow polite server-side reading (verified robots.txt, not on
// blocked marketplace lists) plus 1-click pre-filtered links for marketplaces.
// Pure TS — safe on server & client.

import { US_STATES } from "../config/benchmarks";
import { searchWords } from "./whereToLook";

export interface BrokerSite {
  id: string;
  name: string;
  region: string;
  /** States where this broker is strongest (empty = nationwide). */
  states: string[];
  focus: string;
  urls: string[];
  homeUrl: string;
}

export const LIVE_BROKERS: BrokerSite[] = [
  {
    id: "synergy",
    name: "Synergy Business Brokers",
    region: "Northeast & Nationwide",
    states: ["NY", "NJ", "PA", "CT", "MA", "TX", "FL"],
    focus: "Construction, HVAC, B2B services, manufacturing, distribution ($700k–$20M+)",
    urls: ["https://synergybb.com/businesses-for-sale/"],
    homeUrl: "https://synergybb.com/businesses-for-sale/",
  },
  {
    id: "benjaminross",
    name: "Benjamin Ross Group",
    region: "NJ, PA & Mid-Atlantic",
    states: ["NJ", "PA", "DE", "MD", "NY"],
    focus: "Main Street & lower-middle-market services, trades, distribution, supply",
    urls: ["https://www.benjaminrossgroup.com/businesses-for-sale/"],
    homeUrl: "https://www.benjaminrossgroup.com/businesses-for-sale/",
  },
  {
    id: "viking",
    name: "Viking M&A",
    region: "Southeast & Nationwide",
    states: ["NC", "SC", "FL", "GA", "TN", "VA", "AL"],
    focus: "Main Street & lower-middle-market trades, services, healthcare, manufacturing",
    urls: ["https://www.vikingmergers.com/businesses-for-sale/"],
    homeUrl: "https://www.vikingmergers.com/businesses-for-sale/",
  },
  {
    id: "calder",
    name: "Calder Capital",
    region: "Midwest & Nationwide",
    states: ["MI", "OH", "IL", "IN", "WI", "MN"],
    focus: "Manufacturing, B2B services, construction, distribution",
    urls: ["https://www.caldergr.com/businesses-for-sale/"],
    homeUrl: "https://www.caldergr.com/businesses-for-sale/",
  },
  {
    id: "websiteclosers",
    name: "Website Closers",
    region: "Nationwide (Remote / Online)",
    states: [],
    focus: "E-commerce, SaaS, digital agencies, online services, healthcare",
    urls: ["https://websiteclosers.com/businesses-for-sale/"],
    homeUrl: "https://websiteclosers.com/businesses-for-sale/",
  },
];

export const BROKER_BY_ID: Record<string, BrokerSite> = Object.fromEntries(LIVE_BROKERS.map((b) => [b.id, b]));

export interface MarketplaceLink {
  name: string;
  description: string;
  url: string;
}

const stateSlug = (code: string) =>
  (US_STATES.find(([c]) => c === code)?.[1] ?? code).toLowerCase().replace(/\s+/g, "-");

/** Pre-filtered 1-click search links for marketplaces that prohibit automated scraping. */
export function marketplaceLaunchLinks(opts: {
  industry?: string;
  state?: string;
  maxPrice?: number | null;
  retirementOnly?: boolean;
}): MarketplaceLink[] {
  const kw = [
    opts.industry ? searchWords(opts.industry) : "",
    opts.retirementOnly ? "retirement" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const stName = opts.state ? US_STATES.find(([c]) => c === opts.state)?.[1] ?? opts.state : "";

  const bbsPath = opts.state ? `${stateSlug(opts.state)}-businesses-for-sale/` : "businesses-for-sale/";
  const bbsParams = new URLSearchParams();
  if (kw) bbsParams.set("q", kw);
  if (opts.maxPrice && opts.maxPrice > 0) bbsParams.set("pmax", String(opts.maxPrice));

  const bqParams = new URLSearchParams();
  if (kw) bqParams.set("q", kw);
  if (opts.state) bqParams.set("st", opts.state);

  const googleBrokersQ = `("businesses for sale" OR "current listings") ${kw || "small business"} ${stName} "cash flow" OR "SDE" -site:bizbuysell.com -site:bizquest.com`.trim();

  return [
    {
      name: "BizBuySell",
      description: `Open BizBuySell filtered to ${kw || "all industries"}${stName ? ` in ${stName}` : ""}`,
      url: `https://www.bizbuysell.com/${bbsPath}${bbsParams.toString() ? `?${bbsParams}` : ""}`,
    },
    {
      name: "BizQuest",
      description: `Open BizQuest filtered to ${kw || "all industries"}${stName ? ` in ${stName}` : ""}`,
      url: `https://www.bizquest.com/businesses-for-sale/${bqParams.toString() ? `?${bqParams}` : ""}`,
    },
    {
      name: "IBBA Broker Directory",
      description: `Find certified local business brokers${stName ? ` in ${stName}` : ""}`,
      url: "https://www.ibba.org/find-a-business-broker/",
    },
    {
      name: "Find more local broker pages",
      description: "Google search for independent broker listing pages you can scan below",
      url: `https://www.google.com/search?q=${encodeURIComponent(googleBrokersQ)}`,
    },
  ];
}
