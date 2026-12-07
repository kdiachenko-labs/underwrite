import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { estRange } from "@/components/ui";
import { fmtMoney, fmtX } from "@/lib/format";
import { sourceName } from "@/lib/scout/sources";
import { getOwnerName } from "@/lib/server/db";
import { getSearch, runSavedSearch } from "@/lib/server/scoutDb";

/** Your weekly shortlist: the best matches on one printable page (or a PDF to share with a partner or lender). */
export default async function DigestPage({ params }: { params: Promise<{ id: string }> }) {
  const [s, owner] = await Promise.all([getSearch(Number((await params).id)), getOwnerName()]);
  if (!s) notFound();
  const run = await runSavedSearch(s);
  const hits = run.hits.slice(0, 8);
  const week = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link href={`/scout/${s.id}`} className="text-xs font-medium text-slate-500 hover:text-slate-800">← {s.name}</Link>
        <PrintButton />
      </div>
      <header className="border-b border-slate-200 pb-4">
        <div className="text-sm font-semibold uppercase tracking-wide text-brand-700">{s.name}</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Deal shortlist{owner ? ` for ${owner}` : ""}</h1>
        <p className="text-sm text-slate-600">Week of {week} · {hits.length} deal{hits.length === 1 ? "" : "s"} · from {run.funnel.scanned} listings and owner targets screened</p>
      </header>

      {hits.length === 0 ? (
        <p className="mt-8 text-slate-600">No matches this week.</p>
      ) : (
        <ol className="mt-6 space-y-6">
          {hits.map((h, i) => {
            const f = h.listing.facts;
            const a = h.analysis;
            const plus = h.reasons.filter((r) => r.tone === "plus").slice(0, 3);
            const minus = h.reasons.filter((r) => r.tone === "minus").slice(0, 3);
            return (
              <li key={h.listing.key} className="break-inside-avoid rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">{i + 1}. {h.listing.market === "off" ? "Off-market target (not for sale yet)" : `Listed via ${sourceName(h.listing.sourceId)}`}</div>
                    <div className="font-semibold text-slate-900">{f.title}</div>
                    <div className="text-sm text-slate-600">{f.industryLabel} · {f.city && f.state ? `${f.city}, ${f.state}` : f.state ?? "Online"}</div>
                  </div>
                  <div className="text-right text-xs text-slate-500">Match score<div className="num text-xl font-semibold text-slate-900">{h.score}</div></div>
                </div>
                <dl className="mt-3 grid grid-cols-4 gap-2 text-xs">
                  {[
                    [h.listing.estimated ? "Est. value" : "Price", h.listing.estimated ? estRange(a.structure.purchasePrice) : fmtMoney(a.structure.purchasePrice, { compact: true })],
                    [h.listing.estimated ? "Est. SDE" : "SDE", h.listing.estimated ? estRange(f.sde) : fmtMoney(f.sde, { compact: true })],
                    ["Debt coverage", fmtX(a.financing.dscr)],
                    ["Cash to close", fmtMoney(a.financing.buyerCash, { compact: true })],
                  ].map(([k, v]) => (
                    <div key={k}><dt className="text-slate-500">{k}</dt><dd className="num font-semibold text-slate-900">{v}</dd></div>
                  ))}
                </dl>
                <p className="mt-2 text-xs font-medium text-slate-700">{h.financeability.label}</p>
                <div className="mt-2 grid gap-3 text-xs sm:grid-cols-2">
                  <ul className="space-y-0.5">{plus.map((r) => <li key={r.text} className="text-slate-700">✓ {r.text}</li>)}</ul>
                  <ul className="space-y-0.5">{minus.map((r) => <li key={r.text} className="text-slate-700">! {r.text}</li>)}</ul>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <footer className="mt-8 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
        Prepared with Underwrite. Figures come from listings and estimates and are not verified; SBA math uses SOP 50 10 8.1 rules (1.25x minimum debt coverage). Not financial, legal or lending advice. Confirm with tax returns, your lender and your attorney.
      </footer>
    </div>
  );
}
