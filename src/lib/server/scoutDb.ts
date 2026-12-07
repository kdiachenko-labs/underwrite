import "server-only";
import { criteriaFromBuyBox, mergeCriteria, sanitizeCriteria } from "../scout/criteria";
import { runScout } from "../scout/engine";
import { asTone, type Tone } from "../scout/path";
import { scoutPool } from "../scout/pool";
import { SOURCE_BY_ID, SOURCES } from "../scout/sources";
import type { ScoutCriteria, ScoutListing, ScoutRun } from "../scout/types";
import { requireAuth } from "../supabase/auth";
import type { BuyBox, DealFacts } from "../types";
import { getBuyBox, getSetting, setSetting } from "./db";

// Finding deals: saved searches, sources, imported listings, dismissals and draft approvals (Supabase Postgres + RLS).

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
  id: number;
  name: string;
  query: string;
  criteria: ScoutCriteria;
  cadence: string;
  tone: string;
  seen_keys: string[] | null;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

const toSearch = (r: SearchRow): SavedSearch => ({
  id: Number(r.id),
  name: r.name,
  query: r.query,
  criteria: sanitizeCriteria(r.criteria),
  cadence: r.cadence as SavedSearch["cadence"],
  tone: asTone(r.tone),
  seenKeys: Array.isArray(r.seen_keys) ? r.seen_keys : [],
  lastRunAt: r.last_run_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listSearches(): Promise<SavedSearch[]> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("searches").select("*").order("id", { ascending: true });
  if (error) throw new Error(`Database error (listSearches): ${error.message}`);
  return ((data ?? []) as SearchRow[]).map(toSearch);
}

export async function getSearch(id: number): Promise<SavedSearch | null> {
  if (!Number.isFinite(id)) return null;
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("searches").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Database error (getSearch): ${error.message}`);
  return data ? toSearch(data as SearchRow) : null;
}

/** The search that follows the buy box exactly (no typed query); created at setup. */
export async function mainSearch(): Promise<SavedSearch | null> {
  const all = await listSearches();
  return all.find((s) => !s.query.trim()) ?? null;
}

export async function createSearch(s: { name: string; query: string; criteria: ScoutCriteria; cadence: SavedSearch["cadence"]; tone?: Tone }): Promise<number> {
  const { supabase, userId } = await requireAuth();
  const { data, error } = await supabase
    .from("searches")
    .insert({ user_id: userId, name: s.name, query: s.query, criteria: s.criteria, cadence: s.cadence, tone: s.tone ?? "warm" })
    .select("id")
    .single();
  if (error) throw new Error(`Database error (createSearch): ${error.message}`);
  return Number((data as { id: number }).id);
}

export async function updateSearch(id: number, s: { name: string; query: string; criteria: ScoutCriteria; cadence: SavedSearch["cadence"]; tone?: Tone }): Promise<boolean> {
  const { supabase } = await requireAuth();
  const patch: Record<string, unknown> = {
    name: s.name,
    query: s.query,
    criteria: s.criteria,
    cadence: s.cadence,
    updated_at: new Date().toISOString(),
  };
  if (s.tone !== undefined) patch.tone = s.tone;
  const { data, error } = await supabase.from("searches").update(patch).eq("id", id).select("id");
  if (error) throw new Error(`Database error (updateSearch): ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/** Make sure the main search exists and follows the buy box. Returns its id. */
export async function ensureMainSearch(bb: BuyBox): Promise<number> {
  await syncBuyBoxSearches(bb);
  const existing = await mainSearch();
  return existing?.id ?? (await createSearch({ name: "My buy box", query: "", criteria: criteriaFromBuyBox(bb), cadence: "weekly" }));
}

/**
 * Searches built from the buy box (no typed query) follow it when it changes.
 * Fields the buy box doesn't own (markets, sources, keywords, cities) stay.
 */
export async function syncBuyBoxSearches(bb: BuyBox): Promise<number> {
  const from = criteriaFromBuyBox(bb);
  let n = 0;
  for (const s of (await listSearches()).filter((x) => !x.query.trim())) {
    const criteria = mergeCriteria(s.criteria, {
      industries: from.industries, excludedIndustries: from.excludedIndustries, states: from.states, includeRemote: from.includeRemote,
      minPrice: from.minPrice, maxPrice: from.maxPrice, minSde: from.minSde, ownerInvolvement: from.ownerInvolvement,
      minYears: from.minYears, maxConcentrationPct: from.maxConcentrationPct,
    });
    if (await updateSearch(s.id, { name: s.name, query: s.query, criteria, cadence: s.cadence })) n++;
  }
  return n;
}

export async function deleteSearch(id: number): Promise<void> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from("searches").delete().eq("id", id);
  if (error) throw new Error(`Database error (deleteSearch): ${error.message}`);
}

/** Remember which results were seen, so the next run can badge new ones. */
export async function markSearchSeen(id: number, keys: string[]): Promise<void> {
  const { supabase } = await requireAuth();
  const { error } = await supabase
    .from("searches")
    .update({ seen_keys: keys.slice(0, 2000), last_run_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`Database error (markSearchSeen): ${error.message}`);
}

// ---------- sources ----------

export async function enabledSourceIds(): Promise<string[]> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("sources").select("source_id, enabled");
  if (error) throw new Error(`Database error (enabledSourceIds): ${error.message}`);
  const rows = (data ?? []) as { source_id: string; enabled: boolean }[];
  const set = new Map(rows.map((r) => [r.source_id, Boolean(r.enabled)]));
  return SOURCES.filter((s) => set.get(s.id) ?? s.defaultOn).map((s) => s.id);
}

export async function setSourceEnabled(sourceId: string, enabled: boolean): Promise<boolean> {
  if (!SOURCE_BY_ID[sourceId]) return false;
  const { supabase, userId } = await requireAuth();
  const { error } = await supabase
    .from("sources")
    .upsert({ user_id: userId, source_id: sourceId, enabled }, { onConflict: "user_id,source_id" });
  if (error) throw new Error(`Database error (setSourceEnabled): ${error.message}`);
  return true;
}

// ---------- imports ----------

interface ImportRow {
  id: number;
  source_id: string;
  raw_text: string;
  facts: DealFacts;
  extraction: string;
  meta: ImportMeta | null;
  created_at: string;
}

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

export async function createImport(sourceId: string, rawText: string, facts: DealFacts, extraction: "ai" | "rules" | "estimate", meta?: ImportMeta): Promise<number> {
  const { supabase, userId } = await requireAuth();
  const { data, error } = await supabase
    .from("imports")
    .insert({ user_id: userId, source_id: sourceId, raw_text: rawText, facts, extraction, meta: meta ?? null })
    .select("id")
    .single();
  if (error) throw new Error(`Database error (createImport): ${error.message}`);
  return Number((data as { id: number }).id);
}

/** Remove everything the sample inbox imported. */
export async function deleteSampleImports(): Promise<number> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("imports").delete().not("meta->>sample", "is", null).select("id");
  if (error) throw new Error(`Database error (deleteSampleImports): ${error.message}`);
  return data?.length ?? 0;
}

export async function deleteImport(id: number): Promise<void> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from("imports").delete().eq("id", id);
  if (error) throw new Error(`Database error (deleteImport): ${error.message}`);
}

export async function listImports(): Promise<ImportedListing[]> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("imports").select("*").order("id", { ascending: false });
  if (error) throw new Error(`Database error (listImports): ${error.message}`);
  return ((data ?? []) as ImportRow[]).map((r) => {
    const parsedTime = Date.parse(r.created_at);
    const days = Number.isFinite(parsedTime) ? Math.max(0, Math.floor((Date.now() - parsedTime) / 86_400_000)) : 0;
    const meta: ImportMeta = r.meta ?? {};
    const id = Number(r.id);
    return {
      key: `imp-${id}`, importId: id, createdAt: r.created_at, extraction: r.extraction, meta,
      sourceId: r.source_id, sourceRef: `IMPORT-${id}`, market: meta.market ?? "on", daysAgo: days,
      facts: r.facts, estimated: !!meta.estimated, signals: meta.signals ?? [], contact: meta.contact ?? null, listingText: r.raw_text, imported: true, isSample: Boolean(meta.sample),
      ...(meta.publicRecord ? { publicRecord: meta.publicRecord } : {}),
    };
  });
}

/** Real (non-sample) imports: the buyer's own deal flow. */
export async function countRealImports(): Promise<number> {
  const { supabase } = await requireAuth();
  const { count, error } = await supabase
    .from("imports")
    .select("id", { count: "exact", head: true })
    .is("meta->>sample", null);
  if (error) throw new Error(`Database error (countRealImports): ${error.message}`);
  return count ?? 0;
}

// ---------- dismissals ----------

export async function dismissedKeys(): Promise<Set<string>> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("dismissed").select("listing_key");
  if (error) throw new Error(`Database error (dismissedKeys): ${error.message}`);
  return new Set(((data ?? []) as { listing_key: string }[]).map((r) => r.listing_key));
}

export async function setDismissed(key: string, dismissed: boolean): Promise<void> {
  const { supabase, userId } = await requireAuth();
  if (dismissed) {
    const { error } = await supabase.from("dismissed").upsert({ user_id: userId, listing_key: key }, { onConflict: "user_id,listing_key" });
    if (error) throw new Error(`Database error (setDismissed): ${error.message}`);
  } else {
    const { error } = await supabase.from("dismissed").delete().eq("listing_key", key);
    if (error) throw new Error(`Database error (setDismissed): ${error.message}`);
  }
}

// ---------- running ----------

/** Whether searches include the fictional sample listings (off until the buyer loads sample data). */
export async function fictionalListingsOn(): Promise<boolean> {
  return (await getSetting("sample_listings")) === "1";
}

export async function setFictionalListings(on: boolean): Promise<void> {
  await setSetting("sample_listings", on ? "1" : "0");
}

/** Record ids of public-record businesses already imported. */
export async function importedRecordIds(): Promise<Set<string>> {
  const imports = await listImports();
  return new Set(imports.map((l) => l.publicRecord?.recordId).filter((id): id is string => Boolean(id)));
}

/** Everything that can be searched: your imports, plus the fictional sample listings when switched on. */
export async function searchableListings(): Promise<ScoutListing[]> {
  const [imports, fictional] = await Promise.all([listImports(), fictionalListingsOn()]);
  if (!fictional) return imports.filter((l) => !l.meta.sample);
  return [...imports, ...scoutPool()];
}

/** A listing by key, fictional ones included even when hidden from searches (saved deals still link to them). */
export async function findListing(key: string): Promise<ScoutListing | null> {
  const imports = await listImports();
  return [...imports, ...scoutPool()].find((l) => l.key === key) ?? null;
}

/** Fictional listings carry keys from the built-in pool or the sample inbox. */
export function isSampleListing(l: ScoutListing): boolean {
  return !l.imported || Boolean(l.isSample) || !!(l as Partial<ImportedListing>).meta?.sample;
}

export async function runSavedSearch(s: SavedSearch, buyBox?: BuyBox): Promise<ScoutRun> {
  const [bb, listings, enabledSources, dismissed] = await Promise.all([
    buyBox ? Promise.resolve(buyBox) : getBuyBox(),
    searchableListings(),
    enabledSourceIds(),
    dismissedKeys(),
  ]);
  return runScout({
    criteria: s.criteria,
    buyBox: bb,
    listings,
    enabledSources,
    dismissed,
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

export async function listDrafts(dealId: number): Promise<Record<string, SavedDraft>> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase
    .from("drafts")
    .select("draft_id, subject, body, approved_at, updated_at")
    .eq("deal_id", dealId);
  if (error) throw new Error(`Database error (listDrafts): ${error.message}`);
  const rows = (data ?? []) as { draft_id: string; subject: string; body: string; approved_at: string | null; updated_at: string }[];
  return Object.fromEntries(rows.map((r) => [r.draft_id, { draftId: r.draft_id, subject: r.subject, body: r.body, approvedAt: r.approved_at, updatedAt: r.updated_at }]));
}

/** Drafts approved but not yet marked sent, across all deals: things waiting on you. */
export async function countApprovedDrafts(): Promise<number> {
  const { supabase } = await requireAuth();
  const { count, error } = await supabase
    .from("drafts")
    .select("draft_id", { count: "exact", head: true })
    .not("approved_at", "is", null);
  if (error) throw new Error(`Database error (countApprovedDrafts): ${error.message}`);
  return count ?? 0;
}

export async function saveDraft(dealId: number, d: { draftId: string; subject: string; body: string; approved: boolean }): Promise<void> {
  const { supabase, userId } = await requireAuth();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("drafts")
    .upsert(
      {
        user_id: userId,
        deal_id: dealId,
        draft_id: d.draftId,
        subject: d.subject,
        body: d.body,
        approved_at: d.approved ? now : null,
        updated_at: now,
      },
      { onConflict: "deal_id,draft_id" },
    );
  if (error) throw new Error(`Database error (saveDraft): ${error.message}`);
}

export async function resetDraft(dealId: number, draftId: string): Promise<void> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from("drafts").delete().eq("deal_id", dealId).eq("draft_id", draftId);
  if (error) throw new Error(`Database error (resetDraft): ${error.message}`);
}
