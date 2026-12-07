import { NextResponse } from "next/server";
import { sanitizeCriteria } from "@/lib/scout/criteria";
import { runScout } from "@/lib/scout/engine";
import { getBuyBox } from "@/lib/server/db";
import { dismissedKeys, enabledSourceIds, searchableListings } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

/** Live count while the search form is edited. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { criteria?: unknown };
  const [buyBox, listings, enabledSources, dismissed] = await Promise.all([
    getBuyBox(),
    searchableListings(),
    enabledSourceIds(),
    dismissedKeys(),
  ]);
  const run = runScout({
    criteria: sanitizeCriteria(b.criteria), buyBox, listings,
    enabledSources, dismissed,
  });
  return NextResponse.json({
    funnel: run.funnel,
    top: run.hits.slice(0, 5).map((h) => ({ title: h.listing.facts.title, score: h.score, verdict: h.analysis.verdict, market: h.listing.market })),
  });
}
