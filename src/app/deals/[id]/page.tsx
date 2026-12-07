import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DealHeader } from "@/components/DealHeader";
import { DealReport } from "@/components/DealReport";
import { analyzeDeal } from "@/lib/engine/analyze";
import { getBuyBox, getDeal } from "@/lib/server/db";
import { hasAiKey } from "@/lib/server/env";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const deal = await getDeal(Number((await params).id));
  return { title: deal ? `${deal.facts.title} — Underwrite` : "Deal — Underwrite" };
}

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const [deal, bb] = await Promise.all([getDeal(Number((await params).id)), getBuyBox()]);
  if (!deal) notFound();
  const verdict = analyzeDeal(deal.facts, bb, deal.structure ?? undefined).verdict;
  return (
    <div className="space-y-5">
      <DealHeader deal={deal} verdict={verdict} tab="analysis" />
      <DealReport deal={deal} buyBox={bb} aiEnabled={hasAiKey()} />
    </div>
  );
}
