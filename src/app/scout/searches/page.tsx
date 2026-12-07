import Link from "next/link";
import { FindNav } from "@/components/scout/FindNav";
import { QuickSearch } from "@/components/scout/QuickSearch";
import { ScoreBadge } from "@/components/scout/ScoutResults";
import { EmptyState } from "@/components/ui";
import { describeCriteria } from "@/lib/scout/criteria";
import { listSearches, runSavedSearch } from "@/lib/server/scoutDb";

export default async function SearchesPage() {
  const searches = await listSearches();
  const runs = await Promise.all(searches.map(async (s) => ({ s, run: await runSavedSearch(s) })));
  return (
    <div className="space-y-6">
      <FindNav active="searches" />
      <section className="card p-4">
        <h2 className="section-title">Narrow it down</h2>
        <p className="mt-0.5 mb-3 text-xs text-slate-500">Your buy box is the main search. Add narrower ones, say one region or one industry, and each keeps its own list of matches.</p>
        <QuickSearch />
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title">Saved searches</h2>
          <Link href="/scout/new" className="btn-primary px-3 py-1.5">+ New search</Link>
        </div>
        {runs.length === 0 ? (
          <EmptyState title="No saved searches yet">Describe what you want above.</EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {runs.map(({ s, run }) => {
              const newCount = s.lastRunAt ? run.hits.filter((h) => h.isNew).length : 0;
              return (
                <Link key={s.id} href={`/scout/${s.id}`} className="card group block p-4 transition hover:border-slate-300 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 group-hover:text-brand-700">{s.name}{!s.query.trim() && <span className="ml-2 rounded bg-slate-100 px-1.5 text-[10px] font-medium uppercase text-slate-600">Follows buy box</span>}</div>
                      <div className="text-xs text-slate-500">{s.lastRunAt ? `Last looked ${s.lastRunAt.slice(0, 10)}` : "Not looked at yet"}</div>
                    </div>
                    <div className="text-right">
                      <div className="num text-2xl font-semibold">{run.funnel.matched}</div>
                      <div className="text-[11px] text-slate-500">matches{newCount ? <span className="ml-1 rounded bg-brand-500 px-1 font-bold text-ink-900">{newCount} new</span> : null}</div>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {describeCriteria(s.criteria).slice(0, 7).map((c) => (<span key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{c}</span>))}
                  </div>
                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                    {run.hits.slice(0, 3).map((h) => (
                      <div key={h.listing.key} className="flex items-center gap-2 text-sm">
                        <div className="scale-75"><ScoreBadge score={h.score} /></div>
                        <span className="line-clamp-1 flex-1 text-slate-700">{h.listing.facts.title}</span>
                        {h.listing.market === "off" && <span className="text-[11px] text-violet-700">off-market</span>}
                      </div>
                    ))}
                    {run.hits.length === 0 && <p className="text-xs text-slate-500">No matches right now.</p>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
