import { NextResponse } from "next/server";
import { getBuyBox, saveBuyBox, setOwnerName } from "@/lib/server/db";
import { ensureMainSearch } from "@/lib/server/scoutDb";
import { parseBuyBox } from "@/lib/server/validate";
import { buyBoxFromAnswers } from "@/lib/scout/quickStart";
import { BENCHMARK_BY_KEY, US_STATES } from "@/lib/config/benchmarks";

export const runtime = "nodejs";

/** Setup: three answers become the buy box and the main deal search. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { name?: string; boughtBefore?: boolean; industries?: unknown; states?: unknown; cashIn?: number };
  const industries = (Array.isArray(b.industries) ? b.industries : []).filter((k): k is string => typeof k === "string" && !!BENCHMARK_BY_KEY[k] && k !== "other");
  const states = (Array.isArray(b.states) ? b.states : []).filter((s): s is string => typeof s === "string" && US_STATES.some(([c]) => c === s));
  const cashIn = Number(b.cashIn);
  if (!Number.isFinite(cashIn) || cashIn < 10_000 || cashIn > 50_000_000) return NextResponse.json({ error: "Enter the cash you can put in, at least $10,000." }, { status: 400 });
  const parsed = parseBuyBox(buyBoxFromAnswers({ boughtBefore: !!b.boughtBefore, industries, states, cashIn }, await getBuyBox()));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  await saveBuyBox(parsed.value);
  if (typeof b.name === "string" && b.name.trim()) await setOwnerName(b.name);
  const searchId = await ensureMainSearch(parsed.value);
  return NextResponse.json({ ok: true, searchId });
}
