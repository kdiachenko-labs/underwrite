// The three-question start: what kind of business, where, how much cash.
// Everything else gets a stated default the buyer can change later. Pure, safe on client and server.

import { affordability } from "../engine/financing";
import type { BuyBox } from "../types";

export interface QuickAnswers {
  boughtBefore: boolean;
  /** Industry keys; empty = open to anything. */
  industries: string[];
  /** State codes; empty = anywhere in the US. */
  states: string[];
  /** Cash the buyer can put into the deal, after keeping their own cushion. */
  cashIn: number;
}

const round = (n: number, step: number) => Math.round(n / step) * step;

/** Typical down payment without an SBA loan (conventional bank or seller financing). */
export const CONVENTIONAL_DOWN = 0.3;

export interface Assumption {
  label: string;
  value: string;
}

/**
 * Fill a full buy box from three answers. Keeps everything the buyer already set
 * that the three questions don't cover (reserve, salary, risk, outreach details).
 * Price range and minimum cash flow follow from the cash: what an SBA loan can buy.
 */
export function buyBoxFromAnswers(a: QuickAnswers, base: BuyBox): BuyBox {
  const cashIn = Math.max(10_000, Math.round(a.cashIn));
  const draft: BuyBox = {
    ...base,
    experience: a.boughtBefore ? "experienced" : "first_time",
    liquidCash: cashIn + base.personalReserve,
    industries: [...new Set(a.industries)],
    excludedIndustries: base.excludedIndustries.filter((k) => !a.industries.includes(k)),
    states: [...new Set(a.states)],
  };
  // The plain ceiling (no seller carrying part of the down payment): a safe default, not the stretch.
  // Buyers who can't use SBA 7(a) need roughly 30% down on a conventional or seller-financed deal.
  const canBuy = base.sbaEligible === false ? cashIn / (CONVENTIONAL_DOWN * 1.08) : affordability(draft).maxPrice;
  const maxPrice = Math.max(100_000, round(canBuy, 50_000));
  const minPrice = Math.max(50_000, round(maxPrice * 0.25, 50_000));
  // A floor, not a target: what the cheapest business in range earns at a rich 4x multiple.
  const minSde = Math.max(75_000, round(minPrice / 4, 10_000));
  return { ...draft, minPrice, maxPrice, minSde };
}

/** What we filled in for the buyer, in plain words, so they can see and change it. */
export function assumptionsFor(bb: BuyBox): Assumption[] {
  const money = (n: number) => (n >= 1_000_000 ? `$${+(n / 1_000_000).toFixed(2)}M` : `$${Math.round(n / 1000)}k`);
  return [
    { label: "Price range", value: `${money(bb.minPrice)} to ${money(bb.maxPrice)} (what your cash can buy${bb.sbaEligible === false ? " with about 30% down" : " with an SBA loan"})` },
    { label: "Cash flow you need", value: `at least ${money(bb.minSde)} a year (SDE)` },
    { label: "What you'll pay yourself", value: `${money(bb.ownerSalary)} a year` },
    { label: "Cushion you keep", value: money(bb.personalReserve) },
    { label: "How careful", value: bb.riskAppetite === 1 ? "Careful" : bb.riskAppetite === 2 ? "Balanced" : "Bold" },
  ];
}
