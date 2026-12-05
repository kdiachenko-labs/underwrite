// SAMPLE listings for the prototype's deal feed. These are fictional,
// written to look like typical US Main Street listings (including some
// deliberately bad deals). They are NOT real businesses for sale.

import { benchmarkFor } from "../config/benchmarks";
import type { BuyBox, DealFacts } from "../types";

type S = Partial<DealFacts> & Pick<DealFacts, "title" | "industry" | "city" | "state" | "askingPrice" | "revenue" | "sde"> & { description: string; daysAgo: number };

const RAW: S[] = [
  { title: "Residential HVAC Service Co. — 1,100 Maintenance Agreements", industry: "hvac_plumbing", city: "San Antonio", state: "TX", askingPrice: 3_400_000, revenue: 4_900_000, sde: 1_050_000, yearEstablished: 2004, employees: 24, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Shop lease, 6 years remaining with two 5-year options", reasonForSelling: "Retirement", daysAgo: 3, description: "Well-run residential HVAC replacement and service company with an operations manager and two service supervisors in place. 1,100 active maintenance agreements renew annually. 14 trucks. Owner focuses on sales and vendor relationships ~25 hrs/week." },
  { title: "Commercial Pest Control Route — Houston Metro", industry: "pest_control", city: "Houston", state: "TX", askingPrice: 2_150_000, revenue: 2_300_000, sde: 640_000, yearEstablished: 2009, employees: 13, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Warehouse lease through 2031", reasonForSelling: "Owner relocating", daysAgo: 6, description: "92% of revenue is recurring monthly or quarterly commercial service (restaurants, property managers, schools). Licensed office manager handles scheduling and compliance. Route density in west Houston." },
  { title: "Managed IT Services Provider (MSP) — 60 SMB Clients", industry: "b2b_services", city: "Dallas", state: "TX", askingPrice: 4_200_000, revenue: 3_800_000, sde: 1_120_000, yearEstablished: 2011, employees: 18, ownerInvolvement: "full_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Office lease 3 years remaining", reasonForSelling: "Partner dispute", customerConcentrationPct: 19, daysAgo: 10, description: "Monthly recurring contracts with 60 small businesses (medical, legal, construction). Largest client is 19% of revenue. Owner is the lead engineer and handles all sales. Two senior techs have been with the company 8+ years." },
  { title: "Commercial Landscaping & Grounds Maintenance", industry: "landscaping", city: "Austin", state: "TX", askingPrice: 2_600_000, revenue: 3_900_000, sde: 760_000, yearEstablished: 2006, employees: 41, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Yard lease 4 years + options", reasonForSelling: "Retirement", daysAgo: 2, description: "Annual grounds contracts with HOAs, office parks and municipalities. Account managers run crews; owner handles bids. H-2B labour reliance for ~30% of crew. 2025 revenue up 11%." },
  { title: "Independent Insurance Agency — P&C Book", industry: "insurance_agency", city: "Tulsa", state: "OK", askingPrice: 1_900_000, revenue: 1_050_000, sde: 540_000, yearEstablished: 1998, employees: 7, ownerInvolvement: "part_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Month-to-month office", reasonForSelling: "Retirement", daysAgo: 14, description: "Personal and small-commercial P&C book with 91% retention. Licensed CSRs service the book. Appointments with 9 carriers. Seller will stay 12 months for carrier transitions." },
  { title: "Plumbing Contractor — New Construction Focus", industry: "hvac_plumbing", city: "Fort Worth", state: "TX", askingPrice: 3_900_000, revenue: 6_200_000, sde: 820_000, yearEstablished: 2014, employees: 37, ownerInvolvement: "full_time", revenueTrend: "declining", recurringRevenue: false, sellerFinancingOffered: false, realEstateIncluded: false, leaseInfo: null, reasonForSelling: "Pursuing other interests", customerConcentrationPct: 70, daysAgo: 21, description: "Rough-in and finish plumbing for regional home builders. Three builders account for 70% of revenue. 2025 revenue down 18% from 2024 peak as builder starts slowed. Owner runs estimating and field supervision." },
  { title: "Fire & Life Safety Inspection Company", industry: "b2b_services", city: "Oklahoma City", state: "OK", askingPrice: 2_900_000, revenue: 2_700_000, sde: 780_000, yearEstablished: 2007, employees: 16, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Lease through 2030", reasonForSelling: "Retirement", daysAgo: 8, description: "Code-mandated annual inspections of fire alarms, sprinklers and extinguishers for 1,400 commercial sites. Service manager in place. Recurring, non-discretionary revenue." },
  { title: "Regional Trucking Company — 22 Tractors", industry: "transportation", city: "Shreveport", state: "LA", askingPrice: 4_800_000, revenue: 7_100_000, sde: 690_000, yearEstablished: 2012, employees: 30, ownerInvolvement: "full_time", revenueTrend: "declining", recurringRevenue: false, sellerFinancingOffered: false, realEstateIncluded: true, leaseInfo: null, reasonForSelling: "Health", daysAgo: 30, description: "Dry-van regional freight. Includes terminal real estate. Freight rates down; 2025 revenue fell 14%. Average tractor age 6.5 years." },
  { title: "Coin Laundromat — Fully Renovated, Semi-Absentee", industry: "laundromat", city: "Tampa", state: "FL", askingPrice: 690_000, revenue: 410_000, sde: 192_000, yearEstablished: 2016, employees: 3, ownerInvolvement: "part_time", revenueTrend: "stable", recurringRevenue: false, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "12 years remaining incl. options", reasonForSelling: "Owner moving out of state", daysAgo: 4, description: "62 machines, 70% replaced in 2022. Card payment system, wash-dry-fold service and two attendants. Owner visits ~10 hrs/week for collections and maintenance." },
  { title: "Residential Cleaning Company — 300 Recurring Clients", industry: "cleaning", city: "Atlanta", state: "GA", askingPrice: 520_000, revenue: 1_150_000, sde: 205_000, yearEstablished: 2015, employees: 28, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Small office, lease to 2028", reasonForSelling: "Starting another venture", daysAgo: 5, description: "Weekly and bi-weekly home cleaning for 300 recurring households. Office manager schedules teams; online booking. Owner handles hiring and marketing ~20 hrs/week." },
  { title: "Pest Control Company — Residential, Owner-Operated", industry: "pest_control", city: "Orlando", state: "FL", askingPrice: 850_000, revenue: 720_000, sde: 265_000, yearEstablished: 2010, employees: 5, ownerInvolvement: "full_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Home-based office", homeBased: true, reasonForSelling: "Retirement", daysAgo: 7, description: "Quarterly residential pest plans for 1,600 homes plus termite contracts. Owner is the licensed operator (buyer needs FL pest licence or must retain a certified operator). 3 technicians." },
  { title: "HVAC Service Business — Savannah", industry: "hvac_plumbing", city: "Savannah", state: "GA", askingPrice: 1_150_000, revenue: 1_600_000, sde: 360_000, yearEstablished: 2003, employees: 9, ownerInvolvement: "full_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Shop lease 5 years + 5", reasonForSelling: "Retirement", daysAgo: 12, description: "Residential service and replacement, 420 maintenance agreements. Lead tech can run the field; owner does estimates and dispatch. Seller will train for 6 months." },
  { title: "Express Car Wash with Real Estate", industry: "car_wash", city: "Jacksonville", state: "FL", askingPrice: 2_400_000, revenue: 820_000, sde: 340_000, yearEstablished: 2019, employees: 8, ownerInvolvement: "absentee", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: false, realEstateIncluded: true, leaseInfo: null, reasonForSelling: "Portfolio rebalancing", daysAgo: 9, description: "Express tunnel with 2,100 unlimited-wash members. Real estate included. Site manager runs operations." },
  { title: "Childcare Center — Licensed for 110", industry: "childcare", city: "Marietta", state: "GA", askingPrice: 980_000, revenue: 1_250_000, sde: 290_000, yearEstablished: 2012, employees: 19, ownerInvolvement: "part_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Lease 7 years remaining", reasonForSelling: "Retirement", daysAgo: 11, description: "Licensed for 110 children, 92% enrolled with a waitlist. Director in place. Accepts state subsidy (CAPS) for ~30% of enrollment." },
  { title: "Auto Repair Shop — 6 Bays", industry: "auto_repair", city: "Charlotte", state: "NC", askingPrice: 640_000, revenue: 1_050_000, sde: 215_000, yearEstablished: 2001, employees: 6, ownerInvolvement: "full_time", revenueTrend: "stable", recurringRevenue: false, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Lease 3 years remaining, option to renew", reasonForSelling: "Retirement", daysAgo: 15, description: "General repair and maintenance, strong reviews. Owner is service writer and shop manager. Two ASE-certified techs." },
  { title: "Italian Restaurant — High-Traffic Plaza", industry: "restaurant", city: "Miami", state: "FL", askingPrice: 450_000, revenue: 1_400_000, sde: 145_000, yearEstablished: 2018, employees: 22, ownerInvolvement: "full_time", revenueTrend: "declining", recurringRevenue: false, sellerFinancingOffered: false, realEstateIncluded: false, leaseInfo: "Lease 2 years remaining", reasonForSelling: "Burnout", daysAgo: 18, description: "Full-service restaurant with bar. Owner works the floor 60 hrs/week. Rent increased 22% at last renewal. Sales down 9% year over year." },
  { title: "Amazon FBA Brand — Kitchen Accessories", industry: "ecommerce", city: null as unknown as string, state: null as unknown as string, askingPrice: 780_000, revenue: 1_900_000, sde: 310_000, yearEstablished: 2020, employees: 1, ownerInvolvement: "part_time", revenueTrend: "declining", recurringRevenue: false, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: null, reasonForSelling: "New project", daysAgo: 6, description: "Private-label kitchen products sold 94% on Amazon. Top 2 SKUs are 61% of revenue. Revenue down 12% as competitors entered; ad costs rising. Manufactured in China." },
  { title: "Bookkeeping & Tax Practice — 380 Clients", industry: "accounting", city: "Raleigh", state: "NC", askingPrice: 560_000, revenue: 620_000, sde: 240_000, yearEstablished: 2005, employees: 4, ownerInvolvement: "full_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Office lease to 2029", reasonForSelling: "Retirement", daysAgo: 20, description: "Monthly bookkeeping for 140 small businesses and 240 individual tax clients. Seller is an EA and will stay through two tax seasons. Staff accountant handles most bookkeeping." },
  { title: "Fitness Studio — Boutique Cycling", industry: "fitness", city: "Alpharetta", state: "GA", askingPrice: 420_000, revenue: 690_000, sde: 160_000, yearEstablished: 2021, employees: 14, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Lease 6 years remaining", reasonForSelling: "Relocating", daysAgo: 4, description: "380 members on monthly plans, studio manager in place. Opened 2021. Instructors are 1099 contractors." },
  { title: "Janitorial Company — Commercial Contracts", industry: "cleaning", city: "Fort Lauderdale", state: "FL", askingPrice: 1_050_000, revenue: 1_800_000, sde: 310_000, yearEstablished: 2008, employees: 45, ownerInvolvement: "part_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Small office, month-to-month", reasonForSelling: "Retirement", customerConcentrationPct: 34, daysAgo: 13, description: "Nightly cleaning of offices and medical facilities under annual contracts. Largest customer (a hospital group) is 34% of revenue. Operations manager supervises night crews." },
  { title: "Senior Home Care Agency — Private Pay", industry: "home_health", city: "Sarasota", state: "FL", askingPrice: 1_350_000, revenue: 2_400_000, sde: 395_000, yearEstablished: 2013, employees: 70, ownerInvolvement: "part_time", revenueTrend: "growing", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Office lease to 2028", reasonForSelling: "Retirement", daysAgo: 1, description: "Non-medical home care, 90% private pay and long-term-care insurance. Administrator and care coordinator in place. Caregiver turnover ~45%/yr (industry typical)." },
  { title: "Cell Phone Repair Store", industry: "retail", city: "Macon", state: "GA", askingPrice: 260_000, revenue: 310_000, sde: 155_000, yearEstablished: 2023, employees: 2, ownerInvolvement: "full_time", revenueTrend: "growing", recurringRevenue: false, sellerFinancingOffered: false, realEstateIncluded: false, leaseInfo: null, reasonForSelling: "Other business interests", daysAgo: 2, description: "Phone and tablet repair kiosk in a regional mall. Opened 2023. Owner reports SDE includes $40k of add-backs for 'personal expenses'." },
  { title: "Landscaping Company — Residential Maintenance", industry: "landscaping", city: "Naples", state: "FL", askingPrice: 740_000, revenue: 1_100_000, sde: 240_000, yearEstablished: 2009, employees: 15, ownerInvolvement: "full_time", revenueTrend: "stable", recurringRevenue: true, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Equipment yard lease 3 years", reasonForSelling: "Retirement", daysAgo: 16, description: "Weekly maintenance for 520 homes in gated communities. Crew leaders run routes; owner does sales and quality checks. Equipment replaced 2023." },
  { title: "Specialty Machine Shop — Aerospace Parts", industry: "manufacturing", city: "Wichita", state: "KS", askingPrice: 3_100_000, revenue: 4_400_000, sde: 880_000, yearEstablished: 1996, employees: 26, ownerInvolvement: "full_time", revenueTrend: "growing", recurringRevenue: false, sellerFinancingOffered: true, realEstateIncluded: false, leaseInfo: "Building lease 8 years", reasonForSelling: "Retirement", customerConcentrationPct: 41, daysAgo: 24, description: "AS9100-certified CNC shop. Top customer is 41% of revenue. Owner is the quality and programming lead." },
];

export interface SampleListing {
  id: string;
  daysAgo: number;
  facts: DealFacts;
  listingText: string;
}

function money(v: number | null | undefined) {
  return v == null ? "Not disclosed" : `$${v.toLocaleString("en-US")}`;
}

export const SAMPLE_LISTINGS: SampleListing[] = RAW.map((r, i) => {
  const b = benchmarkFor(r.industry);
  const facts: DealFacts = {
    title: r.title,
    industry: r.industry,
    industryLabel: b.label,
    city: r.city ?? null,
    state: r.state ?? null,
    askingPrice: r.askingPrice,
    revenue: r.revenue,
    sde: r.sde,
    ebitda: null,
    yearEstablished: r.yearEstablished ?? null,
    employees: r.employees ?? null,
    realEstateIncluded: r.realEstateIncluded ?? null,
    inventoryIncluded: r.inventoryIncluded ?? null,
    inventoryValue: null,
    ffeValue: null,
    sellerFinancingOffered: r.sellerFinancingOffered ?? null,
    sellerFinancingNotes: null,
    reasonForSelling: r.reasonForSelling ?? null,
    ownerInvolvement: r.ownerInvolvement ?? "unknown",
    revenueTrend: r.revenueTrend ?? "unknown",
    recurringRevenue: r.recurringRevenue ?? null,
    customerConcentrationPct: r.customerConcentrationPct ?? null,
    homeBased: r.homeBased ?? false,
    franchise: false,
    leaseInfo: r.leaseInfo ?? null,
    summary: r.description,
    sourceUrl: null,
    listedBy: "Sample listing (fictional)",
  };
  const listingText = [
    r.title,
    `Location: ${r.city && r.state ? `${r.city}, ${r.state}` : "Online / remote"}`,
    `Asking Price: ${money(r.askingPrice)}`,
    `Gross Revenue: ${money(r.revenue)}`,
    `Cash Flow (SDE): ${money(r.sde)}`,
    r.yearEstablished ? `Established: ${r.yearEstablished}` : "",
    r.employees ? `Employees: ${r.employees}` : "",
    `Real Estate: ${r.realEstateIncluded ? "Included" : "Leased"}`,
    r.leaseInfo ? `Lease: ${r.leaseInfo}` : "",
    `Seller Financing: ${r.sellerFinancingOffered ? "Available" : "No"}`,
    r.reasonForSelling ? `Reason for Selling: ${r.reasonForSelling}` : "",
    "",
    r.description,
  ]
    .filter(Boolean)
    .join("\n");
  return { id: `s${String(i + 1).padStart(2, "0")}`, daysAgo: r.daysAgo, facts, listingText };
});

export const DEMO_PROFILES: { name: string; buyBox: BuyBox }[] = [
  {
    name: "Jess — first-time buyer",
    buyBox: {
      experience: "first_time",
      liquidCash: 150_000,
      personalReserve: 40_000,
      minPrice: 250_000,
      maxPrice: 1_100_000,
      minSde: 150_000,
      ownerSalary: 80_000,
      industries: [],
      excludedIndustries: ["restaurant"],
      states: ["FL", "GA"],
      ownerRole: "owner_operator",
      riskAppetite: 1,
      notes: "Corporate operations manager. Wants a stable, boring business with recurring customers. Nervous about overpaying.",
    },
  },
  {
    name: "Mark — experienced acquirer",
    buyBox: {
      experience: "experienced",
      liquidCash: 900_000,
      personalReserve: 250_000,
      minPrice: 1_500_000,
      maxPrice: 5_000_000,
      minSde: 500_000,
      ownerSalary: 130_000,
      industries: ["hvac_plumbing", "pest_control", "b2b_services", "landscaping", "insurance_agency"],
      excludedIndustries: ["restaurant", "retail", "salon_spa", "ecommerce"],
      states: ["TX", "OK", "LA", "AR"],
      ownerRole: "semi_absentee",
      riskAppetite: 2,
      notes: "Owns an HVAC company in Dallas (acquired 2021) and a commercial cleaning company (2023). Looking for recurring-revenue home & B2B services with a manager in place; wants add-on or platform deals in TX and neighbouring states.",
    },
  },
];

/** Starting buy box before setup; the welcome screen asks the buyer to edit it. */
export const STARTER_BUY_BOX: BuyBox = {
  experience: "first_time",
  liquidCash: 150_000,
  personalReserve: 30_000,
  minPrice: 300_000,
  maxPrice: 1_200_000,
  minSde: 150_000,
  ownerSalary: 90_000,
  industries: [],
  excludedIndustries: ["restaurant"],
  states: [],
  ownerRole: "owner_operator",
  riskAppetite: 2,
  notes: "",
};
