import "server-only";
import { buildTxWhere, groupPermitRows, recordFacts, TX_PERMITS, type PermitRow, type RecordQuery, type TargetSize } from "../scout/publicRecords";
import { createImport, importedRecordIds } from "./scoutDb";

// Fetches real businesses from the Texas Open Data Portal (Socrata SODA API)
// and imports them as off-market targets. Public data, no
// key needed; TX_OPEN_DATA_APP_TOKEN raises the rate limit if set.

export interface RecordImportResult {
  imported: { id: number; title: string; city: string | null; since: number; industry: string }[];
  /** Matching companies already imported. */
  alreadyHad: number;
  /** Rows the state returned before grouping and filtering. */
  scanned: number;
  dataset: string;
  datasetPage: string;
}

export const MAX_RECORDS = 25;
const FETCH_ROWS = 400;

export async function fetchTxPermits(where: string, limit = FETCH_ROWS): Promise<PermitRow[]> {
  const url = new URL(TX_PERMITS.api);
  url.searchParams.set("$where", where);
  url.searchParams.set("$order", "outlet_first_sales_date ASC");
  url.searchParams.set("$limit", String(limit));
  url.searchParams.set(
    "$select",
    "taxpayer_number,taxpayer_name,taxpayer_state,taxpayer_organization_type,outlet_number,outlet_name,outlet_address,outlet_city,outlet_state,outlet_zip_code,outlet_naics_code,outlet_first_sales_date",
  );
  const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "Underwrite-DealScout/0.1" };
  if (process.env.TX_OPEN_DATA_APP_TOKEN) headers["X-App-Token"] = process.env.TX_OPEN_DATA_APP_TOKEN;
  // One retry: the portal occasionally drops a connection.
  const get = () => fetch(url, { headers, signal: AbortSignal.timeout(45_000), cache: "no-store" });
  const res = await get().catch(() => get());
  if (!res.ok) throw new Error(`Texas open-data portal answered ${res.status}`);
  const rows = (await res.json()) as unknown;
  if (!Array.isArray(rows)) throw new Error("Unexpected answer from the Texas open-data portal");
  return rows as PermitRow[];
}

/** Find real long-running Texas companies for a search and import the ones you don't have yet. */
export async function importTexasRecords(
  q: Omit<RecordQuery, "today"> & { target?: TargetSize },
  fetchRows: (where: string) => Promise<PermitRow[]> = fetchTxPermits,
): Promise<RecordImportResult | { error: string }> {
  const today = new Date().toISOString().slice(0, 10);
  let rows: PermitRow[];
  try {
    rows = await fetchRows(buildTxWhere({ ...q, today }));
  } catch (e) {
    const cause = e instanceof Error && e.cause && typeof e.cause === "object" && "code" in e.cause ? ` ${String((e.cause as { code: unknown }).code)}` : "";
    console.error("[public-records]", e);
    return { error: `Couldn't reach the Texas open-data portal (${e instanceof Error ? e.message : "network error"}${cause}). Try again in a minute.` };
  }
  const have = await importedRecordIds();
  const targets = groupPermitRows(rows, today);
  const fresh = targets.filter((t) => !have.has(t.recordId)).slice(0, MAX_RECORDS);
  const imported: RecordImportResult["imported"] = [];
  for (const t of fresh) {
    const { facts, signals, text } = recordFacts(t, q.target);
    const id = await createImport(TX_PERMITS.sourceId, text, facts, "estimate", {
      market: "off", estimated: true, signals, contact: "Owner (write to the business address first)", emailKind: "public_record",
      publicRecord: { dataset: TX_PERMITS.datasetName, url: t.url, recordId: t.recordId },
    });
    imported.push({ id, title: facts.title, city: facts.city, since: facts.yearEstablished!, industry: facts.industryLabel });
  }
  return { imported, alreadyHad: targets.length - targets.filter((t) => !have.has(t.recordId)).length, scanned: rows.length, dataset: TX_PERMITS.datasetName, datasetPage: TX_PERMITS.datasetPage };
}
