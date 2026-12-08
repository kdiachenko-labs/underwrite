// Deal Scout source catalog. Pure data, safe on server and client.
//
// Every source says HOW we get its listings legally. The rule: no scraping of
// sites whose terms forbid it. On-market listings come from saved-search email
// alerts the buyer forwards, licensed feeds or partner APIs. Off-market targets
// come from public records, licensed data vendors and referrals.
//
// In the prototype most sources return FICTIONAL listings (src/lib/scout/pool.ts).
// tx_permits is real: it queries Texas public records (src/lib/server/publicRecords.ts).

export type SourceCategory = "marketplace" | "broker" | "curated" | "online" | "off_market" | "network" | "inbox";
export type SourceAccess =
  | "email_alerts" // buyer sets a saved search on the site and forwards the alert emails
  | "forwarding" // buyer pastes broker emails / teasers into Add listings
  | "licensed_feed" // paid data licence or partner feed (needs a contract)
  | "partner_api" // official API
  | "public_records" // government registries and licence boards
  | "data_vendor" // private-company databases (paid subscription)
  | "manual"; // paste or CSV import

export interface ScoutSource {
  id: string;
  name: string;
  category: SourceCategory;
  market: "on" | "off";
  access: SourceAccess;
  /** What the source is good for. */
  coverage: string;
  /** How listings get into Scout. */
  howItWorks: string;
  /** Terms-of-use / outreach-law notes. */
  compliance: string;
  cost: string;
  /** 1-3: how exclusive the deal flow is (3 = few other buyers see it). */
  exclusivity: 1 | 2 | 3;
  /** On by default for a new install. */
  defaultOn: boolean;
}

export const SOURCE_CATEGORIES: { key: SourceCategory; label: string; blurb: string }[] = [
  { key: "inbox", label: "Your inbox", blurb: "Broker emails, teasers and alerts you receive and paste in. The most reliable on-market source." },
  { key: "marketplace", label: "Listing marketplaces", blurb: "Public Main Street listings. Everyone sees them, so speed and buyer credibility matter." },
  { key: "broker", label: "Broker networks", blurb: "Brokers send their best deals to buyers they trust before they post them." },
  { key: "curated", label: "Curated deal newsletters", blurb: "Hand-picked on- and off-market deals with commentary." },
  { key: "online", label: "Online-business marketplaces", blurb: "E-commerce, SaaS and content businesses. SBA lenders are stricter here." },
  { key: "off_market", label: "Off-market signals", blurb: "Owners who aren't selling yet. Less competition, more work, estimated numbers." },
  { key: "network", label: "Referral network", blurb: "CPAs, attorneys, wealth managers and lenders who see owners before a sale." },
];

export const SOURCES: ScoutSource[] = [
  // Inbox
  {
    id: "broker_inbox", name: "Broker emails", category: "inbox", market: "on", access: "forwarding",
    coverage: "Any broker or intermediary that emails you teasers, CIM invitations or new-listing blasts.",
    howItWorks: "Paste the emails into Find deals → Add listings. Underwrite extracts price, SDE, location and terms from each one.",
    compliance: "You received these emails yourself, so reading them is fine. Everything stays private to your account; check an NDA before sharing a CIM with anyone else.",
    cost: "Included", exclusivity: 2, defaultOn: true,
  },
  {
    id: "manual_import", name: "Pasted listings & CSV import", category: "inbox", market: "on", access: "manual",
    coverage: "Anything you copy from a listing page, a spreadsheet from a broker, or your own deal list.",
    howItWorks: "Paste text (separate listings with ---) or a CSV with price, revenue, SDE, city and state columns.",
    compliance: "Copying a listing you're viewing for your own analysis is normal use. Don't bulk-copy whole sites.",
    cost: "Included", exclusivity: 1, defaultOn: true,
  },
  {
    id: "marketplace_alerts", name: "Marketplace saved-search alerts", category: "inbox", market: "on", access: "email_alerts",
    coverage: "The alert emails any listing site sends when a new listing matches a search you saved there.",
    howItWorks: "Save searches on the marketplaces you use, then paste their alert emails into Add listings. Underwrite splits each digest into listings.",
    compliance: "You subscribed to these alerts, so reading them is allowed. Underwrite never visits or scrapes the sites themselves.",
    cost: "Free", exclusivity: 1, defaultOn: true,
  },
  // Marketplaces
  {
    id: "bizbuysell", name: "BizBuySell", category: "marketplace", market: "on", access: "email_alerts",
    coverage: "The largest US Main Street marketplace; most listings under $5M.",
    howItWorks: "Create saved searches on the site with instant email alerts, then paste each alert into Add listings.",
    compliance: "Terms forbid scraping. Underwrite only reads the alert emails you receive. A data licence would need a partner agreement.",
    cost: "Free alerts", exclusivity: 1, defaultOn: true,
  },
  {
    id: "bizquest", name: "BizQuest", category: "marketplace", market: "on", access: "email_alerts",
    coverage: "Main Street listings; overlaps heavily with BizBuySell (same parent company), so Underwrite removes duplicates.",
    howItWorks: "Saved-search email alerts: paste each one into Add listings.",
    compliance: "Same terms as BizBuySell: no scraping.",
    cost: "Free alerts", exclusivity: 1, defaultOn: true,
  },
  {
    id: "businessesforsale", name: "BusinessesForSale.com", category: "marketplace", market: "on", access: "email_alerts",
    coverage: "International marketplace with a solid US section, including franchise resales.",
    howItWorks: "Saved-search email alerts: paste each one into Add listings.",
    compliance: "Alerts only; no scraping.",
    cost: "Free alerts", exclusivity: 1, defaultOn: false,
  },
  {
    id: "loopnet_biz", name: "LoopNet / BizBuySell real-estate deals", category: "marketplace", market: "on", access: "email_alerts",
    coverage: "Businesses sold with their real estate (car washes, laundromats, childcare, auto).",
    howItWorks: "Saved-search email alerts: paste each one into Add listings.",
    compliance: "Alerts only; no scraping.",
    cost: "Free alerts", exclusivity: 1, defaultOn: false,
  },
  {
    id: "dealstream", name: "DealStream", category: "marketplace", market: "on", access: "email_alerts",
    coverage: "Mixed Main Street and lower-middle-market listings, some posted directly by owners.",
    howItWorks: "Saved-search email alerts: paste each one into Add listings.",
    compliance: "Alerts only; no scraping.",
    cost: "Free alerts; paid tiers", exclusivity: 1, defaultOn: false,
  },
  // Broker networks
  {
    id: "local_brokers", name: "Local business brokers", category: "broker", market: "on", access: "forwarding",
    coverage: "Independent brokers and national broker franchises in your target metros.",
    howItWorks: "Underwrite drafts an intro to each broker with your buy box and proof of funds; their new-listing emails then arrive in your inbox.",
    compliance: "Brokers need a signed NDA before sharing details. Some states require broker licensing; you are the buyer, so this doesn't apply to you.",
    cost: "Free", exclusivity: 2, defaultOn: true,
  },
  {
    id: "ibba", name: "IBBA & M&A Source member directories", category: "broker", market: "on", access: "manual",
    coverage: "Directories of credentialed business brokers (CBI) and M&A advisors (M&AMI), searchable by state.",
    howItWorks: "Pick brokers in your states; Underwrite builds a contact list and drafts intro emails for you to send.",
    compliance: "Use directory contacts for one-to-one introductions, not bulk email blasts (CAN-SPAM).",
    cost: "Free", exclusivity: 2, defaultOn: false,
  },
  {
    id: "axial", name: "Axial", category: "broker", market: "on", access: "partner_api",
    coverage: "Lower-middle-market deals ($1M+ EBITDA) from investment banks and M&A advisors.",
    howItWorks: "Membership network; matched deals arrive by email and can be forwarded.",
    compliance: "Member terms apply; deal details are confidential to members.",
    cost: "Paid membership", exclusivity: 2, defaultOn: false,
  },
  // Curated
  {
    id: "smb_deal_hunter", name: "SMB Deal Hunter newsletter", category: "curated", market: "on", access: "forwarding",
    coverage: "A weekly newsletter of curated deals, including off-market businesses its team sources directly, with diligence commentary.",
    howItWorks: "Subscribe, then paste each issue into Add listings; Underwrite splits each issue into individual deals.",
    compliance: "The newsletter says it doesn't verify listing information, so check every number yourself.",
    cost: "Free newsletter", exclusivity: 2, defaultOn: false,
  },
  {
    id: "searchfunder", name: "Searchfunder community", category: "curated", market: "on", access: "manual",
    coverage: "Search-fund and self-funded searcher community; deals and broker introductions shared by members.",
    howItWorks: "Paste deals shared with you into Add listings.",
    compliance: "Respect the confidentiality of what members share.",
    cost: "Free / paid tiers", exclusivity: 2, defaultOn: false,
  },
  // Online
  {
    id: "acquire", name: "Acquire.com", category: "online", market: "on", access: "email_alerts",
    coverage: "SaaS and online businesses, mostly under $5M.",
    howItWorks: "Saved-search email alerts: paste each one into Add listings.",
    compliance: "Alerts only; no scraping.",
    cost: "Free / paid buyer tiers", exclusivity: 1, defaultOn: false,
  },
  {
    id: "online_brokers", name: "Online-business brokers (Empire Flippers, Quiet Light, Flippa)", category: "online", market: "on", access: "email_alerts",
    coverage: "E-commerce, content and app businesses.",
    howItWorks: "Newsletter and alert emails: paste each one into Add listings.",
    compliance: "Alerts only; no scraping.",
    cost: "Free alerts", exclusivity: 1, defaultOn: false,
  },
  // Off-market
  {
    id: "tx_permits", name: "Texas public records (sales-tax permits)", category: "off_market", market: "off", access: "public_records",
    coverage: "Real Texas companies with an active sales-tax permit: legal name, business address, industry code (NAICS) and the date each location started selling. Corporations and LLCs only.",
    howItWorks: "From a search, Underwrite asks the Texas Comptroller's open dataset on data.texas.gov for your industries and cities, and imports the longest-running companies. The record has no revenue or headcount, so Underwrite estimates them.",
    compliance: "Public information the State of Texas publishes on its open-data portal; no key or scraping. Underwrite skips sole proprietors so it never lists individuals. Write to owners by letter first; email must follow CAN-SPAM and calls or texts the TCPA.",
    cost: "Free", exclusivity: 3, defaultOn: true,
  },
  {
    id: "license_boards", name: "State trade-licence boards", category: "off_market", market: "off", access: "public_records",
    coverage: "Licensed HVAC, plumbing, electrical, pest-control and contractor businesses, with how long the licence holder has held it.",
    howItWorks: "Underwrite loads public licence records for your states and flags businesses whose licence holder has held it 20+ years.",
    compliance: "Public records; check each state's terms for bulk downloads. Outreach must follow CAN-SPAM (email) and TCPA (no auto-dialled calls or texts).",
    cost: "Free (some states charge for bulk files)", exclusivity: 3, defaultOn: true,
  },
  {
    id: "sos_registry", name: "Secretary of State business registries", category: "off_market", market: "off", access: "public_records",
    coverage: "Entity age, status and registered agent for every company in a state.",
    howItWorks: "Underwrite matches registry records to target industries and flags long-standing companies with a single long-time officer.",
    compliance: "Public records. Use them to find businesses, not to profile individuals.",
    cost: "Free (bulk data varies by state)", exclusivity: 3, defaultOn: true,
  },
  {
    id: "data_vendors", name: "Private-company databases (Grata, SourceScrub, Data Axle, D&B)", category: "off_market", market: "off", access: "data_vendor",
    coverage: "Headcount, revenue estimates, industry codes and owner contacts for private companies.",
    howItWorks: "Import an export from your data vendor; Underwrite matches companies that match your buy box and estimates SDE from industry margins.",
    compliance: "Use only under your own vendor licence. Revenue figures are estimates.",
    cost: "Paid subscription ($$$)", exclusivity: 3, defaultOn: false,
  },
  {
    id: "trade_assoc", name: "Trade-association member lists", category: "off_market", market: "off", access: "manual",
    coverage: "Regional associations (for example HVAC, pest-control and landscaping associations) list long-standing members.",
    howItWorks: "Import a member list you have access to; Underwrite flags likely succession candidates.",
    compliance: "Member lists are often for members only; check before using them for outreach.",
    cost: "Membership fee", exclusivity: 3, defaultOn: false,
  },
  // Network
  {
    id: "referrals", name: "Referral partners (CPAs, attorneys, lenders, wealth managers)", category: "network", market: "off", access: "manual",
    coverage: "Owners planning retirement often tell their CPA or financial adviser first.",
    howItWorks: "Underwrite drafts a short buy-box one-pager to share with partners and logs any introductions they make.",
    compliance: "Referral fees to non-brokers can need licensing in some states, and lender fees must be disclosed to SBA (Form 159).",
    cost: "Free", exclusivity: 3, defaultOn: true,
  },
];

export const SOURCE_BY_ID: Record<string, ScoutSource> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));

export function sourceName(id: string): string {
  return SOURCE_BY_ID[id]?.name ?? id;
}

export const ACCESS_LABEL: Record<SourceAccess, string> = {
  email_alerts: "Paste alert emails",
  forwarding: "Paste emails",
  licensed_feed: "Licensed feed",
  partner_api: "Partner network",
  public_records: "Public records",
  data_vendor: "Data vendor subscription",
  manual: "Paste / import",
};
