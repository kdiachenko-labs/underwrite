"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { fmtMoney, fmtX } from "@/lib/format";
import { sourceName } from "@/lib/scout/sources";
import type { ScoutHit } from "@/lib/scout/types";
import { cx, EmptyState, FitScore, VerdictBadge, ResearchBadge, SampleTag, estRange } from "../ui";

export function ScoreBadge({ score }: { score: number }) {
  const tone = score >= 75 ? "bg-emerald-600" : score >= 55 ? "bg-amber-500" : "bg-slate-400";
  return (
    <div className={cx("flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg text-white", tone)} title="Match score: buy-box fit, debt coverage, price vs industry, freshness, terms and exclusivity">
      <span className="num text-base font-bold leading-none">{score}</span>
      <span className="text-[8px] uppercase tracking-wide opacity-80">score</span>
    </div>
  );
}

export function MarketBadge({ market, estimated }: { market: "on" | "off"; estimated?: boolean }) {
  return market === "off" ? (
    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-800 ring-1 ring-violet-200" title={estimated ? "Not for sale yet; numbers are estimates" : undefined}>Off-market</span>
  ) : (
    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200">Listed</span>
  );
}

export function useSaveToPipeline(searchId?: number) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  async function save(key: string, goToPath = true) {
    setBusy(key);
    const r = await fetch("/api/scout/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, searchId }) });
    const data = await r.json();
    setBusy(null);
    if (!r.ok) return alert(data.error ?? "Couldn't save");
    if (goToPath) router.push(`/deals/${data.id}/path`);
    else router.refresh();
  }
  return { save, busy };
}

function HitCard({ h, searchId, dealId, onSave, onDismiss, busy }: { h: ScoutHit; searchId: number; dealId?: number; onSave: () => void; onDismiss: () => void; busy: boolean }) {
  const l = h.listing;
  const f = l.facts;
  const a = h.analysis;
  const plus = h.reasons.filter((r) => r.tone === "plus").slice(0, 3);
  const minus = h.reasons.filter((r) => r.tone === "minus").slice(0, 2);
  const detail = `/scout/${searchId}/l/${encodeURIComponent(l.key)}`;
  return (
    <div className="card flex flex-col p-4 transition hover:border-slate-300 hover:shadow-md">
      <div className="flex items-start gap-3">
        <ScoreBadge score={h.score} />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            {l.estimated ? <ResearchBadge /> : <VerdictBadge verdict={a.verdict} />}
            <MarketBadge market={l.market} estimated={l.estimated} />
            {l.publicRecord && <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200" title={l.publicRecord.dataset}>Real business · public record</span>}
            {h.isNew && <span className="rounded bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink-900">New</span>}
            {l.isSample && <SampleTag />}
            {l.imported && !l.isSample && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">Your import</span>}
          </div>
          <Link href={detail} className="line-clamp-2 font-semibold text-slate-900 hover:text-brand-700">{f.title}</Link>
          <div className="mt-0.5 text-xs text-slate-500">
            {f.industryLabel} · {f.city && f.state ? `${f.city}, ${f.state}` : f.state ?? "Online / remote"} · {sourceName(l.sourceId)}{l.market === "on" ? ` · ${l.daysAgo}d ago` : ""}
          </div>
        </div>
        <FitScore score={a.fit.score} size={40} />
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-100 pt-3 text-xs">
        {[
          [l.estimated ? "Est. value" : "Price", l.estimated ? estRange(a.structure.purchasePrice) : fmtMoney(a.structure.purchasePrice, { compact: true })],
          [l.estimated ? "Est. SDE" : "SDE", l.estimated ? estRange(f.sde) : fmtMoney(f.sde, { compact: true })],
          ["Multiple", fmtX(a.valuation.sdeMultiple)],
          ["DSCR", fmtX(a.financing.dscr)],
        ].map(([k, v]) => (
          <div key={k}><div className="text-[10px] uppercase tracking-wide text-slate-500">{k}</div><div className={cx("num font-semibold", k === "DSCR" && (a.financing.dscr ?? 0) < 1.25 ? "text-rose-700" : "text-slate-900")}>{v}</div></div>
        ))}
      </div>
      <p className={cx("mt-2 rounded px-2 py-1 text-[11px] font-medium", h.financeability.status === "financeable" ? "bg-emerald-50 text-emerald-800" : h.financeability.status === "tight" ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-800")}>{h.financeability.label}</p>
      <ul className="mt-2 space-y-1 text-xs">
        {plus.map((r) => (<li key={r.text} className="flex gap-1.5 text-slate-700"><span className="text-emerald-600">✓</span>{r.text}</li>))}
        {minus.map((r) => (<li key={r.text} className="flex gap-1.5 text-slate-700"><span className="text-amber-600">!</span>{r.text}</li>))}
      </ul>
      {h.alsoOn.length > 0 && (
        <p className="mt-2 text-[11px] text-slate-500">Also on {h.alsoOn.map((x) => `${sourceName(x.sourceId)}${x.askingPrice ? ` (${fmtMoney(x.askingPrice, { compact: true })})` : ""}`).join(", ")}, merged.</p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        <Link href={detail} className="btn-ghost px-3 py-1.5 text-xs">Details & outreach</Link>
        {dealId ? (
          <Link href={`/deals/${dealId}/path`} className="btn-ghost px-3 py-1.5 text-xs text-emerald-700">In pipeline → deal path</Link>
        ) : (
          <button className="btn-primary px-3 py-1.5 text-xs" onClick={onSave} disabled={busy}>{busy ? "Saving…" : "Add to pipeline"}</button>
        )}
        {!dealId && <button className="ml-auto text-xs text-slate-500 hover:text-rose-700" onClick={onDismiss}>Not interested</button>}
      </div>
    </div>
  );
}

export function ScoutResults({ searchId, hits, inPipeline }: { searchId: number; hits: ScoutHit[]; inPipeline: Record<string, number> }) {
  const router = useRouter();
  const [market, setMarket] = useState<"all" | "on" | "off">("all");
  const [sort, setSort] = useState<"score" | "new" | "dscr" | "price">("score");
  const [onlyNew, setOnlyNew] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const { save, busy } = useSaveToPipeline(searchId);
  const newCount = hits.filter((h) => h.isNew).length;

  const shown = useMemo(() => {
    const out = hits.filter(
      (h) =>
        !hidden.includes(h.listing.key) && (market === "all" || h.listing.market === market) && (!onlyNew || h.isNew),
    );
    return out.sort((a, b) => {
      if (sort === "new") return a.listing.daysAgo - b.listing.daysAgo;
      if (sort === "dscr") return (b.analysis.financing.dscr ?? -1) - (a.analysis.financing.dscr ?? -1);
      if (sort === "price") return (a.analysis.structure.purchasePrice || 0) - (b.analysis.structure.purchasePrice || 0);
      return b.score - a.score;
    });
  }, [hits, hidden, market, sort, onlyNew]);

  async function dismiss(key: string) {
    setHidden((h) => [...h, key]);
    await fetch("/api/scout/dismiss", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, dismissed: true }) });
    router.refresh();
  }

  async function markSeen() {
    await fetch(`/api/scout/searches/${searchId}/seen`, { method: "POST" });
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "on", "off"] as const).map((m) => (
          <button key={m} onClick={() => setMarket(m)} className={cx("rounded-full border px-3 py-1 text-xs font-medium transition", market === m ? "border-ink-900 bg-ink-900 text-white" : "border-slate-300 bg-white text-slate-600 hover:border-slate-400")}>
            {m === "all" ? `All · ${hits.length}` : m === "on" ? `Listed · ${hits.filter((h) => h.listing.market === "on").length}` : `Off-market · ${hits.filter((h) => h.listing.market === "off").length}`}
          </button>
        ))}
        {newCount > 0 && (
          <>
            <label className="ml-2 flex items-center gap-1.5 text-xs text-slate-600"><input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} /> Only new ({newCount})</label>
            <button className="text-xs text-brand-700 hover:underline" onClick={markSeen}>Mark all seen</button>
          </>
        )}
        <select className="input ml-auto w-auto py-1.5" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort results">
          <option value="score">Best match</option>
          <option value="new">Newest</option>
          <option value="dscr">Highest debt coverage</option>
          <option value="price">Lowest price</option>
        </select>
      </div>
      {shown.length === 0 ? (
        <div className="mt-5"><EmptyState title="Nothing fits everything yet">Add listings above, or look at the close ones: each missed by a single thing you can change.</EmptyState></div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((h) => (
            <HitCard key={h.listing.key} h={h} searchId={searchId} dealId={inPipeline[h.listing.key]} busy={busy === h.listing.key} onSave={() => save(h.listing.key)} onDismiss={() => dismiss(h.listing.key)} />
          ))}
        </div>
      )}
    </div>
  );
}
