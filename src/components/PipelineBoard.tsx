"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmtMoney, fmtX } from "@/lib/format";
import { DEAL_STATUSES, type DealStatus, type Verdict } from "@/lib/types";
import { SampleTag, VerdictBadge, cx } from "./ui";

export interface BoardCard {
  id: number;
  title: string;
  status: DealStatus;
  verdict: Verdict;
  price: number | null;
  sde: number | null;
  dscr: number | null;
  next: string | null;
  tasks: { done: number; total: number };
  idleDays: number;
  stalled: boolean;
  isSample: boolean;
}

const COLUMNS = DEAL_STATUSES.filter((s) => s.key !== "closed" && s.key !== "passed");

/** The pipeline as a board: one column per stage, each deal with its next step. */
export function PipelineBoard({ cards: initial }: { cards: BoardCard[] }) {
  const router = useRouter();
  const [cards, setCards] = useState(initial);
  const [showDone, setShowDone] = useState(false);

  const move = async (id: number, status: DealStatus) => {
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, status, idleDays: 0, stalled: false } : c)));
    await fetch(`/api/deals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    router.refresh();
  };

  const owned = cards.filter((c) => c.status === "closed");
  const passed = cards.filter((c) => c.status === "passed");

  return (
    <div className="space-y-6">
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
        <div className="grid min-w-[1100px] grid-cols-6 gap-3">
          {COLUMNS.map((col) => {
            const list = cards.filter((c) => c.status === col.key);
            return (
              <section key={col.key} className="flex flex-col rounded-xl bg-slate-100/70 p-2">
                <header className="px-1.5 pb-2 pt-1">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-800">{col.label}</h2>
                    <span className="num rounded bg-white px-1.5 text-xs font-semibold text-slate-600">{list.length}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{col.hint}</p>
                </header>
                <div className="space-y-2">
                  {list.map((c) => <Card key={c.id} c={c} onMove={move} />)}
                  {list.length === 0 && <div className="rounded-lg border border-dashed border-slate-300 px-2 py-4 text-center text-[11px] text-slate-400">Empty</div>}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <div>
        <button className="text-sm font-medium text-slate-600 hover:text-slate-900" onClick={() => setShowDone((v) => !v)}>
          {showDone ? "▾" : "▸"} Owned ({owned.length}) · Passed ({passed.length})
        </button>
        {showDone && (
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {[["Owned", owned], ["Passed", passed]].map(([label, list]) => (
              <div key={label as string}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{label as string}</h3>
                <div className="space-y-2">
                  {(list as BoardCard[]).map((c) => <Card key={c.id} c={c} onMove={move} />)}
                  {(list as BoardCard[]).length === 0 && <p className="text-xs text-slate-400">None yet.</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ c, onMove }: { c: BoardCard; onMove: (id: number, s: DealStatus) => void }) {
  return (
    <div className={cx("rounded-lg border bg-white p-2.5 shadow-sm", c.stalled ? "border-amber-300" : "border-slate-200")}>
      <Link href={`/deals/${c.id}/path`} className="block">
        <div className="text-sm font-medium leading-snug text-slate-900 hover:text-brand-700">{c.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <VerdictBadge verdict={c.verdict} />
          {c.isSample && <SampleTag />}
        </div>
        <div className="num mt-1.5 text-[11px] text-slate-500">
          {fmtMoney(c.price, { compact: true })} · SDE {fmtMoney(c.sde, { compact: true })} · DSCR {fmtX(c.dscr)}
        </div>
        {c.next && <div className="mt-1.5 text-xs text-slate-700"><span className="font-medium">Next:</span> {c.next}</div>}
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-100 pt-2">
        <span className={cx("shrink-0 whitespace-nowrap text-[11px]", c.stalled ? "font-medium text-amber-700" : "text-slate-400")}>
          {c.tasks.total > 0 ? `${c.tasks.done}/${c.tasks.total} · ` : ""}{c.idleDays === 0 ? "today" : `${c.idleDays}d`}
        </span>
        <select
          aria-label={`Move ${c.title}`}
          className="max-w-full rounded border border-slate-200 bg-white px-1 py-0.5 text-[11px] text-slate-600"
          value={c.status}
          onChange={(e) => onMove(c.id, e.target.value as DealStatus)}
        >
          {DEAL_STATUSES.map((s) => (<option key={s.key} value={s.key}>{s.label}</option>))}
        </select>
      </div>
    </div>
  );
}
