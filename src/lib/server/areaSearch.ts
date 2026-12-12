import "server-only";
import { benchmarkFor } from "../config/benchmarks";
import { AREA_REGISTRIES, INDUSTRY_NAME_TERMS, REGISTRY_BY_STATE } from "../scout/areaRegistries";
import { buildTxWhere, cleanCity, groupPermitRows, naicsClause, NAICS_BY_INDUSTRY, titleCase, TX_PERMITS, type PermitRow } from "../scout/publicRecords";
import { assessSuccession, ownerVerificationLinks, type SuccessionAssessment } from "../scout/succession";
import { fetchTxPermits } from "./publicRecords";

export interface AreaBusiness {
  recordId: string;
  business: string;
  industry: string;
  industryLabel: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  /** Founding or registration date (YYYY-MM-DD). */
  since: string;
  yearEstablished: number;
  yearsInBusiness: number;
  outlets: number;
  /** Public officer / chairman / owner name if published by the state registry. */
  officerName: string | null;
  entityType: string | null;
  dataset: string;
  recordUrl: string;
  succession: SuccessionAssessment;
  verifyLinks: {
    googleOwner: string;
    linkedIn: string;
    websiteHistory: string;
  };
}

export interface AreaSearchQuery {
  state: string;
  city?: string;
  industry?: string;
  keyword?: string;
  minYears?: number;
  /** Max years to filter out 100-year institutional companies if desired (default 65). */
  maxYears?: number;
  limit?: number;
}

export interface AreaSearchResult {
  state: string;
  dataset: string;
  datasetUrl: string;
  businesses: AreaBusiness[];
  scanned: number;
  error?: string;
}

const cleanTerm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9 &'-]/g, "").replace(/\s+/g, " ").trim();
const quoteSql = (s: string) => `'${s.replace(/'/g, "''")}'`;

function cutoffDate(yearsAgo: number, todayIso: string): string {
  const d = new Date(todayIso);
  d.setUTCFullYear(d.getUTCFullYear() - yearsAgo);
  return `${d.toISOString().slice(0, 10)}T00:00:00`;
}

function yearsSince(isoDate: string, todayIso: string): number {
  const diff = Date.parse(todayIso) - Date.parse(isoDate.slice(0, 10));
  if (!Number.isFinite(diff) || diff < 0) return 0;
  return Math.floor(diff / (365.25 * 86_400_000));
}

function nameClauses(column: string, industry?: string, keyword?: string): string[] {
  const kw = cleanTerm(keyword ?? "");
  if (kw.length >= 2) {
    return [`upper(${column}) like ${quoteSql(`%${kw}%`)}`];
  }
  const terms = (industry && INDUSTRY_NAME_TERMS[industry]) || INDUSTRY_NAME_TERMS.hvac_plumbing;
  return terms.slice(0, 5).map((t) => `upper(${column}) like ${quoteSql(`%${t}%`)}`);
}

async function fetchSocrata<T>(endpoint: string, params: Record<string, string>, appToken?: string): Promise<T[]> {
  const url = new URL(endpoint);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "Underwrite-AreaSearch/1.0" };
  if (appToken) headers["X-App-Token"] = appToken;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new Error(`Registry answered HTTP ${res.status}`);
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) throw new Error("Unexpected response from public registry");
  return data as T[];
}

const SKIP_ORG_RE = /\b(ASSOCIATION|FOUNDATION|CHURCH|MINISTR|SCHOOL|UNIVERSITY|COLLEGE|SOCIETY|FEDERATION|COUNCIL|UNION|CHAMBER OF COMMERCE|HOUSING AUTHORITY|MUNICIPAL|TRUSTEE|CONDOMINIUM|HOMEOWNERS|HOA\b)\b/i;

function makeBusiness(raw: {
  recordId: string;
  business: string;
  industry: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  since: string;
  outlets?: number;
  officerName?: string | null;
  entityType?: string | null;
  dataset: string;
  recordUrl: string;
  today: string;
}): AreaBusiness | null {
  const name = titleCase(raw.business);
  if (!name || name.length < 3 || SKIP_ORG_RE.test(name)) return null;
  const since = raw.since.slice(0, 10);
  const yearEstablished = Number(since.slice(0, 4));
  if (!Number.isFinite(yearEstablished) || yearEstablished < 1920) return null;
  const yearsInBusiness = yearsSince(since, raw.today);
  const officer = raw.officerName && raw.officerName.trim().length >= 3 && !/^(none|n\/a|same|unknown)$/i.test(raw.officerName.trim())
    ? titleCase(raw.officerName)
    : null;
  const city = titleCase(raw.city);
  const b = benchmarkFor(raw.industry);
  const succession = assessSuccession({
    yearEstablished,
    outlets: raw.outlets ?? 1,
    officerName: officer,
    text: `${name} ${raw.entityType ?? ""}`,
    currentYear: Number(raw.today.slice(0, 4)),
  });
  return {
    recordId: raw.recordId,
    business: name,
    industry: raw.industry,
    industryLabel: b.label,
    address: titleCase(raw.address),
    city,
    state: raw.state,
    zip: raw.zip.slice(0, 5),
    since,
    yearEstablished,
    yearsInBusiness,
    outlets: raw.outlets ?? 1,
    officerName: officer,
    entityType: raw.entityType ?? null,
    dataset: raw.dataset,
    recordUrl: raw.recordUrl,
    succession,
    verifyLinks: ownerVerificationLinks(name, city, raw.state, officer),
  };
}

/** Search New York Dept. of State Active Corporations (includes public Chairman/CEO name). */
async function searchNY(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 20;
  const maxY = q.maxYears ?? 45;
  const whereParts = [
    "(entity_type='DOMESTIC BUSINESS CORPORATION' OR entity_type='DOMESTIC LIMITED LIABILITY COMPANY')",
    `(${nameClauses("current_entity_name", q.industry, q.keyword).join(" OR ")})`,
    `initial_dos_filing_date <= ${quoteSql(cutoffDate(minY, today))}`,
    `initial_dos_filing_date >= ${quoteSql(cutoffDate(maxY, today))}`,
  ];
  const city = cleanCity(q.city ?? "");
  if (city) {
    whereParts.push(`(upper(dos_process_city)=${quoteSql(city)} OR upper(county)=${quoteSql(city)})`);
  }
  interface NyRow {
    dos_id?: string;
    current_entity_name?: string;
    initial_dos_filing_date?: string;
    county?: string;
    entity_type?: string;
    dos_process_address_1?: string;
    dos_process_city?: string;
    dos_process_state?: string;
    dos_process_zip?: string;
    chairman_name?: string;
  }
  const rows = await fetchSocrata<NyRow>("https://data.ny.gov/resource/n9v6-gdp6.json", {
    $where: whereParts.join(" AND "),
    $order: "initial_dos_filing_date ASC",
    $limit: "120",
    $select: "dos_id,current_entity_name,initial_dos_filing_date,county,entity_type,dos_process_address_1,dos_process_city,dos_process_state,dos_process_zip,chairman_name",
  });
  const industry = q.industry && q.industry !== "all" ? q.industry : "hvac_plumbing";
  const items: AreaBusiness[] = [];
  for (const r of rows) {
    if (!r.dos_id || !r.current_entity_name || !r.initial_dos_filing_date) continue;
    const item = makeBusiness({
      recordId: `ny:${r.dos_id}`,
      business: r.current_entity_name,
      industry,
      address: r.dos_process_address_1 ?? "",
      city: r.dos_process_city || r.county || "",
      state: "NY",
      zip: r.dos_process_zip ?? "",
      since: r.initial_dos_filing_date,
      officerName: r.chairman_name ?? null,
      entityType: r.entity_type ?? null,
      dataset: REGISTRY_BY_STATE.NY.datasetName,
      recordUrl: `https://data.ny.gov/resource/n9v6-gdp6.json?dos_id=${encodeURIComponent(r.dos_id)}`,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Search Texas Comptroller Active Sales Tax Permit Holders (exact NAICS + start date). */
async function searchTX(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 20;
  const cities = q.city ? q.city.split(",").map((c) => c.trim()).filter(Boolean) : [];
  const industries = q.industry && q.industry !== "all" && NAICS_BY_INDUSTRY[q.industry] ? [q.industry] : [];
  let where = buildTxWhere({ industries, cities, minYears: minY, today });
  const kw = cleanTerm(q.keyword ?? "");
  if (kw.length >= 2) {
    where += ` AND (upper(outlet_name) like ${quoteSql(`%${kw}%`)} OR upper(taxpayer_name) like ${quoteSql(`%${kw}%`)})`;
  }
  const rows: PermitRow[] = await fetchTxPermits(where, 300);
  const grouped = groupPermitRows(rows, today);
  const items: AreaBusiness[] = [];
  for (const t of grouped) {
    const item = makeBusiness({
      recordId: `tx:${t.recordId}`,
      business: t.business,
      industry: t.industry,
      address: t.address,
      city: t.city,
      state: "TX",
      zip: t.zip,
      since: t.since,
      outlets: t.outlets,
      entityType: "TX Corp / LLC",
      dataset: TX_PERMITS.datasetName,
      recordUrl: t.url,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Search Connecticut Business Registry (data.ct.gov). */
async function searchCT(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 20;
  const maxY = q.maxYears ?? 45;
  const whereParts = [
    "status='Active'",
    "citizenship='Domestic'",
    `(${nameClauses("name", q.industry, q.keyword).join(" OR ")})`,
    `date_registration <= ${quoteSql(cutoffDate(minY, today))}`,
    `date_registration >= ${quoteSql(cutoffDate(maxY, today))}`,
  ];
  const city = cleanCity(q.city ?? "");
  if (city) whereParts.push(`upper(billingcity)=${quoteSql(city)}`);
  interface CtRow {
    id?: string;
    accountnumber?: string;
    name?: string;
    business_type?: string;
    date_registration?: string;
    billingstreet?: string;
    billingcity?: string;
    billingpostalcode?: string;
  }
  const rows = await fetchSocrata<CtRow>("https://data.ct.gov/resource/n7gp-d28j.json", {
    $where: whereParts.join(" AND "),
    $order: "date_registration ASC",
    $limit: "100",
    $select: "id,accountnumber,name,business_type,date_registration,billingstreet,billingcity,billingpostalcode",
  });
  const industry = q.industry && q.industry !== "all" ? q.industry : "hvac_plumbing";
  const items: AreaBusiness[] = [];
  for (const r of rows) {
    if (!r.name || !r.date_registration) continue;
    const rid = r.accountnumber || r.id || r.name;
    const item = makeBusiness({
      recordId: `ct:${rid}`,
      business: r.name,
      industry,
      address: r.billingstreet ?? "",
      city: r.billingcity ?? "",
      state: "CT",
      zip: r.billingpostalcode ?? "",
      since: r.date_registration,
      entityType: r.business_type ?? null,
      dataset: REGISTRY_BY_STATE.CT.datasetName,
      recordUrl: `https://data.ct.gov/resource/n7gp-d28j.json?accountnumber=${encodeURIComponent(rid)}`,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Search Colorado Secretary of State Business Entities (includes registered agent name). */
async function searchCO(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 20;
  const maxY = q.maxYears ?? 45;
  const whereParts = [
    "entitystatus='Good Standing'",
    "principalstate='CO'",
    `(${nameClauses("entityname", q.industry, q.keyword).join(" OR ")})`,
    `entityformdate <= ${quoteSql(cutoffDate(minY, today))}`,
    `entityformdate >= ${quoteSql(cutoffDate(maxY, today))}`,
  ];
  const city = cleanCity(q.city ?? "");
  if (city) whereParts.push(`upper(principalcity)=${quoteSql(city)}`);
  interface CoRow {
    entityid?: string;
    entityname?: string;
    entityformdate?: string;
    entitytype?: string;
    principaladdress1?: string;
    principalcity?: string;
    principalzipcode?: string;
    agentfirstname?: string;
    agentlastname?: string;
  }
  const rows = await fetchSocrata<CoRow>("https://data.colorado.gov/resource/4ykn-tg5h.json", {
    $where: whereParts.join(" AND "),
    $order: "entityformdate ASC",
    $limit: "100",
    $select: "entityid,entityname,entityformdate,entitytype,principaladdress1,principalcity,principalzipcode,agentfirstname,agentlastname",
  });
  const industry = q.industry && q.industry !== "all" ? q.industry : "hvac_plumbing";
  const items: AreaBusiness[] = [];
  for (const r of rows) {
    if (!r.entityid || !r.entityname || !r.entityformdate) continue;
    const agent = [r.agentfirstname, r.agentlastname].filter(Boolean).join(" ").trim() || null;
    const item = makeBusiness({
      recordId: `co:${r.entityid}`,
      business: r.entityname,
      industry,
      address: r.principaladdress1 ?? "",
      city: r.principalcity ?? "",
      state: "CO",
      zip: r.principalzipcode ?? "",
      since: r.entityformdate,
      officerName: agent,
      entityType: r.entitytype ?? null,
      dataset: REGISTRY_BY_STATE.CO.datasetName,
      recordUrl: `https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=${encodeURIComponent(r.entityid)}`,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Search Oregon Active Businesses (data.oregon.gov). */
async function searchOR(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 20;
  const maxY = q.maxYears ?? 45;
  const whereParts = [
    "associated_name_type='PRINCIPAL PLACE OF BUSINESS'",
    `(${nameClauses("business_name", q.industry, q.keyword).join(" OR ")})`,
    `registry_date <= ${quoteSql(cutoffDate(minY, today))}`,
    `registry_date >= ${quoteSql(cutoffDate(maxY, today))}`,
  ];
  const city = cleanCity(q.city ?? "");
  if (city) whereParts.push(`upper(city)=${quoteSql(city)}`);
  interface OrRow {
    registry_number?: string;
    business_name?: string;
    entity_type?: string;
    registry_date?: string;
    address?: string;
    city?: string;
    zip?: string;
    business_details?: { url?: string };
  }
  const rows = await fetchSocrata<OrRow>("https://data.oregon.gov/resource/tckn-sxa6.json", {
    $where: whereParts.join(" AND "),
    $order: "registry_date ASC",
    $limit: "100",
  });
  const industry = q.industry && q.industry !== "all" ? q.industry : "hvac_plumbing";
  const seen = new Set<string>();
  const items: AreaBusiness[] = [];
  for (const r of rows) {
    if (!r.registry_number || !r.business_name || !r.registry_date || seen.has(r.registry_number)) continue;
    seen.add(r.registry_number);
    const item = makeBusiness({
      recordId: `or:${r.registry_number}`,
      business: r.business_name,
      industry,
      address: r.address ?? "",
      city: r.city ?? "",
      state: "OR",
      zip: r.zip ?? "",
      since: r.registry_date,
      entityType: r.entity_type ?? null,
      dataset: REGISTRY_BY_STATE.OR.datasetName,
      recordUrl: r.business_details?.url || `https://data.oregon.gov/resource/tckn-sxa6.json?registry_number=${encodeURIComponent(r.registry_number)}`,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Search Chicago / Illinois Business Licenses (data.cityofchicago.org). */
async function searchIL(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 15;
  const whereParts = [
    `(${nameClauses("doing_business_as_name", q.industry, q.keyword).join(" OR ")})`,
    `license_start_date <= ${quoteSql(cutoffDate(minY, today))}`,
  ];
  const city = cleanCity(q.city ?? "");
  if (city) whereParts.push(`upper(city)=${quoteSql(city)}`);
  interface IlRow {
    account_number?: string;
    doing_business_as_name?: string;
    legal_name?: string;
    address?: string;
    city?: string;
    zip_code?: string;
    license_start_date?: string;
    business_activity?: string;
  }
  const rows = await fetchSocrata<IlRow>("https://data.cityofchicago.org/resource/r5kz-chrr.json", {
    $where: whereParts.join(" AND "),
    $order: "license_start_date ASC",
    $limit: "120",
    $select: "account_number,doing_business_as_name,legal_name,address,city,zip_code,license_start_date,business_activity",
  });
  const industry = q.industry && q.industry !== "all" ? q.industry : "hvac_plumbing";
  const seen = new Set<string>();
  const items: AreaBusiness[] = [];
  for (const r of rows) {
    const key = r.account_number || r.doing_business_as_name;
    if (!key || !r.doing_business_as_name || !r.license_start_date || seen.has(key)) continue;
    seen.add(key);
    const item = makeBusiness({
      recordId: `il:${key}`,
      business: r.doing_business_as_name,
      industry,
      address: r.address ?? "",
      city: r.city ?? "Chicago",
      state: "IL",
      zip: r.zip_code ?? "",
      since: r.license_start_date,
      entityType: r.business_activity ?? null,
      dataset: REGISTRY_BY_STATE.IL.datasetName,
      recordUrl: `https://data.cityofchicago.org/resource/r5kz-chrr.json?account_number=${encodeURIComponent(key)}`,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Search San Francisco Bay Area Registered Business Locations (data.sf.gov). */
async function searchCA(q: AreaSearchQuery, today: string): Promise<{ items: AreaBusiness[]; scanned: number }> {
  const minY = q.minYears ?? 15;
  const maxY = q.maxYears ?? 45;
  const whereParts = [
    "dba_end_date IS NULL",
    "location_end_date IS NULL",
    `dba_start_date <= ${quoteSql(cutoffDate(minY, today))}`,
    `dba_start_date >= ${quoteSql(cutoffDate(maxY, today))}`,
  ];
  const kw = cleanTerm(q.keyword ?? "");
  if (kw.length >= 2) {
    whereParts.push(`upper(dba_name) like ${quoteSql(`%${kw}%`)}`);
  } else if (q.industry && NAICS_BY_INDUSTRY[q.industry]) {
    const naicsLike = NAICS_BY_INDUSTRY[q.industry].slice(0, 4).map((p) => `self_reported_naics_code like ${quoteSql(`${p}%`)}`);
    const nameLike = nameClauses("dba_name", q.industry, undefined);
    whereParts.push(`(${[...naicsLike, ...nameLike].join(" OR ")})`);
  } else {
    whereParts.push(`(${nameClauses("dba_name", q.industry, undefined).join(" OR ")})`);
  }
  const city = cleanCity(q.city ?? "");
  if (city) whereParts.push(`upper(city)=${quoteSql(city)}`);

  interface SfRow {
    certificate_number?: string;
    ownership_name?: string;
    dba_name?: string;
    full_business_address?: string;
    city?: string;
    business_zip?: string;
    dba_start_date?: string;
    self_reported_naics_code?: string;
  }
  const rows = await fetchSocrata<SfRow>("https://data.sf.gov/resource/g8m3-pdis.json", {
    $where: whereParts.join(" AND "),
    $order: "dba_start_date ASC",
    $limit: "100",
    $select: "certificate_number,ownership_name,dba_name,full_business_address,city,business_zip,dba_start_date,self_reported_naics_code",
  });
  const industry = q.industry && q.industry !== "all" ? q.industry : "hvac_plumbing";
  const seen = new Set<string>();
  const items: AreaBusiness[] = [];
  for (const r of rows) {
    const key = r.certificate_number || r.dba_name;
    if (!key || !r.dba_name || !r.dba_start_date || seen.has(key)) continue;
    seen.add(key);
    const owner = r.ownership_name && r.ownership_name.toLowerCase() !== r.dba_name.toLowerCase() ? r.ownership_name : null;
    const item = makeBusiness({
      recordId: `ca:${key}`,
      business: r.dba_name,
      industry,
      address: r.full_business_address ?? "",
      city: r.city ?? "San Francisco",
      state: "CA",
      zip: r.business_zip ?? "",
      since: r.dba_start_date,
      officerName: owner,
      entityType: r.self_reported_naics_code ? `NAICS ${r.self_reported_naics_code}` : null,
      dataset: REGISTRY_BY_STATE.CA.datasetName,
      recordUrl: `https://data.sf.gov/resource/g8m3-pdis.json?certificate_number=${encodeURIComponent(key)}`,
      today,
    });
    if (item) items.push(item);
  }
  return { items, scanned: rows.length };
}

/** Query live official state business registries for long-standing independent businesses (prime retirement candidates). */
export async function searchAreaBusinesses(q: AreaSearchQuery): Promise<AreaSearchResult> {
  const st = (q.state || "NY").toUpperCase();
  const reg = REGISTRY_BY_STATE[st] ?? AREA_REGISTRIES[0];
  const today = new Date().toISOString().slice(0, 10);

  try {
    const res =
      reg.state === "NY"
        ? await searchNY(q, today)
        : reg.state === "TX"
          ? await searchTX(q, today)
          : reg.state === "CT"
            ? await searchCT(q, today)
            : reg.state === "CO"
              ? await searchCO(q, today)
              : reg.state === "OR"
                ? await searchOR(q, today)
                : reg.state === "IL"
                  ? await searchIL(q, today)
                  : await searchCA(q, today);

    // Deduplicate by normalized business name + city, then rank by retirement/succession score (sweet spot 22–45 yrs first!).
    const seen = new Set<string>();
    const unique: AreaBusiness[] = [];
    for (const item of res.items) {
      const k = `${item.business.toLowerCase()}|${item.city.toLowerCase()}`;
      if (seen.has(k)) continue;
      seen.add(k);
      unique.push(item);
    }

    unique.sort((a, b) => {
      if (b.succession.score !== a.succession.score) return b.succession.score - a.succession.score;
      // Within the same score band, prefer businesses in the 22–45 yr founder-retirement sweet spot over 60+ yr institutions.
      const dist = (y: number) => Math.abs(y - 30);
      return dist(a.yearsInBusiness) - dist(b.yearsInBusiness);
    });

    return {
      state: reg.state,
      dataset: reg.datasetName,
      datasetUrl: reg.datasetUrl,
      businesses: unique.slice(0, q.limit ?? 35),
      scanned: res.scanned,
    };
  } catch (e) {
    console.error("[area-search]", reg.state, e);
    return {
      state: reg.state,
      dataset: reg.datasetName,
      datasetUrl: reg.datasetUrl,
      businesses: [],
      scanned: 0,
      error: `Couldn't reach ${reg.datasetName} (${e instanceof Error ? e.message : "network error"}). Try again in a moment.`,
    };
  }
}

// Keep unused naicsClause import referenced cleanly if needed in future extensions.
export { naicsClause };
