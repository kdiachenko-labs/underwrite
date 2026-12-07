"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BENCHMARKS, US_STATES } from "@/lib/config/benchmarks";
import { affordability } from "@/lib/engine/financing";
import { fmtMoney } from "@/lib/format";
import type { BuyBox } from "@/lib/types";
import { Explain } from "./Explain";
import { cx } from "./ui";

export function BuyBoxForm({ buyBox, ownerName }: { buyBox: BuyBox; ownerName: string }) {
  const router = useRouter();
  const [name, setName] = useState(ownerName);
  const [bb, setBb] = useState<BuyBox>(buyBox);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const aff = useMemo(() => affordability(bb), [bb]);
  const first = bb.experience === "first_time";
  const set = <K extends keyof BuyBox>(k: K, v: BuyBox[K]) => setBb((b) => ({ ...b, [k]: v }));

  const cycleIndustry = (key: string) => {
    setBb((b) => {
      if (b.industries.includes(key)) return { ...b, industries: b.industries.filter((x) => x !== key), excludedIndustries: [...b.excludedIndustries, key] };
      if (b.excludedIndustries.includes(key)) return { ...b, excludedIndustries: b.excludedIndustries.filter((x) => x !== key) };
      return { ...b, industries: [...b.industries, key] };
    });
  };
  const toggleState = (c: string) => set("states", bb.states.includes(c) ? bb.states.filter((x) => x !== c) : [...bb.states, c]);

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await fetch("/api/buy-box", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, buyBox: bb }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return setMsg(data.error || "Couldn't save");
    setMsg("Saved. Every deal and search is now scored against this buy box.");
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">My buy box</h1>
            <p className="mt-1 text-slate-600">What you&apos;re looking for and what you can afford. Every listing and deal is scored against it. <Link href="/start" className="font-medium text-brand-700 hover:underline">Quick setup (3 questions)</Link></p>
          </div>
        </div>

        <section className="card p-5">
          <div className="label">Your experience</div>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {([
              ["first_time", "First business", "I'm new to this. Explain the numbers, keep me safe, tell me what to ask."],
              ["experienced", "I've bought before", "I know SDE, DSCR and SBA. Give me fast, dense, lender-style triage."],
            ] as const).map(([k, t, d]) => (
              <button key={k} type="button" onClick={() => set("experience", k)} className={cx("rounded-xl border p-4 text-left transition", bb.experience === k ? "border-brand-600 bg-brand-50 ring-2 ring-brand-100" : "border-slate-200 hover:border-slate-300")}>
                <div className="font-semibold text-slate-900">{t}</div>
                <div className="mt-1 text-xs text-slate-600">{d}</div>
              </button>
            ))}
          </div>
          <div className="mt-4">
            <label className="label">Your name (signs the messages Underwrite drafts)</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex Rivera" maxLength={80} />
          </div>
        </section>

        <section className="card p-5">
          <h2 className="section-title">What kind of business</h2>
          <p className="mt-0.5 text-xs text-slate-500">Click to pick. Click again to rule it out, once more to clear. Nothing picked = open to anything.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {BENCHMARKS.filter((b) => b.key !== "other").map((b) => {
              const on = bb.industries.includes(b.key);
              const off = bb.excludedIndustries.includes(b.key);
              return (
                <button key={b.key} type="button" title={b.note} onClick={() => cycleIndustry(b.key)} className={cx("rounded-full border px-3 py-1 text-xs transition", on ? "border-brand-600 bg-brand-600 text-white" : off ? "border-rose-300 bg-rose-50 text-rose-700 line-through" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400")}>
                  {b.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Where</h2>
            <button type="button" className="text-xs font-medium text-brand-700 hover:underline" onClick={() => set("states", [])}>Anywhere in the US</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {US_STATES.map(([c, n]) => (
              <button key={c} type="button" title={n} onClick={() => toggleState(c)} className={cx("w-10 rounded-md border py-1 text-xs font-medium transition", bb.states.includes(c) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400")}>
                {c}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{bb.states.length ? `Targeting ${bb.states.join(", ")}` : "Open to anywhere in the US"} · online businesses, and ones that can be moved, always count.</p>
        </section>

        <section className="card p-5">
          <h2 className="section-title">Your money</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Money label="Cash you have" hint="Savings and investments you could use (a HELOC or 401(k) rollover counts)" value={bb.liquidCash} onChange={(v) => set("liquidCash", v)} />
            <Money label="Cushion you keep" hint="Money you won't put into the deal" value={bb.personalReserve} onChange={(v) => set("personalReserve", v)} />
            <Money label={bb.ownerRole === "owner_operator" ? "What you'll pay yourself" : "What you'll pay yourself or a manager"} hint="Yearly; comes out of the business's cash flow before loan payments" value={bb.ownerSalary} onChange={(v) => set("ownerSalary", v)} />
            <Money label={<>Cash flow you need (<Explain k="sde" show={first}>SDE</Explain>)</>} hint="The business's yearly earnings before your pay and loan payments" value={bb.minSde} onChange={(v) => set("minSde", v)} />
            <Money label="Lowest price" value={bb.minPrice} onChange={(v) => set("minPrice", v)} />
            <Money label="Highest price" value={bb.maxPrice} onChange={(v) => set("maxPrice", v)} />
          </div>
          <label className="mt-4 flex items-start gap-2 text-sm text-slate-700">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={bb.sbaEligible !== false} onChange={(e) => set("sbaEligible", e.target.checked)} />
            <span>All owners are U.S. citizens or nationals <span className="text-xs text-slate-500">— required for SBA 7(a) loans since March 1, 2026 (green-card holders are no longer eligible).</span></span>
          </label>
          {bb.maxPrice > aff.maxPriceWithStandbyNote && (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              <strong>Your highest price is more than your cash can buy</strong> (about {fmtMoney(aff.maxPriceWithStandbyNote, { compact: true })}, even if the seller carries part of the price). Deals above that won&apos;t work without more cash. <button type="button" className="underline" onClick={() => set("maxPrice", Math.round(aff.maxPriceWithStandbyNote / 50_000) * 50_000)}>Use {fmtMoney(aff.maxPriceWithStandbyNote, { compact: true })}</button>
            </p>
          )}
        </section>

        <section className="card p-5">
          <h2 className="section-title">How you want to own it</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {([
              ["owner_operator", "Run it myself", "Full-time operator"],
              ["semi_absentee", "Semi-absentee", "Manager runs day to day"],
              ["absentee", "Absentee", "Investment, not a job"],
            ] as const).map(([k, t, d]) => (
              <button key={k} type="button" onClick={() => set("ownerRole", k)} className={cx("rounded-lg border p-3 text-left", bb.ownerRole === k ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300")}>
                <div className="text-sm font-medium">{t}</div>
                <div className="text-xs text-slate-500">{d}</div>
              </button>
            ))}
          </div>
          <div className="mt-4">
            <div className="label">How careful should we be?</div>
            <div className="mt-1 flex gap-2">
              {([[1, "Careful", "lots of room for loan payments (DSCR 1.5x)"], [2, "Balanced", "some room (DSCR 1.35x)"], [3, "Bold", "the lender minimum (DSCR 1.25x)"]] as const).map(([k, t, d]) => (
                <button key={k} type="button" onClick={() => set("riskAppetite", k)} className={cx("flex-1 rounded-lg border p-2 text-left", bb.riskAppetite === k ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300")}>
                  <div className="text-sm font-medium">{t}</div>
                  <div className="text-xs text-slate-500">{d}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-4">
            <label className="label">Anything else we should know?</label>
            <textarea className="input min-h-[80px]" placeholder="e.g. I own an HVAC company in Dallas and want add-ons; I have a background in operations; I want recurring revenue…" value={bb.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </section>
        <details className="card p-5">
          <summary className="cursor-pointer section-title">Optional: about you, for messages to brokers</summary>
          <p className="mt-0.5 text-xs text-slate-500">Brokers answer credible buyers first. Drafts only say what you confirm here; anything left blank becomes a placeholder for you to fill in.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Lender you&apos;re talking to (optional)</span>
              <input className="input" value={bb.lenderName ?? ""} maxLength={80} placeholder="e.g. First Coast Bank" onChange={(e) => set("lenderName", e.target.value || undefined)} />
            </label>
            <label className="block">
              <span className="label">Businesses you&apos;ve bought before</span>
              <input className="input" type="number" min={0} max={100} value={bb.acquisitionsDone ?? 0} onChange={(e) => set("acquisitionsDone", Math.max(0, Number(e.target.value) || 0))} />
            </label>
            <label className="block">
              <span className="label">Equity comes from</span>
              <select className="input" value={bb.fundsSource ?? "personal"} onChange={(e) => set("fundsSource", e.target.value as BuyBox["fundsSource"])}>
                <option value="personal">My own funds</option>
                <option value="investors">Committed investors</option>
                <option value="mixed">Both</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="label">One line about your background</span>
              <input className="input" value={bb.background ?? ""} maxLength={200} placeholder="e.g. 12 years running operations for a regional logistics company" onChange={(e) => set("background", e.target.value || undefined)} />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!bb.proofOfFunds} onChange={(e) => set("proofOfFunds", e.target.checked)} /> I can share proof of funds</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!bb.buyingAsTeam} onChange={(e) => set("buyingAsTeam", e.target.checked)} /> Buying with partners or investors (drafts say &ldquo;we&rdquo;)</label>
          </div>
        </details>

      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card p-5">
          <div className="label">With {fmtMoney(aff.usableCash, { compact: true })} to put down you can buy</div>
          <div className="num text-3xl font-semibold">up to {fmtMoney(Math.round(aff.maxPrice / 50_000) * 50_000, { compact: true })}</div>
          <div className="mt-1 text-sm text-slate-600">or about {fmtMoney(Math.round(aff.maxPriceWithStandbyNote / 50_000) * 50_000, { compact: true })} if the seller carries a standby note</div>
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm">
            <div className="flex justify-between"><span className="text-slate-600">SDE needed at that price</span><span className="num font-semibold">≥ {fmtMoney(aff.sdeNeededForMaxPrice, { compact: true })}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Typical SDE at that price</span><span className="num font-semibold">{fmtMoney(aff.typicalSdeAtMaxPrice.low, { compact: true })}–{fmtMoney(aff.typicalSdeAtMaxPrice.high, { compact: true })}</span></div>
          </div>
          {first && (
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Based on a 10% <Explain k="equity">down payment</Explain> on price + working capital + closing costs, a 10-year SBA loan at prime + 3%, and the business covering your salary plus debt 1.25×.
            </p>
          )}
        </div>
        {msg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg}</div>}
        <button className="btn-brand w-full py-2.5" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save buy box"}</button>
      </aside>
    </div>
  );
}

function Money({ label, hint, value, onChange }: { label: React.ReactNode; hint?: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
        <input
          className="input num pl-6"
          inputMode="numeric"
          value={value.toLocaleString("en-US")}
          onChange={(e) => onChange(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
        />
      </div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}
