import { NextResponse } from "next/server";
import { setSourceEnabled } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

export async function PUT(req: Request) {
  const { sourceId, enabled } = (await req.json().catch(() => ({}))) as { sourceId?: string; enabled?: boolean };
  if (!sourceId || typeof enabled !== "boolean" || !(await setSourceEnabled(sourceId, enabled))) return NextResponse.json({ error: "Unknown source" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
