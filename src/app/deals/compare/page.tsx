import Link from "next/link";
import { FitScore, VerdictBadge } from "@/components/ui";
import { analyzeDeal } from "@/lib/engine/analyze";
import { fmtMoney, fmtPct, fmtX, fmtYears } from "@/lib/format";
import { getBuyBox, getDeal } from "@/lib/server/db";
import type { Analysis } from "@/lib/types";

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const ids = ((await searchParams).ids ?? "").split(",").map(Number).filter(Boolean).slice(0, 4);
  const [bb, rawDeals] = await Promise.all([getBuyBox(), Promise.all(ids.map((id) => getDeal(id)))]);
  const items = rawDeals
    .filter((d): d is NonNullable<typeof d> => !!d)
    .map((d) => ({ deal: d, a: analyzeDeal(d.facts, bb, d.structure ?? undefined) }));

  type RowDef = [label: string, render: (a: Analysis) => React.ReactNode, num?: (a: Analysis) => number | null, dir?: "high" | "low"];
  const rows: RowDef[] = [
    ["Verdict", (a) => <VerdictBadge verdict={a.verdict} />],
    ["Buy-box fit", (a) => <FitScore score={a.fit.score} size={40} />, (a) => a.fit.score, "high"],
    ["Location", (a) => (a.facts.city && a.facts.state ? `${a.facts.city}, ${a.facts.state}` : a.facts.state ?? "—")],
    ["Industry", (a) => a.facts.industryLabel],
    ["Asking price", (a) => fmtMoney(a.facts.askingPrice), (a) => a.facts.askingPrice, "low"],
    ["Revenue", (a) => fmtMoney(a.facts.revenue)],
    ["SDE", (a) => fmtMoney(a.facts.sde), (a) => a.facts.sde, "high"],
    ["SDE multiple", (a) => `${fmtX(a.valuation.sdeMultiple)} (typ. ${fmtX(a.valuation.benchmark.median)})`, (a) => a.valuation.sdeMultiple, "low"],
    ["SDE margin", (a) => fmtPct(a.valuation.sdeMargin)],
    ["Cash to close", (a) => fmtMoney(a.financing.buyerCash), (a) => a.financing.buyerCash, "low"],
    ["SBA loan", (a) => fmtMoney(a.financing.sbaLoan)],
    ["Annual debt service", (a) => fmtMoney(a.financing.annualDebtService)],
    ["DSCR", (a) => fmtX(a.financing.dscr), (a) => a.financing.dscr, "high"],
    ["Yours after debt /yr", (a) => fmtMoney(a.financing.annualCashAfterDebt), (a) => a.financing.annualCashAfterDebt, "high"],
    ["Cash-on-cash", (a) => (a.financing.cashOnCash != null ? fmtPct(a.financing.cashOnCash * 100) : "—"), (a) => a.financing.cashOnCash, "high"],
    ["Payback", (a) => fmtYears(a.financing.paybackYears), (a) => a.financing.paybackYears, "low"],
    ["Owner involvement", (a) => a.facts.ownerInvolvement.replace("_", " ")],
    ["Recurring revenue", (a) => (a.facts.recurringRevenue == null ? "?" : a.facts.recurringRevenue ? "Yes" : "No")],
    ["Revenue trend", (a) => a.facts.revenueTrend],
    ["Critical / high flags", (a) => `${a.flags.filter((f) => f.severity === "critical").length} / ${a.flags.filter((f) => f.severity === "high").length}`],
  ];

  const best = (fn: (a: Analysis) => number | null, dir: "high" | "low") => {
    const vals = items.map((i) => fn(i.a)).filter((v): v is number => v != null);
    if (vals.length < 2) return null;
    return dir === "high" ? Math.max(...vals) : Math.min(...vals);
  };

  return (
    <div>
      <Link href="/deals" className="text-xs font-medium text-slate-500 hover:text-slate-800">← Pipeline</Link>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Compare deals</h1>
      {items.length < 2 ? (
        <p className="mt-4 text-slate-600">Select at least two deals in the pipeline to compare.</p>
      ) : (
        <div className="card mt-5 overflow-x-auto">
          <table className="num w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-48 px-4 py-3" />
                {items.map(({ deal, a }) => (
                  <th key={deal.id} className="px-4 py-3 text-left align-top font-semibold">
                    <Link href={`/deals/${deal.id}`} className="line-clamp-2 hover:text-brand-700">{a.facts.title}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(([label, render, num, dir]) => {
                const b = num && dir ? best(num, dir) : null;
                return (
                  <tr key={label}>
                    <td className="px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-slate-500">{label}</td>
                    {items.map(({ deal, a }) => (
                      <td key={deal.id} className={`px-4 py-2.5 ${b != null && num && num(a) === b ? "font-semibold text-emerald-700" : "text-slate-800"}`}>
                        {render(a)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
