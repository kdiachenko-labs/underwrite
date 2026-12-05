"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEAL_STATUSES, type DealStatus } from "@/lib/types";

/** Move the deal to another stage, or delete it. */
export function DealActions({ id, status: initial }: { id: number; status: DealStatus }) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const move = async (v: DealStatus) => {
    setStatus(v);
    await fetch(`/api/deals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: v }) });
    router.refresh();
  };
  return (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-slate-500">
        Stage
        <select className="input w-auto py-1.5 text-sm" value={status} onChange={(e) => move(e.target.value as DealStatus)}>
          {DEAL_STATUSES.map((s) => (<option key={s.key} value={s.key} title={s.hint}>{s.label}</option>))}
        </select>
      </label>
      <button
        className="btn-ghost px-3 py-1.5 text-rose-700"
        onClick={async () => {
          if (!window.confirm("Delete this deal, its checklist, drafts and notes? This can't be undone.")) return;
          await fetch(`/api/deals/${id}`, { method: "DELETE" });
          router.push("/deals");
          router.refresh();
        }}
      >
        Delete
      </button>
    </div>
  );
}
