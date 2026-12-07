import "server-only";
import { SAMPLE_LISTINGS, STARTER_BUY_BOX } from "../data/samples";
import { requireAuth } from "../supabase/auth";
import type { AiReview, BuyBox, DealFacts, DealStatus, Structure } from "../types";

// Multi-user hosted storage on Supabase Postgres (RLS enforces auth.uid() = user_id on every table).

function unwrap<T>(res: { data: T | null; error: { message: string } | null }, context: string): T {
  if (res.error) throw new Error(`Database error (${context}): ${res.error.message}`);
  return res.data as T;
}

/** Everything belonging to the signed-in user as plain JSON, for a backup or export. */
export async function exportAll(): Promise<Record<string, unknown[]>> {
  const { supabase } = await requireAuth();
  const tables = ["user_settings", "deals", "deal_events", "searches", "sources", "imports", "dismissed", "drafts"] as const;
  const entries = await Promise.all(
    tables.map(async (t) => {
      const { data, error } = await supabase.from(t).select("*");
      if (error) throw new Error(`Export failed (${t}): ${error.message}`);
      return [t === "user_settings" ? "settings" : t, data ?? []] as const;
    }),
  );
  return Object.fromEntries(entries);
}

// ---------- settings ----------

export async function getSetting(key: string): Promise<string | null> {
  const { supabase, userId } = await requireAuth();
  const { data, error } = await supabase
    .from("user_settings")
    .select("value")
    .eq("user_id", userId)
    .eq("key", key)
    .maybeSingle();
  if (error) throw new Error(`Database error (getSetting): ${error.message}`);
  return (data as { value: string } | null)?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const { supabase, userId } = await requireAuth();
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: userId, key, value, updated_at: new Date().toISOString() }, { onConflict: "user_id,key" });
  if (error) throw new Error(`Database error (setSetting): ${error.message}`);
}

/** True once the buyer has answered the setup questions or saved a buy box. */
export async function isSetUp(): Promise<boolean> {
  return (await getSetting("buy_box")) != null;
}

export async function getBuyBox(): Promise<BuyBox> {
  const raw = await getSetting("buy_box");
  return raw ? { ...STARTER_BUY_BOX, ...(JSON.parse(raw) as BuyBox) } : STARTER_BUY_BOX;
}

export async function saveBuyBox(bb: BuyBox): Promise<void> {
  await setSetting("buy_box", JSON.stringify(bb));
}

/** The buyer's name, used to sign drafted messages. Falls back to Supabase user metadata name. */
export async function getOwnerName(): Promise<string> {
  const saved = await getSetting("owner_name");
  if (saved != null) return saved;
  const { user } = await requireAuth();
  const meta = typeof user.user_metadata?.name === "string" ? user.user_metadata.name.trim() : "";
  return meta;
}

export async function setOwnerName(name: string): Promise<void> {
  await setSetting("owner_name", name.trim().slice(0, 80));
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
  id: number;
  source_type: string;
  source_url: string | null;
  sample_id: string | null;
  listing_text: string;
  facts: DealFacts;
  structure: Partial<Structure> | null;
  review: AiReview | null;
  extraction: string;
  extraction_note: string | null;
  status: string;
  notes: string;
  scout_meta: ScoutMeta | null;
  done_tasks: string[] | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

const toDeal = (r: DealRow): DealRecord => ({
  id: Number(r.id),
  sourceType: r.source_type as DealRecord["sourceType"],
  sourceUrl: r.source_url,
  sampleId: r.sample_id,
  listingText: r.listing_text,
  facts: r.facts,
  structure: r.structure ?? null,
  review: r.review ?? null,
  extraction: r.extraction as DealRecord["extraction"],
  extractionNote: r.extraction_note,
  status: r.status as DealStatus,
  notes: r.notes,
  scout: r.scout_meta ?? null,
  doneTasks: Array.isArray(r.done_tasks) ? r.done_tasks : [],
  isSample: Boolean(r.is_sample),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listDeals(): Promise<DealRecord[]> {
  const { supabase } = await requireAuth();
  const rows = unwrap(
    await supabase.from("deals").select("*").order("updated_at", { ascending: false }).order("id", { ascending: false }),
    "listDeals",
  ) as DealRow[];
  return (rows ?? []).map(toDeal);
}

export async function getDeal(id: number): Promise<DealRecord | null> {
  if (!Number.isFinite(id)) return null;
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("deals").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Database error (getDeal): ${error.message}`);
  return data ? toDeal(data as DealRow) : null;
}

export async function findDealBySample(sampleId: string): Promise<DealRecord | null> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("deals").select("*").eq("sample_id", sampleId).limit(1).maybeSingle();
  if (error) throw new Error(`Database error (findDealBySample): ${error.message}`);
  return data ? toDeal(data as DealRow) : null;
}

export async function createDeal(d: {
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
}): Promise<number> {
  const { supabase, userId } = await requireAuth();
  const row = unwrap(
    await supabase
      .from("deals")
      .insert({
        user_id: userId,
        source_type: d.sourceType,
        source_url: d.sourceUrl,
        sample_id: d.sampleId ?? null,
        listing_text: d.listingText,
        facts: d.facts,
        extraction: d.extraction,
        extraction_note: d.extractionNote ?? null,
        scout_meta: d.scout ?? null,
        status: d.status ?? "new",
        notes: d.notes ?? "",
        is_sample: Boolean(d.isSample),
      })
      .select("id")
      .single(),
    "createDeal",
  ) as { id: number };
  const id = Number(row.id);
  await addDealEvent(
    id,
    "created",
    d.scout ? "Saved from Find deals" : d.sourceType === "url" ? "Added from a link" : d.sourceType === "sample" ? "Added a sample listing" : "Added from pasted text",
  );
  return id;
}

export async function updateDeal(id: number, patch: Partial<Pick<DealRecord, "facts" | "structure" | "review" | "status" | "notes" | "doneTasks">>): Promise<void> {
  const updates: Record<string, unknown> = {};
  if (patch.facts !== undefined) updates.facts = patch.facts;
  if (patch.structure !== undefined) updates.structure = patch.structure ?? null;
  if (patch.review !== undefined) updates.review = patch.review ?? null;
  if (patch.status !== undefined) updates.status = patch.status;
  if (patch.notes !== undefined) updates.notes = patch.notes;
  if (patch.doneTasks !== undefined) updates.done_tasks = patch.doneTasks.slice(0, 500);
  if (!Object.keys(updates).length) return;
  updates.updated_at = new Date().toISOString();
  const { supabase } = await requireAuth();
  const { error } = await supabase.from("deals").update(updates).eq("id", id);
  if (error) throw new Error(`Database error (updateDeal): ${error.message}`);
}

export async function deleteDeal(id: number): Promise<void> {
  const { supabase } = await requireAuth();
  const { error } = await supabase.from("deals").delete().eq("id", id);
  if (error) throw new Error(`Database error (deleteDeal): ${error.message}`);
}

// ---------- deal activity ----------

export interface DealEvent {
  id: number;
  kind: "created" | "status" | "task" | "draft" | "note";
  text: string;
  createdAt: string;
}

export async function addDealEvent(dealId: number, kind: DealEvent["kind"], text: string): Promise<void> {
  const { supabase, userId } = await requireAuth();
  const { error } = await supabase
    .from("deal_events")
    .insert({ user_id: userId, deal_id: dealId, kind, text: text.slice(0, 500) });
  if (error) throw new Error(`Database error (addDealEvent): ${error.message}`);
  // Anything logged counts as the deal moving (so it no longer shows as stalled).
  if (kind !== "created") {
    await supabase.from("deals").update({ updated_at: new Date().toISOString() }).eq("id", dealId);
  }
}

export async function listDealEvents(dealId: number): Promise<DealEvent[]> {
  const { supabase } = await requireAuth();
  const rows = unwrap(
    await supabase
      .from("deal_events")
      .select("id, kind, text, created_at")
      .eq("deal_id", dealId)
      .order("id", { ascending: false })
      .limit(100),
    "listDealEvents",
  ) as { id: number; kind: string; text: string; created_at: string }[];
  return (rows ?? []).map((r) => ({ id: Number(r.id), kind: r.kind as DealEvent["kind"], text: r.text, createdAt: r.created_at }));
}

// ---------- sample data ----------

/** A few fictional deals at different stages, so the pipeline can be tried before real deals arrive. */
const SAMPLE_PIPELINE: [string, DealStatus, string][] = [
  ["s10", "contacted", "Broker call booked for Thursday. Ask about the three biggest recurring clients."],
  ["s12", "reviewing", ""],
  ["s01", "loi", "LOI at $3.2M with a 10% seller note, 5% on full standby. QoE scheduled."],
  ["s16", "passed", "Owner works 60 hours a week and sales are falling."],
];

export async function addSamplePipeline(): Promise<number> {
  let n = 0;
  for (const [sid, status, notes] of SAMPLE_PIPELINE) {
    const s = SAMPLE_LISTINGS.find((x) => x.id === sid);
    if (!s || (await findDealBySample(sid))) continue;
    await createDeal({ sourceType: "sample", sourceUrl: null, sampleId: sid, listingText: s.listingText, facts: s.facts, extraction: "sample", status, notes, isSample: true });
    n++;
  }
  return n;
}

export async function deleteSampleDeals(): Promise<number> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("deals").delete().eq("is_sample", true).select("id");
  if (error) throw new Error(`Database error (deleteSampleDeals): ${error.message}`);
  return data?.length ?? 0;
}

export async function hasSampleDeals(): Promise<boolean> {
  const { supabase } = await requireAuth();
  const { data, error } = await supabase.from("deals").select("id").eq("is_sample", true).limit(1);
  if (error) throw new Error(`Database error (hasSampleDeals): ${error.message}`);
  return (data?.length ?? 0) > 0;
}

export { SAMPLE_LISTINGS };
