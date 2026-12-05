"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface Result {
  imported: { id: number; title: string; city: string | null; since: number; industry: string }[];
  alreadyHad: number;
  scanned: number;
  dataset: string;
  datasetPage: string;
}

/** Pull real off-market businesses from Texas public records into a search, and show or hide the fictional samples. */
export function RealRecordsPanel(props: {
  searchId: number;
  texasAllowed: boolean;
  industries: string;
  defaultCities: string;
  defaultMinYears: number;
  realCount: number;
  fictionalOn: boolean;
  datasetPage: string;
}) {
  const router = useRouter();
  const [cities, setCities] = useState(props.defaultCities);
  const [minYears, setMinYears] = useState(props.defaultMinYears);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [fictional, setFictional] = useState(props.fictionalOn);

  async function find() {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/scout/public-records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ searchId: props.searchId, cities: cities.split(",").map((c) => c.trim()).filter(Boolean), minYears }),
    });
    const data = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(data.error ?? "Couldn't load public records");
    setRes(data);
    router.refresh();
  }

  async function toggleFictional(on: boolean) {
    setFictional(on);
    const r = await fetch("/api/scout/fictional", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) });
    if (!r.ok) setFictional(!on);
    router.refresh();
  }

  return (
    <section className="card border-emerald-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title">Real businesses from public records</h2>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-600">
            Underwrite asks the State of Texas&apos;s open data for companies in your industries that have been selling for years. These are real, owner-run Texas corporations and LLCs. None of them is for sale: you&apos;d write to the owner. Records hold no revenue or headcount, so each one is shown at your target size: find out the real size before you write.
          </p>
        </div>
        <span className="shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200">{props.realCount} real businesses added</span>
      </div>

      {!props.texasAllowed ? (
        <p className="mt-3 text-sm text-amber-800">Only Texas is connected so far, and this search doesn&apos;t include Texas.</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-end gap-3 text-sm">
          <div className="text-xs text-slate-600">
            <div className="font-medium text-slate-700">Industries</div>
            <div className="mt-1 max-w-xs truncate text-slate-900" title={props.industries}>{props.industries}</div>
          </div>
          <label className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">Texas cities (optional, comma-separated)</span>
            <input className="input mt-1 block w-64" value={cities} onChange={(e) => setCities(e.target.value)} placeholder="e.g. Dallas, Fort Worth, Plano" />
          </label>
          <label className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">In business at least</span>
            <select className="input mt-1 block w-32" value={minYears} onChange={(e) => setMinYears(Number(e.target.value))}>
              {[5, 10, 15, 20, 25, 30].map((y) => (<option key={y} value={y}>{y} years</option>))}
            </select>
          </label>
          <button className="btn-primary" disabled={busy} onClick={find}>{busy ? "Asking Texas open data…" : "Find real Texas businesses"}</button>
        </div>
      )}

      {err && <p className="mt-3 text-sm text-rose-700">{err}</p>}
      {res && (
        <div className="mt-3 rounded-lg bg-emerald-50/60 p-3 text-sm text-slate-700">
          <p>
            <strong>{res.imported.length}</strong> real businesses added{res.alreadyHad ? ` (${res.alreadyHad} you already had)` : ""}, from {res.scanned} state records. They now appear in the shortlist below as off-market targets.
            {res.imported.length === 0 && " Try more cities, fewer years or more industries."}
          </p>
          {res.imported.length > 0 && (
            <ul className="mt-2 grid gap-x-6 gap-y-0.5 text-xs sm:grid-cols-2">
              {res.imported.slice(0, 10).map((b) => (<li key={b.id} className="truncate">• {b.title} <span className="text-slate-500">· since {b.since}</span></li>))}
              {res.imported.length > 10 && <li className="text-slate-500">…and {res.imported.length - 10} more</li>}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={fictional} onChange={(e) => toggleFictional(e.target.checked)} />
          <span>Include the fictional sample listings in your searches</span>
        </label>
        <a className="text-brand-700 hover:underline" href={props.datasetPage} target="_blank" rel="noreferrer">Source: Texas Comptroller open data ↗</a>
      </div>
    </section>
  );
}
