import Link from "next/link";
import { notFound } from "next/navigation";
import { FindNav } from "@/components/scout/FindNav";
import { ImportBox } from "@/components/scout/ImportBox";
import { RealRecordsPanel } from "@/components/scout/RealRecordsPanel";
import { ScoutResults } from "@/components/scout/ScoutResults";
import { WhereToLookCard } from "@/components/scout/WhereToLookCard";
import { SampleDataButton } from "@/components/SampleDataButton";
import { SampleTag } from "@/components/ui";
import { benchmarkFor } from "@/lib/config/benchmarks";
import { affordability } from "@/lib/engine/financing";
import { fmtMoney } from "@/lib/format";
import { describeCriteria } from "@/lib/scout/criteria";
import { TONES } from "@/lib/scout/path";
import { TX_PERMITS } from "@/lib/scout/publicRecords";
import { sourceName } from "@/lib/scout/sources";
import { whereToLook } from "@/lib/scout/whereToLook";
import { getBuyBox, listDeals } from "@/lib/server/db";
import { enabledSourceIds, fictionalListingsOn, listImports, listSearches, runSavedSearch, getSearch } from "@/lib/server/scoutDb";

export default async function SearchResults({ params }: { params: Promise<{ id: string }> }) {
  const s = await getSearch(Number((await params).id));
  if (!s) notFound();
  const [bb, deals, sources, searches, imports, fictionalOn] = await Promise.all([
    getBuyBox(),
    listDeals(),
    enabledSourceIds(),
    listSearches(),
    listImports(),
    fictionalListingsOn(),
  ]);
  const run = await runSavedSearch(s, bb);
  const inPipeline = Object.fromEntries(deals.filter((d) => d.sampleId).map((d) => [d.sampleId!, d.id]));
  const f = run.funnel;
  const aff = affordability(bb);
  const searchStates = s.criteria.states.length ? s.criteria.states : bb.states;
  const searchIndustries = s.criteria.industries.length ? s.criteria.industries : bb.industries;
  const realCount = imports.filter((l) => l.publicRecord).length;
  const nothingYet = f.scanned === 0;
  const steps: [string, number, string][] = [
    ["Scanned", f.scanned, `${Object.keys(f.bySource).length} sources`],
    ["Unique businesses", f.afterDedup, `${f.duplicatesMerged} re-posts merged`],
    ["Passed filters", f.passedFilters, "industry, place, size, terms"],
    ["Underwrite well", f.matched, `${f.onMarket} listed · ${f.offMarket} off-market`],
  ];
  const max = Math.max(1, f.scanned);
  const notForYou = Math.max(0, run.excluded.length - run.nearMisses.length);
  const followsBuyBox = !s.query.trim();
  // Thin list: say whether it's the deals or the criteria, and where to look.
  const look = run.hits.length < 3
    ? whereToLook({
        industries: searchIndustries,
        states: searchStates,
        minPrice: s.criteria.minPrice ?? bb.minPrice,
        maxPrice: s.criteria.maxPrice ?? bb.maxPrice,
        minSde: s.criteria.minSde ?? bb.minSde,
        seen: [...run.hits.map((h) => h.listing), ...run.excluded.map((e) => e.listing)],
      })
    : null;
  const piles: [string, number, string, string, string][] = [
    ["Worth a look", run.hits.length, "fit you and the financing works", "#worth", "border-emerald-200"],
    ["Close", run.nearMisses.length, "missed by one thing", "#close", "border-amber-200"],
    ["Not for you", notForYou, "with the reason for each", "#not", ""],
  ];

  return (
    <div className="space-y-6">
      <FindNav active={followsBuyBox ? "matches" : "searches"} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {searches.length > 1 ? (
              <div className="flex flex-wrap gap-1">
                {searches.map((x) => (
                  <Link key={x.id} href={`/scout/${x.id}`} className={`rounded-full border px-3 py-1 text-xs font-medium ${x.id === s.id ? "border-ink-900 bg-ink-900 text-white" : "border-slate-300 bg-white text-slate-600 hover:border-slate-400"}`}>{x.name}</Link>
                ))}
              </div>
            ) : (
              <h2 className="text-lg font-semibold">{s.name}</h2>
            )}
          </div>
          {s.query && <p className="mt-1 text-sm text-slate-600">“{s.query}”</p>}
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="text-xs text-slate-500">Looking for:</span>
            {describeCriteria(s.criteria).map((c) => (<span key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{c}</span>))}
            <Link href={followsBuyBox ? "/buy-box" : `/scout/${s.id}/edit`} className="ml-1 text-xs font-medium text-brand-700 hover:underline">Change</Link>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/scout/${s.id}/digest`} className="btn-ghost">Weekly digest</Link>
        </div>
      </div>

      {nothingYet && (
        <div className="card space-y-5 p-5">
          <div>
            <h2 className="font-semibold text-slate-900">How this works (it&apos;s a deal screener, not a marketplace scraper)</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">
              Marketplaces like BizBuySell, BizQuest and LoopNet block automated scraping, so Underwrite doesn&apos;t search them directly. Instead, bring in the listings you already receive and Underwrite screens all of them at once against your buy box and SBA loan math.
            </p>
            <ol className="mt-3 grid gap-2.5 text-xs text-slate-600 sm:grid-cols-3">
              <li className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">1. Grab listings you browse</div>
                <p className="mt-0.5">Copy broker emails, saved-search alert emails (BizBuySell, BizQuest, LoopNet) or a CSV export.</p>
              </li>
              <li className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">2. Paste up to 50 below</div>
                <p className="mt-0.5">Underwrite extracts the numbers, runs SBA financing and checks each one against your buy box.</p>
              </li>
              <li className="rounded-lg bg-slate-50 p-3">
                <div className="font-semibold text-slate-900">3. Review 3 clear piles</div>
                <p className="mt-0.5">Matches sort into <strong>Worth a look</strong>, <strong>Close</strong> (missed by 1 check) and <strong>Not for you</strong>.</p>
              </li>
            </ol>
          </div>
          <div><ImportBox /></div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm text-slate-600">
            <div className="flex flex-wrap items-center gap-3">
              <SampleDataButton mode="load" />
              <span>Want to see how the piles look first? Load fictional sample listings (removable anytime).</span>
            </div>
            <Link href="/check" className="text-xs font-medium text-brand-700 hover:underline">Just checking one deal? Use Check a deal →</Link>
          </div>
        </div>
      )}

      {!nothingYet && (<>
      <div className="grid grid-cols-3 gap-3">
        {piles.map(([label, n, sub, href, tone]) => (
          <a key={label} href={href} className={`card block p-4 transition hover:shadow-md ${tone}`}>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
            <div className="num text-3xl font-semibold">{n}</div>
            <div className="mt-0.5 text-xs text-slate-500">{sub}</div>
          </a>
        ))}
      </div>

      {!nothingYet && (
        <details className="card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-slate-900">+ Add listings <span className="font-normal text-slate-500">: paste a listing, a broker email, an alert or a newsletter</span></summary>
          <div className="mt-3"><ImportBox /></div>
        </details>
      )}

      {run.hits.length === 0 && run.nearMisses.length > 0 && (
        <p className="rounded-lg bg-slate-50 px-4 py-2.5 text-sm text-slate-700">
          <strong>Nothing fits everything yet.</strong> {run.nearMisses.length} deal{run.nearMisses.length === 1 ? "" : "s"} missed by just one thing: they&apos;re right below.
        </p>
      )}

      {look && run.hits.length === 0 && <WhereToLookCard look={look} open />}

      {run.hits.length === 0 ? (<>
      {run.nearMisses.length > 0 && (
        <section id="close" className="card border-amber-200 bg-amber-50/40 p-5">
          <h2 className="section-title">Close: missed by one thing ({run.nearMisses.length})</h2>
          <p className="mt-0.5 text-xs text-slate-600">Each of these failed exactly one check. Loosening that one filter would bring them in.</p>
          {run.loosen.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {run.loosen.map((l) => (
                <span key={l.reason} className="rounded-full bg-white px-2.5 py-1 text-slate-700 ring-1 ring-amber-200">{l.reason}: <strong>+{l.count}</strong> if loosened</span>
              ))}
              <Link href={`/scout/${s.id}/edit`} className="rounded-full bg-ink-900 px-2.5 py-1 font-medium text-white">Adjust the search</Link>
            </div>
          )}
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {run.nearMisses.map((m) => (
              <li key={m.listing.key} className="rounded-lg bg-white p-3 text-sm ring-1 ring-slate-200">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                    {m.listing.facts.title}
                    {m.listing.isSample && <SampleTag />}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">fit {m.fit}</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{m.listing.facts.industryLabel} · {sourceName(m.listing.sourceId)}{m.listing.market === "off" ? " · off-market" : ""}</div>
                <div className="mt-1.5 text-xs"><span className="font-medium text-amber-800">{m.reason}:</span> <span className="text-slate-700">{m.detail}</span></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      </>) : null}

      <section id="worth">
        <h2 className="section-title mb-2">Worth a look ({run.hits.length})</h2>
        <ScoutResults searchId={s.id} hits={run.hits} inPipeline={inPipeline} />

      </section>

      {run.hits.length > 0 ? (<>
      {run.nearMisses.length > 0 && (
        <section id="close" className="card border-amber-200 bg-amber-50/40 p-5">
          <h2 className="section-title">Close: missed by one thing ({run.nearMisses.length})</h2>
          <p className="mt-0.5 text-xs text-slate-600">Each of these failed exactly one check. Loosening that one filter would bring them in.</p>
          {run.loosen.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {run.loosen.map((l) => (
                <span key={l.reason} className="rounded-full bg-white px-2.5 py-1 text-slate-700 ring-1 ring-amber-200">{l.reason}: <strong>+{l.count}</strong> if loosened</span>
              ))}
              <Link href={`/scout/${s.id}/edit`} className="rounded-full bg-ink-900 px-2.5 py-1 font-medium text-white">Adjust the search</Link>
            </div>
          )}
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {run.nearMisses.map((m) => (
              <li key={m.listing.key} className="rounded-lg bg-white p-3 text-sm ring-1 ring-slate-200">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                    {m.listing.facts.title}
                    {m.listing.isSample && <SampleTag />}
                  </span>
                  <span className="shrink-0 text-xs text-slate-500">fit {m.fit}</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{m.listing.facts.industryLabel} · {sourceName(m.listing.sourceId)}{m.listing.market === "off" ? " · off-market" : ""}</div>
                <div className="mt-1.5 text-xs"><span className="font-medium text-amber-800">{m.reason}:</span> <span className="text-slate-700">{m.detail}</span></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      </>) : null}

      {look && run.hits.length > 0 && <WhereToLookCard look={look} open={false} />}

      </>)}

      <details id="not" className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">Not for you ({notForYou}): why each was left out</summary>
        <div className="mt-3 grid gap-6 md:grid-cols-[260px_1fr]">
          <div className="space-y-1">
            {f.excludedByReason.map((r) => (<div key={r.reason} className="flex justify-between text-sm text-slate-700"><span>{r.reason}</span><span className="num text-slate-500">{r.count}</span></div>))}
            {f.dismissed > 0 && <div className="flex justify-between text-sm text-slate-700"><span>Marked not interested</span><span className="num text-slate-500">{f.dismissed}</span></div>}
          </div>
          <div className="max-h-96 space-y-1 overflow-auto text-xs">
            {run.excluded.slice(0, 80).map((e) => (
              <div key={e.listing.key} className="flex gap-2 border-b border-slate-100 py-1">
                <span className="line-clamp-1 flex-1 text-slate-700">{e.listing.facts.title} <span className="text-slate-400">· {sourceName(e.listing.sourceId)}</span></span>
                <span className="shrink-0 text-slate-500">{e.reasons.join(", ")}</span>
              </div>
            ))}
          </div>
        </div>
      </details>

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">Details: criteria, sources and numbers</summary>
        <div className="mt-4 space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-4 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="section-title">Your buy box</h2>
            <Link href="/buy-box" className="text-xs text-brand-700 hover:underline">Edit buy box</Link>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
            <dt>Experience</dt><dd className="text-slate-900">{bb.experience === "first_time" ? "First-time buyer" : "Experienced acquirer"}</dd>
            <dt>Cash for the deal</dt><dd className="text-slate-900">{fmtMoney(aff.usableCash, { compact: true })} <span className="text-slate-500">(keeps {fmtMoney(bb.personalReserve, { compact: true })} in reserve)</span></dd>
            <dt>Price range</dt><dd className="text-slate-900">{fmtMoney(bb.minPrice, { compact: true })}–{fmtMoney(bb.maxPrice, { compact: true })} <span className="text-slate-500">(can afford ~{fmtMoney(aff.maxPriceWithStandbyNote, { compact: true })})</span></dd>
            <dt>Min. cash flow</dt><dd className="text-slate-900">{fmtMoney(bb.minSde, { compact: true })} SDE</dd>
            <dt>Industries</dt><dd className="text-slate-900">{bb.industries.length ? bb.industries.map((k: string) => benchmarkFor(k).label.split(" (")[0]).join(", ") : "Open"}</dd>
            <dt>States</dt><dd className="text-slate-900">{bb.states.length ? bb.states.join(", ") : "Anywhere"}</dd>
          </dl>
        </div>
        <div className="card p-4 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="section-title">Search settings</h2>
            <Link href={`/scout/${s.id}/edit`} className="text-xs text-brand-700 hover:underline">Change</Link>
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
            <dt>Sources</dt><dd className="text-slate-900">{s.criteria.sourceIds.length ? `${s.criteria.sourceIds.length} chosen` : `All ${sources.length} switched on`} · <Link href="/scout/sources" className="text-brand-700 hover:underline">manage</Link></dd>
            <dt>Markets</dt><dd className="text-slate-900">{s.criteria.markets.map((m) => (m === "on" ? "Listed" : "Off-market")).join(" + ")}</dd>
            <dt>Cadence</dt><dd className="text-slate-900">{s.cadence === "manual" ? "Off (check manually)" : `${s.cadence[0].toUpperCase()}${s.cadence.slice(1)} digest`}</dd>
            <dt>Outreach tone</dt><dd className="text-slate-900">{TONES.find((t) => t.key === s.tone)?.label}</dd>
            <dt>Sending</dt><dd className="text-slate-900">Never automatic. Drafts need your approval; you send them yourself.</dd>
          </dl>
        </div>
      </div>

      <div className="card grid gap-4 p-4 sm:grid-cols-4">
        {steps.map(([label, n, sub]) => (
          <div key={label}>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
            <div className="num text-2xl font-semibold">{n}</div>
            <div className="mt-1 h-1.5 rounded bg-slate-100"><div className="h-1.5 rounded bg-brand-500" style={{ width: `${Math.max(2, (n / max) * 100)}%` }} /></div>
            <div className="mt-1 text-xs text-slate-500">{sub}</div>
          </div>
        ))}
      </div>

      {(
        <RealRecordsPanel
          searchId={s.id}
          texasAllowed={!searchStates.length || searchStates.includes("TX")}
          industries={searchIndustries.length ? searchIndustries.map((k) => benchmarkFor(k).label.split(" (")[0]).join(", ") : "Home, trade and business services"}
          defaultCities={s.criteria.cities.join(", ")}
          defaultMinYears={s.criteria.minYears ?? 15}
          realCount={realCount}
          fictionalOn={fictionalOn}
          datasetPage={TX_PERMITS.datasetPage}
        />
      )}

          <p className="text-xs text-slate-500"><Link href={`/scout/${s.id}/edit`} className="text-brand-700 hover:underline">Advanced search filters</Link> · <Link href="/scout/sources" className="text-brand-700 hover:underline">Sources</Link></p>
        </div>
      </details>
    </div>
  );
}
