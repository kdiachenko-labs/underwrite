import { DEFAULTS, SBA_RULES, sbaMaxSpread } from "../config/sba";
import type { BuyBox, DealFacts, FinancingResult, Structure } from "../types";

/** Standard amortizing monthly payment. */
export function monthlyPayment(principal: number, annualRatePct: number, years: number): number {
  if (principal <= 0 || years <= 0) return 0;
  const n = years * 12;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function defaultWorkingCapital(revenue: number | null, price: number): number {
  const base = revenue && revenue > 0 ? revenue : price;
  const wc = (base * DEFAULTS.workingCapitalPctOfRevenue) / 100;
  return Math.round(clamp(wc, DEFAULTS.workingCapitalFloor, DEFAULTS.workingCapitalCap) / 1000) * 1000;
}

export function defaultStructure(facts: DealFacts, buyBox: BuyBox): Structure {
  const price = facts.askingPrice ?? 0;
  return {
    purchasePrice: price,
    buyerCashPct: DEFAULTS.buyerCashPct,
    sellerNotePct: facts.sellerFinancingOffered === false ? 0 : DEFAULTS.sellerNotePct,
    sellerNoteStandby: DEFAULTS.sellerNoteStandby,
    sellerNoteRate: DEFAULTS.sellerNoteRate,
    sellerNoteYears: DEFAULTS.sellerNoteYears,
    workingCapital: defaultWorkingCapital(facts.revenue, price),
    closingCostPct: DEFAULTS.closingCostPct,
    primeRate: SBA_RULES.primeRate,
    sbaSpread: null,
    sbaYears: facts.realEstateIncluded ? SBA_RULES.termYearsRealEstate : SBA_RULES.termYearsNoRealEstate,
    ownerSalary: buyBox.ownerSalary,
    capexReserve: 0,
  };
}

export function computeFinancing(
  s: Structure,
  sde: number | null,
  revenue: number | null,
): FinancingResult {
  const price = Math.max(0, s.purchasePrice);
  const closingCosts = (price * s.closingCostPct) / 100;
  const projectCost = price + s.workingCapital + closingCosts;
  const requiredEquity = (projectCost * SBA_RULES.minEquityPct) / 100;

  const sellerNote = (price * s.sellerNotePct) / 100;
  const sellerNoteCountsAsEquity = s.sellerNoteStandby
    ? Math.min(sellerNote, requiredEquity * SBA_RULES.maxStandbyNoteShareOfEquity)
    : 0;
  const buyerCash = (projectCost * s.buyerCashPct) / 100;

  const sbaLoanBase = Math.max(0, projectCost - buyerCash - sellerNote);
  const guaranteeFee = (sbaLoanBase * SBA_RULES.guaranteedShare * SBA_RULES.guaranteeFeePct) / 100;
  const sbaLoan = sbaLoanBase + guaranteeFee;
  const sbaRate = s.primeRate + (s.sbaSpread ?? sbaMaxSpread(sbaLoan));
  const sbaMonthlyPayment = monthlyPayment(sbaLoan, sbaRate, s.sbaYears);
  const sellerNoteMonthlyPayment = s.sellerNoteStandby
    ? 0
    : monthlyPayment(sellerNote, s.sellerNoteRate, s.sellerNoteYears);
  const annualDebtService = 12 * (sbaMonthlyPayment + sellerNoteMonthlyPayment);

  const adjustedCashFlow = (sde ?? 0) - s.ownerSalary - s.capexReserve;
  const dscr = sde == null || annualDebtService <= 0 ? null : adjustedCashFlow / annualDebtService;
  const annualCashAfterDebt = adjustedCashFlow - annualDebtService;
  const cashOnCash = sde == null || buyerCash <= 0 ? null : annualCashAfterDebt / buyerCash;
  const paybackYears =
    sde == null || annualCashAfterDebt <= 0 ? null : buyerCash / annualCashAfterDebt;

  const equityInjectionPct =
    projectCost > 0 ? ((buyerCash + sellerNoteCountsAsEquity) / projectCost) * 100 : 0;

  return {
    projectCost,
    closingCosts,
    buyerCash,
    sellerNote,
    sellerNoteCountsAsEquity,
    sbaLoanBase,
    guaranteeFee,
    sbaLoan,
    sbaRate,
    sbaMonthlyPayment,
    sellerNoteMonthlyPayment,
    annualDebtService,
    adjustedCashFlow,
    dscr,
    annualCashAfterDebt,
    cashOnCash,
    paybackYears,
    equityInjectionPct,
    meetsEquityRule: equityInjectionPct >= SBA_RULES.minEquityPct - 0.001,
    withinSbaCap: sbaLoan <= SBA_RULES.maxLoan,
    sdeMultiple: sde && sde > 0 && price > 0 ? price / sde : null,
    revenueMultiple: revenue && revenue > 0 && price > 0 ? price / revenue : null,
  };
}

/**
 * Highest purchase price at which this business still reaches `targetDscr`,
 * keeping the rest of the structure. Useful as a negotiation anchor.
 */
export function maxPriceForDscr(
  s: Structure,
  sde: number | null,
  revenue: number | null,
  targetDscr: number = SBA_RULES.dscrLenderTarget,
): number | null {
  if (sde == null || sde <= 0) return null;
  const defaultWc = s.workingCapital === defaultWorkingCapital(revenue, s.purchasePrice);
  const wcRatio = s.purchasePrice > 0 ? s.workingCapital / s.purchasePrice : 0.05;
  const works = (price: number) => {
    const r = computeFinancing(
      { ...s, purchasePrice: price, workingCapital: defaultWc ? defaultWorkingCapital(revenue, price) : price * wcRatio },
      sde,
      revenue,
    );
    return (r.dscr ?? 0) >= targetDscr && r.withinSbaCap;
  };
  if (!works(10_000)) return 0;
  let lo = 10_000;
  let hi = 25_000_000;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (works(mid)) lo = mid;
    else hi = mid;
  }
  let out = Math.floor(lo / 5_000) * 5_000;
  while (out > 10_000 && !works(out)) out -= 5_000;
  return out;
}

export interface Affordability {
  usableCash: number;
  /** Max price with 10% buyer cash and no standby note. */
  maxPrice: number;
  /** Max price if a full-standby seller note covers half the injection. */
  maxPriceWithStandbyNote: number;
  /** Cash flow (SDE) needed to support maxPrice at the lender DSCR target. */
  sdeNeededForMaxPrice: number;
  /** Typical SDE range of businesses at maxPrice (2.5x–3.2x). */
  typicalSdeAtMaxPrice: { low: number; high: number };
}

/** "What can I afford?" from the buyer's cash and salary needs. */
export function affordability(buyBox: BuyBox): Affordability {
  const usableCash = Math.max(0, buyBox.liquidCash - buyBox.personalReserve);
  // Project cost ≈ price × (1 + closing costs + working capital ≈ 8%).
  const projectFactor = 1 + DEFAULTS.closingCostPct / 100 + DEFAULTS.workingCapitalPctOfRevenue / 100;
  const equityShare = SBA_RULES.minEquityPct / 100;
  const capPrice = SBA_RULES.maxLoan / (projectFactor * 0.8 * 1.0225);
  const maxPrice = Math.min(capPrice, usableCash / (equityShare * projectFactor));
  const maxPriceWithStandbyNote = Math.min(
    capPrice,
    usableCash / (equityShare * (1 - SBA_RULES.maxStandbyNoteShareOfEquity) * projectFactor),
  );

  const s: Structure = {
    purchasePrice: maxPrice,
    buyerCashPct: DEFAULTS.buyerCashPct,
    sellerNotePct: DEFAULTS.sellerNotePct,
    sellerNoteStandby: false,
    sellerNoteRate: DEFAULTS.sellerNoteRate,
    sellerNoteYears: DEFAULTS.sellerNoteYears,
    workingCapital: (maxPrice * DEFAULTS.workingCapitalPctOfRevenue) / 100,
    closingCostPct: DEFAULTS.closingCostPct,
    primeRate: SBA_RULES.primeRate,
    sbaSpread: null,
    sbaYears: SBA_RULES.termYearsNoRealEstate,
    ownerSalary: buyBox.ownerSalary,
    capexReserve: 0,
  };
  const ads = computeFinancing(s, 1, null).annualDebtService;
  const sdeNeededForMaxPrice = buyBox.ownerSalary + SBA_RULES.dscrLenderTarget * ads;

  return {
    usableCash,
    maxPrice: Math.floor(maxPrice / 5_000) * 5_000,
    maxPriceWithStandbyNote: Math.floor(maxPriceWithStandbyNote / 5_000) * 5_000,
    sdeNeededForMaxPrice: Math.ceil(sdeNeededForMaxPrice / 1_000) * 1_000,
    typicalSdeAtMaxPrice: {
      low: Math.round(maxPrice / 3.2 / 1_000) * 1_000,
      high: Math.round(maxPrice / 2.5 / 1_000) * 1_000,
    },
  };
}
