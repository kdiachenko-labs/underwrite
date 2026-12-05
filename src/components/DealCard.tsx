import Link from "next/link";
import { fmtMoney, fmtX } from "@/lib/format";
import type { Analysis } from "@/lib/types";
import { FitScore, VerdictBadge, cx } from "./ui";

export function DealCard({
  analysis,
  href,
  action,
  meta,
}: {
  analysis: Analysis;
  href?: string;
  action?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  const { facts, financing: f, verdict, fit, valuation, flags } = analysis;
  const topFlag = flags.find((x) => x.severity === "critical" || x.severity === "high");
  const title = (
    <span className="line-clamp-2 font-semibold text-slate-900 group-hover:text-brand-700">{facts.title}</span>
  );
  return (
    <div className="card group flex flex-col p-4 transition hover:border-slate-300 hover:shadow-md">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <VerdictBadge verdict={verdict} />
            <span className="text-xs text-slate-500">
              {facts.industryLabel} · {facts.city && facts.state ? `${facts.city}, ${facts.state}` : facts.state ?? "Online / remote"}
            </span>
          </div>
          {href ? <Link href={href}>{title}</Link> : title}
        </div>
        <FitScore score={fit.score} size={44} />
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-100 pt-3 text-xs">
        <Metric label="Price" value={fmtMoney(analysis.structure.purchasePrice, { compact: true })} />
        <Metric label="SDE" value={fmtMoney(facts.sde, { compact: true })} />
        <Metric
          label="Multiple"
          value={fmtX(valuation.sdeMultiple)}
          tone={valuation.position === "above" ? "bad" : valuation.position === "below" ? "warn" : undefined}
        />
        <Metric label="DSCR" value={fmtX(f.dscr)} tone={f.dscr == null ? undefined : f.dscr >= 1.25 ? "good" : f.dscr >= 1.0 ? "warn" : "bad"} />
      </div>
      <div className="mt-3 flex-1 text-xs text-slate-600">
        {topFlag ? (
          <span className="text-rose-700">⚑ {topFlag.title}</span>
        ) : (
          <span className="text-emerald-700">✓ {analysis.verdictReasons[0] ?? "No major flags"}</span>
        )}
        {fit.dealBreaker && !topFlag && <span className="text-rose-700"> · {fit.dealBreaker}</span>}
      </div>
      {(action || meta) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="text-xs text-slate-400">{meta}</div>
          {action}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" | "warn" }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-slate-400">{label}</div>
      <div className={cx("num font-semibold", tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-rose-700" : tone === "warn" ? "text-amber-700" : "text-slate-800")}>{value}</div>
    </div>
  );
}
