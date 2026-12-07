import Link from "next/link";
import { redirect } from "next/navigation";
import { SampleDataButton } from "@/components/SampleDataButton";
import { Card, SampleTag, SectionHeader, VerdictBadge, cx } from "@/components/ui";
import { affordability } from "@/lib/engine/financing";
import { fmtMoney } from "@/lib/format";
import { sourceName } from "@/lib/scout/sources";
import { getBuyBox, getOwnerName, isSetUp } from "@/lib/server/db";
import { hasAiKey } from "@/lib/server/env";
import { pipelineItems, STALL_DAYS } from "@/lib/server/pipeline";
import { countRealImports, fictionalListingsOn, mainSearch, runSavedSearch } from "@/lib/server/scoutDb";
import { ACTIVE_STATUSES, DEAL_STATUSES } from "@/lib/types";

export default async function Today() {
  if (!(await isSetUp())) redirect("/start");
  const [bb, ownerName, items, search, realImports, fictionalOn] = await Promise.all([
    getBuyBox(),
    getOwnerName(),
    pipelineItems(),
    mainSearch(),
    countRealImports(),
    fictionalListingsOn(),
  ]);
  const aff = affordability(bb);
  const name = ownerName.split(" ")[0];
  const active = items.filter((i) => ACTIVE_STATUSES.includes(i.deal.status));
  const order = (s: string) => ACTIVE_STATUSES.indexOf(s as (typeof ACTIVE_STATUSES)[number]);
  const needsYou = [...active].sort((a, b) => Number(b.stalled) - Number(a.stalled) || order(b.deal.status) - order(a.deal.status) || b.analysis.fit.score - a.analysis.fit.score);
  const run = search ? await runSavedSearch(search, bb) : null;
  // Matches you haven't already put in the pipeline.
  const saved = new Set(items.map((i) => i.deal.sampleId).filter(Boolean));
  const hits = (run?.hits ?? []).filter((h) => !saved.has(h.listing.key));
  const fresh = search?.lastRunAt ? hits.filter((h) => h.isNew) : hits;
  const sampleOn = fictionalOn || items.some((i) => i.deal.isSample);
  const empty = items.length === 0 && realImports === 0 && !sampleOn;
  const offersOut = active.filter((i) => ["loi", "diligence", "closing"].includes(i.deal.status)).length;
  const stalled = active.filter((i) => i.stalled).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{name ? `Today, ${name}` : "Today"}</h1>
          <p className="mt-1 text-slate-600">What needs you across your deal search and pipeline.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/scout" className="btn-ghost">+ Add listings</Link>
          <Link href="/check" className="btn-brand">Check a deal</Link>
        </div>
      </div>

      {empty && <GettingStarted />}

      {!empty && (
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi label="New matches" value={fresh.length} sub={!search ? "set up a search" : fresh.length === hits.length ? "fit your buy box, not in your pipeline" : `of ${hits.length} that fit, not in your pipeline`} href={search ? `/scout/${search.id}` : "/scout"} />
          <Kpi label="Active deals" value={active.length} sub={`${items.length - active.length} owned or passed`} href="/deals" />
          <Kpi label="Offers out" value={offersOut} sub="LOI, diligence or closing" href="/deals" />
          <Kpi label="Stalled" value={stalled} sub={`no change in ${STALL_DAYS}+ days`} href="/deals" tone={stalled ? "warn" : undefined} />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section>
            <SectionHeader title="Next steps on your deals" sub="Most advanced first; stalled deals on top." right={<Link href="/deals" className="text-sm font-medium text-brand-700 hover:underline">Pipeline →</Link>} />
            {needsYou.length === 0 ? (
              <Card className="p-5 text-sm text-slate-600">
                No active deals yet. Save a match from <Link href="/scout" className="text-brand-700 underline">Find deals</Link> or add one from{" "}
                <Link href="/check" className="text-brand-700 underline">Check a deal</Link>. Each deal then gets its checklist and drafted messages for every stage, through to closing.
              </Card>
            ) : (
              <Card className="divide-y divide-slate-100">
                {needsYou.slice(0, 8).map(({ deal, analysis, action, stalled, idleDays, tasks }) => (
                  <Link key={deal.id} href={`/deals/${deal.id}/path`} className="flex flex-wrap items-start gap-x-4 gap-y-1 p-4 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-slate-900">{deal.facts.title}</span>
                        <VerdictBadge verdict={analysis.verdict} />
                        {deal.isSample && <SampleTag />}
                      </div>
                      {action && <div className="mt-1 text-sm text-slate-700"><span className="font-medium">Next:</span> {action.title}</div>}
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <div className="font-medium text-slate-700">{DEAL_STATUSES.find((s) => s.key === deal.status)?.label}</div>
                      {tasks.total > 0 && <div>{tasks.done}/{tasks.total} checklist items</div>}
                      <div className={cx(stalled && "font-medium text-amber-700")}>{idleDays === 0 ? "updated today" : `${idleDays}d since last change`}</div>
                    </div>
                  </Link>
                ))}
              </Card>
            )}
          </section>

          {!empty && (
            <section>
              <SectionHeader
                title="New matches"
                sub={search ? `From “${search.name}”${run ? `: ${run.funnel.matched} of ${run.funnel.scanned} listings fit` : ""}.` : undefined}
                right={search && <Link href={`/scout/${search.id}`} className="text-sm font-medium text-brand-700 hover:underline">All matches →</Link>}
              />
              {fresh.length === 0 ? (
                <Card className="p-5 text-sm text-slate-600">
                  Nothing new. Add the listings and broker emails that reached you this week in <Link href="/scout" className="text-brand-700 underline">Find deals</Link>; each one is checked against your buy box.
                </Card>
              ) : (
                <Card className="divide-y divide-slate-100">
                  {fresh.slice(0, 5).map((h) => (
                    <Link key={h.listing.key} href={`/scout/${search!.id}/l/${encodeURIComponent(h.listing.key)}`} className="flex items-center gap-3 p-4 hover:bg-slate-50">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium text-slate-900">{h.listing.facts.title}</span>
                          {h.listing.isSample && <SampleTag />}
                        </div>
                        <div className="text-xs text-slate-500">
                          {h.listing.market === "off" ? "Off-market" : "Listed"} · {sourceName(h.listing.sourceId)}
                          {h.listing.facts.askingPrice ? ` · asking ${fmtMoney(h.listing.facts.askingPrice, { compact: true })}` : ""}
                          {h.listing.facts.sde ? ` · SDE ${fmtMoney(h.listing.facts.sde, { compact: true })}` : ""}
                        </div>
                      </div>
                      <VerdictBadge verdict={h.analysis.verdict} />
                    </Link>
                  ))}
                </Card>
              )}
            </section>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <SectionHeader title="What you can afford" right={<Link href="/buy-box" className="text-xs font-medium text-brand-700 hover:underline">Edit buy box</Link>} />
            {/* Rounded to $50k, the same way the setup screen and the buy box show it. */}
            <div className="num text-3xl font-semibold text-slate-900">about {fmtMoney(Math.round(aff.maxPrice / 50_000) * 50_000, { compact: true })}</div>
            <p className="mt-1 text-sm text-slate-600">
              highest price with {fmtMoney(aff.usableCash, { compact: true })} cash down (keeping {fmtMoney(bb.personalReserve, { compact: true })} in reserve) and an SBA 7(a) loan.
            </p>
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <Row label={<span>If the seller carries a standby note<span className="block text-xs text-slate-500">A seller loan with no payments for the first 2 years can cover half the SBA down payment. Many sellers say no.</span></span>} value={`about ${fmtMoney(Math.round(aff.maxPriceWithStandbyNote / 50_000) * 50_000, { compact: true })}`} />
              <Row label="Cash flow (SDE) needed at that price" value={`≥ ${fmtMoney(aff.sdeNeededForMaxPrice, { compact: true })}`} />
              <Row label="Your target price range" value={`${fmtMoney(bb.minPrice, { compact: true })}–${fmtMoney(bb.maxPrice, { compact: true })}`} />
            </div>
          </Card>

          {items.length > 0 && (
            <Card className="p-5">
              <SectionHeader title="Pipeline" right={<Link href="/deals" className="text-xs font-medium text-brand-700 hover:underline">Open board</Link>} />
              <ul className="space-y-1.5 text-sm">
                {DEAL_STATUSES.map((s) => {
                  const n = items.filter((i) => i.deal.status === s.key).length;
                  return (
                    <li key={s.key} className={cx("flex items-center justify-between", n === 0 && "text-slate-400")}>
                      <span>{s.label}</span>
                      <span className="num font-semibold">{n}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {!hasAiKey() && (
            <p className="text-xs leading-relaxed text-slate-500">
              Running without an AI key: everything works, listings are read with rules.{" "}
              <Link href="/settings#ai" className="font-medium text-brand-700 underline">Add an API key in Settings</Link>{" "}
              to read messy emails, PDFs and screenshots better and get the analyst memo in prose.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function GettingStarted() {
  const steps = [
    { n: 1, title: "Add the listings that reach you", body: "Paste broker emails, marketplace alerts, a newsletter or a CSV of owners. Each one is read, de-duplicated and checked against your buy box.", href: "/scout", cta: "Find deals" },
    { n: 2, title: "Check a deal properly", body: "Paste one listing or drop a teaser PDF. You get the SBA loan math, a fair price, red flags and what to ask the broker.", href: "/check", cta: "Check a deal" },
    { n: 3, title: "Work it to closing", body: "Every deal in your pipeline gets the next step, a checklist for each stage and drafted messages. Nothing is ever sent for you.", href: "/deals", cta: "Pipeline" },
  ];
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold text-slate-900">Your buy box is set. Here&apos;s how to find your business.</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="rounded-lg border border-slate-200 p-4">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-ink-900">{s.n}</div>
            <div className="mt-2 font-medium text-slate-900">{s.title}</div>
            <p className="mt-1 text-sm text-slate-600">{s.body}</p>
            <Link href={s.href} className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">{s.cta} →</Link>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 text-sm text-slate-600">
        <SampleDataButton mode="load" />
        <span>Loads fictional broker emails, listings and four pipeline deals so you can look around. You can remove them in one click.</span>
      </div>
    </Card>
  );
}

function Kpi({ label, value, sub, href, tone }: { label: string; value: number; sub: string; href: string; tone?: "warn" }) {
  return (
    <Link href={href} className={cx("card block p-4 hover:border-slate-300", tone === "warn" && "border-amber-200 bg-amber-50/50")}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="num mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      <div className="text-xs text-slate-500">{sub}</div>
    </Link>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-600">{label}</span>
      <span className="num shrink-0 whitespace-nowrap font-semibold text-slate-900">{value}</span>
    </div>
  );
}

