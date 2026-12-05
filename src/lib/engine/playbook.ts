// Deterministic "playbook" review: broker questions, missing info, strengths,
// next steps and a plain-English explanation built from the analysis.
// Used when AI is unavailable, and as a baseline next to the AI review.

import { benchmarkFor } from "../config/benchmarks";
import { SBA_RULES } from "../config/sba";
import { fmtMoney, fmtX } from "../format";
import type { Analysis, BuyBox } from "../types";

export interface Playbook {
  summary: string;
  plainEnglish: string;
  strengths: string[];
  missingInfo: string[];
  brokerQuestions: string[];
  nextSteps: string[];
}

const INDUSTRY_QUESTIONS: Record<string, string[]> = {
  hvac_plumbing: ["How many active maintenance agreements are there, and what's the renewal rate?", "Which licences does the business operate under, and who holds them?", "Split of revenue between service/repair, replacement and new construction?"],
  pest_control: ["What share of revenue is recurring contracts vs one-time jobs, and what's annual customer churn?", "Who is the licensed certified operator, and will they stay?", "Route density: how many stops per technician per day?"],
  landscaping: ["What share of revenue is under annual contracts vs one-off jobs, and how dense are the routes?", "How seasonal is revenue month by month?", "Age and condition of trucks and equipment — any replacements due in the next 2 years?"],
  cleaning: ["Top 10 customers as % of revenue, and contract terms/notice periods?", "Employee vs 1099 cleaners, and staff turnover?", "How are new customers acquired, and what does acquisition cost?"],
  laundromat: ["Age, make and count of washers/dryers, and the replacement plan?", "Utility costs (water, gas, electric) for the last 24 months?", "Lease term remaining including options, and rent escalations?"],
  car_wash: ["Number of members, monthly churn and average revenue per member?", "Equipment age and maintenance history?", "Water/chemical costs and any environmental permits?"],
  restaurant: ["Is the owner working shifts that a new owner would need to pay for?", "Food and labour cost as % of sales for 24 months?", "Remaining lease term, rent, and is the lease assignable?"],
  ecommerce: ["Revenue by channel and by SKU for 24 months?", "Advertising cost (ACoS/TACoS) trend and account health history?", "Supplier terms and is there a backup supplier?"],
  saas_digital: ["Monthly recurring revenue, gross churn and net revenue retention?", "Who maintains the code, and is documentation in place?", "Customer concentration and contract terms?"],
  b2b_services: ["Top 10 customers as % of revenue, contract terms and change-of-control clauses?", "Who owns the key client relationships — the owner or the team?", "Recurring vs project revenue split?"],
  insurance_agency: ["Book retention rate and commission split by carrier?", "Will all carrier appointments transfer to a new owner?", "Producer agreements and non-solicits for staff?"],
  accounting: ["Client retention over the last 3 years, and how many clients relate to the owner personally?", "Fee schedule and recurring monthly bookkeeping revenue?", "Will the seller stay through at least one tax season?"],
  healthcare: ["Payer mix and reimbursement trends?", "Key-provider dependence and licensing transfer requirements?", "Any compliance audits or claims history?"],
  home_health: ["Private pay vs Medicaid/insurance mix?", "Caregiver turnover and recruiting cost?", "State licensing transfer process and timeline?"],
  childcare: ["Enrollment by age group (infant, toddler, pre-K) and waitlist history; subsidy share of revenue?", "Licensing inspections history and any violations?", "Director tenure and staff ratios?"],
  auto_repair: ["Revenue split between labour and parts, and car count per week?", "Technician tenure and certifications?", "Any environmental issues on the site (oil, solvents)?"],
  manufacturing: ["Customer concentration, contract terms, and any committed volumes?", "Exposure to tariffs or imported inputs, and can price increases be passed on?", "Equipment list, age and maintenance capex needs?", "Backlog and on-time delivery history?"],
  distribution: ["Supplier agreements and exclusivity terms?", "Inventory turns and obsolete stock?", "Working capital needed through the cycle?"],
  transportation: ["Fleet age, mileage and replacement schedule?", "Driver turnover and safety rating?", "Customer concentration and contract vs spot freight?"],
  retail: ["Is inventory included in the price, and at cost or retail value?", "Sales by month for 24 months: how much comes in the holiday season, and how much working capital is needed before it?", "Remaining lease term and rent as % of sales?"],
  salon_spa: ["Do stylists own the client relationships? Employment vs booth rent?", "Stylist tenure and non-competes?", "Retail product sales as % of revenue?"],
  fitness: ["Member count, monthly churn and average membership price?", "Instructor/trainer contracts?", "Lease term and equipment condition?"],
  construction: ["Current backlog: was it priced at today's material costs, and what's bid vs actual margin on recent jobs?", "Bonding capacity and who holds licences?", "Customer concentration (builders/GCs)?"],
};

export function buildPlaybook(a: Analysis, bb: BuyBox): Playbook {
  const { facts, financing: f, valuation: v, fit, flags } = a;
  const first = bb.experience === "first_time";
  const b = benchmarkFor(facts.industry);
  const usable = bb.liquidCash - bb.personalReserve;

  // ---- strengths
  const strengths: string[] = [];
  if (f.dscr != null && f.dscr >= SBA_RULES.dscrComfortable) strengths.push(`Strong debt coverage (${fmtX(f.dscr)}) — room for a bad year.`);
  else if (f.dscr != null && f.dscr >= SBA_RULES.dscrLenderTarget) strengths.push(`Meets the lender DSCR bar (${fmtX(f.dscr)}).`);
  if (v.position === "within" && v.sdeMultiple != null && v.sdeMultiple <= v.benchmark.median) strengths.push(`Fairly priced at ${fmtX(v.sdeMultiple)} SDE (industry median ~${fmtX(v.benchmark.median)}).`);
  if (facts.recurringRevenue) strengths.push("Recurring revenue — more predictable cash flow and higher value.");
  if (facts.revenueTrend === "growing") strengths.push("Revenue is growing.");
  if (facts.yearEstablished && new Date().getFullYear() - facts.yearEstablished >= 10) strengths.push(`Long track record (since ${facts.yearEstablished}).`);
  if (facts.ownerInvolvement === "absentee" || facts.ownerInvolvement === "part_time") strengths.push("Owner isn't full-time — management or staff already run much of it.");
  if (facts.sellerFinancingOffered) strengths.push("Seller financing offered — the seller has skin in the transition.");
  if (f.cashOnCash != null && f.cashOnCash >= 0.4) strengths.push(`High cash-on-cash return (${Math.round(f.cashOnCash * 100)}%/yr on your down payment).`);
  if (fit.checks.every((c) => c.status === "pass")) strengths.push("Hits every criterion in your buy box.");

  // ---- missing info
  const missingInfo: string[] = ["3 years of business tax returns + YTD P&L and balance sheet"];
  if (facts.sde != null) missingInfo.push("SDE add-back schedule with support for each add-back");
  if (facts.revenue == null) missingInfo.push("Revenue by year");
  if (facts.revenueTrend === "unknown") missingInfo.push("Monthly revenue for the last 24–36 months (trend & seasonality)");
  missingInfo.push("Customer list with revenue by customer (concentration)");
  if (!facts.leaseInfo && !facts.realEstateIncluded && !facts.homeBased) missingInfo.push("Lease: remaining term, options, rent and assignability");
  if (facts.ownerInvolvement === "unknown") missingInfo.push("Owner's actual weekly hours and responsibilities");
  if (facts.employees == null) missingInfo.push("Org chart, headcount and key-employee tenure");
  if (facts.ffeValue == null && ["manufacturing", "car_wash", "laundromat", "transportation", "auto_repair", "landscaping"].includes(facts.industry)) missingInfo.push("Equipment list with age and condition");
  if (facts.inventoryIncluded == null && ["retail", "distribution", "manufacturing", "restaurant", "ecommerce"].includes(facts.industry)) missingInfo.push("Whether inventory is included, and its value");

  // ---- broker questions
  const q: string[] = [];
  q.push("Why is the owner selling, and why now?");
  q.push("Can you share the add-back schedule behind the SDE figure?");
  if (facts.ownerInvolvement !== "absentee") q.push("What does the owner do day to day, and who would take over those tasks?");
  q.push(...(INDUSTRY_QUESTIONS[facts.industry] ?? []));
  if (facts.sellerFinancingOffered !== false) q.push(`Would the seller carry a ${a.structure.sellerNotePct || 10}% note, part of it on full standby for SBA?`);
  else q.push("Is the seller open to any seller financing? (It helps SBA approval.)");
  q.push("How long will the seller stay for transition and training?");
  if (v.position === "above") q.push(`How was the ${fmtMoney(a.structure.purchasePrice, { compact: true })} price set? Comparable businesses trade nearer ${fmtX(v.benchmark.median)} SDE.`);
  if (facts.revenueTrend === "declining") q.push("What's driving the revenue decline, and what does this year look like so far?");
  if (flags.some((x) => x.title === "Margin looks too good")) q.push("The margin is well above industry norms — which expenses are added back or not on the books?");
  q.push("Has the business been pre-qualified with an SBA lender?");

  // ---- next steps
  const nextSteps: string[] = [];
  if (a.verdict === "pass") {
    nextSteps.push(fit.dealBreaker ? `Walk away unless something changes: ${fit.dealBreaker.toLowerCase()}` : "Pass as listed — only re-engage if the price or structure changes.");
    const target = a.flags.find((x) => x.severity === "critical");
    if (target) nextSteps.push(`What would have to change: ${target.detail}`);
    nextSteps.push("Save it as 'Passed' so you can track if the price drops.");
  } else {
    nextSteps.push("Sign the NDA and request the CIM plus 3 years of tax returns.");
    nextSteps.push("Re-run this analysis with the real numbers from the tax returns (edit them below).");
    if (a.verdict === "pursue") nextSteps.push("Send the financials to 1–2 SBA lenders for a pre-qualification read.");
    nextSteps.push(first ? "Schedule a call with the seller — ask the broker questions below and listen for how much the business depends on them." : "Owner call: test transition risk and key relationships; then decide on LOI.");
    nextSteps.push(first ? "If it still looks good, get a quality-of-earnings (QoE) review and talk to an M&A attorney before signing an LOI." : "LOI with a QoE contingency and a standby seller note in the structure.");
  }

  // ---- summary
  const priceTxt = a.structure.purchasePrice ? fmtMoney(a.structure.purchasePrice, { compact: true }) : "an undisclosed price";
  const verdictTxt = a.verdict === "pursue" ? "worth pursuing" : a.verdict === "dig_deeper" ? "possible but needs answers first" : "not workable as listed";
  const summary = `${facts.industryLabel} business at ${priceTxt} with ${fmtMoney(facts.sde, { compact: true })} SDE (${fmtX(v.sdeMultiple)}). For your buy box it's ${verdictTxt}: ${a.verdictReasons.slice(0, 2).join("; ").toLowerCase()}.`;

  // ---- plain English
  let plainEnglish = "";
  if (facts.sde != null && a.structure.purchasePrice) {
    plainEnglish =
      `The seller says this business makes ${fmtMoney(facts.sde)} a year for its owner before salary and loans. ` +
      `To buy it at ${fmtMoney(a.structure.purchasePrice)} you'd put down about ${fmtMoney(f.buyerCash)} (you have ${fmtMoney(usable)} to use), ` +
      `the seller would lend ${fmtMoney(f.sellerNote)}, and an SBA bank loan of about ${fmtMoney(f.sbaLoan)} covers the rest. ` +
      `Loan payments would be about ${fmtMoney(f.annualDebtService / 12)} a month. ` +
      `After paying yourself ${fmtMoney(a.structure.ownerSalary)}, the business ${f.annualCashAfterDebt >= 0 ? `would have about ${fmtMoney(f.annualCashAfterDebt)} a year left over` : `would be ${fmtMoney(-f.annualCashAfterDebt)} a year short`} — ` +
      `that's a DSCR of ${fmtX(f.dscr)}, ${f.dscr != null && f.dscr >= 1.25 ? "which banks are comfortable with" : "which is below what banks require"}. ` +
      `${v.sdeMultiple != null ? `The price is ${fmtX(v.sdeMultiple)} cash flow; similar ${b.label.toLowerCase()} businesses usually sell for ${fmtX(v.benchmark.low)}–${fmtX(v.benchmark.high)}. ` : ""}` +
      `Everything depends on that ${fmtMoney(facts.sde, { compact: true })} being real — the tax returns will tell you.`;
  } else {
    plainEnglish = "The listing doesn't give enough numbers to judge the deal yet. Ask the broker for the asking price and 3 years of profit figures, then add them below.";
  }

  return { summary, plainEnglish, strengths, missingInfo, brokerQuestions: Array.from(new Set(q)).slice(0, 10), nextSteps };
}
