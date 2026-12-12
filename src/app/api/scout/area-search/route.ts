import { NextResponse } from "next/server";
import { searchAreaBusinesses, type AreaSearchQuery } from "@/lib/server/areaSearch";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Live search of official public state business registries for long-standing off-market retirement candidates. */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as AreaSearchQuery;
    const minYears = Math.max(5, Math.min(50, Number(b.minYears ?? 20) || 20));
    const maxYears = Math.max(minYears + 5, Math.min(80, Number(b.maxYears ?? 50) || 50));
    const res = await searchAreaBusinesses({
      state: typeof b.state === "string" ? b.state.slice(0, 4) : "NY",
      city: typeof b.city === "string" ? b.city.slice(0, 80) : undefined,
      industry: typeof b.industry === "string" ? b.industry.slice(0, 40) : undefined,
      keyword: typeof b.keyword === "string" ? b.keyword.slice(0, 80) : undefined,
      minYears,
      maxYears,
      limit: 40,
    });
    return NextResponse.json(res, { status: res.error && res.businesses.length === 0 ? 502 : 200 });
  } catch (e) {
    console.error("[api/scout/area-search]", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Area business search failed." }, { status: 500 });
  }
}
