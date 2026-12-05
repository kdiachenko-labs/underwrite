"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACCESS_LABEL, SOURCE_CATEGORIES, SOURCES } from "@/lib/scout/sources";
import { cx } from "../ui";

export function SourcesManager({ enabled, counts }: { enabled: string[]; counts: Record<string, number> }) {
  const router = useRouter();
  const [on, setOn] = useState<string[]>(enabled);
  const [err, setErr] = useState<string | null>(null);
  async function toggle(id: string) {
    const next = !on.includes(id);
    setOn((o) => (next ? [...o, id] : o.filter((x) => x !== id)));
    const r = await fetch("/api/scout/sources", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourceId: id, enabled: next }) });
    if (!r.ok) {
      setErr((await r.json()).error ?? "Couldn't save");
      setOn((o) => (next ? o.filter((x) => x !== id) : [...o, id]));
    } else router.refresh();
  }
  return (
    <div className="space-y-6">
      {err && <p className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-800">{err}</p>}
      {SOURCE_CATEGORIES.map((cat) => (
        <section key={cat.key}>
          <h2 className="section-title">{cat.label}</h2>
          <p className="mb-2 text-xs text-slate-500">{cat.blurb}</p>
          <div className="grid gap-3 md:grid-cols-2">
            {SOURCES.filter((s) => s.category === cat.key).map((s) => {
              const isOn = on.includes(s.id);
              return (
                <div key={s.id} className={cx("card p-4", !isOn && "opacity-75")}>
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{s.name}</span>
                        <span className={cx("rounded px-1.5 py-0.5 text-[10px] font-medium", s.market === "off" ? "bg-violet-50 text-violet-800" : "bg-sky-50 text-sky-800")}>{s.market === "off" ? "Off-market" : "Listed"}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">{ACCESS_LABEL[s.access]}</span>
                        <span className="text-[10px] text-slate-500">{s.cost}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{s.coverage}</p>
                    </div>
                    <button
                      role="switch"
                      aria-checked={isOn}
                      aria-label={`${s.name} ${isOn ? "on" : "off"}`}
                      onClick={() => toggle(s.id)}
                      className={cx("relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed", isOn ? "bg-brand-600" : "bg-slate-300")}
                    >
                      <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition", isOn ? "left-5" : "left-0.5")} />
                    </button>
                  </div>
                  <details className="mt-2 text-xs text-slate-600">
                    <summary className="cursor-pointer text-slate-500">How it connects · {counts[s.id] ?? 0} listings so far</summary>
                    <p className="mt-1"><strong>How:</strong> {s.howItWorks}</p>
                    <p className="mt-1"><strong>Rules:</strong> {s.compliance}</p>
                  </details>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
