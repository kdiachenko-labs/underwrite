// Runs every virtual user's buy box through the real Deal Scout (fictional pool +
// the fictional sample inbox and owner list), so their feedback is about their own output.
// Usage: npx vitest run research/virtual-users/scout-run.test.ts
import fs from "fs";
import path from "path";
import { it } from "vitest";
import { analyzeDeal } from "@/lib/engine/analyze";
import { criteriaFromBuyBox } from "@/lib/scout/criteria";
import { runScout } from "@/lib/scout/engine";
import { parseOwnerList, ownerRowFacts, SAMPLE_INBOX, SAMPLE_OWNER_LIST, sourceForKind, splitEmail } from "@/lib/scout/inbox";
import { buildDealPath, financeability, nextBestAction } from "@/lib/scout/path";
import { scoutPool } from "@/lib/scout/pool";
import { SOURCES, sourceName } from "@/lib/scout/sources";
import type { ScoutListing } from "@/lib/scout/types";
import { heuristicExtract } from "@/lib/server/heuristic";
import type { BuyBox } from "@/lib/types";

const dir = path.join(process.cwd(), "research/virtual-users");

function inboxListings(): ScoutListing[] {
  const out: ScoutListing[] = [];
  SAMPLE_INBOX.forEach((e) => {
    const sp = splitEmail(e.raw);
    sp.chunks.forEach((c, i) => {
      const facts = heuristicExtract(c.text, null);
      if (facts.askingPrice == null && facts.sde == null && facts.revenue == null) return;
      out.push({ key: `in-${e.id}-${i}`, sourceId: sourceForKind(sp.kind), sourceRef: `INBOX-${e.id}-${i}`, market: sp.kind === "referral" ? "off" : "on", daysAgo: 1, facts, estimated: sp.kind === "referral", signals: [], contact: c.contact, listingText: c.text, imported: true });
    });
  });
  parseOwnerList(SAMPLE_OWNER_LIST).forEach((row, i) => {
    const { facts, signals } = ownerRowFacts(row);
    out.push({ key: `own-${i}`, sourceId: "license_boards", sourceRef: `OWN-${i}`, market: "off", daysAgo: 0, facts, estimated: true, signals, contact: "Owner (letter)", listingText: facts.summary, imported: true });
  });
  return out;
}

function scout(name: string, bb: BuyBox) {
  const listings = [...inboxListings(), ...scoutPool()];
  const run = runScout({ criteria: criteriaFromBuyBox(bb), buyBox: bb, listings, enabledSources: SOURCES.map((s) => s.id) });
  const top = run.hits.slice(0, 5).map((h) => ({
    title: h.listing.facts.title, where: `${h.listing.facts.city ?? ""}, ${h.listing.facts.state ?? "remote"}`, source: sourceName(h.listing.sourceId), market: h.listing.market,
    score: h.score, verdict: h.analysis.verdict, fit: h.analysis.fit.score, price: h.analysis.structure.purchasePrice, sde: h.listing.facts.sde, estimated: h.listing.estimated,
    dscr: h.analysis.financing.dscr && +h.analysis.financing.dscr.toFixed(2), cashToClose: Math.round(h.analysis.financing.buyerCash),
    financeability: financeability(h.analysis, h.listing.estimated).label, reasons: h.reasons.map((r) => `${r.tone === "plus" ? "+" : "-"} ${r.text}`), alsoOn: h.alsoOn.map((x) => sourceName(x.sourceId)),
  }));
  const best = run.hits[0];
  let firstDraft = null, lenderDraft = null, next = null;
  if (best) {
    const stages = buildDealPath({ analysis: best.analysis, buyBox: bb, buyerName: name, market: best.listing.market, contact: best.listing.contact, sourceLabel: sourceName(best.listing.sourceId), sourceRef: best.listing.sourceRef, status: "new" });
    const drafts = stages.flatMap((s) => s.drafts);
    firstDraft = drafts[0] ? `Subject: ${drafts[0].subject}\n\n${drafts[0].body}` : null;
    const l = drafts.find((d) => d.id === "lender_precheck");
    lenderDraft = l ? `Subject: ${l.subject}\n\n${l.body}` : null;
    next = nextBestAction(stages, best.analysis, best.listing.market);
  }
  return { funnel: { scanned: run.funnel.scanned, unique: run.funnel.afterDedup, duplicatesMerged: run.funnel.duplicatesMerged, matched: run.funnel.matched, onMarket: run.funnel.onMarket, offMarket: run.funnel.offMarket, topExclusions: run.funnel.excludedByReason.slice(0, 4) }, top, nextBestAction: next, firstDraft, lenderDraft };
}

it("runs virtual users through Deal Scout", () => {
  const personas = JSON.parse(fs.readFileSync(path.join(dir, "personas.json"), "utf8")) as { id: string; name: string; segment: string; buyBox: BuyBox }[];
  const extra = JSON.parse(fs.readFileSync(path.join(dir, "scout-personas.json"), "utf8")) as { id: string; name: string; segment: string; buyBox?: BuyBox; clients?: string[] }[];
  const out: Record<string, unknown>[] = personas.map((p) => ({ id: p.id, name: p.name, segment: p.segment, scout: scout(p.name.split(" ")[0], p.buyBox) }));
  for (const p of extra) {
    if (p.buyBox) out.push({ id: p.id, name: p.name, segment: p.segment, scout: scout(p.name.split(" ")[0], p.buyBox) });
    else out.push({ id: p.id, name: p.name, segment: p.segment, clientShortlists: (p.clients ?? []).map((cid) => ({ client: cid, matched: (out.find((o) => o.id === cid)?.scout as { funnel: { matched: number } })?.funnel.matched, top3: ((out.find((o) => o.id === cid)?.scout as { top: { title: string; score: number; verdict: string }[] })?.top ?? []).slice(0, 3) })) });
  }
  // sanity: analyzeDeal import used by the engine path
  void analyzeDeal;
  fs.writeFileSync(path.join(dir, "scout-outputs.json"), JSON.stringify({ generatedAt: "2026-11-29", note: "Fictional listings. Rules-only extraction. Built from main after merging the Deal Scout branch.", personas: out }, null, 2));
});
