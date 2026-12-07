// Deal Scout inbox: turns forwarded emails (broker blasts, teasers, marketplace
// alert digests, newsletters, referral notes) and off-market owner lists into
// listing-sized chunks the extractor understands. Pure; safe on server and client.
//
// The SAMPLE_INBOX and SAMPLE_OWNER_LIST below are FICTIONAL. Every business,
// broker, newsletter and address in them is made up (.example domains), so the
// demo can run end to end without touching any real inbox or listing site.

import { benchmarkFor } from "../config/benchmarks";
import { INDUSTRY_WORDS } from "../config/industryWords";
import type { DealFacts } from "../types";
import { estimateFromHeadcount } from "./pool";

export type EmailKind = "broker_blast" | "teaser" | "alert" | "newsletter" | "referral" | "not_listing";

export const EMAIL_KIND_LABEL: Record<EmailKind, string> = {
  broker_blast: "Broker new-listing email",
  teaser: "Teaser / CIM invitation",
  alert: "Marketplace alert digest",
  newsletter: "Deal newsletter",
  referral: "Referral (off-market)",
  not_listing: "No listings",
};

export interface ParsedEmail {
  from: string;
  fromName: string | null;
  fromAddress: string | null;
  subject: string;
  date: string | null;
  body: string;
}

export interface InboxChunk {
  /** Listing-style text for the extractor. */
  text: string;
  /** Broker or sender to reply to. */
  contact: string | null;
}

export interface InboxEmail {
  id: string;
  raw: string;
}

/** Parse RFC-822-style headers ("From:", "Subject:", "Date:") from a pasted or forwarded email. */
export function parseEmail(raw: string): ParsedEmail {
  const text = raw.replace(/\r\n/g, "\n").trim();
  const lines = text.split("\n");
  const headers: Record<string, string> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Za-z-]{2,20}):\s*(.*)$/);
    if (!m) break;
    headers[m[1].toLowerCase()] = m[2].trim();
  }
  // No header block: treat it all as body.
  if (!headers.subject && !headers.from) i = 0;
  const from = headers.from ?? "";
  const fm = from.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return {
    from,
    fromName: fm ? fm[1].trim() || null : from && !from.includes("@") ? from : null,
    fromAddress: fm ? fm[2].trim() : from.includes("@") ? from.trim() : null,
    subject: headers.subject ?? "",
    date: headers.date ?? null,
    body: lines.slice(i).join("\n").trim(),
  };
}

export function looksLikeEmail(text: string): boolean {
  return /^(from|subject):\s*\S/im.test(text.trim().split("\n").slice(0, 6).join("\n"));
}

const MONEY = String.raw`\$\s?[\d,.]+\s*(?:k|m|mm|million|thousand)?`;
const METRICS: [string, RegExp][] = [
  ["price", new RegExp(String.raw`(asking(?: price)?|price|listed at)[^$\d\n]{0,25}${MONEY}`, "i")],
  ["revenue", new RegExp(String.raw`((gross )?revenue|sales)[^$\d\n]{0,25}${MONEY}|${MONEY}\s+(?:of |in )?(?:annual |trailing )?(revenue|sales)`, "i")],
  ["earnings", new RegExp(String.raw`(cash flow|sde|ebitda|owner'?s benefit|discretionary earnings)[^$\d\n]{0,25}${MONEY}|${MONEY}\s+(?:of |in )?(sde|cash flow|ebitda)`, "i")],
];

/** Which deal numbers a chunk states (asking price, revenue, earnings). */
export function dealMetrics(text: string): string[] {
  return METRICS.filter(([, re]) => re.test(text)).map(([k]) => k);
}

/** A chunk describes a business when it states at least two of price, revenue and earnings. */
export function hasDealNumbers(text: string): boolean {
  return dealMetrics(text).length >= 2;
}

const FOOTER = /^\s*(unsubscribe|to stop receiving|you are receiving|you're receiving|manage (your )?(alerts|preferences)|view (this email )?in (your )?browser|sent to .+@|--\s*$|best,?$|best regards,?$|thanks,?$|cheers,?$|regards,?$)/im;
const SEPARATOR = /\n\s*(?:-{3,}|={3,}|_{3,}|─{3,}|\*\s?\*\s?\*[\s*]*|•\s?•\s?•)\s*\n/;
const HEADING = /\n(?=\s*(?:\d{1,2}[).]\s+|#{2,4}\s+|listing\s*#?\d+[:.)]\s*|deal\s*#?\d+[:.)]\s*)[A-Z$])/i;

function stripHeading(s: string): string {
  let out = s.trim();
  for (let prev = ""; prev !== out; ) {
    prev = out;
    out = out.replace(/^\s*(?:\d{1,2}[).]\s+|#{2,4}\s+|listing\s*#?\d+[:.)]\s*|deal\s*#?\d+[:.)]\s*)/i, "").trim();
  }
  return out;
}

/** Remove reply/forward prefixes and teaser boilerplate from a subject so it reads as a listing title. */
export function cleanSubject(s: string): string {
  return s
    .replace(/^\s*((re|fwd?|fw)\s*:\s*)+/i, "")
    .replace(/^\s*(new listing|teaser|listing|new|just listed|confidential)\s*[:—–-]\s*/i, "")
    .replace(/\s*\((nda|cim)[^)]*\)\s*$/i, "")
    .replace(/\s*[—–-]\s*(nda|cim)\b.*$/i, "")
    .trim();
}

function contactIn(chunk: string): string | null {
  const m = chunk.match(/^\s*(?:broker|listed by|listing agent|contact|advisor)\s*:\s*(.+)$/im);
  return m ? m[1].trim() : null;
}

/** Split an email body into one chunk per business it describes. */
export function splitListingBlocks(body: string): string[] {
  const footerAt = body.search(FOOTER);
  const main = footerAt > 0 ? body.slice(0, footerAt) : body;
  const parts = ("\n" + main)
    .split(SEPARATOR)
    .flatMap((p) => p.split(HEADING))
    .map(stripHeading)
    .filter(Boolean);
  const blocks = parts.filter(hasDealNumbers).map(dropIntro);
  if (blocks.length) return blocks;
  return hasDealNumbers(main) ? [dropIntro(main.trim())] : [];
}

/** Drop greeting / intro paragraphs that come before the business description ("Hi,", "Your saved search has 4 new listings."). */
function dropIntro(block: string): string {
  let paras = block.split(/\n\s*\n/);
  while (paras.length > 1 && !dealMetrics(paras[0]).length && hasDealNumbers(paras.slice(1).join("\n\n"))) paras = paras.slice(1);
  return paras.join("\n\n").trim();
}

export function classifyEmail(e: ParsedEmail, blocks: string[]): EmailKind {
  if (!blocks.length) return "not_listing";
  const head = `${e.from} ${e.subject}`;
  if (/alert|saved search|new match(es)?|notification/i.test(head)) return "alert";
  if (/newsletter|issue|deal notes|digest|weekly/i.test(head)) return "newsletter";
  const all = blocks.join(" ");
  if (blocks.length === 1 && !dealMetrics(all).includes("price") && /(my|our|a) client|introduc|thinking (about|of) (retiring|selling|stepping)|not (listed|on the market)/i.test(e.body)) return "referral";
  if (blocks.length > 1) return "broker_blast";
  return "teaser";
}

export interface EmailSplit {
  email: ParsedEmail;
  kind: EmailKind;
  chunks: InboxChunk[];
}

/** The whole inbox step: headers -> kind -> one listing chunk per business, each with a contact. */
export function splitEmail(raw: string): EmailSplit {
  const email = parseEmail(raw);
  const blocks = splitListingBlocks(email.body);
  const kind = classifyEmail(email, blocks);
  const sender = email.fromName ?? email.fromAddress;
  const title = cleanSubject(email.subject);
  const chunks = blocks.map((b) => {
    // A single teaser often keeps its title in the subject line, not the body.
    const text =
      blocks.length === 1 && title && kind === "teaser" ? `${title}\n\n${b}`
      : kind === "referral" ? `${benchmarkFor(industryFromText(b)).label.split(" (")[0].split(" / ")[0]} business (referral, not listed)\n\n${b}`
      : b;
    return { text, contact: contactIn(b) ?? (kind === "alert" ? null : sender) };
  });
  return { email, kind, chunks };
}

/** Where an email's listings are filed in the source catalog. */
export function sourceForKind(kind: EmailKind): string {
  return kind === "alert" ? "marketplace_alerts" : kind === "referral" ? "referrals" : "broker_inbox";
}

// ---------- off-market owner lists ----------

export interface OwnerRow {
  business: string;
  industry: string;
  city: string | null;
  state: string | null;
  founded: number | null;
  employees: number | null;
  sourceId: string;
  signal: string | null;
}

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  for (const line of text.trim().split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let cell = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { cells.push(cell.trim()); cell = ""; }
      else cell += ch;
    }
    cells.push(cell.trim());
    rows.push(cells);
  }
  return rows;
}

export function looksLikeOwnerList(text: string): boolean {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return false;
  const first = lines[0];
  if (first.includes("$")) return false;
  const cells = first.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  if (cells.length < 3 || cells.some((c) => c.length > 40)) return false;
  return /business|company/i.test(first) && /employees|headcount/i.test(first) && !/(asking|price|cash flow|sde)/i.test(first);
}

const sourceFromLabel = (s: string) =>
  /licen[cs]e/i.test(s) ? "license_boards" : /secretary|registry|sos\b/i.test(s) ? "sos_registry" : /assoc/i.test(s) ? "trade_assoc" : /vendor|grata|sourcescrub|data axle|d&b/i.test(s) ? "data_vendors" : "referrals";

export function industryFromText(s: string): string {
  return INDUSTRY_WORDS.find(([, re]) => re.test(s))?.[0] ?? "other";
}

/** Parse an owner list (CSV: Business, Industry, City, State, Founded, Employees, Source, Signal). */
export function parseOwnerList(text: string): OwnerRow[] {
  const rows = csvRows(text);
  if (rows.length < 2) return [];
  const h = rows[0].map((x) => x.toLowerCase());
  const col = (re: RegExp) => h.findIndex((x) => re.test(x));
  const ix = {
    business: col(/business|company|name/), industry: col(/industry|trade|category|naics/), city: col(/city/), state: col(/^state|^st$/),
    founded: col(/founded|established|year|since/), employees: col(/employees|headcount|staff/), source: col(/source/), signal: col(/signal|note/),
  };
  const g = (r: string[], i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
  return rows.slice(1).map((r) => ({
    business: g(r, ix.business) || "Unnamed business",
    industry: industryFromText(`${g(r, ix.industry)} ${g(r, ix.business)}`),
    city: g(r, ix.city) || null,
    state: g(r, ix.state).toUpperCase().slice(0, 2) || null,
    founded: Number(g(r, ix.founded)) || null,
    employees: Number(g(r, ix.employees)) || null,
    sourceId: sourceFromLabel(g(r, ix.source)),
    signal: g(r, ix.signal) || null,
  }));
}

/** Facts for an owner-list row. Revenue, SDE and value are estimates from headcount and industry margins. */
export function ownerRowFacts(row: OwnerRow): { facts: DealFacts; signals: string[] } {
  const b = benchmarkFor(row.industry);
  const est = estimateFromHeadcount(row.industry, row.employees ?? 5);
  const signals = [row.signal, row.founded ? `In business since ${row.founded}` : null].filter((x): x is string => !!x);
  const facts: DealFacts = {
    title: `${row.business}${row.city ? ` — ${row.city}` : ""}`,
    industry: row.industry, industryLabel: b.label, city: row.city, state: row.state,
    askingPrice: est.value, revenue: est.revenue, sde: est.sde, ebitda: null,
    yearEstablished: row.founded, employees: row.employees, realEstateIncluded: null, inventoryIncluded: null, inventoryValue: null, ffeValue: null,
    sellerFinancingOffered: null, sellerFinancingNotes: null, reasonForSelling: null, ownerInvolvement: "full_time", revenueTrend: "unknown",
    recurringRevenue: null, customerConcentrationPct: null, homeBased: false, franchise: false, leaseInfo: null,
    summary: `Off-market target from an owner list. Not for sale today.${row.signal ? ` ${row.signal}.` : ""} Revenue, SDE and value are estimates from ${row.employees ?? "an assumed 5"} employees and industry margins.`,
    sourceUrl: null, listedBy: "Owner list (off-market)",
  };
  return { facts, signals };
}

// ---------- fictional samples ----------

export const SAMPLE_INBOX: InboxEmail[] = [
  {
    id: "s1",
    raw: `From: Carla Benson, Gulf Coast Business Advisors (fictional) <carla@gulfcoast-advisors.example>
Date: Mon, 23 Nov 2026 08:12:00 -0600
Subject: New this week: 3 confidential listings in Texas

Good morning,

Three new engagements this week. Reply for the NDA on any of them.

1) Commercial HVAC Maintenance Contractor — Houston, TX
Location: Houston, TX
Asking Price: $2,350,000 | Gross Revenue: $4,100,000 | Cash Flow (SDE): $720,000
Established 1998. 22 employees. About 70% of revenue is recurring maintenance agreements with property managers. Service manager in place; owner handles key accounts. Seller financing available. Reason for selling: retirement.

2) Residential Pest Control Routes — San Antonio, TX
Location: San Antonio, TX
Asking Price: $1,650,000 | Gross Revenue: $1,750,000 | Cash Flow (SDE): $505,000
Founded in 2009. 11 employees. 2,400 quarterly service plans on dense routes. Licensed operator on staff. Seller will consider a note.

3) Neighborhood Restaurant & Bar — Austin, TX
Location: Austin, TX
Asking Price: $650,000 | Gross Revenue: $1,900,000 | Cash Flow (SDE): $160,000
Established 2016. Owner works the floor most nights. Revenue down 8% last year. Lease runs to 2029.

Best,
Carla Benson
Gulf Coast Business Advisors (fictional) · 100 Example Plaza, Houston, TX
Unsubscribe from new-listing emails`,
  },
  {
    id: "s2",
    raw: `From: Listing Alerts (fictional marketplace) <alerts@listings-marketplace.example>
Date: Tue, 24 Nov 2026 06:00:00 -0600
Subject: 4 new matches for your saved search "Home & B2B services, TX/OK, $500K–$3.5M"

Your saved search has 4 new listings.

Commercial HVAC & Mechanical Service Company (Confidential)
Location: Houston, TX
Asking Price: $2,375,000 · Cash Flow: $720,000 · Gross Revenue: $4,100,000
Established 1998 · 22 employees · Seller financing available
Broker: Gulf Coast Business Advisors (fictional)
----------
Commercial Landscape Maintenance
Location: Tulsa, OK
Asking Price: $1,750,000 · Cash Flow: $520,000 · Gross Revenue: $2,600,000
Established 2004 · 31 employees · Annual contracts with HOAs and office parks · Seller financing: not available
Broker: Prairie M&A Group (fictional)
----------
Commercial Janitorial Company
Location: Dallas, TX
Asking Price: $890,000 · Cash Flow: $265,000 · Gross Revenue: $1,600,000
Established 2011 · 40 employees · Nightly office cleaning under annual contracts · Largest customer is 35% of revenue
Broker: Bluebonnet Brokerage (fictional)
----------
Plumbing & Drain Service Company
Location: Fort Worth, TX
Asking Price: $3,400,000 · Cash Flow: $610,000 · Gross Revenue: $3,900,000
Established 1987 · 19 employees · Owner runs estimates and dispatch
Broker: Bluebonnet Brokerage (fictional)

Manage your alerts · This is a fictional sample email.`,
  },
  {
    id: "s3",
    raw: `From: Marcus Lee, Prairie M&A Group (fictional) <marcus@prairie-ma.example>
Date: Wed, 25 Nov 2026 10:40:00 -0600
Subject: Teaser: Fire & Life Safety Inspection Company — Dallas, TX (NDA for CIM)

Hi,

Project Beacon is a code-mandated fire and life safety inspection business in Dallas, TX. Trailing-twelve-month revenue of $3.2M and $810k of SDE; asking price $2.9M. Founded in 2003, 18 employees. About 80% of revenue comes from recurring annual inspections and monitoring contracts. A service manager runs scheduling; the owner handles the largest accounts. The seller is open to a 10% seller note.

A signed NDA is required for the CIM. I've attached ours; once it's back I'll send the CIM and three years of financials.

Regards,
Marcus Lee
Prairie M&A Group (fictional) · 200 Example Ave, Oklahoma City, OK`,
  },
  {
    id: "s4",
    raw: `From: Main Street Deal Notes (fictional newsletter) <issue@dealnotes.example>
Date: Thu, 26 Nov 2026 07:00:00 -0500
Subject: Fwd: Deal Notes #48 — two deals we liked this week

This week: a route business in Georgia and a machine shop in the Carolinas. As always, we don't verify the numbers; ask for the tax returns.

### Deal 1: Residential Pest Control Routes — Savannah, GA
Location: Savannah, GA
Asking Price: $780,000 | Revenue: $690,000 | SDE: $235,000
Established 2010. 6 employees. 1,300 recurring quarterly plans. Seller will carry a note.
Our take: route density is good; ask how many plans renewed last year at the current price.

***

### Deal 2: Precision CNC Machine Shop — Charlotte, NC
Location: Charlotte, NC
Asking Price: $2,600,000 | Revenue: $5,400,000 | SDE: $780,000
Established 1994. 28 employees. ISO-certified. Largest customer is 28% of revenue.
Our take: ask about tariff exposure on steel inputs and whether the backlog is priced at today's costs.

You're receiving this because you subscribed to a fictional sample newsletter.`,
  },
  {
    id: "s5",
    raw: `From: Carla Benson, Gulf Coast Business Advisors (fictional) <carla@gulfcoast-advisors.example>
Date: Fri, 27 Nov 2026 09:00:00 -0600
Subject: Q4 market note: what buyers are paying

Hi all,

A quick read on the market. Service businesses in our region sold at a median of 2.7x SDE this quarter, and median days on market was 168. The median sale price was $640,000. Buyers with an SBA pre-qualification letter closed about a month faster.

New listings next week.

Best,
Carla`,
  },
  {
    id: "s6",
    raw: `From: Helen Ortiz, CPA (fictional) <helen@ortizcpa.example>
Date: Fri, 27 Nov 2026 16:20:00 -0500
Subject: Re: your buyer profile — a client in Tampa

Hi,

Thanks for sending your one-pager. One of my clients owns a commercial cleaning company in Tampa, FL and is thinking about retiring in the next year or two. It isn't listed and he hasn't talked to a broker. Roughly: revenue about $1.3M and SDE around $260k, 24 employees, founded in 2001, mostly multi-year office and medical contracts.

He'd be open to a confidential conversation. Shall I introduce you?

Helen`,
  },
];

export const SAMPLE_OWNER_LIST = `Business,Industry,City,State,Founded,Employees,Source,Signal
Lone Star Comfort Air (fictional),HVAC contractor,Austin,TX,1988,22,Licence board,Licence held by the same person since 1991
Brazos Valley Pest Solutions (fictional),Pest control,Waco,TX,1994,18,Licence board,Same licensed operator for 30 years; no second licence holder
Gulf Bend Plumbing & Heating (fictional),Plumbing contractor,Corpus Christi,TX,1979,26,Secretary of State registry,Same registered officer since 1979; no new entities filed
Red River Fire Protection (fictional),Fire & life safety inspection,Oklahoma City,OK,1990,20,Trade association,Association member since 1990
Suncoast Lawn & Landscape (fictional),Landscaping,Sarasota,FL,1996,12,Trade association,Website not updated since 2019
Peach State Janitorial (fictional),Commercial cleaning,Augusta,GA,2002,15,Secretary of State registry,Single officer of record for 24 years
Bayou Air Conditioning (fictional),HVAC contractor,Lafayette,LA,1985,9,Licence board,Licence holder of record for 38 years`;

export const SAMPLE_OWNER_LIST_ID = "owners";
