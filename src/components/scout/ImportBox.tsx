"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmtMoney } from "@/lib/format";

const SAMPLE = `Subject: New listing — Commercial Pest Control, Austin TX

Hi, sharing a new confidential listing in Austin, TX. Asking $1.4M on $410k of SDE ($1.6M in revenue). Founded in 2008, 11 employees. 85% recurring quarterly contracts. Seller will consider a note for a qualified buyer.
---
Title,City,State,Asking Price,Revenue,Cash Flow,Established,Employees,Seller Financing
Pool Service Routes,Phoenix,AZ,780000,640000,265000,2012,6,Yes
Landscape Maintenance Co,Tucson,AZ,1150000,1900000,380000,2005,24,No`;

export function ImportBox() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [source, setSource] = useState<"broker_inbox" | "manual_import">("broker_inbox");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [rows, setRows] = useState<{ title: string; price: number | null; sde: number | null; state: string | null }[]>([]);

  async function submit() {
    setBusy(true);
    setMsg(null);
    // A mixed paste (emails, then a CSV) is sent as two imports.
    const chunks = text.includes("---") && /^title,/im.test(text) ? text.split(/\n\s*-{3,}\s*\n(?=title,)/i) : [text];
    const all: typeof rows = [];
    for (const chunk of chunks) {
      const r = await fetch("/api/scout/imports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: chunk, sourceId: source }) });
      const data = await r.json();
      if (!r.ok) {
        setBusy(false);
        return setMsg(data.error ?? "Import failed");
      }
      all.push(...data.imported);
    }
    setBusy(false);
    setRows(all);
    setMsg(`Imported ${all.length} listing${all.length === 1 ? "" : "s"} . Each one is now checked against your buy box and searches.`);
    setText("");
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5"><input type="radio" checked={source === "broker_inbox"} onChange={() => setSource("broker_inbox")} /> Broker emails / alerts</label>
        <label className="flex items-center gap-1.5"><input type="radio" checked={source === "manual_import"} onChange={() => setSource("manual_import")} /> Copied listings / CSV</label>
        <button className="ml-auto text-xs text-brand-700 hover:underline" onClick={() => setText(SAMPLE)}>Paste an example</button>
      </div>
      <textarea
        className="input mt-2 h-44 font-mono text-xs"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"Paste broker emails or listing text (separate listings with a line of ---),\nor a CSV with a header row: Title, City, State, Asking Price, Revenue, Cash Flow…"}
      />
      <div className="mt-2 flex items-center gap-3">
        <button className="btn-primary" disabled={busy || text.trim().length < 20} onClick={submit}>{busy ? "Reading…" : "Import"}</button>
        <span className="text-xs text-slate-500">Up to 50 at a time. Everything stays private to your account.</span>
      </div>
      {msg && <p className="mt-2 text-sm text-slate-700">{msg}</p>}
      {rows.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
          {rows.map((r, i) => (<li key={i}>• {r.title} · {r.state ?? "?"} · {fmtMoney(r.price, { compact: true })} · SDE {fmtMoney(r.sde, { compact: true })}</li>))}
        </ul>
      )}
    </div>
  );
}
