import { NextResponse } from "next/server";
import { sanitizeCriteria } from "@/lib/scout/criteria";
import { asTone } from "@/lib/scout/path";
import { createSearch } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { name?: string; query?: string; criteria?: unknown; cadence?: string; tone?: string };
  const name = (b.name ?? "").trim().slice(0, 80) || "Untitled search";
  const cadence = b.cadence === "daily" || b.cadence === "manual" ? b.cadence : "weekly";
  const id = await createSearch({ name, query: (b.query ?? "").slice(0, 300), criteria: sanitizeCriteria(b.criteria), cadence, tone: asTone(b.tone) });
  return NextResponse.json({ id });
}
