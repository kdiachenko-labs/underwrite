"use client";
import { BENCHMARKS, US_STATES } from "@/lib/config/benchmarks";
import type { DealFacts } from "@/lib/types";

type NumKey = "askingPrice" | "revenue" | "sde" | "ebitda" | "yearEstablished" | "employees" | "inventoryValue" | "ffeValue" | "customerConcentrationPct";
type BoolKey = "realEstateIncluded" | "inventoryIncluded" | "sellerFinancingOffered" | "recurringRevenue" | "homeBased" | "franchise";

const NUMS: [NumKey, string][] = [
  ["askingPrice", "Asking price ($)"],
  ["sde", "SDE / cash flow ($)"],
  ["revenue", "Revenue ($)"],
  ["ebitda", "EBITDA ($)"],
  ["yearEstablished", "Year established"],
  ["employees", "Employees"],
  ["inventoryValue", "Inventory ($)"],
  ["ffeValue", "FF&E ($)"],
  ["customerConcentrationPct", "Largest customer(s) % of revenue"],
];
const BOOLS: [BoolKey, string][] = [
  ["sellerFinancingOffered", "Seller financing offered"],
  ["realEstateIncluded", "Real estate included"],
  ["inventoryIncluded", "Inventory in price"],
  ["recurringRevenue", "Recurring revenue"],
  ["homeBased", "Home-based"],
  ["franchise", "Franchise"],
];

export function FactsEditor({ facts, onChange }: { facts: DealFacts; onChange: (f: DealFacts) => void }) {
  const set = <K extends keyof DealFacts>(k: K, v: DealFacts[K]) => onChange({ ...facts, [k]: v });
  return (
    <div className="mt-4 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="label">Title</label>
          <input className="input" value={facts.title} onChange={(e) => set("title", e.target.value)} />
        </div>
        <div>
          <label className="label">Industry benchmark</label>
          <select
            className="input"
            value={facts.industry}
            onChange={(e) => onChange({ ...facts, industry: e.target.value, industryLabel: BENCHMARKS.find((b) => b.key === e.target.value)?.label ?? facts.industryLabel })}
          >
            {BENCHMARKS.map((b) => (<option key={b.key} value={b.key}>{b.label}</option>))}
          </select>
        </div>
        <div className="grid grid-cols-[1fr_90px] gap-2">
          <div>
            <label className="label">City</label>
            <input className="input" value={facts.city ?? ""} onChange={(e) => set("city", e.target.value || null)} />
          </div>
          <div>
            <label className="label">State</label>
            <select className="input" value={facts.state ?? ""} onChange={(e) => set("state", e.target.value || null)}>
              <option value="">—</option>
              {US_STATES.map(([c]) => (<option key={c} value={c}>{c}</option>))}
            </select>
          </div>
        </div>
        {NUMS.map(([k, label]) => (
          <div key={k}>
            <label className="label">{label}</label>
            <input
              className="input num"
              inputMode="numeric"
              value={facts[k] ?? ""}
              placeholder="unknown"
              onChange={(e) => {
                const raw = e.target.value.replace(/[^\d.]/g, "");
                set(k, raw === "" ? null : Number(raw));
              }}
            />
          </div>
        ))}
        <div>
          <label className="label">Owner involvement</label>
          <select className="input" value={facts.ownerInvolvement} onChange={(e) => set("ownerInvolvement", e.target.value as DealFacts["ownerInvolvement"])}>
            <option value="unknown">Unknown</option>
            <option value="full_time">Full-time</option>
            <option value="part_time">Part-time / semi-absentee</option>
            <option value="absentee">Absentee</option>
          </select>
        </div>
        <div>
          <label className="label">Revenue trend</label>
          <select className="input" value={facts.revenueTrend} onChange={(e) => set("revenueTrend", e.target.value as DealFacts["revenueTrend"])}>
            <option value="unknown">Unknown</option>
            <option value="growing">Growing</option>
            <option value="stable">Stable</option>
            <option value="declining">Declining</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Lease</label>
          <input className="input" value={facts.leaseInfo ?? ""} placeholder="unknown" onChange={(e) => set("leaseInfo", e.target.value || null)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {BOOLS.map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 text-sm text-slate-700">
            <select
              className="rounded border border-slate-300 px-1 py-0.5 text-xs"
              value={facts[k] == null ? "" : facts[k] ? "yes" : "no"}
              onChange={(e) => set(k, e.target.value === "" ? null : e.target.value === "yes")}
            >
              <option value="">?</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
            {label}
          </label>
        ))}
      </div>
      <div>
        <label className="label">Summary</label>
        <textarea className="input min-h-[70px]" value={facts.summary} onChange={(e) => set("summary", e.target.value)} />
      </div>
    </div>
  );
}
