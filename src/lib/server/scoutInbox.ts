import "server-only";
import { benchmarkFor } from "../config/benchmarks";
import {
  looksLikeEmail, looksLikeOwnerList, ownerRowFacts, parseOwnerList, SAMPLE_INBOX, SAMPLE_OWNER_LIST, SAMPLE_OWNER_LIST_ID, sourceForKind, splitEmail,
  type EmailKind,
} from "../scout/inbox";
import { heuristicExtract } from "./heuristic";
import { splitBulk } from "./ingest";
import { createImport, deleteSampleImports } from "./scoutDb";
import { extractForImport, MAX_IMPORT, splitImport } from "./scoutImport";

// Turns forwarded emails and owner lists into tenant-private Scout imports.
// The same code runs on the fictional sample inbox and on anything a user pastes.

export interface ImportedRow {
  id: number;
  title: string;
  price: number | null;
  sde: number | null;
  state: string | null;
  market: "on" | "off";
  extraction: string;
}

export interface EmailResult {
  emailId: string;
  subject: string;
  from: string;
  kind: EmailKind | "owner_list" | "listing";
  note?: string;
  imported: ImportedRow[];
}

type Job = { emailId: string; subject: string; from: string; kind: EmailResult["kind"]; work: { text: string; contact: string | null; sourceId: string; kind: EmailResult["kind"] }[] };

function plan(emailId: string, raw: string, fallbackSource: string): Job {
  if (looksLikeOwnerList(raw)) return { emailId, subject: "Owner list", from: "Imported file", kind: "owner_list", work: [{ text: raw, contact: null, sourceId: "owner_list", kind: "owner_list" }] };
  if (looksLikeEmail(raw)) {
    const s = splitEmail(raw);
    return {
      emailId, subject: s.email.subject || "(no subject)", from: s.email.fromName ?? s.email.fromAddress ?? "unknown sender", kind: s.kind,
      work: s.chunks.map((c) => ({ text: c.text, contact: c.contact, sourceId: sourceForKind(s.kind), kind: s.kind })),
    };
  }
  return { emailId, subject: raw.trim().split("\n")[0].slice(0, 80), from: "Pasted", kind: "listing", work: splitImport(raw).filter((p) => p.trim().length >= 20).map((t) => ({ text: t, contact: null, sourceId: fallbackSource, kind: "listing" as const })) };
}

async function run(jobs: Job[], sample: boolean): Promise<EmailResult[]> {
  const out: EmailResult[] = [];
  for (const j of jobs) {
    const res: EmailResult = { emailId: j.emailId, subject: j.subject, from: j.from, kind: j.kind, imported: [] };
    if (!j.work.length) res.note = "No business with an asking price, revenue or cash flow in this email, so nothing was imported.";
    for (const w of j.work) {
      if (w.kind === "owner_list") {
        for (const row of parseOwnerList(w.text)) {
          const { facts, signals } = ownerRowFacts(row);
          const id = await createImport(row.sourceId, `Owner list row: ${row.business}, ${row.city ?? ""} ${row.state ?? ""}. ${row.signal ?? ""}`.trim(), facts, "estimate", {
            market: "off", estimated: true, signals, contact: "Owner (contact by letter first)", emailKind: "owner_list", sample: sample ? j.emailId : undefined,
          });
          res.imported.push({ id, title: facts.title, price: facts.askingPrice, sde: facts.sde, state: facts.state, market: "off", extraction: "estimate" });
        }
        continue;
      }
      // Built-in fictional sample emails parse instantaneously with rules (no wasted AI credits or serverless timeout).
      const { facts: raw, extraction } = sample
        ? { facts: heuristicExtract(w.text, null), extraction: "rules" as const }
        : await extractForImport(w.text);
      let facts = raw;
      // Many newsletters quote EBITDA only. SDE is EBITDA plus one owner's pay, so using EBITDA as cash flow understates it: the safe side.
      if (facts.sde == null && facts.ebitda) {
        facts = { ...facts, sde: facts.ebitda, summary: `${facts.summary} Cash flow shown is the stated EBITDA (SDE would be higher by one owner's pay).` };
      }
      const referral = w.kind === "referral";
      // No asking price (referrals, off-market deal newsletters): value at the industry's median multiple, flagged as an estimate.
      const unpriced = facts.askingPrice == null && !!facts.sde;
      if (unpriced) {
        facts = { ...facts, askingPrice: Math.round((facts.sde! * benchmarkFor(facts.industry).sdeMultiple.median) / 10_000) * 10_000, summary: `${facts.summary} No price yet: the value shown is an estimate at the industry's median multiple.` };
      }
      const offMarket = referral || unpriced;
      const id = await createImport(w.sourceId, w.text.slice(0, 100_000), facts, extraction, {
        contact: w.contact, market: offMarket ? "off" : "on", estimated: offMarket,
        signals: referral ? [`Referral from ${w.contact ?? "a partner"}: owner is thinking about selling, not listed`] : unpriced ? ["No asking price published: value is an estimate"] : [],
        emailSubject: j.subject, emailKind: w.kind, sample: sample ? j.emailId : undefined,
      });
      res.imported.push({ id, title: facts.title, price: facts.askingPrice, sde: facts.sde, state: facts.state, market: offMarket ? "off" : "on", extraction });
    }
    out.push(res);
  }
  return out;
}

/** Import pasted text: forwarded emails (--- between them), an owner list, a CSV or plain listings. */
export async function importText(text: string, sourceId: string): Promise<{ results: EmailResult[] } | { error: string }> {
  const parts = looksLikeOwnerList(text) ? [text] : splitBulk(text);
  const jobs = parts.map((p, i) => plan(`paste-${i + 1}`, p, sourceId));
  const n = jobs.reduce((s, j) => s + (j.kind === "owner_list" ? parseOwnerList(j.work[0].text).length : j.work.length), 0);
  if (!n) return { error: "Couldn't find any listings in that text." };
  if (n > MAX_IMPORT) return { error: `Up to ${MAX_IMPORT} listings at a time (found ${n}).` };
  return { results: await run(jobs, false) };
}

/** Run the built-in FICTIONAL sample inbox and owner list. Re-running replaces the previous sample imports. */
export async function runSampleInbox(): Promise<{ removed: number; results: EmailResult[] }> {
  const removed = await deleteSampleImports();
  const jobs = [...SAMPLE_INBOX.map((e) => plan(e.id, e.raw, "broker_inbox")), plan(SAMPLE_OWNER_LIST_ID, SAMPLE_OWNER_LIST, "manual_import")];
  return { removed, results: await run(jobs, true) };
}
