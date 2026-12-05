"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = [
  "HVAC or plumbing in Texas under $3M with seller financing",
  "Recurring home services in Florida or Georgia, $500k–$1.2M",
  "B2B services in the Carolinas, $300k+ SDE, include off-market",
  "Off-market only: pest control or landscaping, 15+ years",
];

export function QuickSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const go = (text: string) => router.push(`/scout/new?q=${encodeURIComponent(text)}`);
  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) go(q.trim());
        }}
      >
        <input className="input py-2.5 text-base" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Describe the business you want to buy…" aria-label="Describe the business you want to buy" />
        <button className="btn-brand shrink-0 px-5" disabled={!q.trim()}>Build search</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {EXAMPLES.map((e) => (
          <button key={e} onClick={() => go(e)} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:border-slate-400">{e}</button>
        ))}
      </div>
    </div>
  );
}
