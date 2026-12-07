import { NextResponse } from "next/server";
import { getBuyBox } from "@/lib/server/db";
import { importTexasRecords } from "@/lib/server/publicRecords";
import { getSearch } from "@/lib/server/scoutDb";
import { affordability } from "@/lib/engine/financing";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Import real off-market businesses from Texas public records for one saved search. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { searchId?: number; cities?: string[]; minYears?: number };
  const s = await getSearch(Number(body.searchId));
  if (!s) return NextResponse.json({ error: "Search not found" }, { status: 404 });
  const bb = await getBuyBox();
  const states = s.criteria.states.length ? s.criteria.states : bb.states;
  if (states.length && !states.includes("TX"))
    return NextResponse.json({ error: "Only Texas public records are connected so far, and this search doesn't include Texas." }, { status: 422 });
  const cities = (Array.isArray(body.cities) ? body.cities : s.criteria.cities).filter((c): c is string => typeof c === "string").slice(0, 10);
  const minYears = Math.max(0, Math.min(60, Math.round(Number(body.minYears ?? s.criteria.minYears ?? 15)) || 0));
  const industries = s.criteria.industries.length ? s.criteria.industries : bb.industries;
  const c = s.criteria;
  const target = {
    minPrice: c.minPrice ?? bb.minPrice,
    maxPrice: Math.min(c.maxPrice ?? bb.maxPrice, affordability(bb).maxPriceWithStandbyNote),
    minSde: c.minSde ?? bb.minSde,
  };
  const out = await importTexasRecords({ industries, cities, minYears, target });
  if ("error" in out) return NextResponse.json(out, { status: 502 });
  return NextResponse.json(out);
}
