import { NextResponse } from "next/server";
import { getSearch, markSearchSeen, runSavedSearch } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

/** Mark the current results as seen (clears the "new" badges). */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  const s = await getSearch(id);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const run = await runSavedSearch(s);
  await markSearchSeen(id, [...new Set([...s.seenKeys, ...run.hits.map((h) => h.listing.key)])]);
  return NextResponse.json({ ok: true });
}
