"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { DealEvent } from "@/lib/server/db";

const KIND_LABEL: Record<DealEvent["kind"], string> = { created: "Added", status: "Stage", task: "Checklist", draft: "Draft", note: "Note" };

function when(sqliteUtc: string) {
  const d = new Date(sqliteUtc.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? sqliteUtc : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Running notes on the deal plus a log of everything that happened to it. */
export function DealNotes({ dealId, notes: initial, events }: { dealId: number; notes: string; events: DealEvent[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState(initial);
  const [entry, setEntry] = useState("");
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");

  const saveNotes = async () => {
    if (notes === initial) return;
    setSaved("saving");
    await fetch(`/api/deals/${dealId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notes }) });
    setSaved("saved");
  };
  const log = async () => {
    const text = entry.trim();
    if (!text) return;
    await fetch(`/api/deals/${dealId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ log: text }) });
    setEntry("");
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Notes</h2>
          <span className="text-[11px] text-slate-400">{saved === "saving" ? "Saving…" : saved === "saved" ? "Saved" : "Saved when you click away"}</span>
        </div>
        <textarea className="input mt-2 h-32 text-sm" placeholder="Broker answers, what the owner said, open questions, gut feeling…" value={notes} onChange={(e) => { setNotes(e.target.value); setSaved("idle"); }} onBlur={saveNotes} />
      </div>
      <div className="card p-4">
        <h2 className="section-title">Activity</h2>
        <div className="mt-2 flex gap-2">
          <input className="input py-1.5 text-sm" placeholder="Log a call, email or meeting…" value={entry} onChange={(e) => setEntry(e.target.value)} onKeyDown={(e) => e.key === "Enter" && log()} maxLength={500} />
          <button className="btn-ghost px-3 py-1.5 text-xs" onClick={log} disabled={!entry.trim()}>Log</button>
        </div>
        {events.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">Nothing yet. Stage changes, ticked checklist items and approved drafts show up here.</p>
        ) : (
          <ol className="mt-3 space-y-2 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className="w-12 shrink-0 text-xs text-slate-400">{when(e.createdAt)}</span>
                <span className="min-w-0">
                  <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{KIND_LABEL[e.kind]}</span>
                  <span className="text-slate-700">{e.text}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
