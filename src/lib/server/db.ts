import "server-only";
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { SAMPLE_LISTINGS, STARTER_BUY_BOX } from "../data/samples";
import type { AiReview, BuyBox, DealFacts, DealStatus, Structure } from "../types";

// One buyer, one local SQLite file. No accounts, tenants or roles: whoever runs the app owns the data.

const DB_PATH = process.env.UNDERWRITE_DB || path.join(process.cwd(), "data", "underwrite.sqlite");

let db: Database.Database | null = null;

/** Where your data lives (shown in Settings so you know what to back up). */
export function dbPath(): string {
  return DB_PATH;
}

/** Everything in the database as plain JSON, for a backup or to move to another tool. */
export function exportAll(): Record<string, unknown[]> {
  const d = getDb();
  const out: Record<string, unknown[]> = {};
  for (const t of ["settings", "deals", "deal_events", "searches", "sources", "imports", "dismissed", "drafts"]) out[t] = d.prepare(`SELECT * FROM ${t}`).all();
  return out;
}

export function getDb(): Database.Database {
  if (db) return db;
  if (DB_PATH !== ":memory:") fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}

function migrate(d: Database.Database) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT NOT NULL,
      source_url TEXT,
      sample_id TEXT,
      listing_text TEXT NOT NULL,
      facts TEXT NOT NULL,
      structure TEXT,
      review TEXT,
      extraction TEXT NOT NULL,
      extraction_note TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      notes TEXT NOT NULL DEFAULT '',
      scout_meta TEXT,
      done_tasks TEXT NOT NULL DEFAULT '[]',
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS deal_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS deal_events_deal ON deal_events(deal_id);
    CREATE TABLE IF NOT EXISTS searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      query TEXT NOT NULL DEFAULT '',
      criteria TEXT NOT NULL,
      cadence TEXT NOT NULL DEFAULT 'weekly',
      tone TEXT NOT NULL DEFAULT 'warm',
      seen_keys TEXT NOT NULL DEFAULT '[]',
      last_run_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sources (source_id TEXT PRIMARY KEY, enabled INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id TEXT NOT NULL,
      raw_text TEXT NOT NULL,
      facts TEXT NOT NULL,
      extraction TEXT NOT NULL,
      meta TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS dismissed (listing_key TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS drafts (
      deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      draft_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      approved_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (deal_id, draft_id)
    );
  `);
}

// ---------- settings ----------

export function getSetting(key: string): string | null {
  const r = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return r?.value ?? null;
}

export function setSetting(key: string, value: string) {
  getDb().prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
}

/** True once the buyer has answered the setup questions or saved a buy box. */
export function isSetUp(): boolean {
  return getSetting("buy_box") != null;
}

export function getBuyBox(): BuyBox {
  const raw = getSetting("buy_box");
  return raw ? { ...STARTER_BUY_BOX, ...(JSON.parse(raw) as BuyBox) } : STARTER_BUY_BOX;
}

export function saveBuyBox(bb: BuyBox) {
  setSetting("buy_box", JSON.stringify(bb));
}

/** The buyer's name, used to sign drafted messages. Empty until they set it. */
export function getOwnerName(): string {
  return getSetting("owner_name") ?? "";
}

export function setOwnerName(name: string) {
  setSetting("owner_name", name.trim().slice(0, 80));
}

// ---------- deals ----------

export interface ScoutMeta {
  listingKey: string;
  sourceId: string;
  sourceRef: string;
  market: "on" | "off";
  contact: string | null;
  signals: string[];
  estimated: boolean;
  /** Outreach tone of the saved search it came from. */
  tone?: "warm" | "direct" | "formal";
}

export interface DealRecord {
  id: number;
  sourceType: "url" | "text" | "sample" | "scout";
  sourceUrl: string | null;
  sampleId: string | null;
  listingText: string;
  facts: DealFacts;
  structure: Partial<Structure> | null;
  review: AiReview | null;
  extraction: "ai" | "rules" | "sample";
  extractionNote: string | null;
  status: DealStatus;
  notes: string;
  scout: ScoutMeta | null;
  /** Checklist items ticked on the deal path, as "stageKey:task text". */
  doneTasks: string[];
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
}

interface DealRow {
  id: number; source_type: string; source_url: string | null; sample_id: string | null;
  listing_text: string; facts: string; structure: string | null; review: string | null; extraction: string;
  extraction_note: string | null; status: string; notes: string; scout_meta: string | null; done_tasks: string;
  is_sample: number; created_at: string; updated_at: string;
}

const toDeal = (r: DealRow): DealRecord => ({
  id: r.id,
  sourceType: r.source_type as DealRecord["sourceType"],
  sourceUrl: r.source_url,
  sampleId: r.sample_id,
  listingText: r.listing_text,
  facts: JSON.parse(r.facts),
  structure: r.structure ? JSON.parse(r.structure) : null,
  review: r.review ? JSON.parse(r.review) : null,
  extraction: r.extraction as DealRecord["extraction"],
  extractionNote: r.extraction_note,
  status: r.status as DealStatus,
  notes: r.notes,
  scout: r.scout_meta ? JSON.parse(r.scout_meta) : null,
  doneTasks: JSON.parse(r.done_tasks || "[]"),
  isSample: !!r.is_sample,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export function listDeals(): DealRecord[] {
  return (getDb().prepare("SELECT * FROM deals ORDER BY updated_at DESC, id DESC").all() as DealRow[]).map(toDeal);
}

export function getDeal(id: number): DealRecord | null {
  if (!Number.isFinite(id)) return null;
  const r = getDb().prepare("SELECT * FROM deals WHERE id = ?").get(id) as DealRow | undefined;
  return r ? toDeal(r) : null;
}

export function findDealBySample(sampleId: string): DealRecord | null {
  const r = getDb().prepare("SELECT * FROM deals WHERE sample_id = ?").get(sampleId) as DealRow | undefined;
  return r ? toDeal(r) : null;
}

export function createDeal(d: {
  sourceType: DealRecord["sourceType"];
  sourceUrl: string | null;
  sampleId?: string | null;
  listingText: string;
  facts: DealFacts;
  extraction: DealRecord["extraction"];
  extractionNote?: string | null;
  scout?: ScoutMeta | null;
  status?: DealStatus;
  notes?: string;
  isSample?: boolean;
}): number {
  const r = getDb()
    .prepare(
      `INSERT INTO deals (source_type, source_url, sample_id, listing_text, facts, extraction, extraction_note, scout_meta, status, notes, is_sample)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.sourceType, d.sourceUrl, d.sampleId ?? null, d.listingText, JSON.stringify(d.facts), d.extraction, d.extractionNote ?? null,
      d.scout ? JSON.stringify(d.scout) : null, d.status ?? "new", d.notes ?? "", d.isSample ? 1 : 0,
    );
  const id = Number(r.lastInsertRowid);
  addDealEvent(id, "created", d.scout ? "Saved from Find deals" : d.sourceType === "url" ? "Added from a link" : d.sourceType === "sample" ? "Added a sample listing" : "Added from pasted text");
  return id;
}

export function updateDeal(id: number, patch: Partial<Pick<DealRecord, "facts" | "structure" | "review" | "status" | "notes" | "doneTasks">>) {
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (patch.facts !== undefined) { sets.push("facts = ?"); vals.push(JSON.stringify(patch.facts)); }
  if (patch.structure !== undefined) { sets.push("structure = ?"); vals.push(patch.structure ? JSON.stringify(patch.structure) : null); }
  if (patch.review !== undefined) { sets.push("review = ?"); vals.push(patch.review ? JSON.stringify(patch.review) : null); }
  if (patch.status !== undefined) { sets.push("status = ?"); vals.push(patch.status); }
  if (patch.notes !== undefined) { sets.push("notes = ?"); vals.push(patch.notes); }
  if (patch.doneTasks !== undefined) { sets.push("done_tasks = ?"); vals.push(JSON.stringify(patch.doneTasks.slice(0, 500))); }
  if (!sets.length) return;
  sets.push("updated_at = datetime('now')");
  getDb().prepare(`UPDATE deals SET ${sets.join(", ")} WHERE id = ?`).run(...vals, id);
}

export function deleteDeal(id: number) {
  getDb().prepare("DELETE FROM deals WHERE id = ?").run(id);
}

// ---------- deal activity ----------

export interface DealEvent {
  id: number;
  kind: "created" | "status" | "task" | "draft" | "note";
  text: string;
  createdAt: string;
}

export function addDealEvent(dealId: number, kind: DealEvent["kind"], text: string) {
  const db = getDb();
  db.prepare("INSERT INTO deal_events (deal_id, kind, text) VALUES (?, ?, ?)").run(dealId, kind, text.slice(0, 500));
  // Anything logged counts as the deal moving (so it no longer shows as stalled).
  if (kind !== "created") db.prepare("UPDATE deals SET updated_at = datetime('now') WHERE id = ?").run(dealId);
}

export function listDealEvents(dealId: number): DealEvent[] {
  const rows = getDb().prepare("SELECT id, kind, text, created_at FROM deal_events WHERE deal_id = ? ORDER BY id DESC LIMIT 100").all(dealId) as { id: number; kind: string; text: string; created_at: string }[];
  return rows.map((r) => ({ id: r.id, kind: r.kind as DealEvent["kind"], text: r.text, createdAt: r.created_at }));
}

// ---------- sample data ----------

/** A few fictional deals at different stages, so the pipeline can be tried before real deals arrive. */
const SAMPLE_PIPELINE: [string, DealStatus, string][] = [
  ["s10", "contacted", "Broker call booked for Thursday. Ask about the three biggest recurring clients."],
  ["s12", "reviewing", ""],
  ["s01", "loi", "LOI at $3.2M with a 10% seller note, 5% on full standby. QoE scheduled."],
  ["s16", "passed", "Owner works 60 hours a week and sales are falling."],
];

export function addSamplePipeline(): number {
  let n = 0;
  for (const [sid, status, notes] of SAMPLE_PIPELINE) {
    const s = SAMPLE_LISTINGS.find((x) => x.id === sid);
    if (!s || findDealBySample(sid)) continue;
    createDeal({ sourceType: "sample", sourceUrl: null, sampleId: sid, listingText: s.listingText, facts: s.facts, extraction: "sample", status, notes, isSample: true });
    n++;
  }
  return n;
}

export function deleteSampleDeals(): number {
  return getDb().prepare("DELETE FROM deals WHERE is_sample = 1").run().changes;
}

export function hasSampleDeals(): boolean {
  return !!getDb().prepare("SELECT 1 FROM deals WHERE is_sample = 1 LIMIT 1").get();
}

export { SAMPLE_LISTINGS };
