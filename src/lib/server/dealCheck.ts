import "server-only";
// Deal Check, server side: read any input (link, text, PDF, screenshot), run the
// deterministic pipeline, then let the AI write the analyst memo if a key is set.

import { fmtMoney } from "../format";
import { runDealCheck, type DealCheck } from "../pe";
import type { BuyBox, DealFacts } from "../types";
import { aiErrorMessage, aiExtractFacts, aiExtractFactsFromFile, aiPeMemo, type ExtractFileType } from "./ai";
import { hasAiKey } from "./env";
import { fetchListing } from "./fetchListing";
import { heuristicExtract } from "./heuristic";

export interface CheckInput {
  text?: string;
  file?: { name: string; type: string; bytes: Uint8Array };
  cash?: number | null;
  /** The buyer's buy box: when set, every number uses their salary and preferences. */
  buyBox?: BuyBox;
}

export interface ReadInfo {
  source: "url" | "text" | "pdf" | "image";
  extraction: "ai" | "rules";
  notes: string[];
  textChars: number;
}

export type CheckResult = { ok: true; read: ReadInfo; check: DealCheck; text: string } | { ok: false; error: string; hint?: string };

/** Listing marketplaces whose terms don't allow automated reading. We don't fetch them; the user saves the page instead. */
export const NO_FETCH_HOSTS = ["bizbuysell.com", "bizquest.com", "loopnet.com", "businessesforsale.com", "dealstream.com", "bizben.com", "businessbroker.net"];
const URL_RE = /^https?:\/\/\S+$/i;
const IMAGE_TYPES: ExtractFileType[] = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function blockedHost(url: string): string | null {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return NO_FETCH_HOSTS.find((b) => h === b || h.endsWith(`.${b}`)) ?? null;
  } catch {
    return null;
  }
}

async function pdfText(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: true });
  return (Array.isArray(text) ? text.join("\n") : text).replace(/[ \t]+/g, " ").trim();
}

async function factsFromText(text: string, sourceUrl: string | null, notes: string[]): Promise<{ facts: DealFacts; extraction: "ai" | "rules" }> {
  if (hasAiKey()) {
    try {
      return { facts: await aiExtractFacts(text, sourceUrl), extraction: "ai" };
    } catch (e) {
      notes.push(`AI reading unavailable (${aiErrorMessage(e)}): used rules-based parsing. Check the numbers.`);
    }
  } else notes.push("Read with rules-based parsing (no AI key set). Check the numbers in step 1.");
  return { facts: heuristicExtract(text, sourceUrl), extraction: "rules" };
}

/** Step 1: turn whatever the user gave us into facts. */
export async function readDeal(input: CheckInput): Promise<{ ok: true; facts: DealFacts; text: string; read: ReadInfo } | { ok: false; error: string; hint?: string }> {
  const notes: string[] = [];
  const f = input.file;
  if (f) {
    if (f.bytes.byteLength > MAX_FILE_BYTES) return { ok: false, error: "That file is over 10 MB.", hint: "Save just the listing pages, or paste the text." };
    const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
    if (isPdf) {
      let text = "";
      try {
        text = await pdfText(f.bytes);
      } catch {
        notes.push("Couldn't read text from this PDF.");
      }
      if (text.length >= 300) {
        const r = await factsFromText(text.slice(0, 100_000), null, notes);
        return { ok: true, facts: r.facts, text, read: { source: "pdf", extraction: r.extraction, notes, textChars: text.length } };
      }
      if (!hasAiKey()) return { ok: false, error: "This PDF is a scan (it has no text to read).", hint: "Reading scans needs the AI, which isn't set up here. Paste the listing text instead." };
      try {
        const facts = await aiExtractFactsFromFile(Buffer.from(f.bytes).toString("base64"), "application/pdf", f.name);
        return { ok: true, facts, text: facts.summary, read: { source: "pdf", extraction: "ai", notes, textChars: 0 } };
      } catch (e) {
        return { ok: false, error: `Couldn't read the scanned PDF (${aiErrorMessage(e)}).`, hint: "Paste the listing text instead." };
      }
    }
    const type = f.type as ExtractFileType;
    if (IMAGE_TYPES.includes(type)) {
      if (!hasAiKey()) return { ok: false, error: "Reading screenshots needs the AI, which isn't set up here.", hint: "Paste the listing text, or upload the page as a PDF (Print → Save as PDF)." };
      try {
        const facts = await aiExtractFactsFromFile(Buffer.from(f.bytes).toString("base64"), type, f.name);
        notes.push("Read from a screenshot: check the numbers in step 1.");
        return { ok: true, facts, text: facts.summary, read: { source: "image", extraction: "ai", notes, textChars: 0 } };
      } catch (e) {
        return { ok: false, error: `Couldn't read the screenshot (${aiErrorMessage(e)}).`, hint: "Paste the listing text instead." };
      }
    }
    return { ok: false, error: "That file type isn't supported.", hint: "Use a PDF, a PNG/JPEG screenshot, or paste the text." };
  }

  const raw = (input.text ?? "").trim();
  if (raw.length < 8) return { ok: false, error: "Paste a listing link or text, or drop in a PDF or screenshot." };
  if (raw.length > 100_000) return { ok: false, error: "That's too long.", hint: "Paste just the listing (under 100,000 characters)." };
  if (URL_RE.test(raw)) {
    const blocked = blockedHost(raw);
    if (blocked) return { ok: false, error: `${blocked} doesn't allow automated reading, so we don't fetch it.`, hint: "Open the listing, then either Print → Save as PDF and drop the PDF here, or select all, copy and paste the text." };
    const page = await fetchListing(raw);
    if (!page.ok) return { ok: false, error: page.error ?? "Couldn't load that page.", hint: "Save the page as a PDF and drop it here, or paste the text." };
    const r = await factsFromText(page.text, raw, notes);
    return { ok: true, facts: r.facts, text: page.text, read: { source: "url", extraction: r.extraction, notes, textChars: page.text.length } };
  }
  const r = await factsFromText(raw, null, notes);
  return { ok: true, facts: r.facts, text: raw, read: { source: "text", extraction: r.extraction, notes, textChars: raw.length } };
}

const m = (n: number | null | undefined) => (n == null ? "unknown" : fmtMoney(n, { compact: true }));
const pct = (n: number | null | undefined) => (n == null ? "unknown" : `${Math.round(n * 100)}%`);

/** Everything the deterministic stages concluded, as text for the AI memo. The AI may only use these numbers. */
export function modelSummary(c: DealCheck): string {
  const { facts: f, pe, suggestions: r } = c;
  const l = pe.lbo;
  return [
    `Business: ${f.title} (${f.industryLabel}), ${f.city ?? ""} ${f.state ?? ""}. Asking ${m(f.askingPrice)}, revenue ${m(f.revenue)}, SDE ${m(f.sde)}, EBITDA ${m(f.ebitda)}. Owner: ${f.ownerInvolvement}. Trend: ${f.revenueTrend}. Recurring: ${f.recurringRevenue ?? "unknown"}.`,
    `Decision: ${c.decisionLabel} (${c.decisionWhy.join("; ")}).`,
    `Quality of earnings: manager cost ${m(pe.qoe.managerCost)}; haircut ${pe.qoe.haircutPct}% (${pe.qoe.haircutReasons.join("; ") || "none"}); adjusted SDE ${m(pe.qoe.underwritableSde)}; adjusted EBITDA ${m(pe.qoe.underwritableEbitda)}.`,
    l ? `Returns (5 years, SBA loan, no multiple expansion): equity ${m(l.equity)}, IRR ${pct(l.irr)}, ${l.moic?.toFixed(1)}x money, year-1 DSCR ${(l.years[0].dscr ?? 0).toFixed(2)}x, entry ${l.entrySdeMultiple.toFixed(2)}x SDE, exit ${l.exitSdeMultiple.toFixed(2)}x.` : "Returns: not computable.",
    pe.stress ? `Stress: ${pe.stress.cases.map((s) => `${s.name} DSCR ${s.dscr?.toFixed(2) ?? "–"}x (${s.result})`).join("; ")}. Breakeven revenue drop ${pct(pe.stress.breakevenRevenueDrop)}.` : "",
    `Scorecard ${pe.scorecard.grade} (${pe.scorecard.overall}/5): ${pe.scorecard.lines.map((x) => `${x.label} ${x.score}/5 (${x.why})`).join("; ")}.`,
    `Offer: open ${m(r.openingOffer)}, walk away above ${m(r.walkAway)}. Structure: ${r.structure.map((t) => `${t.term}: ${t.suggestion}`).join("; ")}.`,
    `Flags: ${c.numbers.flags.map((x) => `[${x.severity}] ${x.title}`).join("; ") || "none"}.`,
  ].join("\n");
}

/** Steps 1–4. */
export async function checkDeal(input: CheckInput): Promise<CheckResult> {
  const r = await readDeal(input);
  if (!r.ok) return r;
  const bb = input.buyBox && input.cash ? { ...input.buyBox, liquidCash: input.cash + input.buyBox.personalReserve } : input.buyBox;
  const check = runDealCheck(r.facts, { cash: input.cash ?? null, buyBox: bb });
  if (hasAiKey() && check.decision !== "insufficient") {
    try {
      const memo = await aiPeMemo(modelSummary(check), r.text);
      check.memo = { ...memo, source: "ai" };
    } catch (e) {
      r.read.notes.push(`AI analyst unavailable (${aiErrorMessage(e)}): the memo below is written from the numbers alone.`);
    }
  }
  return { ok: true, read: r.read, check, text: r.text };
}
