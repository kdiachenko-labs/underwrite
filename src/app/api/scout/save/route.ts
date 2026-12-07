import { NextResponse } from "next/server";
import { createDeal, findDealBySample } from "@/lib/server/db";
import { findListing, getSearch, isSampleListing } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

/** Save a Find-deals result into the pipeline and start its deal path. */
export async function POST(req: Request) {
  const { key, searchId } = (await req.json().catch(() => ({}))) as { key?: string; searchId?: number };
  const [search, listing] = await Promise.all([
    searchId ? getSearch(Number(searchId)) : Promise.resolve(null),
    key ? findListing(key) : Promise.resolve(null),
  ]);
  if (!listing) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  const existing = await findDealBySample(listing.key);
  if (existing) return NextResponse.json({ id: existing.id, existed: true });
  const id = await createDeal({
    sourceType: "scout", sourceUrl: listing.publicRecord?.url ?? null, sampleId: listing.key, listingText: listing.listingText,
    facts: listing.facts, extraction: "sample", isSample: isSampleListing(listing),
    extractionNote: listing.estimated ? "Off-market target: price, revenue and SDE are estimates. Replace them with real figures when the owner shares financials." : null,
    scout: { listingKey: listing.key, sourceId: listing.sourceId, sourceRef: listing.sourceRef, market: listing.market, contact: listing.contact, signals: listing.signals, estimated: listing.estimated, tone: search?.tone },
  });
  return NextResponse.json({ id });
}
