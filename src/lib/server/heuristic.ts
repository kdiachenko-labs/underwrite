import { BENCHMARKS } from "../config/benchmarks";
import { US_STATES } from "../config/benchmarks";
import { INDUSTRY_WORDS } from "../config/industryWords";
import type { DealFacts } from "../types";

// Rules-only extraction used when no API key is set or the AI call fails.

function parseMoney(raw: string): number | null {
  const m = raw.replace(/,/g, "").match(/\$?\s*([\d.]+)\s*(k|m|mm|million|thousand)?/i);
  if (!m) return null;
  let v = parseFloat(m[1]);
  if (Number.isNaN(v)) return null;
  const unit = (m[2] || "").toLowerCase();
  if (unit === "k" || unit === "thousand") v *= 1_000;
  if (unit === "m" || unit === "mm" || unit === "million") v *= 1_000_000;
  return Math.round(v);
}

const DISQUALIFYING_GAP = /\b(not disclosed|undisclosed|n\/a|none|tbd|contact|upon request|asking|revenue|sales|cash flow|sde|ebitda|inventory|ff&e|rent|established|employees)\b/i;

function findMoney(text: string, labels: string[]): number | null {
  for (const label of labels) {
    // Allow a year or acronym in brackets ("Gross Revenue (2025): $2.1M", "Cash Flow (SDE):\n$310,000")
    // and at most one line break between the label and the amount (BizBuySell's "Label:\n$Amount" format),
    // but never cross over "Not Disclosed" or another financial label.
    const re = new RegExp(
      `\\b${label}(?:\\s*\\([^)\\n]{1,25}\\))?([^$\\d\\r\\n]{0,40}|[^$\\d\\r\\n]{0,15}\\r?\\n[ \\t]{0,10})(\\$\\s?[\\d,.]+\\s*(?:k|m|mm|million|thousand)?)`,
      "gi",
    );
    for (const m of text.matchAll(re)) {
      if (DISQUALIFYING_GAP.test(m[1])) continue;
      const v = parseMoney(m[2]);
      if (v && v > 1000) return v;
    }
  }
  return null;
}

/** "$640k of SDE", "$2.3M in revenue", "$1.1M annual sales" — the amount comes before the label. */
function findMoneyBefore(text: string, labels: string[]): number | null {
  for (const label of labels) {
    const re = new RegExp(`(\\$\\s?[\\d,.]+\\s*(?:k|m|mm|million|thousand)?)\\s+(?:(?:of|in|on)\\s+(?:annual\\s+|yearly\\s+|trailing\\s+)?|annual\\s+|yearly\\s+|trailing\\s+)${label}\\b`, "i");
    const m = text.match(re);
    if (m) {
      const v = parseMoney(m[1]);
      if (v && v > 1000) return v;
    }
  }
  return null;
}



export function heuristicExtract(text: string, sourceUrl: string | null): DealFacts {
  const t = text.replace(/\s+/g, " ");
  const titleLine = text.split("\n").map((l) => l.replace(/^subject:\s*(new listing\s*[—–-]\s*)?/i, "").trim()).find((l) => l.length > 10) ?? "";
  const industry =
    INDUSTRY_WORDS.find(([, re]) => re.test(titleLine.split("|")[0]))?.[0] ?? INDUSTRY_WORDS.find(([, re]) => re.test(t))?.[0] ?? "other";
  const bench = BENCHMARKS.find((b) => b.key === industry)!;

  const METROS: [RegExp, string, string][] = [
    [/dallas|fort worth|dfw/i, "Dallas", "TX"], [/houston/i, "Houston", "TX"], [/austin/i, "Austin", "TX"], [/san antonio/i, "San Antonio", "TX"],
    [/phoenix|scottsdale/i, "Phoenix", "AZ"], [/atlanta/i, "Atlanta", "GA"], [/miami|fort lauderdale/i, "Miami", "FL"], [/tampa/i, "Tampa", "FL"],
    [/orlando/i, "Orlando", "FL"], [/jacksonville/i, "Jacksonville", "FL"], [/charlotte/i, "Charlotte", "NC"], [/raleigh|durham/i, "Raleigh", "NC"],
    [/nashville/i, "Nashville", "TN"], [/denver/i, "Denver", "CO"], [/chicago/i, "Chicago", "IL"], [/los angeles|orange county/i, "Los Angeles", "CA"],
    [/san diego/i, "San Diego", "CA"], [/bay area|san francisco|san jose/i, "San Francisco", "CA"], [/seattle/i, "Seattle", "WA"], [/boston/i, "Boston", "MA"],
    [/new york|nyc|brooklyn/i, "New York", "NY"], [/philadelphia/i, "Philadelphia", "PA"], [/las vegas/i, "Las Vegas", "NV"], [/salt lake/i, "Salt Lake City", "UT"],
    [/oklahoma city|tulsa/i, "Oklahoma City", "OK"], [/kansas city/i, "Kansas City", "MO"], [/st\.? louis/i, "St. Louis", "MO"], [/minneapolis/i, "Minneapolis", "MN"],
    [/columbus/i, "Columbus", "OH"], [/indianapolis/i, "Indianapolis", "IN"], [/detroit/i, "Detroit", "MI"], [/portland/i, "Portland", "OR"],
  ];
  let state: string | null = null;
  let city: string | null = null;
  const clean = [...text.matchAll(/(?:^|\|\s*|\bin\s+|location:\s*)([A-Z][a-zA-Z.]*(?: [A-Z][a-zA-Z.]*){0,2}),\s*([A-Z]{2})\b/gim)].find((m) =>
    US_STATES.some(([c]) => c === m[2]),
  );
  const loc = clean ?? t.match(/([A-Z][a-zA-Z .]+),\s*([A-Z]{2})\b/);
  if (loc && US_STATES.some(([c]) => c === loc[2])) {
    city = clean ? loc[1].trim() : loc[1].trim().split(" ").slice(-3).join(" ");
    state = loc[2];
  } else {
    const named = US_STATES.find(([, name]) => new RegExp(`\\b${name}\\b`).test(t));
    const metro = METROS.find(([re]) => re.test(t));
    if (named) state = named[0];
    else if (metro) {
      city = metro[1];
      state = metro[2];
    }
  }

  const year = t.match(/(?:established|founded|started|since|in business since|\best\.?|opened)(?:\s+in)?[:\s]*((?:19|20)\d{2})/i);
  const yrsIn = t.match(/(\d{1,3})\+?\s*(?:yrs|years)\s*(?:in business|old|of operation)/i);
  const emp = t.match(/employees[:\s]*(\d{1,4})\b/i) || t.match(/\b(\d{1,3})\s*(?:full[- ]time\s*)?(?:employees|staff)/i);
  const firstLine = text
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.length > 10)
    ?.split(/(?<=[a-z]{3})\.\s|[,;]\s(?=\d)|\s[—–-]\s(?=[^—–\n]*,\s?[A-Z]{2}\b)|,\s(?=[A-Z][\w .]+,\s?[A-Z]{2}\b)|(?<=\b[A-Z]{2})\.\s/)[0]
    .slice(0, 90);

  return {
    title: firstLine?.trim() || `${bench.label} business`,
    industry,
    industryLabel: bench.label,
    city,
    state,
    askingPrice: findMoney(text, ["asking price", "price", "listed at", "asking"]),
    revenue: findMoneyBefore(t, ["revenue", "gross sales", "sales"]) ?? findMoney(text, ["gross revenue", "revenue", "gross sales", "sales"]),
    sde: findMoneyBefore(t, ["sde", "cash flow", "seller'?s discretionary earnings", "owner'?s benefit"]) ??
      findMoney(text, ["cash flow", "sde", "seller'?s discretionary earnings", "owner'?s benefit", "discretionary earnings"]),
    ebitda: findMoney(text, ["ebitda"]),
    yearEstablished: year ? parseInt(year[1], 10) : yrsIn ? new Date().getFullYear() - parseInt(yrsIn[1], 10) : null,
    employees: emp ? parseInt(emp[1], 10) : null,
    realEstateIncluded: /real estate (is )?included|includes (the )?real estate|property included/i.test(t) ? true : /real estate (is )?not included|leased/i.test(t) ? false : null,
    inventoryIncluded: /inventory (is )?included|inventory:\s*(?:\r?\n\s*)?\$[\d,.]+[^\r\n]*\r?\n\s*included in asking price/i.test(text)
      ? true
      : /inventory (is )?not included|plus inventory|inventory:\s*(?:\r?\n\s*)?\$[\d,.]+[^\r\n]*\r?\n\s*not included/i.test(text)
        ? false
        : null,
    inventoryValue: findMoney(text, ["inventory"]),
    ffeValue: findMoney(text, ["ff&e", "furniture, fixtures", "equipment value"]),
    sellerFinancingOffered: /no seller financing|seller financing:?\s*(no\b|not available|none)|seller (will not|won't) (carry|finance)/i.test(t)
      ? false
      : /seller financing:?\s*(is )?(available|offered|yes)|owner financing:?\s*available|seller (will )?(carry|finance)|seller will consider (a )?(seller )?note|open to (a )?(\d+% )?(seller )?note|seller note/i.test(t)
        ? true
        : null,
    sellerFinancingNotes: null,
    reasonForSelling: text.match(/reason for selling:?\s*(?:\r?\n\s*)?([^.\r\n]{3,120})/i)?.[1]?.trim() ?? null,
    ownerInvolvement: ownerHours(t) != null
      ? (ownerHours(t)! >= 35 ? "full_time" : "part_time")
      : /owner involvement:?\s*full[- ]time/i.test(t)
      ? "full_time"
      : /owner involvement:?\s*(part[- ]time|semi[- ]absentee)/i.test(t)
        ? "part_time"
        : /owner involvement:?\s*absentee/i.test(t)
          ? "absentee"
          : /semi-absentee|semi absentee|\b(gm|general manager|manager|management|director|administrator) (is )?in place|owner (works )?~?\d{1,2} ?(hrs|hours)|(?:owner|seller)[^.]{0,60}part[- ]time|part[- ]time (?:owner|seller)/i.test(t)
      ? "part_time"
      : /absentee/i.test(t)
        ? "absentee"
        : /owner[- ]operat|owner works full|hands-on owner|\(full[- ]time\)|owner[^.]{0,60}full[- ]time|runs (a|one|the) route (him|her)self|face of the (firm|business|company)|founder[^.]{0,60}handles/i.test(t)
          ? "full_time"
          : "unknown",
    revenueTrend: /declin|decreas|down \d+%|\bfell\b|dropped/i.test(t) ? "declining" : /grow|grew|increas|record year|up \d+%/i.test(t) ? "growing" : /\b(stable|steady|flat|consistent)\b[^.]{0,40}(revenue|sales)|(revenue|sales)[^.]{0,40}\b(stable|steady|flat|consistent)\b/i.test(t) ? "stable" : "unknown",
    customerConcentrationPct: (() => {
      const m = t.match(/(?:largest|top|biggest|single)[^.%]{0,40}?(?:customer|client|account|gc|builder|contract|payer)s?[^.%]{0,40}?~?(\d{1,2})\s?%/i) ||
        t.match(/(\d{1,2})\s?%[^.]{0,30}(?:from|of revenue from)[^.]{0,20}(?:one|single|largest|top \d) (?:customer|client)/i) ||
        t.match(/\b(?:two|three|four|five|[2-5])\s+(?:customers|clients|builders|accounts|gcs|payers|distributors)\b[^.%]{0,30}?(\d{1,2})\s?%/i);
      return m ? Number(m[1]) : null;
    })(),
    recurringRevenue: /\b(?:recurring|contracts?|subscriptions?|memberships?|maintenance agreements?)\b/i.test(t) ? true : null,
    homeBased: /home[- ]based/i.test(t) ? true : null,
    franchise: /franchise/i.test(t) ? true : null,
    leaseInfo: t.match(/lease[^.]{0,100}/i)?.[0] ?? null,
    summary: t.slice(0, 280) + (t.length > 280 ? "…" : ""),
    sourceUrl,
    listedBy: null,
  };
}

/** Weekly hours the listing says the owner works ("owner handles sales, about 30 hours a week"), or null. */
export function ownerHours(t: string): number | null {
  const m = t.match(/\b(?:owner|seller)\b[^.\n]{0,100}?\b(?:about|around|approx\.?|approximately|~)?\s?(\d{1,2})(?:\s?[-–]\s?\d{1,2})?\s?(?:hrs|hours)\s?(?:a|per|\/)?\s?(?:week|wk)\b/i);
  if (!m) return null;
  const h = Number(m[1]);
  return h > 0 && h <= 80 ? h : null;
}
