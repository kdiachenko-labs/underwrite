import { NextResponse } from "next/server";
import { saveBuyBox, setOwnerName } from "@/lib/server/db";
import { ensureMainSearch } from "@/lib/server/scoutDb";
import { parseBuyBox } from "@/lib/server/validate";

export const runtime = "nodejs";

/** Save the buy box (and your name). Searches built from the buy box follow it. */
export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { name?: string; buyBox?: unknown };
  const bb = parseBuyBox(body.buyBox);
  if (!bb.ok) return NextResponse.json({ error: bb.error }, { status: 400 });
  await saveBuyBox(bb.value);
  if (typeof body.name === "string") await setOwnerName(body.name);
  await ensureMainSearch(bb.value);
  return NextResponse.json({ ok: true });
}
