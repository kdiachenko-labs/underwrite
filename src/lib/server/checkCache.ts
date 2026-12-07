import "server-only";
import { randomUUID } from "crypto";
import { requireAuth } from "../supabase/auth";
import type { DealFacts } from "../types";

// Serverless-safe Deal Check cache stored in Supabase Postgres (1-hour TTL, per user via RLS)
// so "Add to pipeline" saves exactly what was checked across Vercel function invocations.

export interface CheckCacheEntry {
  facts: DealFacts;
  text: string;
  sourceUrl: string | null;
  extraction: "ai" | "rules";
}

const TTL_MS = 60 * 60 * 1000;

export async function rememberCheck(e: CheckCacheEntry): Promise<string> {
  const { supabase, userId } = await requireAuth();
  const id = randomUUID();
  const { error } = await supabase.from("check_cache").insert({
    id,
    user_id: userId,
    facts: e.facts,
    listing_text: e.text,
    source_url: e.sourceUrl,
    extraction: e.extraction,
  });
  if (error) throw new Error(`Database error (rememberCheck): ${error.message}`);
  // Best-effort cleanup of stale entries for this user.
  const cutoff = new Date(Date.now() - TTL_MS).toISOString();
  await supabase.from("check_cache").delete().lt("created_at", cutoff);
  return id;
}

export async function recallCheck(id: string): Promise<CheckCacheEntry | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { supabase } = await requireAuth();
  const { data, error } = await supabase
    .from("check_cache")
    .select("facts, listing_text, source_url, extraction, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { facts: DealFacts; listing_text: string; source_url: string | null; extraction: "ai" | "rules"; created_at: string };
  if (Date.now() - Date.parse(row.created_at) > TTL_MS) return null;
  return { facts: row.facts, text: row.listing_text, sourceUrl: row.source_url, extraction: row.extraction };
}
