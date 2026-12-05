// Industry valuation benchmarks for Main Street deals ($200k–$5M).
// SDE multiple ranges are approximations informed by public 2025 market
// reports (BizBuySell Insight: overall avg 2.61x, service 2.52x,
// restaurants 2.3x) and common broker rules of thumb. Directional only.

export interface IndustryBenchmark {
  key: string;
  label: string;
  group: string;
  sdeMultiple: { low: number; median: number; high: number };
  /** Typical SDE as % of revenue. */
  sdeMargin: { low: number; high: number };
  /** Short note shown to first-time buyers. */
  note: string;
  absenteeFriendly: boolean;
}

export const BENCHMARKS: IndustryBenchmark[] = [
  { key: "hvac_plumbing", label: "HVAC / Plumbing / Electrical", group: "Home & trade services", sdeMultiple: { low: 2.5, median: 3.0, high: 3.8 }, sdeMargin: { low: 12, high: 25 }, note: "Licensed trades with service agreements sell at a premium; technician retention is the key risk.", absenteeFriendly: false },
  { key: "landscaping", label: "Landscaping / Lawn care", group: "Home & trade services", sdeMultiple: { low: 2.0, median: 2.5, high: 3.2 }, sdeMargin: { low: 12, high: 25 }, note: "Seasonal; recurring commercial contracts are worth more than residential.", absenteeFriendly: false },
  { key: "cleaning", label: "Cleaning / Janitorial", group: "Home & trade services", sdeMultiple: { low: 1.8, median: 2.4, high: 3.0 }, sdeMargin: { low: 12, high: 25 }, note: "Low barrier to entry; contract length and customer concentration drive value.", absenteeFriendly: true },
  { key: "pool_service", label: "Pool service / Home maintenance routes", group: "Home & trade services", sdeMultiple: { low: 2.2, median: 2.8, high: 3.5 }, sdeMargin: { low: 25, high: 45 }, note: "Recurring weekly routes; route density and customer churn drive value.", absenteeFriendly: false },
  { key: "pest_control", label: "Pest control", group: "Home & trade services", sdeMultiple: { low: 2.8, median: 3.5, high: 4.5 }, sdeMargin: { low: 15, high: 30 }, note: "Highly recurring route revenue; strategic buyers pay up.", absenteeFriendly: true },
  { key: "construction", label: "Construction / Contractors", group: "Home & trade services", sdeMultiple: { low: 2.0, median: 2.6, high: 3.2 }, sdeMargin: { low: 8, high: 20 }, note: "Project-based and lumpy; backlog and bonding matter.", absenteeFriendly: false },
  { key: "auto_repair", label: "Auto repair / Collision", group: "Automotive", sdeMultiple: { low: 2.0, median: 2.5, high: 3.0 }, sdeMargin: { low: 12, high: 25 }, note: "Depends on certified techs and location; check environmental issues.", absenteeFriendly: false },
  { key: "car_wash", label: "Car wash", group: "Automotive", sdeMultiple: { low: 3.0, median: 4.0, high: 5.5 }, sdeMargin: { low: 25, high: 45 }, note: "Asset-heavy, often sold with real estate; memberships drive premium multiples.", absenteeFriendly: true },
  { key: "laundromat", label: "Laundromat", group: "Consumer services", sdeMultiple: { low: 2.8, median: 3.5, high: 4.5 }, sdeMargin: { low: 20, high: 40 }, note: "Semi-absentee favourite; equipment age and lease length are everything.", absenteeFriendly: true },
  { key: "salon_spa", label: "Salon / Spa / Barber", group: "Consumer services", sdeMultiple: { low: 1.5, median: 2.0, high: 2.6 }, sdeMargin: { low: 10, high: 20 }, note: "Stylists own the clients; turnover risk is high.", absenteeFriendly: false },
  { key: "fitness", label: "Gym / Fitness studio", group: "Consumer services", sdeMultiple: { low: 1.8, median: 2.2, high: 3.0 }, sdeMargin: { low: 10, high: 25 }, note: "Membership churn and lease cost decide everything.", absenteeFriendly: true },
  { key: "childcare", label: "Childcare / Education", group: "Consumer services", sdeMultiple: { low: 2.2, median: 2.7, high: 3.5 }, sdeMargin: { low: 12, high: 25 }, note: "Licensing and staff ratios; strong demand in most markets.", absenteeFriendly: true },
  { key: "restaurant", label: "Restaurant / Food service", group: "Food & beverage", sdeMultiple: { low: 1.5, median: 2.3, high: 3.0 }, sdeMargin: { low: 8, high: 18 }, note: "Thin margins, high failure rate; owner labour is usually hidden in SDE.", absenteeFriendly: false },
  { key: "retail", label: "Retail store", group: "Retail", sdeMultiple: { low: 1.8, median: 2.4, high: 3.0 }, sdeMargin: { low: 8, high: 18 }, note: "Check whether inventory is included in the price.", absenteeFriendly: false },
  { key: "ecommerce", label: "E-commerce / Online", group: "Online", sdeMultiple: { low: 2.5, median: 3.2, high: 4.2 }, sdeMargin: { low: 15, high: 35 }, note: "Platform and ad-cost dependency; SBA lenders are stricter here.", absenteeFriendly: true },
  { key: "saas_digital", label: "SaaS / Digital services", group: "Online", sdeMultiple: { low: 3.0, median: 4.0, high: 6.0 }, sdeMargin: { low: 20, high: 50 }, note: "Recurring revenue and churn drive value; often priced on revenue.", absenteeFriendly: true },
  { key: "b2b_services", label: "B2B services (IT, staffing, marketing)", group: "Business services", sdeMultiple: { low: 2.5, median: 3.0, high: 4.0 }, sdeMargin: { low: 12, high: 30 }, note: "Contracts and customer concentration decide the multiple.", absenteeFriendly: true },
  { key: "insurance_agency", label: "Insurance agency", group: "Business services", sdeMultiple: { low: 2.5, median: 3.2, high: 4.5 }, sdeMargin: { low: 25, high: 45 }, note: "Book of business with renewals; carrier appointments must transfer.", absenteeFriendly: true },
  { key: "accounting", label: "Accounting / Bookkeeping practice", group: "Business services", sdeMultiple: { low: 2.0, median: 2.8, high: 3.5 }, sdeMargin: { low: 25, high: 45 }, note: "Client retention after the seller leaves is the main risk.", absenteeFriendly: false },
  { key: "healthcare", label: "Healthcare / Medical services", group: "Healthcare", sdeMultiple: { low: 2.5, median: 3.2, high: 4.5 }, sdeMargin: { low: 15, high: 30 }, note: "Licensing, reimbursement and key-provider risk.", absenteeFriendly: false },
  { key: "home_health", label: "Home health / Senior care", group: "Healthcare", sdeMultiple: { low: 2.5, median: 3.2, high: 4.2 }, sdeMargin: { low: 10, high: 20 }, note: "Medicaid/insurance mix and caregiver turnover.", absenteeFriendly: true },
  { key: "manufacturing", label: "Manufacturing", group: "Industrial", sdeMultiple: { low: 2.5, median: 3.2, high: 4.2 }, sdeMargin: { low: 10, high: 25 }, note: "Equipment condition and customer concentration.", absenteeFriendly: false },
  { key: "distribution", label: "Wholesale / Distribution", group: "Industrial", sdeMultiple: { low: 2.3, median: 2.9, high: 3.6 }, sdeMargin: { low: 6, high: 15 }, note: "Supplier agreements and working capital needs.", absenteeFriendly: true },
  { key: "transportation", label: "Transportation / Logistics", group: "Industrial", sdeMultiple: { low: 2.0, median: 2.6, high: 3.3 }, sdeMargin: { low: 8, high: 20 }, note: "Fleet age, driver availability, fuel exposure.", absenteeFriendly: false },
  { key: "other", label: "Other / General", group: "Other", sdeMultiple: { low: 2.0, median: 2.6, high: 3.3 }, sdeMargin: { low: 10, high: 25 }, note: "Market-wide average range.", absenteeFriendly: false },
];

export const BENCHMARK_BY_KEY: Record<string, IndustryBenchmark> = Object.fromEntries(
  BENCHMARKS.map((b) => [b.key, b]),
);

export function benchmarkFor(key: string | null | undefined): IndustryBenchmark {
  return (key && BENCHMARK_BY_KEY[key]) || BENCHMARK_BY_KEY.other;
}

export const US_STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
  ["DC", "District of Columbia"],
];
