// Live public business registries supported for off-market local business &
// retiring-owner succession discovery. Pure TS — safe on server & client.
//
// All datasets are official, free government open-data APIs (no scraping, no API key required).

export interface AreaRegistry {
  state: string;
  label: string;
  coverage: string;
  datasetName: string;
  datasetUrl: string;
  /** True when the state publishes a public officer/chairman/owner name in the dataset. */
  hasOfficerName: boolean;
}

export const AREA_REGISTRIES: AreaRegistry[] = [
  {
    state: "NY",
    label: "New York (Statewide)",
    coverage: "Active NY corporations with incorporation date, address & public Chairman/CEO name",
    datasetName: "NY Dept. of State: Active Corporations",
    datasetUrl: "https://data.ny.gov/Economic-Development/Active-Corporations-Beginning-1800/n9v6-gdp6",
    hasOfficerName: true,
  },
  {
    state: "TX",
    label: "Texas (Statewide)",
    coverage: "Active TX sales-tax permit holders (LLCs & Corps) by NAICS code, address & start date",
    datasetName: "Texas Comptroller: Active Sales Tax Permit Holders",
    datasetUrl: "https://data.texas.gov/dataset/Active-Sales-Tax-Permit-Holders/jrea-zgmq",
    hasOfficerName: false,
  },
  {
    state: "CT",
    label: "Connecticut (Statewide)",
    coverage: "Active CT business entities with registration date, city & business type",
    datasetName: "CT Secretary of the State: Business Registry",
    datasetUrl: "https://data.ct.gov/Business/Business-Registry/n7gp-d28j",
    hasOfficerName: false,
  },
  {
    state: "CO",
    label: "Colorado (Statewide)",
    coverage: "Good-standing CO business entities with formation date, address & registered agent",
    datasetName: "CO Secretary of State: Business Entities",
    datasetUrl: "https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h",
    hasOfficerName: true,
  },
  {
    state: "OR",
    label: "Oregon (Statewide)",
    coverage: "Active OR businesses with registry date, principal address & official SOS record link",
    datasetName: "OR Secretary of State: Active Businesses",
    datasetUrl: "https://data.oregon.gov/Business/Active-Businesses/tckn-sxa6",
    hasOfficerName: false,
  },
  {
    state: "IL",
    label: "Illinois (Chicago Metro)",
    coverage: "Active Chicago business licenses with DBA name, business activity & license start date",
    datasetName: "City of Chicago: Business Licenses",
    datasetUrl: "https://data.cityofchicago.org/Community-Economic-Development/Business-Licenses/r5kz-chrr",
    hasOfficerName: false,
  },
  {
    state: "CA",
    label: "California (SF Bay Area)",
    coverage: "Active San Francisco registered businesses with DBA, NAICS, ownership name & start date",
    datasetName: "SF Data: Registered Business Locations",
    datasetUrl: "https://data.sf.gov/Economy-and-Community/Registered-Business-Locations-San-Francisco/g8m3-pdis",
    hasOfficerName: true,
  },
];

export const REGISTRY_BY_STATE: Record<string, AreaRegistry> = Object.fromEntries(
  AREA_REGISTRIES.map((r) => [r.state, r]),
);

/** Clean SQL-safe name keywords used to query registries that don't index by NAICS code. */
export const INDUSTRY_NAME_TERMS: Record<string, string[]> = {
  hvac_plumbing: ["HVAC", "HEATING", "PLUMBING", "AIR CONDITIONING", "MECHANICAL", "ELECTRICAL"],
  landscaping: ["LANDSCAP", "LAWN", "TREE SERVICE", "IRRIGATION"],
  cleaning: ["CLEANING", "JANITORIAL", "MAID", "RESTORATION"],
  pool_service: ["POOL", "SWIMMING POOL"],
  pest_control: ["PEST", "EXTERMINAT", "TERMITE"],
  construction: ["ROOFING", "CONTRACTING", "CONSTRUCTION", "PAVING", "EXCAVAT"],
  auto_repair: ["AUTO REPAIR", "AUTO BODY", "TRANSMISSION", "TIRE", "COLLISION"],
  car_wash: ["CAR WASH", "CARWASH"],
  laundromat: ["LAUNDROMAT", "LAUNDRY", "DRY CLEAN"],
  salon_spa: ["SALON", "BARBER", "DAY SPA"],
  fitness: ["FITNESS", "GYM", "PILATES"],
  childcare: ["DAYCARE", "CHILD CARE", "CHILDCARE", "PRESCHOOL", "MONTESSORI"],
  restaurant: ["RESTAURANT", "PIZZA", "BAKERY", "CAFE", "DELI", "CATERING"],
  retail: ["HARDWARE", "LIQUOR", "FLORIST", "FURNITURE", "JEWELRY"],
  ecommerce: ["ECOMMERCE", "DIRECT", "SUPPLY"],
  saas_digital: ["SOFTWARE", "SYSTEMS", "DATA", "CLOUD", "DIGITAL"],
  b2b_services: ["STAFFING", "SECURITY", "PRINTING", "SIGN", "LOGISTICS", "CONSULTING"],
  insurance_agency: ["INSURANCE"],
  accounting: ["ACCOUNTING", "BOOKKEEPING", "TAX SERVICE", "CPA"],
  healthcare: ["DENTAL", "OPTOMETRY", "CHIROPRACTIC", "PHYSICAL THERAPY", "MEDICAL", "VETERINARY"],
  home_health: ["HOME HEALTH", "HOME CARE", "SENIOR CARE"],
  manufacturing: ["MANUFACTURING", "MACHINE SHOP", "PRECISION", "FABRICAT", "TOOL", "METAL"],
  distribution: ["DISTRIBUT", "WHOLESALE", "SUPPLY"],
  transportation: ["TRUCKING", "FREIGHT", "MOVING", "COURIER", "TRANSPORT"],
};
