// Keyword patterns that map listing text (or a typed search) to a benchmark industry key.
// Order matters: the first match wins, so specific trades come before generic words.

export const INDUSTRY_WORDS: [string, RegExp][] = [
  ["hvac_plumbing", /\b(hvac|plumb|electrical contractor|air condition|heating)/i],
  // Servicing other businesses' equipment is B2B services, even when the equipment is dental or medical.
  ["b2b_services", /equipment (repair|service|maintenance)|repair (business|company) for/i],
  ["pest_control", /\bpest\b|exterminat/i],
  ["landscaping", /landscap|lawn/i],
  ["cleaning", /janitor|cleaning|maid/i],
  ["car_wash", /car ?wash/i],
  ["pool_service", /\bpool (service|route|cleaning|maintenance)|pool company/i],
  ["auto_repair", /auto ?(repair|body|service)|autobody|collision|mechanic|body shop|\btires?\b/i],
  ["laundromat", /laundromat|laundry|dry clean/i],
  ["salon_spa", /salon|spa\b|barber|nail/i],
  ["fitness", /\bgym\b|fitness|yoga|pilates/i],
  ["childcare", /child ?care|daycare|preschool|tutoring/i],
  ["restaurant", /restaurant|cafe|bistro|diner|bakery|pizza|bar & grill|food truck|coffee|cater(ing|er)|taco|taqueria|sushi|burger|deli\b|steakhouse|eatery|\bpub\b/i],
  ["ecommerce", /e-?commerce|amazon fba|shopify|online store/i],
  ["saas_digital", /\bsaas\b|software|subscription platform/i],
  ["insurance_agency", /insurance agency/i],
  ["accounting", /accounting|bookkeeping|cpa|tax prep/i],
  ["home_health", /home health|senior care|home care|hospice/i],
  ["healthcare", /medical|dental|clinic|physical therapy|pharmacy|veterinar/i],
  ["manufacturing", /manufactur|machine shop|fabricat/i],
  ["distribution", /distribut|wholesale/i],
  ["transportation", /trucking|truckload|logistics|freight|transport|moving company|car haul|hauling|towing/i],
  ["construction", /\bconstruction\b|\b(?:general|commercial|building|mechanical|excavat\w+|paving|painting|masonry|remodel\w+|home|trade|specialty|licensed)\s+contractors?\b|\bcontracting\s+(?:company|business|firm)\b|roofing|remodel|concrete|garage door|fencing|fence (company|install)/i],
  ["b2b_services", /staffing|marketing agency|\bit services|managed (it )?services?|\bmsp\b|consulting|inspection|life safety|alarm monitoring/i],
  ["retail", /retail|store|boutique|shop\b|grocery|supermarket|liquor/i],
];
