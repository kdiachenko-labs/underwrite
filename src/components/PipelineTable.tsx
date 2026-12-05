"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { fmtMoney, fmtX } from "@/lib/format";
import { DEAL_STATUSES, type Analysis, type DealStatus } from "@/lib/types";
import { FitScore, VerdictBadge, cx } from "./ui";

type Row = { id: number; status: DealStatus; source: string; updatedAt: string; hasReview: boolean; analysis: Analysis };
type SortKey = "fit" | "price" | "sde" | "multiple" | "dscr" | "updated";

export function PipelineTable({ rows: initial }: { rows: Row[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [selected, setSelected] = useState<number[]>([]);
  const [sort, setSort] = useState<SortKey>("fit");
  const [statusFilter, setStatusFilter] = useState<DealStatus | "active" | "all">("active");

  const shown = useMemo(() => {
    const val = (r: Row): number => {
      const a = r.analysis;
      switch (sort) {
        case "price": return -(a.structure.purchasePrice || 0);
        case "sde": return a.facts.sde ?? -1;
        case "multiple": return -(a.valuation.sdeMultiple ?? 99);
        case "dscr": return a.financing.dscr ?? -1;
        case "updated": return new Date(r.updatedAt).getTime();
        default: return a.fit.score;
      }
    };
    return rows
      .filter((r) => statusFilter === "all" || (statusFilter === "active" ? r.status !== "passed" : r.status === statusFilter))
      .sort((a, b) => val(b) - val(a));
  }, [rows, sort, statusFilter]);

  const setStatus = async (id: number, status: DealStatus) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
    await fetch(`/api/deals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
  };

  const th = (k: SortKey, label: string, cls = "") => (
    <th className={cx("cursor-pointer select-none px-3 py-2 font-medium", cls, sort === k && "text-slate-900")} onClick={() => setSort(k)}>
      {label}{sort === k ? " ↓" : ""}
    </th>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <select className="input w-auto py-1.5" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
          <option value="active">Active (hide passed)</option>
          <option value="all">All statuses</option>
          {DEAL_STATUSES.map((s) => (<option key={s.key} value={s.key}>{s.label}</option>))}
        </select>
        <span className="text-xs text-slate-500">{shown.length} deals</span>
        <button
          className="btn-primary ml-auto py-1.5"
          disabled={selected.length < 2}
          onClick={() => router.push(`/deals/compare?ids=${selected.join(",")}`)}
        >
          Compare {selected.length > 0 ? `(${selected.length})` : ""}
        </button>
      </div>
      <div className="card overflow-x-auto">
        <table className="num w-full min-w-[880px] text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-8 px-3 py-2" />
              {th("fit", "Fit")}
              <th className="px-3 py-2 font-medium">Deal</th>
              <th className="px-3 py-2 font-medium">Verdict</th>
              {th("price", "Price", "text-right")}
              {th("sde", "SDE", "text-right")}
              {th("multiple", "Multiple", "text-right")}
              {th("dscr", "DSCR", "text-right")}
              <th className="px-3 py-2 text-right font-medium">Cash down</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => {
              const a = r.analysis;
              const checked = selected.includes(r.id);
              return (
                <tr key={r.id} className={cx("hover:bg-slate-50", r.status === "passed" && "opacity-60")}>
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-600"
                      checked={checked}
                      disabled={!checked && selected.length >= 4}
                      onChange={() => setSelected((s) => (checked ? s.filter((x) => x !== r.id) : [...s, r.id]))}
                    />
                  </td>
                  <td className="px-3 py-2"><FitScore score={a.fit.score} size={34} /></td>
                  <td className="max-w-[320px] px-3 py-2">
                    <Link href={`/deals/${r.id}`} className="line-clamp-1 font-medium text-slate-900 hover:text-brand-700">{a.facts.title}</Link>
                    <div className="text-xs text-slate-500">
                      {a.facts.industryLabel} · {a.facts.state ?? "—"}
                      {r.source === "sample" && " · sample"}
                      {r.source === "scout" && " · from Find deals"}
                      {r.hasReview && " · AI reviewed"}
                    </div>
                  </td>
                  <td className="px-3 py-2"><VerdictBadge verdict={a.verdict} /></td>
                  <td className="px-3 py-2 text-right">{fmtMoney(a.structure.purchasePrice, { compact: true })}</td>
                  <td className="px-3 py-2 text-right">{fmtMoney(a.facts.sde, { compact: true })}</td>
                  <td className={cx("px-3 py-2 text-right", a.valuation.position === "above" && "text-rose-700")}>{fmtX(a.valuation.sdeMultiple)}</td>
                  <td className={cx("px-3 py-2 text-right font-semibold", a.financing.dscr == null ? "" : a.financing.dscr >= 1.25 ? "text-emerald-700" : a.financing.dscr >= 1.0 ? "text-amber-700" : "text-rose-700")}>{fmtX(a.financing.dscr)}</td>
                  <td className="px-3 py-2 text-right">{fmtMoney(a.financing.buyerCash, { compact: true })}</td>
                  <td className="px-3 py-2">
                    <select className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs" value={r.status} onChange={(e) => setStatus(r.id, e.target.value as DealStatus)}>
                      {DEAL_STATUSES.map((s) => (<option key={s.key} value={s.key}>{s.label}</option>))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
