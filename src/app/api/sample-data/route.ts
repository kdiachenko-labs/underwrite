import { NextResponse } from "next/server";
import { addSamplePipeline, deleteSampleDeals } from "@/lib/server/db";
import { deleteSampleImports, setFictionalListings } from "@/lib/server/scoutDb";
import { runSampleInbox } from "@/lib/server/scoutInbox";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Load fictional sample data: the sample inbox, the fictional listings, and a few pipeline deals. */
export async function POST() {
  await setFictionalListings(true);
  const inbox = await runSampleInbox();
  const deals = await addSamplePipeline();
  return NextResponse.json({ imported: inbox.results.reduce((s, r) => s + r.imported.length, 0), deals });
}

/** Remove every piece of sample data; your own deals, imports and searches stay. */
export async function DELETE() {
  await setFictionalListings(false);
  const [imports, deals] = await Promise.all([deleteSampleImports(), deleteSampleDeals()]);
  return NextResponse.json({ imports, deals });
}
