import { NextResponse } from "next/server";
import { addSamplePipeline, deleteSampleDeals } from "@/lib/server/db";
import { deleteSampleImports, setFictionalListings } from "@/lib/server/scoutDb";
import { runSampleInbox } from "@/lib/server/scoutInbox";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Load fictional sample data: the sample inbox, the fictional listings, and a few pipeline deals. */
export async function POST() {
  try {
    await setFictionalListings(true);
    const [inbox, deals] = await Promise.all([runSampleInbox(), addSamplePipeline()]);
    return NextResponse.json({ imported: inbox.results.reduce((s, r) => s + r.imported.length, 0), deals });
  } catch (e) {
    console.error("[sample-data] POST failed:", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't load sample data." }, { status: 500 });
  }
}

/** Remove every piece of sample data; your own deals, imports and searches stay. */
export async function DELETE() {
  try {
    await setFictionalListings(false);
    const [imports, deals] = await Promise.all([deleteSampleImports(), deleteSampleDeals()]);
    return NextResponse.json({ imports, deals });
  } catch (e) {
    console.error("[sample-data] DELETE failed:", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't remove sample data." }, { status: 500 });
  }
}
