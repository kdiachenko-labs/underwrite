import Link from "next/link";
import { PipelineBoard } from "@/components/PipelineBoard";
import { PipelineTable } from "@/components/PipelineTable";
import { EmptyState, cx } from "@/components/ui";
import { pipelineItems, STALL_DAYS } from "@/lib/server/pipeline";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const view = (await searchParams).view === "table" ? "table" : "board";
  const items = await pipelineItems();
  const stalled = items.filter((i) => i.stalled).length;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Pipeline</h1>
          <p className="mt-1 text-slate-600">
            Every deal you&apos;re working, from first look to closing.
            {stalled > 0 && <span className="text-amber-700"> {stalled} {stalled === 1 ? "deal hasn't" : "deals haven't"} moved in {STALL_DAYS}+ days.</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
            <Link href="/deals" className={cx("rounded-md px-3 py-1", view === "board" ? "bg-ink-900 text-white" : "text-slate-600")}>Board</Link>
            <Link href="/deals?view=table" className={cx("rounded-md px-3 py-1", view === "table" ? "bg-ink-900 text-white" : "text-slate-600")}>Compare numbers</Link>
          </div>
          <Link href="/check" className="btn-brand">+ Add a deal</Link>
        </div>
      </div>
      <div className="mt-5">
        {items.length === 0 ? (
          <EmptyState title="No deals yet">
            Save a match from <Link className="text-brand-700 hover:underline" href="/scout">Find deals</Link>, or paste a listing into{" "}
            <Link className="text-brand-700 hover:underline" href="/check">Check a deal</Link> and add it to your pipeline.
          </EmptyState>
        ) : view === "board" ? (
          <PipelineBoard
            cards={items.map(({ deal, analysis: a, action, tasks, idleDays, stalled }) => ({
              id: deal.id, title: deal.facts.title, status: deal.status, verdict: a.verdict, price: a.structure.purchasePrice || deal.facts.askingPrice,
              sde: deal.facts.sde, dscr: a.financing.dscr, next: action?.title ?? null, tasks, idleDays, stalled, isSample: deal.isSample,
            }))}
          />
        ) : (
          <PipelineTable rows={items.map(({ deal, analysis }) => ({ id: deal.id, status: deal.status, source: deal.sourceType, updatedAt: deal.updatedAt, hasReview: !!deal.review, analysis }))} />
        )}
      </div>
    </div>
  );
}
