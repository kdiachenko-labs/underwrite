import { NextResponse } from "next/server";
import { ingestListing } from "@/lib/server/ingest";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Add one listing (link or text) to the pipeline. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { input?: string };
  const r = await ingestListing(body.input ?? "");
  if (!r.ok) return NextResponse.json({ error: r.error, needsText: r.needsText }, { status: r.needsText ? 422 : 400 });
  return NextResponse.json({ id: r.id });
}
