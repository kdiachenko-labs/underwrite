import "server-only";
import { aiErrorMessage, aiExtractFacts } from "./ai";
import { createDeal } from "./db";
import { hasAiKey } from "./env";
import { fetchListing } from "./fetchListing";
import { heuristicExtract } from "./heuristic";
import type { DealFacts } from "../types";

const URL_RE = /^https?:\/\/\S+$/i;

export type IngestResult = { ok: true; id: number } | { ok: false; error: string; needsText?: boolean };

/** Turn one pasted input (URL or listing text) into a saved pipeline deal. */
export async function ingestListing(input: string): Promise<IngestResult> {
  const trimmed = input.trim();
  if (trimmed.length < 8) return { ok: false, error: "Paste a listing link or the listing text." };
  if (trimmed.length > 100_000) return { ok: false, error: "That's too long — paste just the listing (under 100k characters)." };

  let sourceUrl: string | null = null;
  let text = trimmed;
  if (URL_RE.test(trimmed)) {
    sourceUrl = trimmed;
    const fetched = await fetchListing(trimmed);
    if (!fetched.ok) return { ok: false, error: fetched.error ?? "Couldn't load that page.", needsText: true };
    text = fetched.text;
  }

  let facts: DealFacts;
  let extraction: "ai" | "rules" = "rules";
  let note: string | null = null;
  if (hasAiKey()) {
    try {
      facts = await aiExtractFacts(text, sourceUrl);
      extraction = "ai";
    } catch (e) {
      note = `AI extraction unavailable (${aiErrorMessage(e)}) — used rules-based parsing; please check the numbers.`;
      facts = heuristicExtract(text, sourceUrl);
    }
  } else {
    note = "No AI key configured — used rules-based parsing; please check the numbers.";
    facts = heuristicExtract(text, sourceUrl);
  }

  const id = await createDeal({ sourceType: sourceUrl ? "url" : "text", sourceUrl, listingText: text, facts, extraction, extractionNote: note });
  return { ok: true, id };
}

/** Split a bulk paste into separate listings: "---" separator lines, or one URL per line. */
export function splitBulk(raw: string): string[] {
  const parts = raw.split(/\r?\n\s*-{3,}\s*\r?\n/).map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) return parts;
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1 && lines.every((l) => URL_RE.test(l))) return lines;
  return parts;
}
