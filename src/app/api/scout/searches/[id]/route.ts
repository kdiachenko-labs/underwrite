import { NextResponse } from "next/server";
import { asTone } from "@/lib/scout/path";
import { sanitizeCriteria } from "@/lib/scout/criteria";
import { deleteSearch, getSearch, updateSearch } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  const s = await getSearch(id);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { name?: string; query?: string; criteria?: unknown; cadence?: string; tone?: string };
  const cadence = b.cadence === "weekly" || b.cadence === "manual" || b.cadence === "daily" ? b.cadence : s.cadence;
  await updateSearch(id, {
    name: (b.name ?? s.name).trim().slice(0, 80) || s.name, query: (b.query ?? s.query).slice(0, 300),
    criteria: b.criteria ? sanitizeCriteria(b.criteria) : s.criteria, cadence, tone: b.tone ? asTone(b.tone) : s.tone,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await deleteSearch(Number((await ctx.params).id));
  return NextResponse.json({ ok: true });
}
