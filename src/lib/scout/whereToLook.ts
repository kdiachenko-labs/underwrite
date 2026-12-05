// "Where to look" for a deal list that came up empty or thin. Pure, safe on client and server.
// Tells the buyer whether the problem is their criteria or the deals they're getting,
// then gives exact alerts to set up and paste in. We never scrape listing sites:
// the buyer sets the alert, the site emails them, they paste it in.

import { benchmarkFor, US_STATES } from "../config/benchmarks";
import type { ScoutListing } from "./types";

export interface LookInput {
  industries: string[];
  states: string[];
  minPrice: number | null;
  maxPrice: number | null;
  minSde: number | null;
  /** Every deal Scout looked at for this list (matches and misses). */
  seen: ScoutListing[];
}

export interface LookStep {
  title: string;
  detail: string;
  /** Exact settings to type in, label → value. */
  settings?: [string, string][];
  href?: string;
}

export interface WhereToLook {
  /** One plain sentence: is it the deals or the criteria? */
  diagnosis: string;
  /** "source": the deals coming in don't have your kind or place; "criteria": they do, but miss on money or terms. */
  cause: "none_yet" | "source" | "criteria";
  steps: LookStep[];
}

const money = (n: number) => (n >= 1_000_000 ? `$${+(n / 1_000_000).toFixed(2)}M` : `$${Math.round(n / 1000)}k`);
const stateName = (code: string) => US_STATES.find(([c]) => c === code)?.[1] ?? code;

/** Short words a buyer can type into any listing site's keyword box. */
export function searchWords(industry: string): string {
  const label = benchmarkFor(industry).label;
  return label.split(" (")[0].split(" / ")[0].toLowerCase();
}

function placeText(states: string[]): string {
  if (!states.length) return "anywhere in the US";
  if (states.length <= 3) return states.map(stateName).join(", ");
  return `${states.length} states (${states.slice(0, 3).join(", ")}…)`;
}

function kindText(industries: string[]): string {
  if (!industries.length) return "businesses";
  const names = industries.map(searchWords);
  return names.length <= 2 ? names.join(" or ") + " businesses" : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more kinds`;
}

export function whereToLook(i: LookInput): WhereToLook {
  const n = i.seen.length;
  const kindMatch = i.industries.length ? i.seen.filter((l) => i.industries.includes(l.facts.industry)).length : n;
  const placeMatch = i.states.length ? i.seen.filter((l) => l.facts.state && i.states.includes(l.facts.state)).length : n;
  const both = i.seen.filter((l) => (!i.industries.length || i.industries.includes(l.facts.industry)) && (!i.states.length || (l.facts.state && i.states.includes(l.facts.state)))).length;

  let cause: WhereToLook["cause"];
  let diagnosis: string;
  if (n === 0) {
    cause = "none_yet";
    diagnosis = "No deals here yet. Underwrite sorts the deals you get, so the first step is getting them flowing in.";
  } else if (both === 0) {
    cause = "source";
    const parts: string[] = [];
    if (i.industries.length) parts.push(`${kindMatch} ${kindMatch === 1 ? "was" : "were"} the kind you want (${i.industries.map(searchWords).join(", ")})`);
    if (i.states.length) parts.push(`${placeMatch} ${placeMatch === 1 ? "was" : "were"} in ${placeText(i.states)}`);
    diagnosis = `It's the deals, not your criteria. Of the ${n} deals in your list so far, ${parts.join(" and ")}${parts.length > 1 ? ", but none were both" : ""}. You need sources that carry what you want.`;
  } else {
    cause = "criteria";
    diagnosis = `${both} of the ${n} deals ${both === 1 ? "is" : "are"} the right kind in the right place, but missed on price, cash flow or terms. Check the close pile, or add more deals of this kind.`;
  }

  const kinds = i.industries.length ? i.industries.map(searchWords) : [];
  const priceRange = i.minPrice != null || i.maxPrice != null ? `${i.minPrice != null ? money(i.minPrice) : "any"} to ${i.maxPrice != null ? money(i.maxPrice) : "any"}` : "any";
  const alert: [string, string][] = [
    ["Search words", kinds.length ? kinds.join(", ") : "(leave blank)"],
    ["Location", i.states.length ? i.states.map(stateName).join(", ") : "United States"],
    ["Asking price", priceRange],
    ["Cash flow at least", i.minSde != null ? money(i.minSde) : "any"],
    ["Email me", "Daily"],
  ];

  const steps: LookStep[] = [
    {
      title: "Set an alert on a listing site, and paste the emails here",
      detail: `On BizBuySell, BizQuest or DealStream, run this search, save it with email alerts, then paste each alert email into Find deals → Add listings. Underwrite reads it and sorts every deal.`,
      settings: alert,
    },
    {
      title: `Get on local brokers' lists`,
      detail: `Most ${kinds.length ? kinds[0] : "small"} businesses are sold through local brokers, and many go to their email list first. Find 3 brokers who sell ${kindText(i.industries)} in ${placeText(i.states)} and ask to get their new listings. Paste those emails in too.`,
      settings: [["Search for", `${kinds[0] ?? "business"} broker ${i.states.length ? stateName(i.states[0]) : "near me"}`]],
      href: "https://www.ibba.org/find-a-business-broker/",
    },
  ];
  if (i.states.includes("TX")) {
    steps.push({
      title: "Look at real Texas businesses that aren't for sale yet",
      detail: "Older, owner-run Texas companies from state records. Open Details below and use the public-records search, then write to the owners you like.",
    });
  }
  if (cause === "criteria" || (cause === "source" && i.states.length > 0 && i.states.length < 6)) {
    steps.push({
      title: cause === "criteria" ? "Or widen one thing" : "Or widen where you'd buy",
      detail: cause === "criteria"
        ? "If several close deals miss on the same thing, change just that one in What I want."
        : "Many buyers add a neighbouring state, or count businesses that can be run from anywhere.",
    });
  }
  return { diagnosis, cause, steps };
}
