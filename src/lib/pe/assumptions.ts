// PE-analyst assumptions. Every number the PE stages use comes from here, so
// reports, tests and the MCP "methodology" resource all say the same thing.
// Pure: safe on server, client and in the MCP server.

import type { DealFacts, Trend } from "../types";

export const PE = {
  asOf: "2026-11-30",
  /** Hold period for the returns model. */
  holdYears: 5,
  /** Blended federal + state tax on pass-through profit (approximation). */
  taxRate: 0.25,
  /** Goodwill and most of an asset purchase amortize over 15 years (IRC §197): a real tax shield. */
  amortYears: 15,
  /** Broker fee + legal on the eventual sale. */
  exitCostPct: 0.06,
  /** Yearly growth in cash flow by the listing's stated trend. Deliberately modest. */
  growth: { growing: 0.05, stable: 0.02, declining: -0.04, unknown: 0.01 } satisfies Record<Trend, number>,
  /** Manager pay rises with inflation. */
  wageGrowth: 0.03,
  /** Share of each lost revenue dollar that is lost profit (contribution margin). */
  contributionMargin: 0.4,
  /** When revenue is unknown, each 1% revenue drop costs this many % of cash flow. */
  operatingLeverage: 2,
  /** Maintenance capex as a share of revenue (or of EBITDA when revenue is unknown). */
  capexPctOfRevenue: 0.015,
  capexPctOfEbitdaFallback: 0.05,
  /** Equity return targets for Main Street deals (higher than PE funds: smaller, riskier, illiquid). */
  targetIrr: 0.25,
  minIrr: 0.18,
  /** DSCR a careful buyer wants (lenders' floor is 1.25x). */
  comfortDscr: 1.5,
  /** Payroll taxes and benefits on top of a manager's salary. */
  payrollBurden: 0.1,
} as const;

/** What it costs to hire a general manager to replace the owner, by size. Used to turn SDE into EBITDA. */
export function managerSalary(f: Pick<DealFacts, "revenue" | "sde" | "industry">): number {
  const rev = f.revenue ?? (f.sde != null ? f.sde / 0.2 : null);
  if (rev == null) return 75_000;
  if (rev < 1_000_000) return 65_000;
  if (rev < 3_000_000) return 85_000;
  if (rev < 7_000_000) return 110_000;
  return 140_000;
}

export function managerCost(f: Pick<DealFacts, "revenue" | "sde" | "industry">): number {
  return Math.round((managerSalary(f) * (1 + PE.payrollBurden)) / 1000) * 1000;
}

export const round5k = (n: number) => Math.round(n / 5_000) * 5_000;

/** Plain-English list of the assumptions, for reports and the MCP methodology resource. */
export function assumptionList(): string[] {
  return [
    `Hold ${PE.holdYears} years, then sell at no more than the entry multiple and no more than the industry median (no multiple expansion), less ${PE.exitCostPct * 100}% selling costs.`,
    `Cash flow grows ${PE.growth.growing * 100}% a year if the listing says growing, ${PE.growth.stable * 100}% if stable, ${PE.growth.unknown * 100}% if unknown, and falls ${-PE.growth.declining * 100}% if declining.`,
    `Owner replaced by a paid manager: salary by size ($65k–$140k) plus ${PE.payrollBurden * 100}% payroll costs, rising ${PE.wageGrowth * 100}% a year. EBITDA = SDE minus that cost.`,
    `Taxes at ${PE.taxRate * 100}% on profit after interest and ${PE.amortYears}-year goodwill amortization. Maintenance capex ${PE.capexPctOfRevenue * 100}% of revenue.`,
    `Lost revenue costs ${PE.contributionMargin * 100}% of itself in profit (contribution margin) in the stress tests.`,
    `Return targets: ${PE.targetIrr * 100}% equity IRR is good for a small business, ${PE.minIrr * 100}% is the floor. Careful DSCR ${PE.comfortDscr}x; lenders' floor 1.25x.`,
    "Add-backs get a haircut when the margin is far above the industry, the trend is down, or revenue isn't stated.",
  ];
}
