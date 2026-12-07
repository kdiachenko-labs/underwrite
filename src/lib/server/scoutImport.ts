import "server-only";
import type { DealFacts } from "../types";
import { aiErrorMessage, aiExtractFacts } from "./ai";
import { hasAiKey } from "./env";
import { heuristicExtract } from "./heuristic";
import { splitBulk } from "./ingest";

export const MAX_IMPORT = 50;

/** Minimal CSV parser (quoted fields, commas, newlines in quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const COLS: [string, RegExp][] = [
  ["title", /^(title|name|business|listing|headline)/i],
  ["industry", /^(industry|category|type|sector)/i],
  ["city", /^city/i],
  ["state", /^(state|st)$/i],
  ["location", /^location/i],
  ["price", /(asking|price)/i],
  ["revenue", /(revenue|sales|gross)/i],
  ["sde", /(sde|cash ?flow|discretionary|owner.?s benefit)/i],
  ["ebitda", /ebitda/i],
  ["year", /(year|established|founded)/i],
  ["employees", /(employees|staff|headcount)/i],
  ["financing", /(seller financ|owner financ|financing)/i],
  ["description", /(description|summary|notes|details)/i],
  ["url", /(url|link)/i],
];

export function looksLikeCsv(text: string): boolean {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return false;
  const first = lines[0];
  if (first.includes("$")) return false;
  const cells = first.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
  if (cells.length < 3 || cells.some((c) => c.length > 40)) return false;
  const matchedCols = cells.filter((c) => COLS.some(([, re]) => re.test(c))).length;
  return matchedCols >= 2 && /(price|asking|revenue|sde|cash flow)/i.test(first);
}

/** Turn CSV rows into listing-style text the extractor already understands. */
export function csvToListings(text: string): string[] {
  const rows = parseCsv(text.trim());
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim());
  const idx: Record<string, number> = {};
  header.forEach((h, i) => {
    const hit = COLS.find(([k, re]) => idx[k] === undefined && re.test(h));
    if (hit) idx[hit[0]] = i;
  });
  const money = (v: string | undefined) => (v && v.trim() ? (/^\s*\$/.test(v) ? v.trim() : `$${v.trim()}`) : "");
  return rows.slice(1).map((r) => {
    const g = (k: string) => (idx[k] !== undefined ? (r[idx[k]] ?? "").trim() : "");
    const loc = g("location") || [g("city"), g("state")].filter(Boolean).join(", ");
    return [
      g("title") || g("industry") || "Imported listing",
      g("industry") ? `Industry: ${g("industry")}` : "",
      loc ? `Location: ${loc}` : "",
      g("price") ? `Asking Price: ${money(g("price"))}` : "",
      g("revenue") ? `Gross Revenue: ${money(g("revenue"))}` : "",
      g("sde") ? `Cash Flow (SDE): ${money(g("sde"))}` : "",
      g("ebitda") ? `EBITDA: ${money(g("ebitda"))}` : "",
      g("year") ? `Established: ${g("year")}` : "",
      g("employees") ? `Employees: ${g("employees")}` : "",
      g("financing") ? `Seller Financing: ${/^(y|yes|true|available|offered)/i.test(g("financing")) ? "Available" : "Not available"}` : "",
      g("url") ? `Link: ${g("url")}` : "",
      "",
      g("description"),
    ].filter(Boolean).join("\n");
  });
}

export function splitImport(text: string): string[] {
  return looksLikeCsv(text) ? csvToListings(text) : splitBulk(text);
}

export async function extractForImport(text: string): Promise<{ facts: DealFacts; extraction: "ai" | "rules"; note?: string }> {
  if (hasAiKey()) {
    try {
      return { facts: await aiExtractFacts(text, null), extraction: "ai" };
    } catch (e) {
      return { facts: heuristicExtract(text, null), extraction: "rules", note: aiErrorMessage(e) };
    }
  }
  return { facts: heuristicExtract(text, null), extraction: "rules" };
}
