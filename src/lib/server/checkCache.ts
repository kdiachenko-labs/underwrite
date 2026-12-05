import "server-only";
import { randomUUID } from "crypto";
import type { DealFacts } from "../types";

// Recent Deal Check results, kept in memory for an hour so "Add to pipeline" saves exactly what was
// checked, without reading the listing (or paying for AI) a second time.

interface Entry { facts: DealFacts; text: string; sourceUrl: string | null; extraction: "ai" | "rules"; at: number }
const TTL_MS = 60 * 60 * 1000;
const g = globalThis as unknown as { __underwriteChecks?: Map<string, Entry> };
const cache = (g.__underwriteChecks ??= new Map());

export function rememberCheck(e: Omit<Entry, "at">): string {
  const now = Date.now();
  for (const [k, v] of cache) if (now - v.at > TTL_MS) cache.delete(k);
  while (cache.size >= 200) cache.delete(cache.keys().next().value!);
  const id = randomUUID();
  cache.set(id, { ...e, at: now });
  return id;
}

export function recallCheck(id: string): Entry | null {
  const e = cache.get(id);
  return e && Date.now() - e.at <= TTL_MS ? e : null;
}
