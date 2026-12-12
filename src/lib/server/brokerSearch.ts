import "server-only";
import { benchmarkFor, US_STATES } from "../config/benchmarks";
import { INDUSTRY_WORDS } from "../config/industryWords";
import { analyzeDeal } from "../engine/analyze";
import { BROKER_BY_ID, LIVE_BROKERS, type BrokerSite } from "../scout/brokerDirectory";
import { assessSuccession, type SuccessionAssessment } from "../scout/succession";
import type { BuyBox, DealFacts } from "../types";
import { blockedHost } from "./dealCheck";
import { heuristicExtract } from "./heuristic";

export interface BrokerDeal {
  id: string;
  brokerId: string;
  brokerName: string;
  title: string;
  url: string;
  industry: string;
  industryLabel: string;
  location: string;
  city: string | null;
  state: string | null;
  askingPrice: number | null;
  revenue: number | null;
  cashFlow: number | null;
  summary: string;
  rawText: string;
  succession: SuccessionAssessment;
  /** Live Buy-Box fit & SBA coverage computed deterministically for the signed-in user. */
  fitScore: number | null;
  dscr: number | null;
  verdict: "pursue" | "dig_deeper" | "pass" | null;
}

export interface BrokerSearchQuery {
  brokerIds?: string[];
  customUrl?: string;
  keyword?: string;
  industry?: string;
  state?: string;
  maxPrice?: number | null;
  minCashFlow?: number | null;
  retirementOnly?: boolean;
}

export interface BrokerSearchResult {
  deals: BrokerDeal[];
  totalScanned: number;
  brokersChecked: { id: string; name: string; count: number; error?: string }[];
  cachedAt: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map<string, { at: number; items: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] }>();

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#8211;|&#x2013;|&ndash;/gi, "–")
    .replace(/&#8212;|&#x2014;|&mdash;/gi, "—")
    .replace(/&#8217;|&#39;|&apos;/gi, "'")
    .replace(/&#8220;|&#8221;|&quot;/gi, '"')
    .replace(/&#36;|&dollar;/gi, "$")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function stripHtml(s: string): string {
  return decodeEntities(
    s
      .replace(/<(script|style|svg|noscript)[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<(br|p|div|li|h\d|tr|dt|dd)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export function parseDollar(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const s = raw.replace(/\s+/g, " ").trim();
  if (/not disclosed|open|market|call|inquire|n\/a|tbd|undisclosed/i.test(s)) return null;
  const m = s.match(/\$\s*([\d,]+(?:\.\d+)?)\s*([kKmMbB])?/);
  if (!m) return null;
  let n = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  const suf = (m[2] ?? "").toLowerCase();
  if (suf === "k") n *= 1_000;
  else if (suf === "m") n *= 1_000_000;
  else if (suf === "b") n *= 1_000_000_000;
  return Math.round(n);
}

const STATE_NAME_TO_CODE = new Map<string, string>(
  US_STATES.map(([code, name]) => [name.toLowerCase(), code]),
);
const STATE_CODES = new Set(US_STATES.map(([c]) => c));

export function detectState(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [name, code] of STATE_NAME_TO_CODE) {
    if (new RegExp(`\\b${name.replace(/\s+/g, "\\s+")}\\b`, "i").test(lower)) return code;
  }
  const abbr = text.match(/,\s*([A-Z]{2})\b/);
  if (abbr && STATE_CODES.has(abbr[1])) return abbr[1];
  const trailing = text.match(/\b([A-Z]{2})\s*$/);
  if (trailing && STATE_CODES.has(trailing[1])) return trailing[1];
  return null;
}

export function detectIndustry(text: string): string {
  for (const [key, re] of INDUSTRY_WORDS) {
    if (re.test(text)) return key;
  }
  return "other";
}

function detectYear(text: string): number | null {
  const m = text.match(/\b(?:established|founded|since|operating since|in business since|est\.?)\s*(?:in\s*)?(19[4-9]\d|20[0-2]\d)\b/i);
  if (m) return Number(m[1]);
  const yrs = text.match(/\b(?:over\s+|more than\s+)?(\d{2})\+?\s*years?(?:[- ]old|\s+(?:in business|of operation|history|established|serving|operating))/i);
  if (yrs) {
    const y = Number(yrs[1]);
    if (y >= 5 && y <= 90) return new Date().getFullYear() - y;
  }
  return null;
}

function resolveUrl(href: string, baseUrl: string): string {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return baseUrl;
  }
}

function makeRawText(d: {
  title: string;
  brokerName: string;
  location: string;
  askingPrice: number | null;
  revenue: number | null;
  cashFlow: number | null;
  summary: string;
  url: string;
}): string {
  const fmt = (n: number) => `$${n.toLocaleString("en-US")}`;
  return [
    d.title,
    `Broker: ${d.brokerName}`,
    d.location ? `Location: ${d.location}` : "",
    d.askingPrice != null ? `Asking Price: ${fmt(d.askingPrice)}` : "",
    d.revenue != null ? `Gross Revenue: ${fmt(d.revenue)}` : "",
    d.cashFlow != null ? `Cash Flow (SDE): ${fmt(d.cashFlow)}` : "",
    d.url ? `Source URL: ${d.url}` : "",
    "",
    d.summary,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildItem(
  brokerId: string,
  brokerName: string,
  idx: number,
  raw: {
    title: string;
    url: string;
    location: string;
    askingPrice: number | null;
    revenue: number | null;
    cashFlow: number | null;
    summary: string;
  },
): Omit<BrokerDeal, "fitScore" | "dscr" | "verdict"> | null {
  const title = raw.title.replace(/\s+/g, " ").trim();
  if (title.length < 6) return null;
  const blob = `${title} ${raw.location} ${raw.summary}`;
  const industry = detectIndustry(blob);
  const state = detectState(raw.location) ?? detectState(title) ?? detectState(raw.summary);
  const cityMatch = raw.location.match(/^([^,–—|]+),\s*[A-Z]{2}\b/);
  const city = cityMatch ? cityMatch[1].trim() : null;
  const year = detectYear(blob);
  const succession = assessSuccession({ yearEstablished: year, text: blob });
  const rawText = makeRawText({ ...raw, title, brokerName });
  return {
    id: `${brokerId}:${idx}:${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`,
    brokerId,
    brokerName,
    title,
    url: raw.url,
    industry,
    industryLabel: benchmarkFor(industry).label,
    location: raw.location || (state ?? "United States"),
    city,
    state,
    askingPrice: raw.askingPrice,
    revenue: raw.revenue,
    cashFlow: raw.cashFlow,
    summary: raw.summary.slice(0, 420),
    rawText,
    succession,
  };
}

/** Parser for Synergy Business Brokers (/businesses-for-sale/). */
export function parseSynergyHtml(html: string, baseUrl: string) {
  const blocks = html.split(/(?=<a[^>]+class="sale-list-item-title")/i).slice(1);
  const out: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  blocks.forEach((b, i) => {
    const titleM = b.match(/<a[^>]+href="([^"]+)"[^>]*class="sale-list-item-title"[^>]*>([\s\S]*?)<\/a>/i)
      ?? b.match(/<a[^>]+class="sale-list-item-title"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!titleM) return;
    const url = resolveUrl(titleM[1], baseUrl);
    const title = stripHtml(titleM[2]);
    const priceM = b.match(/class="sale-list-item-price"[^>]*>([\s\S]*?)<\/div>/i);
    const revM = b.match(/Annual Revenue:\s*<strong>([\s\S]*?)<\/strong>/i);
    const cfM = b.match(/Net Cash Flow:\s*<strong>([\s\S]*?)<\/strong>/i);
    const descM = b.match(/class="sale-list-item-content-dsec"[^>]*>([\s\S]*?)<\/div>/i);
    const summary = descM ? stripHtml(descM[1]) : "";
    const item = buildItem("synergy", "Synergy Business Brokers", i, {
      title,
      url,
      location: detectState(`${title} ${summary}`) ?? "United States",
      askingPrice: parseDollar(priceM?.[1]),
      revenue: parseDollar(revM?.[1]),
      cashFlow: parseDollar(cfM?.[1]),
      summary,
    });
    if (item) out.push(item);
  });
  return out;
}

/** Parser for Benjamin Ross Group (/businesses-for-sale/). */
export function parseBenjaminRossHtml(html: string, baseUrl: string) {
  const blocks = html.split(/<div[^>]+class="listing__card"[^>]*>/i).slice(1);
  const out: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  blocks.forEach((b, i) => {
    const headM = b.match(/class="listing__card-header"[^>]*>([\s\S]*?)<\/div>/i);
    if (!headM) return;
    const title = stripHtml(headM[1]);
    const cell = (label: string) => b.match(new RegExp(`data-label="${label}"[^>]*>([\\s\\S]*?)<\\/td>`, "i"))?.[1];
    const location = stripHtml(cell("Location") ?? "");
    const askingPrice = parseDollar(cell("Price"));
    const cashFlow = parseDollar(cell("Cash Flow"));
    const revenue = parseDollar(cell("Gross Revenue"));
    const pMatches = [...b.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => stripHtml(m[1]))
      .filter((t) => t.length > 35 && !/sign nda|confidential/i.test(t));
    const linkM = b.match(/<a[^>]+href="([^"]+)"[^>]*>(?:[^<]*(?:more|view|inquire|nda|details))/i);
    const item = buildItem("benjaminross", "Benjamin Ross Group", i, {
      title,
      url: linkM ? resolveUrl(linkM[1], baseUrl) : baseUrl,
      location,
      askingPrice,
      revenue,
      cashFlow,
      summary: pMatches.join(" "),
    });
    if (item) out.push(item);
  });
  return out;
}

/** Parser for Calder Capital (/businesses-for-sale/). */
export function parseCalderHtml(html: string, baseUrl: string) {
  const blocks = html.split(/<div[^>]+class="[^"]*business-listing-container[^"]*"[^>]*>/i).slice(1);
  const out: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  blocks.forEach((b, i) => {
    if (/class="listing-status[^"]*sold/i.test(b)) return;
    const locM = b.match(/<p[^>]+class="location"[^>]*>([\s\S]*?)<\/p>/i);
    const titleM = b.match(/<h3[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!titleM) return;
    const revM = b.match(/Revenue:\s*([^<\n]+)/i);
    const cfM = b.match(/Cash Flow:\s*([^<\n]+)/i);
    const item = buildItem("calder", "Calder Capital", i, {
      title: stripHtml(titleM[2]),
      url: resolveUrl(titleM[1], baseUrl),
      location: stripHtml(locM?.[1] ?? ""),
      askingPrice: null,
      revenue: parseDollar(revM?.[1]),
      cashFlow: parseDollar(cfM?.[1]),
      summary: "",
    });
    if (item) out.push(item);
  });
  return out;
}

/** Parser for Viking M&A (/businesses-for-sale/). */
export function parseVikingHtml(html: string, baseUrl: string) {
  const blocks = html.split(/class="[^"]*jet-listing-grid__item[^"]*"/i).slice(1);
  const out: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  blocks.forEach((b, i) => {
    const linkM = b.match(/<a[^>]+href="(https?:\/\/www\.vikingmergers\.com\/business\/[^"]+)"/i)
      ?? b.match(/<a[^>]+href="([^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*More Info/i);
    const text = stripHtml(b);
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length < 3) return;
    // Title is usually the first non-status heading before "Price:" / "Revenues:"
    const title = lines.find((l) => l.length >= 8 && !/^(new|featured|under contract|price:|revenues?:|cash flow:|location:|more info)/i.test(l)) ?? "";
    if (!title) return;
    const grabAfter = (label: RegExp) => {
      const idx = lines.findIndex((l) => label.test(l));
      if (idx < 0) return "";
      const inline = lines[idx].replace(label, "").trim();
      return inline || (lines[idx + 1] ?? "");
    };
    const askingPrice = parseDollar(grabAfter(/^price:?\s*/i));
    const revenue = parseDollar(grabAfter(/^revenues?:?\s*/i));
    const cashFlow = parseDollar(grabAfter(/^cash flow:?\s*/i));
    const location = grabAfter(/^location:?\s*/i);
    if (askingPrice == null && revenue == null && cashFlow == null) return;
    const item = buildItem("viking", "Viking M&A", i, {
      title,
      url: linkM ? resolveUrl(linkM[1], baseUrl) : baseUrl,
      location,
      askingPrice,
      revenue,
      cashFlow,
      summary: lines.filter((l) => l !== title && l.length > 25).slice(0, 2).join(" "),
    });
    if (item) out.push(item);
  });
  return out;
}

/** Parser for Website Closers (/businesses-for-sale/). */
export function parseWebsiteClosersHtml(html: string, baseUrl: string) {
  const blocks = html.split(/<article[^>]+class="[^"]*listing\b[^"]*"[^>]*>/i).slice(1);
  const out: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  blocks.forEach((b, i) => {
    if (/listing--pending|listing--sold/i.test(b.slice(0, 120))) return;
    const titleM = b.match(/<a[^>]+href="([^"]+)"[^>]*data-card-link[^>]*>([\s\S]*?)<\/a>/i)
      ?? b.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!titleM) return;
    const excerptM = b.match(/class="listing__excerpt"[^>]*>([\s\S]*?)<\/p>/i);
    const priceM = b.match(/<dt[^>]*>\s*Asking price\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i);
    const cfM = b.match(/<dt[^>]*>\s*Cash flow\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i);
    const revM = b.match(/<dt[^>]*>\s*(?:Annual )?Revenue\s*<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/i);
    const item = buildItem("websiteclosers", "Website Closers", i, {
      title: stripHtml(titleM[2]),
      url: resolveUrl(titleM[1], baseUrl),
      location: "Remote / Online (US)",
      askingPrice: parseDollar(priceM?.[1]),
      revenue: parseDollar(revM?.[1]),
      cashFlow: parseDollar(cfM?.[1]),
      summary: excerptM ? stripHtml(excerptM[1]) : "",
    });
    if (item) out.push(item);
  });
  return out;
}

/** Generic parser for any user-supplied independent broker listing page URL. */
export function parseGenericBrokerHtml(html: string, baseUrl: string, brokerName: string) {
  const clean = html
    .replace(/<(script|style|svg|noscript|nav|header|footer)[^>]*>[\s\S]*?<\/\1>/gi, " ");
  // Try article / card blocks first; fallback to heading-delimited chunks.
  const cardMatches = [...clean.matchAll(/<(?:article|div|li)[^>]+class="[^"]*(?:listing|business|property|deal|card|post)[^"]*"[^>]*>([\s\S]{80,4000}?)<\/(?:article|div|li)>/gi)];
  const chunks = cardMatches.length >= 2
    ? cardMatches.map((m) => m[1])
    : clean.split(/(?=<h[23]\b)/i).slice(1, 50);

  const out: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  const seenTitles = new Set<string>();
  chunks.forEach((chunk, i) => {
    const text = stripHtml(chunk);
    if (!/\$[\d,]+/.test(text) || text.length < 30) return;
    const linkM = chunk.match(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]{6,220}?)<\/a>/i);
    const facts = heuristicExtract(text, linkM ? resolveUrl(linkM[1], baseUrl) : baseUrl);
    if (facts.askingPrice == null && facts.sde == null && facts.revenue == null && facts.ebitda == null) return;
    const title = linkM && stripHtml(linkM[2]).length >= 8 ? stripHtml(linkM[2]) : facts.title;
    const key = title.toLowerCase().slice(0, 60);
    if (seenTitles.has(key)) return;
    seenTitles.add(key);
    const item = buildItem("custom", brokerName, i, {
      title,
      url: linkM ? resolveUrl(linkM[1], baseUrl) : baseUrl,
      location: [facts.city, facts.state].filter(Boolean).join(", ") || "United States",
      askingPrice: facts.askingPrice,
      revenue: facts.revenue,
      cashFlow: facts.sde ?? facts.ebitda,
      summary: text.slice(0, 360),
    });
    if (item) out.push(item);
  });
  return out;
}

async function fetchBrokerHtml(url: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid broker URL.");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Only http(s) URLs are supported.");
  const host = parsed.hostname.toLowerCase();
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|::1|\[::1\])/.test(host) || host.endsWith(".local")) {
    throw new Error("Private network URLs aren't allowed.");
  }
  const blocked = blockedHost(url);
  if (blocked) {
    throw new Error(`${blocked} prohibits automated reading — use the 1-click search link and paste its alert emails instead.`);
  }
  const res = await fetch(parsed, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; Underwrite/1.0; +https://underwrite-pi.vercel.app)",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.text()).slice(0, 2_000_000);
}

async function loadBroker(site: BrokerSite): Promise<{ items: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[]; error?: string }> {
  const hit = cache.get(site.id);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { items: hit.items };

  const all: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">[] = [];
  const seenUrls = new Set<string>();
  let lastErr: string | undefined;

  for (const u of site.urls) {
    try {
      const html = await fetchBrokerHtml(u);
      const parsed =
        site.id === "synergy"
          ? parseSynergyHtml(html, u)
          : site.id === "benjaminross"
            ? parseBenjaminRossHtml(html, u)
            : site.id === "calder"
              ? parseCalderHtml(html, u)
              : site.id === "viking"
                ? parseVikingHtml(html, u)
                : site.id === "websiteclosers"
                  ? parseWebsiteClosersHtml(html, u)
                  : parseGenericBrokerHtml(html, u, site.name);
      for (const item of parsed) {
        const dedupKey = `${item.url}|${item.title.toLowerCase()}`;
        if (seenUrls.has(dedupKey)) continue;
        seenUrls.add(dedupKey);
        all.push(item);
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : "Fetch failed";
    }
  }

  if (all.length > 0) cache.set(site.id, { at: Date.now(), items: all });
  return { items: all, error: all.length === 0 ? lastErr : undefined };
}

function scoreWithBuyBox(item: Omit<BrokerDeal, "fitScore" | "dscr" | "verdict">, bb: BuyBox | null): BrokerDeal {
  if (!bb || (item.askingPrice == null && item.cashFlow == null)) {
    return { ...item, fitScore: null, dscr: null, verdict: null };
  }
  const facts: DealFacts = {
    title: item.title,
    industry: item.industry,
    industryLabel: item.industryLabel,
    city: item.city,
    state: item.state,
    askingPrice: item.askingPrice,
    revenue: item.revenue,
    sde: item.cashFlow,
    ebitda: null,
    yearEstablished: detectYear(`${item.title} ${item.summary}`),
    employees: null,
    realEstateIncluded: null,
    inventoryIncluded: null,
    inventoryValue: null,
    ffeValue: null,
    sellerFinancingOffered: null,
    sellerFinancingNotes: null,
    reasonForSelling: item.succession.explicitRetirement ? "Owner retiring" : null,
    ownerInvolvement: "unknown",
    revenueTrend: "unknown",
    recurringRevenue: null,
    customerConcentrationPct: null,
    homeBased: null,
    franchise: null,
    leaseInfo: null,
    summary: item.summary,
    sourceUrl: item.url,
    listedBy: item.brokerName,
  };
  const a = analyzeDeal(facts, bb);
  return {
    ...item,
    fitScore: a.fit.score,
    dscr: a.financing.dscr,
    verdict: a.verdict,
  };
}

/** Search across selected independent broker websites (and/or a custom broker URL) in parallel. */
export async function searchBrokers(q: BrokerSearchQuery, buyBox: BuyBox | null): Promise<BrokerSearchResult> {
  const chosenSites: BrokerSite[] = q.brokerIds?.length
    ? q.brokerIds.map((id) => BROKER_BY_ID[id]).filter((x): x is BrokerSite => Boolean(x))
    : LIVE_BROKERS;

  const jobs = chosenSites.map(async (site) => {
    const r = await loadBroker(site);
    return { id: site.id, name: site.name, items: r.items, error: r.error };
  });

  if (q.customUrl?.trim()) {
    const customUrl = q.customUrl.trim();
    jobs.unshift(
      (async () => {
        try {
          const host = new URL(customUrl).hostname.replace(/^www\./, "");
          const html = await fetchBrokerHtml(customUrl);
          const items = parseGenericBrokerHtml(html, customUrl, host);
          return {
            id: "custom",
            name: host,
            items,
            error: items.length === 0 ? "No structured listings with dollar figures found on that page (it may require JavaScript)." : undefined,
          };
        } catch (e) {
          return { id: "custom", name: customUrl, items: [], error: e instanceof Error ? e.message : "Could not read broker URL" };
        }
      })(),
    );
  }

  const settled = await Promise.all(jobs);
  const brokersChecked = settled.map((s) => ({ id: s.id, name: s.name, count: s.items.length, error: s.error }));
  const rawAll = settled.flatMap((s) => s.items);

  const kw = (q.keyword ?? "").trim().toLowerCase();
  const ind = (q.industry ?? "").trim();
  const st = (q.state ?? "").trim().toUpperCase();

  const filtered = rawAll.filter((d) => {
    if (ind && ind !== "all" && d.industry !== ind) return false;
    if (st && st !== "ALL") {
      // Allow matching state, or remote/online deals if searching ecommerce/saas
      const matchesState = d.state === st || d.location.toUpperCase().includes(st);
      if (!matchesState) return false;
    }
    if (q.maxPrice != null && q.maxPrice > 0 && d.askingPrice != null && d.askingPrice > q.maxPrice) return false;
    if (q.minCashFlow != null && q.minCashFlow > 0 && d.cashFlow != null && d.cashFlow < q.minCashFlow) return false;
    if (q.retirementOnly && !d.succession.explicitRetirement && d.succession.tier !== "high") return false;
    if (kw) {
      const hay = `${d.title} ${d.industryLabel} ${d.location} ${d.summary} ${d.brokerName}`.toLowerCase();
      const terms = kw.split(/\s+/).filter(Boolean);
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });

  const scored = filtered.map((d) => scoreWithBuyBox(d, buyBox));
  // Sort: explicit retirement & high succession first, then buy-box fit score, then cash flow.
  scored.sort((a, b) => {
    const rDiff = (b.succession.explicitRetirement ? 1 : 0) - (a.succession.explicitRetirement ? 1 : 0);
    if (rDiff !== 0) return rDiff;
    const sDiff = b.succession.score - a.succession.score;
    if (Math.abs(sDiff) >= 15) return sDiff;
    const fDiff = (b.fitScore ?? 0) - (a.fitScore ?? 0);
    if (fDiff !== 0) return fDiff;
    return (b.cashFlow ?? 0) - (a.cashFlow ?? 0);
  });

  return {
    deals: scored.slice(0, 80),
    totalScanned: rawAll.length,
    brokersChecked,
    cachedAt: new Date().toISOString(),
  };
}
