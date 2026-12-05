"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { US_STATES } from "@/lib/config/benchmarks";
import { ALL_INDUSTRIES, criteriaFromBuyBox, describeCriteria, mergeCriteria, parseQuery, VERDICT_OPTIONS } from "@/lib/scout/criteria";
import { SOURCE_BY_ID } from "@/lib/scout/sources";
import { TONES, type Tone } from "@/lib/scout/path";
import type { ScoutCriteria, ScoutFunnel } from "@/lib/scout/types";
import { fmtMoney } from "@/lib/format";
import type { BuyBox, OwnerInvolvement, Verdict } from "@/lib/types";
import { cx, VerdictBadge } from "../ui";

interface Props {
  mode: "create" | "edit";
  searchId?: number;
  initial: { name: string; query: string; criteria: ScoutCriteria; cadence: "daily" | "weekly" | "manual"; tone: Tone };
  buyBox: BuyBox;
  enabledSources: string[];
  autoParse?: boolean;
}

type Preview = { funnel: ScoutFunnel; top: { title: string; score: number; verdict: Verdict; market: "on" | "off" }[] };

function Num({ label, value, onChange, money, suffix, placeholder }: { label: string; value: number | null; onChange: (v: number | null) => void; money?: boolean; suffix?: string; placeholder?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        {money && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>}
        <input
          type="number"
          min={0}
          className={cx("input", money && "pl-6", suffix && "pr-10")}
          value={value ?? ""}
          placeholder={placeholder ?? "Any"}
          onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{suffix}</span>}
      </div>
      {money && value ? <span className="mt-0.5 block text-[11px] text-slate-500">{fmtMoney(value, { compact: true })}</span> : null}
    </label>
  );
}

function Toggle({ on, onClick, children, tone = "brand" }: { on: boolean; onClick: () => void; children: React.ReactNode; tone?: "brand" | "rose" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "rounded-full border px-2.5 py-1 text-xs font-medium transition",
        on ? (tone === "rose" ? "border-rose-300 bg-rose-50 text-rose-800 line-through" : "border-ink-900 bg-ink-900 text-white") : "border-slate-300 bg-white text-slate-600 hover:border-slate-400",
      )}
    >
      {children}
    </button>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="section-title">{title}</h2>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function ScoutSearchForm({ mode, searchId, initial, buyBox, enabledSources, autoParse }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [query, setQuery] = useState(initial.query);
  const [c, setC] = useState<ScoutCriteria>(initial.criteria);
  const [cadence, setCadence] = useState(initial.cadence);
  const [tone, setTone] = useState<Tone>(initial.tone);
  const [understood, setUnderstood] = useState<string[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof ScoutCriteria>(k: K, v: ScoutCriteria[K]) => setC((x) => ({ ...x, [k]: v }));

  function applyQuery(q = query, base = c) {
    const { patch, understood: u } = parseQuery(q);
    setC(mergeCriteria(base, patch));
    setUnderstood(u);
  }

  useEffect(() => {
    if (autoParse && initial.query) applyQuery(initial.query, initial.criteria);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await fetch("/api/scout/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ criteria: c }) });
      if (r.ok) setPreview(await r.json());
    }, 250);
    return () => clearTimeout(t);
  }, [c]);

  const cycleIndustry = (key: string) =>
    setC((x) => {
      if (x.industries.includes(key)) return { ...x, industries: x.industries.filter((k) => k !== key), excludedIndustries: [...x.excludedIndustries, key] };
      if (x.excludedIndustries.includes(key)) return { ...x, excludedIndustries: x.excludedIndustries.filter((k) => k !== key) };
      return { ...x, industries: [...x.industries, key] };
    });
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const groups = useMemo(() => [...new Set(ALL_INDUSTRIES.map((i) => i.group))], []);
  const chips = describeCriteria(c);

  async function save() {
    setSaving(true);
    setErr(null);
    const res = await fetch(mode === "create" ? "/api/scout/searches" : `/api/scout/searches/${searchId}`, {
      method: mode === "create" ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, query, criteria: c, cadence, tone }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return setErr(data.error ?? "Couldn't save");
    router.push(`/scout/${mode === "create" ? data.id : searchId}`);
    router.refresh();
  }

  async function remove() {
    if (!confirm("Delete this saved search? Deals already in the pipeline stay.")) return;
    await fetch(`/api/scout/searches/${searchId}`, { method: "DELETE" });
    router.push("/scout");
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <Section title="Describe it" sub="Type what you want in plain English. Underwrite fills in the parameters below; adjust anything after.">
          <div className="flex gap-2">
            <input
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), applyQuery())}
              placeholder="e.g. HVAC or pest control in Texas under $3M with seller financing, include off-market"
            />
            <button type="button" className="btn-primary shrink-0" onClick={() => applyQuery()} disabled={!query.trim()}>Apply</button>
          </div>
          {understood && (
            <p className="mt-2 text-xs text-slate-600">
              {understood.length ? <>Understood: <span className="font-medium text-slate-800">{understood.join(" · ")}</span></> : "Didn't recognise anything there. Try naming an industry, a state, or a price like “under $2M”."}
            </p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="label">Search name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </label>
            <div className="flex items-end">
              <button type="button" className="btn-ghost w-full" onClick={() => { setC(criteriaFromBuyBox(buyBox)); setUnderstood(null); }}>Reset to buy box</button>
            </div>
          </div>
        </Section>

        <Section title="What" sub="Click once to include, twice to exclude, again to clear.">
          <div className="space-y-2">
            {groups.map((g) => (
              <div key={g} className="flex flex-wrap items-center gap-1.5">
                <span className="w-36 shrink-0 text-[11px] font-medium uppercase tracking-wide text-slate-400">{g}</span>
                {ALL_INDUSTRIES.filter((i) => i.group === g).map((i) => (
                  <Toggle key={i.key} on={c.industries.includes(i.key) || c.excludedIndustries.includes(i.key)} tone={c.excludedIndustries.includes(i.key) ? "rose" : "brand"} onClick={() => cycleIndustry(i.key)}>
                    {i.label}
                  </Toggle>
                ))}
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="label">Must mention (any of, comma-separated)</span><input className="input" value={c.keywords} onChange={(e) => set("keywords", e.target.value)} placeholder="maintenance agreements, commercial" /></label>
            <label className="block"><span className="label">Must not mention</span><input className="input" value={c.excludeKeywords} onChange={(e) => set("excludeKeywords", e.target.value)} placeholder="new construction, franchise" /></label>
          </div>
        </Section>

        <Section title="Where">
          <div className="flex flex-wrap gap-1">
            {US_STATES.map(([code, nm]) => (
              <button key={code} type="button" title={nm} onClick={() => set("states", toggle(c.states, code))} className={cx("w-10 rounded border py-1 text-xs font-medium transition", c.states.includes(code) ? "border-ink-900 bg-ink-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400")}>{code}</button>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block"><span className="label">Only these cities (optional)</span><input className="input" value={c.cities.join(", ")} onChange={(e) => set("cities", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} placeholder="Dallas, Houston" /></label>
            <label className="mt-5 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={c.includeRemote} onChange={(e) => set("includeRemote", e.target.checked)} /> Include online / remote businesses</label>
          </div>
          <p className="mt-2 text-xs text-slate-500">{c.states.length ? `${c.states.length} state${c.states.length > 1 ? "s" : ""} selected.` : "No states selected = anywhere in the US."}</p>
        </Section>

        <Section title="Size & price">
          <div className="grid gap-3 sm:grid-cols-4">
            <Num label="Min price" money value={c.minPrice} onChange={(v) => set("minPrice", v)} />
            <Num label="Max price" money value={c.maxPrice} onChange={(v) => set("maxPrice", v)} />
            <Num label="Min SDE (cash flow)" money value={c.minSde} onChange={(v) => set("minSde", v)} />
            <Num label="Max multiple" suffix="x SDE" value={c.maxMultiple} onChange={(v) => set("maxMultiple", v)} />
            <Num label="Min revenue" money value={c.minRevenue} onChange={(v) => set("minRevenue", v)} />
            <Num label="Max revenue" money value={c.maxRevenue} onChange={(v) => set("maxRevenue", v)} />
            <Num label="Min SDE margin" suffix="%" value={c.minMarginPct} onChange={(v) => set("minMarginPct", v)} />
            <Num label="Min debt coverage" suffix="x" value={c.minDscr} onChange={(v) => set("minDscr", v)} placeholder="SBA min 1.25" />
            <Num label="Min employees" value={c.minEmployees} onChange={(v) => set("minEmployees", v)} />
            <Num label="Max employees" value={c.maxEmployees} onChange={(v) => set("maxEmployees", v)} />
            <Num label="Min years in business" suffix="yrs" value={c.minYears} onChange={(v) => set("minYears", v)} />
            <Num label="Max top-customer share" suffix="%" value={c.maxConcentrationPct} onChange={(v) => set("maxConcentrationPct", v)} />
          </div>
        </Section>

        <Section title="Deal quality & terms">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="label">Owner role today (listed deals)</span>
              <div className="flex flex-wrap gap-1.5">
                {(["full_time", "part_time", "absentee", "unknown"] as OwnerInvolvement[]).map((o) => (
                  <Toggle key={o} on={c.ownerInvolvement.includes(o)} onClick={() => set("ownerInvolvement", toggle(c.ownerInvolvement, o))}>
                    {{ full_time: "Full-time", part_time: "Part-time", absentee: "Absentee", unknown: "Not stated" }[o]}
                  </Toggle>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">None selected = any.</p>
            </div>
            <div>
              <span className="label">Real estate</span>
              <select className="input" value={c.realEstate} onChange={(e) => set("realEstate", e.target.value as ScoutCriteria["realEstate"])}>
                <option value="any">Either</option>
                <option value="required">Must include real estate</option>
                <option value="excluded">No real estate</option>
              </select>
            </div>
          </div>
          <div className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
            <label className="flex items-center gap-2"><input type="checkbox" checked={c.sellerFinancing === "required"} onChange={(e) => set("sellerFinancing", e.target.checked ? "required" : "any")} /> Seller financing offered</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={c.recurringOnly} onChange={(e) => set("recurringOnly", e.target.checked)} /> Recurring revenue</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={c.excludeDeclining} onChange={(e) => set("excludeDeclining", e.target.checked)} /> Skip declining revenue</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={c.excludeFranchises} onChange={(e) => set("excludeFranchises", e.target.checked)} /> Skip franchises</label>
          </div>
          <div className="mt-4">
            <span className="label">Show verdicts</span>
            <div className="flex flex-wrap gap-1.5">
              {VERDICT_OPTIONS.map((v) => (<Toggle key={v.key} on={c.verdicts.includes(v.key)} onClick={() => set("verdicts", c.verdicts.includes(v.key) && c.verdicts.length > 1 ? c.verdicts.filter((x) => x !== v.key) : c.verdicts.includes(v.key) ? c.verdicts : [...c.verdicts, v.key])}>{v.label}</Toggle>))}
            </div>
          </div>
        </Section>

        <Section title="Sources & alerts" sub="Off-market targets aren't for sale yet: Underwrite estimates their numbers, and the deal path starts with an owner letter.">
          <div className="flex flex-wrap gap-1.5">
            <Toggle on={c.markets.includes("on")} onClick={() => set("markets", c.markets.includes("on") && c.markets.length > 1 ? ["off"] : [...new Set([...c.markets, "on" as const])])}>Listed (on-market)</Toggle>
            <Toggle on={c.markets.includes("off")} onClick={() => set("markets", c.markets.includes("off") && c.markets.length > 1 ? ["on"] : [...new Set([...c.markets, "off" as const])])}>Off-market targets</Toggle>
          </div>
          <div className="mt-3">
            <span className="label">Only these sources (none ticked = all {enabledSources.length} you have switched on)</span>
            <div className="grid gap-1 text-sm text-slate-700 sm:grid-cols-2">
              {enabledSources.map((id) => (
                <label key={id} className="flex items-center gap-2">
                  <input type="checkbox" checked={c.sourceIds.includes(id)} onChange={() => set("sourceIds", toggle(c.sourceIds, id))} />
                  {SOURCE_BY_ID[id]?.name ?? id}
                  {SOURCE_BY_ID[id]?.market === "off" && <span className="rounded bg-violet-50 px-1 text-[10px] text-violet-700">off-market</span>}
                </label>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Num label="Listed within the last" suffix="days" value={c.maxAgeDays} onChange={(v) => set("maxAgeDays", v)} />
            <label className="block">
              <span className="label">Alert digest</span>
              <select className="input" value={cadence} onChange={(e) => setCadence(e.target.value as typeof cadence)}>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="manual">Off (I&apos;ll check)</option>
              </select>
              <span className="mt-0.5 block text-[11px] text-slate-500">Prototype: new matches get a “New” badge; no emails are sent.</span>
            </label>
            <label className="block">
              <span className="label">Outreach tone for drafts</span>
              <select className="input" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
                {TONES.map((t) => (<option key={t.key} value={t.key}>{t.label}</option>))}
              </select>
              <span className="mt-0.5 block text-[11px] text-slate-500">{TONES.find((t) => t.key === tone)?.hint} Drafts are never sent for you.</span>
            </label>
          </div>
        </Section>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="card p-4">
          <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Live preview</div>
          {preview ? (
            <>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="num text-3xl font-semibold text-slate-900">{preview.funnel.matched}</span>
                <span className="text-sm text-slate-600">matches</span>
              </div>
              <p className="text-xs text-slate-500">
                {preview.funnel.onMarket} listed · {preview.funnel.offMarket} off-market, from {preview.funnel.scanned} scanned ({preview.funnel.duplicatesMerged} duplicates merged)
              </p>
              {preview.funnel.excludedByReason.length > 0 && (
                <div className="mt-3 space-y-1">
                  {preview.funnel.excludedByReason.slice(0, 5).map((r) => (
                    <div key={r.reason} className="flex justify-between text-xs text-slate-600"><span>{r.reason}</span><span className="num">−{r.count}</span></div>
                  ))}
                </div>
              )}
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                {preview.top.map((t) => (
                  <div key={t.title} className="flex items-start gap-2 text-xs">
                    <span className="num w-6 shrink-0 font-semibold text-slate-900">{t.score}</span>
                    <span className="min-w-0 flex-1 text-slate-700">{t.title}{t.market === "off" && <span className="ml-1 text-violet-700">· off-market</span>}</span>
                    <VerdictBadge verdict={t.verdict} />
                  </div>
                ))}
                {preview.top.length === 0 && <p className="text-xs text-slate-500">Nothing matches yet. Loosen a filter on the left.</p>}
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Counting…</p>
          )}
          <div className="mt-4 flex flex-wrap gap-1">
            {chips.map((ch) => (<span key={ch} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">{ch}</span>))}
          </div>
          {err && <p className="mt-3 text-sm text-rose-700">{err}</p>}
          <div className="mt-4 flex gap-2">
            <button className="btn-brand flex-1" onClick={save} disabled={saving}>{saving ? "Saving…" : mode === "create" ? "Save & run search" : "Save changes"}</button>
            {mode === "edit" && <button className="btn-ghost text-rose-700" onClick={remove}>Delete</button>}
          </div>
        </div>
      </aside>
    </div>
  );
}
