// SBA 7(a) change-of-ownership assumptions.
// Source: lender & law-firm summaries of SOP 50 10 8 (eff. 2025-06-01) and
// SOP 50 10 8.1 (eff. 2026-10-01: 1.25x DSCR on historical cash flow for initial
// acquisitions, QoE at $3M+); SBA news release 26-52 (combined 7(a)+504 to $10M,
// eff. 2026-07-04); WSJ/FRED prime as of Nov 2026.
// These are modelling defaults, not lending advice. Verify on sba.gov.

export const SBA_RULES = {
  asOf: "2026-11-25",
  primeRate: 7.0,
  maxLoan: 5_000_000,
  termYearsNoRealEstate: 10,
  termYearsRealEstate: 25,
  /** Minimum equity injection for a complete change of ownership (% of project cost). */
  minEquityPct: 10,
  /** Max share of the required injection a full-standby seller note can cover. */
  maxStandbyNoteShareOfEquity: 0.5,
  /**
   * SBA minimum DSCR for an initial acquisition under SOP 50 10 8.1 (loans numbered on/after 2026-10-01),
   * measured on the last fiscal year (or 2-year average), not projections. It was 1.15x under SOP 50 10 8.
   */
  dscrFloor: 1.25,
  /** What lenders need to see; for acquisitions this now equals the SBA minimum. */
  dscrLenderTarget: 1.25,
  /** Below this, cash flow doesn't cover the debt at all after the owner's salary. */
  dscrCantPay: 1.0,
  /** SOP 50 10 8.1: a lender-ordered Quality of Earnings report is required for acquisitions at or above this price. */
  qoeRequiredFromPrice: 3_000_000,
  /** Since 2026-07-04 a borrower can combine up to $5M 7(a) with up to $5M 504 (real estate / equipment). */
  combined7a504Max: 10_000_000,
  dscrComfortable: 1.5,
  /** Guaranteed portion for loans > $150k. */
  guaranteedShare: 0.75,
  /** Simplified upfront guarantee fee on the guaranteed portion (estimate). */
  guaranteeFeePct: 3.0,
  earnoutsAllowed: false,
  /** Procedural Notice 5000-876626: 100% US citizen/national ownership; LPRs ineligible from 2026-03-01. */
  citizenshipRule: "Since March 1, 2026, SBA 7(a) borrowers must be 100% owned by U.S. citizens or nationals (green-card holders are no longer eligible).",
} as const;

/** Max allowed spread over prime by loan size (variable-rate 7(a)). */
export function sbaMaxSpread(loanAmount: number): number {
  if (loanAmount <= 50_000) return 6.5;
  if (loanAmount <= 250_000) return 6.0;
  if (loanAmount <= 350_000) return 4.5;
  return 3.0;
}

export const DEFAULTS = {
  buyerCashPct: 10,
  sellerNotePct: 10,
  sellerNoteStandby: false,
  sellerNoteRate: 6,
  sellerNoteYears: 10,
  closingCostPct: 3,
  /** Working capital as % of revenue when unknown (capped). */
  workingCapitalPctOfRevenue: 5,
  workingCapitalCap: 250_000,
  workingCapitalFloor: 15_000,
};
