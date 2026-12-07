import Link from "next/link";
import { notFound } from "next/navigation";
import { DealPathView, ToneSwitch } from "@/components/scout/DealPathView";
import { MarketBadge, ScoreBadge } from "@/components/scout/ScoutResults";
import { SaveButton } from "@/components/scout/SaveButton";
import { Card, SectionHeader, Stat, VerdictBadge, ResearchBadge, estRange } from "@/components/ui";
import { fmtMoney, fmtPct, fmtX } from "@/lib/format";
import { asTone, buildDealPath, draftContext, financeability, nextBestAction } from "@/lib/scout/path";
import { SOURCE_BY_ID, sourceName } from "@/lib/scout/sources";
import { findDealBySample, getBuyBox, getOwnerName } from "@/lib/server/db";
import { hasAiKey } from "@/lib/server/env";
import { getSearch, runSavedSearch } from "@/lib/server/scoutDb";

export default async function ScoutListingPage({ params, searchParams }: { params: Promise<{ id: string; key: string }>; searchParams: Promise<{ tone?: string }> }) {
  const p = await params;
  const sp = await searchParams;
  const key = decodeURIComponent(p.key);
  const [s, bb, ownerName] = await Promise.all([getSearch(Number(p.id)), getBuyBox(), getOwnerName()]);
  if (!s) notFound();
  const run = await runSavedSearch(s, bb);
  const hit = run.hits.find((h) => h.listing.key === key);
  const excluded = run.excluded.find((e) => e.listing.key === key);
  if (!hit && !excluded) notFound();
  if (!hit) {
    return (
      <div className="mx-auto max-w-2xl">
        <Link href={`/scout/${s.id}`} className="text-xs font-medium text-slate-500 hover:text-slate-800">← {s.name}</Link>
        <h1 className="mt-1 text-2xl font-semibold">{excluded!.listing.facts.title}</h1>
        <p className="mt-2 text-slate-600">This business doesn&apos;t match the search: {excluded!.reasons.join(", ").toLowerCase()}.</p>
      </div>
    );
  }
  const l = hit.listing;
  const f = l.facts;
  const a = hit.analysis;
  const deal = await findDealBySample(l.key);
  const src = SOURCE_BY_ID[l.sourceId];
  const tone = asTone(sp.tone ?? s.tone);
  const stages = buildDealPath({ analysis: a, buyBox: bb, buyerName: ownerName || "[Your name]", market: l.market, contact: l.contact, sourceLabel: src?.name, sourceRef: l.sourceRef, status: "new", dealId: deal?.id, tone });
  const action = nextBestAction(stages, a, l.market);
  const fin = financeability(a, l.estimated);
  const base = `/scout/${s.id}/l/${encodeURIComponent(l.key)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href={`/scout/${s.id}`} className="text-xs font-medium text-slate-500 hover:text-slate-800">← {s.name}</Link>
          <div className="mt-2 flex items-start gap-3">
            <ScoreBadge score={hit.score} />
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{f.title}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                {l.estimated ? <ResearchBadge /> : <VerdictBadge verdict={a.verdict} />}
                <MarketBadge market={l.market} estimated={l.estimated} />
                <span>{f.industryLabel} · {f.city && f.state ? `${f.city}, ${f.state}` : f.state ?? "Online / remote"}</span>
                <span>· {sourceName(l.sourceId)} {l.sourceRef}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {deal ? (
            <Link href={`/deals/${deal.id}/path`} className="btn-brand">Open in pipeline</Link>
          ) : (
            <SaveButton listingKey={l.key} searchId={s.id} />
          )}
        </div>
      </div>

      {l.estimated && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm text-violet-900">
          This business is <strong>not for sale</strong>. It was found through {src?.name ?? "an off-market source"}. {l.publicRecord ? "Its size isn't in public records, so price, revenue and SDE show it at your target size." : "Price, revenue and SDE are estimates from headcount and industry margins."} Use them to decide whether to write to the owner, not to make an offer.
          {l.publicRecord && <> <strong>This is a real company.</strong> <a className="underline" href={l.publicRecord.url} target="_blank" rel="noreferrer">See the state record ↗</a></>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card className="p-5">
            <SectionHeader title="Why it ranked here" sub={`Score ${hit.score}/100 · buy-box fit ${a.fit.score} · confidence ${hit.confidence}`} />
            <p className={`mb-3 rounded px-2.5 py-1.5 text-sm font-medium ${fin.status === "financeable" ? "bg-emerald-50 text-emerald-900" : fin.status === "tight" ? "bg-amber-50 text-amber-900" : "bg-rose-50 text-rose-900"}`}>{fin.label}</p>
            <ul className="space-y-1.5 text-sm">
              {hit.reasons.map((r) => (<li key={r.text} className="flex gap-2 text-slate-700"><span className={r.tone === "plus" ? "text-emerald-600" : "text-amber-600"}>{r.tone === "plus" ? "✓" : "!"}</span>{r.text}</li>))}
            </ul>
            {hit.alsoOn.length > 0 && (
              <p className="mt-3 text-xs text-slate-500">Same business also posted on: {hit.alsoOn.map((x) => `${sourceName(x.sourceId)} ${x.sourceRef}${x.askingPrice ? ` at ${fmtMoney(x.askingPrice)}` : ""} (${x.daysAgo}d ago)`).join("; ")}.</p>
            )}
          </Card>
          <div>
            <SectionHeader title="Deal path" sub={deal ? "Tracked in the pipeline." : "Drafts are ready now. Approve one to copy or export it. Add the deal to the pipeline to track each step and keep approvals."} />
            <div className="mb-3"><ToneSwitch tone={tone} hrefFor={{ warm: `${base}?tone=warm`, direct: `${base}?tone=direct`, formal: `${base}?tone=formal` }} /></div>
            <DealPathView stages={stages} aiAvailable={hasAiKey()} tone={tone} context={draftContext(a, l.market)} nextAction={action} />
          </div>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <Card className="grid grid-cols-2 gap-4 p-5">
            <Stat label={l.estimated ? "Est. value" : "Asking price"} value={l.estimated ? estRange(a.structure.purchasePrice) : fmtMoney(a.structure.purchasePrice, { compact: true })} sub={`${fmtX(a.valuation.sdeMultiple)} SDE · typical ${a.valuation.benchmark.low}–${a.valuation.benchmark.high}x`} />
            <Stat label={l.estimated ? "Est. SDE" : "SDE"} value={l.estimated ? estRange(f.sde) : fmtMoney(f.sde, { compact: true })} sub={`margin ${fmtPct(a.valuation.sdeMargin)}`} />
            <Stat label="Debt coverage" value={fmtX(a.financing.dscr)} tone={(a.financing.dscr ?? 0) >= 1.25 ? "good" : "bad"} sub="SBA minimum 1.25x" />
            <Stat label="Cash to close" value={fmtMoney(a.financing.buyerCash, { compact: true })} sub={`SBA loan ${fmtMoney(a.financing.sbaLoan, { compact: true })}`} />
            <Stat label="Cash left / yr" value={fmtMoney(a.financing.annualCashAfterDebt, { compact: true })} tone={a.financing.annualCashAfterDebt >= 0 ? "good" : "bad"} sub="after salary & debt" />
            <Stat label="Fair price" value={a.valuation.fairPriceLow ? `${fmtMoney(a.valuation.fairPriceLow, { compact: true })}–${fmtMoney(a.valuation.fairPriceHigh, { compact: true })}` : "—"} sub="industry multiples" />
          </Card>
          <Card className="p-5 text-sm">
            <SectionHeader title={l.market === "off" ? "Signals" : "Listing"} />
            {l.signals.length > 0 && <ul className="mb-3 space-y-1">{l.signals.map((x) => (<li key={x} className="text-slate-700">• {x}</li>))}</ul>}
            <p className="text-slate-700">{f.summary}</p>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
              <dt>Established</dt><dd className="text-slate-900">{f.yearEstablished ?? "—"}</dd>
              <dt>Employees</dt><dd className="text-slate-900">{f.employees ?? "—"}</dd>
              <dt>Owner role</dt><dd className="text-slate-900">{f.ownerInvolvement.replace("_", "-")}</dd>
              <dt>Seller financing</dt><dd className="text-slate-900">{f.sellerFinancingOffered == null ? "—" : f.sellerFinancingOffered ? "Offered" : "No"}</dd>
              <dt>Contact</dt><dd className="text-slate-900">{l.contact ?? "—"}</dd>
            </dl>
            {src && <p className="mt-3 rounded bg-slate-50 px-2 py-1.5 text-[11px] text-slate-600"><strong>{src.name}:</strong> {src.compliance}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
