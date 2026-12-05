import Link from "next/link";
import { sourceName } from "@/lib/scout/sources";
import type { DealRecord } from "@/lib/server/db";
import { daysSince, STALL_DAYS } from "@/lib/server/pipeline";
import { ACTIVE_STATUSES, type Verdict } from "@/lib/types";
import { DealActions } from "./DealActions";
import { SampleTag, VerdictBadge, cx } from "./ui";

export type DealTab = "analysis" | "path" | "memo" | "loi";

/** One header for every deal page: what it is, where it stands, and tabs for the work. */
export function DealHeader({ deal, verdict, tab }: { deal: DealRecord; verdict: Verdict; tab: DealTab }) {
  const f = deal.facts;
  const idle = daysSince(deal.updatedAt);
  const stalled = ACTIVE_STATUSES.includes(deal.status) && idle >= STALL_DAYS;
  const tabs: { key: DealTab; label: string; href: string }[] = [
    { key: "analysis", label: "Analysis", href: `/deals/${deal.id}` },
    { key: "path", label: "Path & drafts", href: `/deals/${deal.id}/path` },
    { key: "memo", label: "Memo", href: `/deals/${deal.id}/memo` },
    { key: "loi", label: "LOI", href: `/deals/${deal.id}/loi` },
  ];
  return (
    <div className="print:hidden">
      <Link href="/deals" className="text-xs font-medium text-slate-500 hover:text-slate-800">← Pipeline</Link>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{f.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
            <VerdictBadge verdict={verdict} />
            <span>{f.industryLabel}</span>
            <span>·</span>
            <span>{f.city && f.state ? `${f.city}, ${f.state}` : f.state ?? "Location not stated"}</span>
            {f.yearEstablished && (<><span>·</span><span>Est. {f.yearEstablished}</span></>)}
            {deal.sourceUrl && (<><span>·</span><a className="text-brand-700 hover:underline" href={deal.sourceUrl} target="_blank" rel="noreferrer">Source ↗</a></>)}
            {deal.scout && (<><span>·</span><span>{sourceName(deal.scout.sourceId)}{deal.scout.market === "off" ? " · off-market" : ""}</span></>)}
            {deal.isSample && <SampleTag />}
            {stalled && <span className="rounded bg-amber-100 px-1.5 text-xs font-medium text-amber-900">No change in {idle} days</span>}
          </div>
        </div>
        <DealActions key={deal.status} id={deal.id} status={deal.status} />
      </div>
      <nav className="mt-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", t.key === tab ? "border-brand-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800")}>
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
