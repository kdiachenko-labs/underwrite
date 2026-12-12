import { NextResponse } from "next/server";
import { getBuyBox, isSetUp } from "@/lib/server/db";
import { searchBrokers, type BrokerSearchQuery } from "@/lib/server/brokerSearch";

export const runtime = "nodejs";
export const maxDuration = 45;

/** Live search across independent US business broker websites (and/or a custom broker URL). */
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => ({}))) as BrokerSearchQuery;
    const setUp = await isSetUp();
    const bb = setUp ? await getBuyBox() : null;
    const res = await searchBrokers(
      {
        brokerIds: Array.isArray(b.brokerIds) ? b.brokerIds.filter((x): x is string => typeof x === "string") : undefined,
        customUrl: typeof b.customUrl === "string" ? b.customUrl.slice(0, 500) : undefined,
        keyword: typeof b.keyword === "string" ? b.keyword.slice(0, 120) : undefined,
        industry: typeof b.industry === "string" ? b.industry.slice(0, 40) : undefined,
        state: typeof b.state === "string" ? b.state.slice(0, 10) : undefined,
        maxPrice: typeof b.maxPrice === "number" && Number.isFinite(b.maxPrice) && b.maxPrice > 0 ? b.maxPrice : null,
        minCashFlow: typeof b.minCashFlow === "number" && Number.isFinite(b.minCashFlow) && b.minCashFlow > 0 ? b.minCashFlow : null,
        retirementOnly: Boolean(b.retirementOnly),
      },
      bb,
    );
    return NextResponse.json(res);
  } catch (e) {
    console.error("[api/scout/broker-search]", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Broker search failed." }, { status: 500 });
  }
}
