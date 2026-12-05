"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmtMoney } from "@/lib/format";
import { cx } from "../ui";

export interface SampleEmailView {
  id: string;
  from: string;
  subject: string;
  kindLabel: string;
  listings: number;
  raw: string;
}

interface Result {
  emailId: string;
  subject: string;
  from: string;
  kind: string;
  note?: string;
  imported: { id: number; title: string; price: number | null; sde: number | null; state: string | null; market: "on" | "off"; extraction: string }[];
}

/** The fictional demo inbox: run Scout's email parsing and off-market import end to end. */
export function SampleInbox({ emails, ownerList, ownerRows, imported }: { emails: SampleEmailView[]; ownerList: string; ownerRows: number; imported: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/scout/inbox", { method: "POST" });
    const data = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(data.error ?? "Couldn't run the sample inbox");
    setResults(data.results);
    router.refresh();
  }
  async function clear() {
    setBusy(true);
    await fetch("/api/scout/inbox", { method: "DELETE" });
    setBusy(false);
    setResults(null);
    router.refresh();
  }

  const total = results?.reduce((s, r) => s + r.imported.length, 0) ?? 0;
  const byId = new Map(results?.map((r) => [r.emailId, r]) ?? []);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={busy} onClick={run}>{busy ? "Reading emails…" : imported ? "Read it again" : "Read this sample inbox"}</button>
        {imported > 0 && <button className="btn-ghost" disabled={busy} onClick={clear}>Remove sample imports</button>}
        <span className="text-xs text-slate-500">
          {results ? `${total} businesses imported from ${results.length} items. Your searches now include them.` : imported ? `${imported} sample businesses are in your searches.` : "Nothing imported yet."}
        </span>
      </div>
      {err && <p className="mt-2 text-sm text-rose-700">{err}</p>}
      <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {[...emails, { id: "owners", from: "Owner list (CSV export)", subject: "Fictional off-market owner list: licence boards, registries, associations", kindLabel: "Off-market owner list", listings: ownerRows, raw: ownerList }].map((e) => {
          const res = byId.get(e.id);
          return (
            <li key={e.id} className="px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cx("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", e.listings ? "bg-sky-50 text-sky-800" : "bg-slate-100 text-slate-500", e.id === "owners" || e.kindLabel.startsWith("Referral") ? "bg-violet-50 text-violet-800" : "")}>{e.kindLabel}</span>
                <button className="line-clamp-2 min-w-0 flex-1 basis-56 text-left text-sm text-slate-800 hover:text-brand-700" onClick={() => setOpen(open === e.id ? null : e.id)}>
                  <span className="font-medium">{e.subject}</span> <span className="text-slate-500">· {e.from}</span>
                </button>
                <span className="text-xs text-slate-500">{e.listings ? `${e.listings} business${e.listings === 1 ? "" : "es"}` : "ignored"}</span>
              </div>
              {res && (
                <ul className="mt-1.5 space-y-0.5 pl-1 text-xs text-slate-600">
                  {res.note && <li className="text-slate-500">{res.note}</li>}
                  {res.imported.map((i) => (
                    <li key={i.id}>
                      ✓ {i.title} · {i.state ?? "?"} · {i.market === "off" ? "est. value" : "asking"} {fmtMoney(i.price, { compact: true })} · SDE {fmtMoney(i.sde, { compact: true })}
                      <span className="text-slate-400"> · {i.extraction === "ai" ? "read by AI" : i.extraction === "estimate" ? "estimated" : "read by rules"}</span>
                    </li>
                  ))}
                </ul>
              )}
              {open === e.id && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-slate-700">{e.raw}</pre>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
