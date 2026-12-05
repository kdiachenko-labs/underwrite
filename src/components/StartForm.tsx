"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState } from "react";
import { BENCHMARKS, US_STATES } from "@/lib/config/benchmarks";
import { REGIONS } from "@/lib/config/regions";
import { assumptionsFor, buyBoxFromAnswers } from "@/lib/scout/quickStart";
import type { BuyBox } from "@/lib/types";
import { cx } from "./ui";

const chip = (on: boolean) =>
  cx("rounded-full border px-3 py-1.5 text-sm transition", on ? "border-ink-900 bg-ink-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400");

const short = (label: string) => label.split(" (")[0];

/** Three questions (plus "bought before?"), then straight to the buyer's deal list. */
export function StartForm({ base, name: initialName, firstRun }: { base: BuyBox; name: string; firstRun: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [boughtBefore, setBoughtBefore] = useState(base.experience === "experienced");
  const [industries, setIndustries] = useState<string[]>(base.industries);
  const [states, setStates] = useState<string[]>(base.states);
  const [showStates, setShowStates] = useState(false);
  const [cash, setCash] = useState(String(Math.max(0, base.liquidCash - base.personalReserve)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const cashIn = Number(cash.replace(/[^\d]/g, "")) || 0;
  const preview = useMemo(() => buyBoxFromAnswers({ boughtBefore, industries, states, cashIn: Math.max(cashIn, 10_000) }, base), [boughtBefore, industries, states, cashIn, base]);
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const regionOn = (r: (typeof REGIONS)[number]) => r.states.every((s) => states.includes(s));

  async function submit() {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/start", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, boughtBefore, industries, states, cashIn }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      setBusy(false);
      return setErr(data.error ?? "Couldn't save");
    }
    // A plain push: refreshing in the same tick would cancel the navigation.
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        {firstRun && <div className="text-sm font-medium text-brand-700">Welcome to Underwrite</div>}
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">What business are you looking for?</h1>
        <p className="mt-1 text-slate-600">
          {firstRun ? "Underwrite helps you find a small business to buy and take it from first look to closing. It runs on your computer: no account, and your data stays in a local file. " : ""}
          Three questions set your buy box. Every deal you add is then sorted into <strong>worth a look</strong>, <strong>close</strong> and <strong>not for you</strong>. You can change any of it later.
        </p>
      </div>

      <section className="card p-5">
        <label className="block">
          <span className="text-sm font-semibold text-slate-900">Your name</span>
          <span className="mt-0.5 block text-xs text-slate-500">Optional. Used only to sign the messages Underwrite drafts for you.</span>
          <input className="input mt-2 w-72" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex Rivera" maxLength={80} />
        </label>
      </section>

      <section className="card p-5">
        <div className="text-sm font-semibold text-slate-900">Have you bought a business before?</div>
        <div className="mt-2 flex gap-2">
          <button type="button" className={chip(!boughtBefore)} onClick={() => setBoughtBefore(false)}>No, this is my first</button>
          <button type="button" className={chip(boughtBefore)} onClick={() => setBoughtBefore(true)}>Yes</button>
        </div>
      </section>

      <section className="card p-5">
        <div className="text-sm font-semibold text-slate-900">1. What kind of business?</div>
        <p className="mt-0.5 text-xs text-slate-500">Pick any that interest you, or leave it open.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={chip(industries.length === 0)} onClick={() => setIndustries([])}>Open to anything</button>
          {BENCHMARKS.filter((b) => b.key !== "other").map((b) => (
            <button type="button" key={b.key} className={chip(industries.includes(b.key))} onClick={() => setIndustries(toggle(industries, b.key))}>{short(b.label)}</button>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <div className="text-sm font-semibold text-slate-900">2. Where?</div>
        <p className="mt-0.5 text-xs text-slate-500">Businesses that can be moved or run remotely always count.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={chip(states.length === 0)} onClick={() => setStates([])}>Anywhere in the US</button>
          {REGIONS.map((r) => (
            <button type="button" key={r.key} className={chip(regionOn(r))} onClick={() => setStates(regionOn(r) ? states.filter((s) => !r.states.includes(s)) : [...new Set([...states, ...r.states])])}>{r.label}</button>
          ))}
          <button type="button" className="px-2 text-sm text-brand-700 hover:underline" onClick={() => setShowStates(!showStates)}>{showStates ? "Hide states" : "Pick states"}</button>
        </div>
        {showStates && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {US_STATES.map(([code, name]) => (
              <button type="button" key={code} title={name} className={cx("rounded border px-2 py-1 text-xs", states.includes(code) ? "border-ink-900 bg-ink-900 text-white" : "border-slate-200 text-slate-700")} onClick={() => setStates(toggle(states, code))}>{code}</button>
            ))}
          </div>
        )}
        {states.length > 0 && <p className="mt-2 text-xs text-slate-600">Looking in: {states.join(", ")}</p>}
      </section>

      <section className="card p-5">
        <label className="block">
          <span className="text-sm font-semibold text-slate-900">3. How much cash can you put into the deal?</span>
          <span className="mt-0.5 block text-xs text-slate-500">Savings you&apos;d use for the down payment and closing, after keeping your own cushion.</span>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-slate-500">$</span>
            <input className="input w-48" inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value)} placeholder="e.g. 150000" />
          </div>
        </label>
        {cashIn >= 10_000 && (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {base.sbaEligible === false ? "Without an SBA loan (about 30% down), that can buy a business priced up to about" : "With an SBA loan, that can buy a business priced up to about"} <strong>${preview.maxPrice >= 1_000_000 ? `${+(preview.maxPrice / 1_000_000).toFixed(2)}M` : `${Math.round(preview.maxPrice / 1000)}k`}</strong>.
          </p>
        )}
      </section>

      <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <summary className="cursor-pointer font-medium text-slate-800">What we filled in for you</summary>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs text-slate-600">
          {assumptionsFor(preview).map((a) => (<Fragment key={a.label}><dt className="text-slate-500">{a.label}</dt><dd className="text-slate-900">{a.value}</dd></Fragment>))}
        </dl>
        <p className="mt-2 text-xs text-slate-500">Want to change these? <Link href="/buy-box" className="text-brand-700 hover:underline">All settings</Link></p>
      </details>

      {err && <p className="text-sm text-rose-700">{err}</p>}
      <div className="flex items-center gap-3">
        <button className="btn-brand px-6" disabled={busy || cashIn < 10_000} onClick={submit}>{busy ? "Saving…" : firstRun ? "Save and continue" : "Save my buy box"}</button>
        {cashIn < 10_000 && <span className="text-xs text-slate-500">Enter your cash to continue.</span>}
      </div>
    </div>
  );
}
