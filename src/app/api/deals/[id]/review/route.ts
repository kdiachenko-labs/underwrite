import { NextResponse } from "next/server";
import { analyzeDeal } from "@/lib/engine/analyze";
import { aiErrorMessage, aiReview } from "@/lib/server/ai";
import { getBuyBox, getDeal, updateDeal } from "@/lib/server/db";
import { hasAiKey } from "@/lib/server/env";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  const deal = await getDeal(id);
  if (!deal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!hasAiKey()) return NextResponse.json({ error: "No AI key configured — set ANTHROPIC_API_KEY in Vercel environment variables." }, { status: 503 });
  const bb = await getBuyBox();
  try {
    const analysis = analyzeDeal(deal.facts, bb, deal.structure ?? undefined);
    const review = await aiReview(analysis, bb, deal.listingText);
    await updateDeal(id, { review });
    return NextResponse.json({ review });
  } catch (e) {
    return NextResponse.json({ error: aiErrorMessage(e) }, { status: 502 });
  }
}
