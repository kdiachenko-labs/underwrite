import "server-only";
import { criteriaFromBuyBox, mergeCriteria, sanitizeCriteria } from "../scout/criteria";
import { runScout } from "../scout/engine";
import { asTone, type Tone } from "../scout/path";
import { scoutPool } from "../scout/pool";
import { SOURCE_BY_ID, SOURCES } from "../scout/sources";
import type { ScoutCriteria, ScoutListing, ScoutRun } from "../scout/types";
import type { BuyBox, DealFacts } from "../types";
import { getBuyBox, getDb, getSetting, setSetting } from "./db";

// Finding deals: saved searches, sources, imported listings, dismissals and draft approvals.

export interface SavedSearch {
  id: number;
  name: string;
  query: string;
  criteria: ScoutCriteria;
  cadence: "daily" | "weekly" | "manual";
  /** Outreach tone for this search's drafts. */
  tone: Tone;
  seenKeys: string[];
  lastRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface SearchRow {
  id: number; name: string; query: string; criteria: string; cadence: string; tone: string;
  seen_keys: string; last_run_at: string | null; created_at: string; updated_at: string;
}
const toSearch = (r: SearchRow): SavedSearch => ({
  id: r.id, name: r.name, query: r.query, criteria: sanitizeCriteria(JSON.parse(r.criteria)), cadence: r.cadence as SavedSearch["cadence"],
  tone: asTone(r.tone), seenKeys: JSON.parse(r.seen_keys), lastRunAt: r.last_run_at, createdAt: r.created_at, updatedAt: r.updated_at,
});

export function listSearches(): SavedSearch[] {
  return (getDb().prepare("SELECT * FROM searches ORDER BY id").all() as SearchRow[]).map(toSearch);
}

export function getSearch(id: number): SavedSearch | null {
  if (!Number.isFinite(id)) return null;
  const r = getDb().prepare("SELECT * FROM searches WHERE id = ?").get(id) as SearchRow | undefined;
  return r ? toSearch(r) : null;
}

/** The search that follows the buy box exactly (no typed query); created at setup. */
export function mainSearch(): SavedSearch | null {
  return listSearches().find((s) => !s.query.trim()) ?? null;
}

export function createSearch(s: { name: string; query: string; criteria: ScoutCriteria; cadence: SavedSearch["cadence"]; tone?: Tone }): number {
  const r = getDb()
    .prepare("INSERT INTO searches (name, query, criteria, cadence, tone) VALUES (?, ?, ?, ?, ?)")
    .run(s.name, s.query, JSON.stringify(s.criteria), s.cadence, s.tone ?? "warm");
  return Number(r.lastInsertRowid);
}

export function updateSearch(id: number, s: { name: string; query: string; criteria: ScoutCriteria; cadence: SavedSearch["cadence"]; tone?: Tone }): boolean {
  const r = getDb()
    .prepare("UPDATE searches SET name = ?, query = ?, criteria = ?, cadence = ?, tone = COALESCE(?, tone), updated_at = datetime('now') WHERE id = ?")
    .run(s.name, s.query, JSON.stringify(s.criteria), s.cadence, s.tone ?? null, id);
  return r.changes > 0;
}

/** Make sure the main search exists and follows the buy box. Returns its id. */
export function ensureMainSearch(bb: BuyBox): number {
  syncBuyBoxSearches(bb);
  return mainSearch()?.id ?? createSearch({ name: "My buy box", query: "", criteria: criteriaFromBuyBox(bb), cadence: "weekly" });
}

/**
 * Searches built from the buy box (no typed query) follow it when it changes.
 * Fields the buy box doesn't own (markets, sources, keywords, cities) stay.
 */
export function syncBuyBoxSearches(bb: BuyBox): number {
  const from = criteriaFromBuyBox(bb);
  let n = 0;
  for (const s of listSearches().filter((x) => !x.query.trim())) {
    const criteria = mergeCriteria(s.criteria, {
      industries: from.industries, excludedIndustries: from.excludedIndustries, states: from.states, includeRemote: from.includeRemote,
      minPrice: from.minPrice, maxPrice: from.maxPrice, minSde: from.minSde, ownerInvolvement: from.ownerInvolvement,
      minYears: from.minYears, maxConcentrationPct: from.maxConcentrationPct,
    });
    if (updateSearch(s.id, { name: s.name, query: s.query, criteria, cadence: s.cadence })) n++;
  }
  return n;
}

export function deleteSearch(id: number) {
  getDb().prepare("DELETE FROM searches WHERE id = ?").run(id);
}

/** Remember which results were seen, so the next run can badge new ones. */
export function markSearchSeen(id: number, keys: string[]) {
  getDb().prepare("UPDATE searches SET seen_keys = ?, last_run_at = datetime('now') WHERE id = ?").run(JSON.stringify(keys.slice(0, 2000)), id);
}

// ---------- sources ----------

export function enabledSourceIds(): string[] {
  const rows = getDb().prepare("SELECT source_id, enabled FROM sources").all() as { source_id: string; enabled: number }[];
  const set = new Map(rows.map((r) => [r.source_id, !!r.enabled]));
  return SOURCES.filter((s) => set.get(s.id) ?? s.defaultOn).map((s) => s.id);
}

export function setSourceEnabled(sourceId: string, enabled: boolean): boolean {
  if (!SOURCE_BY_ID[sourceId]) return false;
  getDb().prepare("INSERT OR REPLACE INTO sources (source_id, enabled) VALUES (?, ?)").run(sourceId, enabled ? 1 : 0);
  return true;
}

// ---------- imports ----------

interface ImportRow { id: number; source_id: string; raw_text: string; facts: string; extraction: string; meta: string | null; created_at: string }

/** Extra context kept with an import: who sent it, which email it came from, and off-market details. */
export interface ImportMeta {
  contact?: string | null;
  market?: "on" | "off";
  estimated?: boolean;
  signals?: string[];
  emailSubject?: string;
  emailKind?: string;
  /** Set when it came from the built-in fictional sample inbox. */
  sample?: string;
  /** Set when it is a real business from a public record. */
  publicRecord?: { dataset: string; url: string; recordId: string };
}

export type ImportedListing = ScoutListing & { importId: number; createdAt: string; extraction: string; meta: ImportMeta };

export function createImport(sourceId: string, rawText: string, facts: DealFacts, extraction: "ai" | "rules" | "estimate", meta?: ImportMeta): number {
  const r = getDb()
    .prepare("INSERT INTO imports (source_id, raw_text, facts, extraction, meta) VALUES (?, ?, ?, ?, ?)")
    .run(sourceId, rawText, JSON.stringify(facts), extraction, meta ? JSON.stringify(meta) : null);
  return Number(r.lastInsertRowid);
}

/** Remove everything the sample inbox imported. */
export function deleteSampleImports(): number {
  return getDb().prepare("DELETE FROM imports WHERE json_extract(meta, '$.sample') IS NOT NULL").run().changes;
}

export function deleteImport(id: number) {
  getDb().prepare("DELETE FROM imports WHERE id = ?").run(id);
}

export function listImports(): ImportedListing[] {
  const rows = getDb().prepare("SELECT * FROM imports ORDER BY id DESC").all() as ImportRow[];
  return rows.map((r) => {
    const days = Math.max(0, Math.floor((Date.now() - Date.parse(r.created_at + "Z")) / 86_400_000));
    const meta: ImportMeta = r.meta ? JSON.parse(r.meta) : {};
    return {
      key: `imp-${r.id}`, importId: r.id, createdAt: r.created_at, extraction: r.extraction, meta,
      sourceId: r.source_id, sourceRef: `IMPORT-${r.id}`, market: meta.market ?? "on", daysAgo: days,
      facts: JSON.parse(r.facts), estimated: !!meta.estimated, signals: meta.signals ?? [], contact: meta.contact ?? null, listingText: r.raw_text, imported: true, isSample: Boolean(meta.sample),
      ...(meta.publicRecord ? { publicRecord: meta.publicRecord } : {}),
    };
  });
}

/** Real (non-sample) imports: the buyer's own deal flow. */
export function countRealImports(): number {
  return (getDb().prepare("SELECT COUNT(*) AS n FROM imports WHERE json_extract(meta, '$.sample') IS NULL").get() as { n: number }).n;
}

// ---------- dismissals ----------

export function dismissedKeys(): Set<string> {
  return new Set((getDb().prepare("SELECT listing_key FROM dismissed").all() as { listing_key: string }[]).map((r) => r.listing_key));
}

export function setDismissed(key: string, dismissed: boolean) {
  if (dismissed) getDb().prepare("INSERT OR IGNORE INTO dismissed (listing_key) VALUES (?)").run(key);
  else getDb().prepare("DELETE FROM dismissed WHERE listing_key = ?").run(key);
}

// ---------- running ----------

/** Whether searches include the fictional sample listings (off until the buyer loads sample data). */
export function fictionalListingsOn(): boolean {
  return getSetting("sample_listings") === "1";
}

export function setFictionalListings(on: boolean) {
  setSetting("sample_listings", on ? "1" : "0");
}

/** Record ids of public-record businesses already imported. */
export function importedRecordIds(): Set<string> {
  const rows = getDb().prepare("SELECT json_extract(meta, '$.publicRecord.recordId') AS rid FROM imports WHERE json_extract(meta, '$.publicRecord.recordId') IS NOT NULL").all() as { rid: string }[];
  return new Set(rows.map((r) => String(r.rid)));
}

/** Everything that can be searched: your imports, plus the fictional sample listings when switched on. */
export function searchableListings(): ScoutListing[] {
  const imports = listImports();
  if (!fictionalListingsOn()) return imports.filter((l) => !l.meta.sample);
  return [...imports, ...scoutPool()];
}

/** A listing by key, fictional ones included even when hidden from searches (saved deals still link to them). */
export function findListing(key: string): ScoutListing | null {
  return [...listImports(), ...scoutPool()].find((l) => l.key === key) ?? null;
}

/** Fictional listings carry keys from the built-in pool or the sample inbox. */
export function isSampleListing(l: ScoutListing): boolean {
  return !l.imported || !!(l as Partial<ImportedListing>).meta?.sample;
}

export function runSavedSearch(s: SavedSearch, buyBox: BuyBox = getBuyBox()): ScoutRun {
  return runScout({
    criteria: s.criteria,
    buyBox,
    listings: searchableListings(),
    enabledSources: enabledSourceIds(),
    dismissed: dismissedKeys(),
    seenKeys: s.lastRunAt ? new Set(s.seenKeys) : undefined,
  });
}

// ---------- drafts (pipeline deals) ----------

export interface SavedDraft {
  draftId: string;
  subject: string;
  body: string;
  approvedAt: string | null;
  updatedAt: string;
}

export function listDrafts(dealId: number): Record<string, SavedDraft> {
  const rows = getDb().prepare("SELECT draft_id, subject, body, approved_at, updated_at FROM drafts WHERE deal_id = ?").all(dealId) as {
    draft_id: string; subject: string; body: string; approved_at: string | null; updated_at: string;
  }[];
  return Object.fromEntries(rows.map((r) => [r.draft_id, { draftId: r.draft_id, subject: r.subject, body: r.body, approvedAt: r.approved_at, updatedAt: r.updated_at }]));
}

/** Drafts approved but not yet marked sent, across all deals: things waiting on you. */
export function countApprovedDrafts(): number {
  return (getDb().prepare("SELECT COUNT(*) AS n FROM drafts WHERE approved_at IS NOT NULL").get() as { n: number }).n;
}

export function saveDraft(dealId: number, d: { draftId: string; subject: string; body: string; approved: boolean }) {
  getDb()
    .prepare(
      `INSERT INTO drafts (deal_id, draft_id, subject, body, approved_at, updated_at)
       VALUES (?, ?, ?, ?, CASE WHEN ? THEN datetime('now') END, datetime('now'))
       ON CONFLICT (deal_id, draft_id) DO UPDATE SET
         subject = excluded.subject, body = excluded.body, approved_at = excluded.approved_at, updated_at = datetime('now')`,
    )
    .run(dealId, d.draftId, d.subject, d.body, d.approved ? 1 : 0);
}

export function resetDraft(dealId: number, draftId: string) {
  getDb().prepare("DELETE FROM drafts WHERE deal_id = ? AND draft_id = ?").run(dealId, draftId);
}
