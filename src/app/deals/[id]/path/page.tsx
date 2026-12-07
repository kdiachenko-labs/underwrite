import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DealHeader } from "@/components/DealHeader";
import { DealNotes } from "@/components/DealNotes";
import { DealPathView, ToneSwitch } from "@/components/scout/DealPathView";
import { analyzeDeal } from "@/lib/engine/analyze";
import { asTone, draftContext, financeability, nextBestAction } from "@/lib/scout/path";
import { getBuyBox, getDeal, getOwnerName, listDealEvents } from "@/lib/server/db";
import { hasAiKey } from "@/lib/server/env";
import { dealPath } from "@/lib/server/pipeline";
import { listDrafts } from "@/lib/server/scoutDb";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const deal = await getDeal(Number((await params).id));
  return { title: deal ? `${deal.facts.title} · Path & drafts — Underwrite` : "Deal path — Underwrite" };
}

export default async function DealPathPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tone?: string }> }) {
  const sp = await searchParams;
  const dealId = Number((await params).id);
  const [deal, bb, ownerName, savedDrafts, events] = await Promise.all([
    getDeal(dealId),
    getBuyBox(),
    getOwnerName(),
    listDrafts(dealId),
    listDealEvents(dealId),
  ]);
  if (!deal) notFound();
  const a = analyzeDeal(deal.facts, bb, deal.structure ?? undefined);
  const sc = deal.scout;
  const tone = asTone(sp.tone ?? sc?.tone);
  const stages = await dealPath(deal, a, bb, tone, ownerName);
  const market = sc?.market ?? "on";
  const action = deal.status === "closed" ? null : nextBestAction(stages, a, market);
  const fin = financeability(a, !!sc?.estimated);
  const base = `/deals/${deal.id}/path`;
  return (
    <div className="space-y-5">
      <DealHeader deal={deal} verdict={a.verdict} tab="path" />
      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={`rounded px-2.5 py-1 text-sm font-medium ${fin.status === "financeable" ? "bg-emerald-50 text-emerald-900" : fin.status === "tight" ? "bg-amber-50 text-amber-900" : "bg-rose-50 text-rose-900"}`}>{fin.label}</p>
            <ToneSwitch tone={tone} hrefFor={{ warm: `${base}?tone=warm`, direct: `${base}?tone=direct`, formal: `${base}?tone=formal` }} />
          </div>
          {!ownerName && (
            <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
              Drafts are signed &ldquo;[Your name]&rdquo;. <Link href="/buy-box" className="font-medium text-brand-700 underline">Add your name</Link> to sign them automatically.
            </p>
          )}
          {deal.status === "closed" && (
            <div className="card border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
              <div className="text-lg font-semibold">You own it. Congratulations.</div>
              <p className="mt-1">The path below is complete. For the first 100 days: meet every employee and the top customers with the seller, keep prices and people steady, and track cash weekly against the numbers you underwrote.</p>
            </div>
          )}
          {deal.status === "passed" ? (
            <div className="card p-5 text-sm text-slate-700">You passed on this deal. Change its stage at the top to pick the path back up.</div>
          ) : (
            <DealPathView stages={stages} dealId={deal.id} saved={savedDrafts} doneTasks={deal.doneTasks} aiAvailable={hasAiKey()} tone={tone} context={draftContext(a, market)} nextAction={action} />
          )}
          <p className="text-xs text-slate-500">Every message is a draft. Underwrite never sends anything: edit it, approve it, then copy or download it and send it from your own email or by post.</p>
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <DealNotes dealId={deal.id} notes={deal.notes} events={events} />
        </aside>
      </div>
    </div>
  );
}
