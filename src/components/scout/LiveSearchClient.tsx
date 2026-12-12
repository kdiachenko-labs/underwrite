"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BENCHMARKS, US_STATES } from "@/lib/config/benchmarks";
import { fmtMoney, fmtX } from "@/lib/format";
import { AREA_REGISTRIES, REGISTRY_BY_STATE } from "@/lib/scout/areaRegistries";
import { LIVE_BROKERS, marketplaceLaunchLinks } from "@/lib/scout/brokerDirectory";
import type { AreaBusiness, AreaSearchResult } from "@/lib/server/areaSearch";
import type { BrokerDeal, BrokerSearchResult } from "@/lib/server/brokerSearch";
import { cx } from "../ui";

interface Props {
  defaultIndustry: string;
  defaultState: string;
  defaultAreaState: string;
  defaultMaxPrice: number | null;
  defaultMinCashFlow: number | null;
}

const money = (n: number | null | undefined) => (n == null ? "—" : fmtMoney(n, { compact: true }));

function SuccessionBadge({ tier, label, score }: { tier: "high" | "medium" | "low"; label: string; score: number }) {
  const tone =
    tier === "high"
      ? "bg-amber-100 text-amber-900 ring-amber-300"
      : tier === "medium"
        ? "bg-sky-50 text-sky-900 ring-sky-200"
        : "bg-slate-100 text-slate-600 ring-slate-200";
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1", tone)}>
      {tier === "high" ? "★ " : ""}
      {label} · {score}/100
    </span>
  );
}

export function LiveSearchClient(props: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"brokers" | "area">("brokers");

  // --- Broker search state ---
  const [bKeyword, setBKeyword] = useState("");
  const [bIndustry, setBIndustry] = useState("all");
  const [bState, setBState] = useState("ALL");
  const [bMaxPrice, setBMaxPrice] = useState("");
  const [bMinCf, setBMinCf] = useState("");
  const [bRetirementOnly, setBRetirementOnly] = useState(false);
  const [selectedBrokers, setSelectedBrokers] = useState<string[]>(LIVE_BROKERS.map((b) => b.id));
  const [customUrl, setCustomUrl] = useState("");
  const [showBrokerPicker, setShowBrokerPicker] = useState(false);
  const [bBusy, setBBusy] = useState(false);
  const [bErr, setBErr] = useState<string | null>(null);
  const [bRes, setBRes] = useState<BrokerSearchResult | null>(null);

  // --- Off-market area / retiring owners state ---
  const [aState, setAState] = useState(props.defaultAreaState);
  const [aCity, setACity] = useState("");
  const [aIndustry, setAIndustry] = useState(props.defaultIndustry || "hvac_plumbing");
  const [aKeyword, setAKeyword] = useState("");
  const [aMinYears, setAMinYears] = useState(20);
  const [otherState, setOtherState] = useState(props.defaultState && !REGISTRY_BY_STATE[props.defaultState] ? props.defaultState : "NJ");
  const [aBusy, setABusy] = useState(false);
  const [aErr, setAErr] = useState<string | null>(null);
  const [aRes, setARes] = useState<AreaSearchResult | null>(null);

  // Saved status tracking per item id
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, "screener" | "pipeline">>({});
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const runBrokerSearch = useCallback(
    async (overrides?: Partial<{ keyword: string; industry: string; state: string; maxPrice: string; minCf: string; retirementOnly: boolean; brokerIds: string[]; customUrl: string }>) => {
      setBBusy(true);
      setBErr(null);
      const kw = overrides?.keyword ?? bKeyword;
      const ind = overrides?.industry ?? bIndustry;
      const st = overrides?.state ?? bState;
      const mp = overrides?.maxPrice ?? bMaxPrice;
      const mc = overrides?.minCf ?? bMinCf;
      const ret = overrides?.retirementOnly ?? bRetirementOnly;
      const bids = overrides?.brokerIds ?? selectedBrokers;
      const curl = overrides?.customUrl ?? customUrl;
      const parseNum = (s: string) => {
        const n = Number(s.replace(/[^\d]/g, ""));
        return Number.isFinite(n) && n > 0 ? n : null;
      };
      try {
        const r = await fetch("/api/scout/broker-search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brokerIds: bids,
            customUrl: curl.trim() || undefined,
            keyword: kw.trim() || undefined,
            industry: ind === "all" ? undefined : ind,
            state: st === "ALL" ? undefined : st,
            maxPrice: parseNum(mp),
            minCashFlow: parseNum(mc),
            retirementOnly: ret,
          }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) setBErr(data.error ?? "Broker search failed.");
        else setBRes(data as BrokerSearchResult);
      } catch {
        setBErr("Network error while searching broker websites.");
      } finally {
        setBBusy(false);
      }
    },
    [bKeyword, bIndustry, bState, bMaxPrice, bMinCf, bRetirementOnly, selectedBrokers, customUrl],
  );

  const runAreaSearch = useCallback(async () => {
    setABusy(true);
    setAErr(null);
    try {
      const r = await fetch("/api/scout/area-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: aState,
          city: aCity.trim() || undefined,
          industry: aIndustry,
          keyword: aKeyword.trim() || undefined,
          minYears: aMinYears,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setAErr(data.error ?? "Area search failed.");
        setARes(null);
      } else {
        setARes(data as AreaSearchResult);
        if (data.error) setAErr(data.error);
      }
    } catch {
      setAErr("Network error while querying public business registry.");
    } finally {
      setABusy(false);
    }
  }, [aState, aCity, aIndustry, aKeyword, aMinYears]);

  // Auto-load live broker listings on first mount so the page feels alive immediately.
  useEffect(() => {
    void runBrokerSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-run area search the first time the user clicks the Off-Market tab.
  useEffect(() => {
    if (tab === "area" && !aRes && !aBusy) {
      void runAreaSearch();
    }
  }, [tab, aRes, aBusy, runAreaSearch]);

  function applyBuyBoxFilters() {
    const ind = props.defaultIndustry || "all";
    const st = props.defaultState || "ALL";
    const mp = props.defaultMaxPrice ? String(props.defaultMaxPrice) : "";
    const mc = props.defaultMinCashFlow ? String(props.defaultMinCashFlow) : "";
    setBIndustry(ind);
    setBState(st);
    setBMaxPrice(mp);
    setBMinCf(mc);
    void runBrokerSearch({ industry: ind, state: st, maxPrice: mp, minCf: mc });
  }

  function clearBrokerFilters() {
    setBKeyword("");
    setBIndustry("all");
    setBState("ALL");
    setBMaxPrice("");
    setBMinCf("");
    setBRetirementOnly(false);
    void runBrokerSearch({ keyword: "", industry: "all", state: "ALL", maxPrice: "", minCf: "", retirementOnly: false });
  }

  async function saveBrokerDeal(deal: BrokerDeal, mode: "screener" | "pipeline") {
    setSavingId(`${deal.id}:${mode}`);
    setSaveErr(null);
    try {
      const r = await fetch("/api/scout/save-found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "broker", mode, deal }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setSaveErr(data.error ?? "Couldn't save deal.");
      } else if (mode === "pipeline" && data.dealId) {
        setSavedIds((s) => ({ ...s, [deal.id]: "pipeline" }));
        router.push(`/deals/${data.dealId}/path`);
      } else {
        setSavedIds((s) => ({ ...s, [deal.id]: "screener" }));
      }
    } finally {
      setSavingId(null);
    }
  }

  async function saveAreaBusiness(business: AreaBusiness, mode: "screener" | "pipeline") {
    setSavingId(`${business.recordId}:${mode}`);
    setSaveErr(null);
    try {
      const r = await fetch("/api/scout/save-found", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "area", mode, business }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setSaveErr(data.error ?? "Couldn't save business.");
      } else if (mode === "pipeline" && data.dealId) {
        setSavedIds((s) => ({ ...s, [business.recordId]: "pipeline" }));
        router.push(`/deals/${data.dealId}/path`);
      } else {
        setSavedIds((s) => ({ ...s, [business.recordId]: "screener" }));
      }
    } finally {
      setSavingId(null);
    }
  }

  function openInDealCheck(deal: BrokerDeal) {
    try {
      window.sessionStorage.setItem("underwrite:prefill_check", deal.rawText);
    } catch {
      // Ignore storage errors in private browsing.
    }
    router.push("/check");
  }

  const mpLinks = useMemo(
    () =>
      marketplaceLaunchLinks({
        industry: bIndustry !== "all" ? bIndustry : props.defaultIndustry || undefined,
        state: bState !== "ALL" ? bState : props.defaultState || undefined,
        maxPrice: Number(bMaxPrice.replace(/[^\d]/g, "")) || props.defaultMaxPrice || null,
        retirementOnly: bRetirementOnly,
      }),
    [bIndustry, bState, bMaxPrice, bRetirementOnly, props.defaultIndustry, props.defaultState, props.defaultMaxPrice],
  );

  const retiringBrokerCount = useMemo(
    () => (bRes?.deals ?? []).filter((d) => d.succession.explicitRetirement || d.succession.tier === "high").length,
    [bRes],
  );

  const activeRegistry = REGISTRY_BY_STATE[aState] ?? AREA_REGISTRIES[0];

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setTab("brokers")}
          className={cx(
            "card flex flex-col items-start p-4 text-left transition",
            tab === "brokers" ? "border-brand-600 bg-brand-50/40 ring-1 ring-brand-600" : "hover:border-slate-300",
          )}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">1. Broker websites (For sale now)</span>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">Live</span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Searches real listings across independent US brokerages (Synergy, Benjamin Ross, Viking M&amp;A, Calder, Website Closers) + any broker URL you paste. Flags retiring-owner deals &amp; runs your SBA math.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab("area")}
          className={cx(
            "card flex flex-col items-start p-4 text-left transition",
            tab === "area" ? "border-brand-600 bg-brand-50/40 ring-1 ring-brand-600" : "hover:border-slate-300",
          )}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-semibold text-slate-900">2. Local businesses &amp; retiring owners (Off-market)</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">7 states live</span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Queries official state registries (NY, TX, CT, CO, OR, IL, CA) for real 20–45 year old independent businesses, surfaces public officers/chairmen on file, scores retirement likelihood &amp; links straight to owner verification.
          </p>
        </button>
      </div>

      {saveErr && <div className="rounded-lg bg-rose-50 px-4 py-2.5 text-sm text-rose-900">{saveErr}</div>}

      {/* ===================== TAB 1: BROKER WEBSITES ===================== */}
      {tab === "brokers" && (
        <div className="space-y-5">
          <div className="card space-y-4 p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="block lg:col-span-2">
                <span className="label">Keyword</span>
                <input
                  className="input"
                  placeholder="e.g. HVAC, plumbing, retiring, recurring, New Jersey…"
                  value={bKeyword}
                  onChange={(e) => setBKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void runBrokerSearch()}
                />
              </label>

              <label className="block">
                <span className="label">Industry</span>
                <select className="input" value={bIndustry} onChange={(e) => setBIndustry(e.target.value)}>
                  <option value="all">All industries</option>
                  {BENCHMARKS.map((b) => (
                    <option key={b.key} value={b.key}>{b.label.split(" (")[0]}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="label">State</span>
                <select className="input" value={bState} onChange={(e) => setBState(e.target.value)}>
                  <option value="ALL">All US states</option>
                  {US_STATES.map(([code, name]) => (
                    <option key={code} value={code}>{code} — {name}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="label">Max price</span>
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="Any (e.g. 1500000)"
                  value={bMaxPrice}
                  onChange={(e) => setBMaxPrice(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void runBrokerSearch()}
                />
              </label>

              <label className="block">
                <span className="label">Min cash flow</span>
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="Any (e.g. 200000)"
                  value={bMinCf}
                  onChange={(e) => setBMinCf(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void runBrokerSearch()}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={bRetirementOnly}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setBRetirementOnly(next);
                    void runBrokerSearch({ retirementOnly: next });
                  }}
                />
                <span>Highlight retiring-owner / succession deals only</span>
              </label>

              <button
                type="button"
                className="text-xs font-medium text-brand-700 hover:underline"
                onClick={() => setShowBrokerPicker((v) => !v)}
              >
                {showBrokerPicker ? "Hide broker sources ▲" : `Choose brokers (${selectedBrokers.length}) or scan a custom broker URL ▼`}
              </button>

              <div className="ml-auto flex flex-wrap items-center gap-2">
                <button type="button" className="btn-ghost text-xs" onClick={applyBuyBoxFilters}>
                  Match my buy box
                </button>
                <button type="button" className="btn-ghost text-xs" onClick={clearBrokerFilters}>
                  Reset
                </button>
                <button type="button" className="btn-brand px-5" disabled={bBusy} onClick={() => void runBrokerSearch()}>
                  {bBusy ? "Searching brokers…" : "Search broker sites"}
                </button>
              </div>
            </div>

            {showBrokerPicker && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {LIVE_BROKERS.map((b) => {
                    const checked = selectedBrokers.includes(b.id);
                    return (
                      <label key={b.id} className="flex items-start gap-2 rounded-lg bg-white p-2.5 text-xs ring-1 ring-slate-200">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedBrokers((prev) => (e.target.checked ? [...prev, b.id] : prev.filter((x) => x !== b.id)))
                          }
                        />
                        <span>
                          <span className="font-semibold text-slate-900">{b.name}</span>
                          <span className="block text-[11px] text-slate-500">{b.region}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Or scan any independent local broker&apos;s &ldquo;Businesses for Sale&rdquo; page URL</span>
                  <input
                    className="input mt-1"
                    type="url"
                    placeholder="https://your-local-broker.com/businesses-for-sale/"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                  />
                </label>
              </div>
            )}
          </div>

          {bErr && <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900">{bErr}</div>}

          {bRes && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div>
                  Showing <strong>{bRes.deals.length}</strong> of <strong>{bRes.totalScanned}</strong> live broker listings
                  {retiringBrokerCount > 0 && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                      ★ {retiringBrokerCount} retirement / succession signal{retiringBrokerCount === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {bRes.brokersChecked.map((bc) => (
                    <span
                      key={bc.id}
                      className={cx("rounded px-2 py-0.5", bc.error ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600")}
                      title={bc.error}
                    >
                      {bc.name}: {bc.error ? "blocked/err" : bc.count}
                    </span>
                  ))}
                </div>
              </div>

              {bRes.deals.length === 0 ? (
                <div className="card p-6 text-center text-sm text-slate-600">
                  <p className="font-medium text-slate-900">No broker listings matched those exact filters right now.</p>
                  <p className="mt-1">Try clearing one filter (many brokers list region instead of exact state), pasting a local broker&apos;s URL above, or switching to <strong>Local businesses &amp; retiring owners</strong> to find off-market targets directly in your area.</p>
                  <div className="mt-3 flex justify-center gap-2">
                    <button type="button" className="btn-ghost" onClick={clearBrokerFilters}>Show all {bRes.totalScanned} broker deals</button>
                    <button type="button" className="btn-brand" onClick={() => setTab("area")}>Search local off-market businesses →</button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3">
                  {bRes.deals.map((d) => {
                    const saved = savedIds[d.id];
                    return (
                      <article
                        key={d.id}
                        className={cx(
                          "card p-4 transition",
                          d.succession.explicitRetirement || d.succession.tier === "high" ? "border-amber-300 bg-amber-50/20" : "",
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <a href={d.url} target="_blank" rel="noreferrer" className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">
                                {d.title} ↗
                              </a>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">{d.brokerName}</span>
                              {(d.succession.explicitRetirement || d.succession.tier !== "low") && (
                                <SuccessionBadge tier={d.succession.tier} label={d.succession.label} score={d.succession.score} />
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                              <span>{d.industryLabel}</span>
                              <span>· {d.location}</span>
                              {d.fitScore != null && (
                                <span className={cx("font-medium", d.fitScore >= 70 ? "text-emerald-700" : d.fitScore >= 50 ? "text-amber-700" : "text-slate-600")}>
                                  · Buy-box fit {d.fitScore}/100
                                </span>
                              )}
                              {d.dscr != null && (
                                <span className={cx("font-medium", d.dscr >= 1.25 ? "text-emerald-700" : "text-rose-700")}>
                                  · Est. DSCR {fmtX(d.dscr)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 gap-4 text-right text-xs">
                            <div>
                              <div className="text-slate-400">Asking</div>
                              <div className="num font-semibold text-slate-900">{money(d.askingPrice)}</div>
                            </div>
                            <div>
                              <div className="text-slate-400">Cash flow</div>
                              <div className="num font-semibold text-slate-900">{money(d.cashFlow)}</div>
                            </div>
                            <div>
                              <div className="text-slate-400">Revenue</div>
                              <div className="num font-semibold text-slate-900">{money(d.revenue)}</div>
                            </div>
                          </div>
                        </div>

                        {d.summary && <p className="mt-2 line-clamp-2 text-xs text-slate-600">{d.summary}</p>}
                        {d.succession.signals.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-amber-900">
                            {d.succession.signals.map((sig) => (
                              <span key={sig} className="rounded bg-amber-100/70 px-2 py-0.5">{sig}</span>
                            ))}
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-xs">
                          <button type="button" className="btn-brand py-1 text-xs" onClick={() => openInDealCheck(d)}>
                            Run Deal Check →
                          </button>
                          <button
                            type="button"
                            className="btn-ghost py-1 text-xs"
                            disabled={savingId === `${d.id}:screener` || saved === "screener"}
                            onClick={() => void saveBrokerDeal(d, "screener")}
                          >
                            {saved === "screener" ? "✓ Saved to Screener" : savingId === `${d.id}:screener` ? "Saving…" : "Save to Screener"}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost py-1 text-xs"
                            disabled={savingId === `${d.id}:pipeline`}
                            onClick={() => void saveBrokerDeal(d, "pipeline")}
                          >
                            {savingId === `${d.id}:pipeline` ? "Adding…" : "Add to Pipeline"}
                          </button>
                          <a href={d.url} target="_blank" rel="noreferrer" className="ml-auto text-slate-500 hover:text-brand-700 hover:underline">
                            Open on {d.brokerName} ↗
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Marketplace 1-click launchpad for scraping-restricted sites */}
          <div className="card bg-slate-50/70 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Also search major marketplaces (1-click pre-filtered)</div>
            <p className="mt-0.5 text-xs text-slate-600">
              BizBuySell &amp; BizQuest block automated scraping — open them pre-filtered to your current search, then paste any interesting deal into <strong>Check a deal</strong> or <strong>Add listings</strong>.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {mpLinks.map((m) => (
                <a
                  key={m.name}
                  href={m.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-white p-3 text-xs ring-1 ring-slate-200 transition hover:ring-brand-400"
                >
                  <div className="font-semibold text-slate-900">{m.name} ↗</div>
                  <div className="mt-0.5 text-slate-500">{m.description}</div>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: OFF-MARKET AREA & RETIRING OWNERS ===================== */}
      {tab === "area" && (
        <div className="space-y-5">
          <div className="card space-y-4 p-5">
            <div className="rounded-lg bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 ring-1 ring-amber-200">
              <strong>How retiring-owner detection works:</strong> Official state registries publish each company&apos;s exact founding/registration year (and in NY, CO &amp; SF, the public Chairman, Agent or Owner on file). Personal birthdates are private — instead, Underwrite scores <strong>company age (20–45+ years)</strong> and independent structure, then gives you 1-click Google &amp; LinkedIn links to verify the owner&apos;s career timeline before writing a letter.
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block">
                <span className="label">State registry</span>
                <select
                  className="input"
                  value={aState}
                  onChange={(e) => {
                    setAState(e.target.value);
                    setACity("");
                  }}
                >
                  {AREA_REGISTRIES.map((r) => (
                    <option key={r.state} value={r.state}>
                      {r.label} {r.hasOfficerName ? "★ Officer names" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="label">City or county (optional)</span>
                <input
                  className="input"
                  placeholder={aState === "NY" ? "e.g. Albany, Buffalo, Suffolk" : aState === "TX" ? "e.g. Austin, Dallas, Plano" : "Leave blank for statewide"}
                  value={aCity}
                  onChange={(e) => setACity(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void runAreaSearch()}
                />
              </label>

              <label className="block">
                <span className="label">Industry</span>
                <select className="input" value={aIndustry} onChange={(e) => setAIndustry(e.target.value)}>
                  {BENCHMARKS.filter((b) => b.key !== "other").map((b) => (
                    <option key={b.key} value={b.key}>{b.label.split(" (")[0]}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="label">Business name keyword (optional)</span>
                <input
                  className="input"
                  placeholder="e.g. heating, roofing, dental"
                  value={aKeyword}
                  onChange={(e) => setAKeyword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void runAreaSearch()}
                />
              </label>

              <label className="block">
                <span className="label">In business at least</span>
                <select className="input" value={aMinYears} onChange={(e) => setAMinYears(Number(e.target.value))}>
                  {[10, 15, 20, 25, 30, 35].map((y) => (
                    <option key={y} value={y}>{y}+ years {y >= 25 ? "(prime retirement)" : y >= 20 ? "(succession)" : ""}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Source: <a href={activeRegistry.datasetUrl} target="_blank" rel="noreferrer" className="font-medium text-brand-700 hover:underline">{activeRegistry.datasetName} ↗</a> — {activeRegistry.coverage}
              </span>
              <button type="button" className="btn-brand px-5 text-sm" disabled={aBusy} onClick={() => void runAreaSearch()}>
                {aBusy ? `Searching ${aState} registry…` : `Find ${aMinYears}+ yr businesses in ${aState}`}
              </button>
            </div>
          </div>

          {aErr && <div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900">{aErr}</div>}

          {aRes && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div>
                  Found <strong>{aRes.businesses.length}</strong> real independent businesses in <strong>{aRes.state}</strong> (scanned {aRes.scanned} public records) — ranked by retirement likelihood.
                </div>
                <span className="text-slate-500">None are publicly listed for sale: reach out privately by letter.</span>
              </div>

              {aRes.businesses.length === 0 ? (
                <div className="card p-6 text-center text-sm text-slate-600">
                  <p className="font-medium text-slate-900">No businesses matched that city + industry + age combination.</p>
                  <p className="mt-1">Try leaving the city blank to search statewide, lowering &ldquo;In business at least&rdquo; to 15 years, or trying a broader keyword.</p>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {aRes.businesses.map((b) => {
                    const saved = savedIds[b.recordId];
                    return (
                      <article
                        key={b.recordId}
                        className={cx(
                          "card flex flex-col justify-between p-4",
                          b.succession.tier === "high" ? "border-amber-300 bg-amber-50/20" : "",
                        )}
                      >
                        <div>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <h3 className="font-semibold text-slate-900">{b.business}</h3>
                            <SuccessionBadge tier={b.succession.tier} label={b.succession.label} score={b.succession.score} />
                          </div>

                          <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-600">
                            <span className="font-medium text-slate-900">Since {b.yearEstablished} ({b.yearsInBusiness} yrs)</span>
                            <span>· {b.industryLabel.split(" (")[0]}</span>
                            {b.outlets > 1 && <span>· {b.outlets} locations</span>}
                          </div>

                          <p className="mt-1 text-xs text-slate-500">
                            {[b.address, b.city, `${b.state} ${b.zip}`.trim()].filter(Boolean).join(", ")}
                          </p>

                          {b.officerName && (
                            <p className="mt-2 rounded bg-slate-100 px-2.5 py-1 text-xs text-slate-800">
                              <span className="font-medium text-slate-600">Public officer on file:</span>{" "}
                              <span className="font-semibold">{b.officerName}</span>
                            </p>
                          )}

                          {b.succession.impliedOwnerStage && (
                            <p className="mt-2 text-xs text-amber-900">{b.succession.impliedOwnerStage}</p>
                          )}
                        </div>

                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-medium text-slate-500">Verify owner &amp; age:</span>
                            <a href={b.verifyLinks.googleOwner} target="_blank" rel="noreferrer" className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-200">
                              Google owner ↗
                            </a>
                            <a href={b.verifyLinks.linkedIn} target="_blank" rel="noreferrer" className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-200">
                              LinkedIn ↗
                            </a>
                            <a href={b.recordUrl} target="_blank" rel="noreferrer" className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-200">
                              State record ↗
                            </a>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn-brand py-1 text-xs"
                              disabled={savingId === `${b.recordId}:pipeline`}
                              onClick={() => void saveAreaBusiness(b, "pipeline")}
                            >
                              {savingId === `${b.recordId}:pipeline` ? "Adding…" : "Add to Pipeline & draft letter →"}
                            </button>
                            <button
                              type="button"
                              className="btn-ghost py-1 text-xs"
                              disabled={savingId === `${b.recordId}:screener` || saved === "screener"}
                              onClick={() => void saveAreaBusiness(b, "screener")}
                            >
                              {saved === "screener" ? "✓ Saved to Screener" : savingId === `${b.recordId}:screener` ? "Saving…" : "Save to Screener"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 50-state off-market succession research helper for states without an open Socrata API */}
          <div className="card bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Searching another US state?</div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Live API search currently connects to 7 open-data state registries (NY, TX, CT, CO, OR, IL, CA). For any other state, launch a targeted long-tenure business search or state registry lookup in 1 click:
                </p>
              </div>
              <select className="input w-44 text-xs" value={otherState} onChange={(e) => setOtherState(e.target.value)} aria-label="Other state">
                {US_STATES.map(([code, name]) => (
                  <option key={code} value={code}>{code} — {name}</option>
                ))}
              </select>
            </div>
            {(() => {
              const stName = US_STATES.find(([c]) => c === otherState)?.[1] ?? otherState;
              const indLabel = (BENCHMARKS.find((b) => b.key === aIndustry)?.label ?? aIndustry).split(" (")[0].split(" / ")[0];
              const legacyQ = `"${indLabel}" "${stName}" ("since 198" OR "since 199" OR "family owned" OR "over 25 years" OR "over 30 years") -franchise`;
              const sosQ = `site:.gov "${stName}" business entity search corporation LLC`;
              const licenseQ = `site:.gov "${stName}" "${indLabel}" contractor license lookup`;
              return (
                <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs">
                  <a href={`https://www.google.com/search?q=${encodeURIComponent(legacyQ)}`} target="_blank" rel="noreferrer" className="rounded-lg bg-white p-3 ring-1 ring-slate-200 hover:ring-brand-400">
                    <div className="font-semibold text-slate-900">Find 25+ yr {indLabel} companies in {otherState} ↗</div>
                    <div className="mt-0.5 text-slate-500">Targets independent, family-owned websites mentioning 1980s/1990s founding dates.</div>
                  </a>
                  <a href={`https://www.google.com/search?q=${encodeURIComponent(sosQ)}`} target="_blank" rel="noreferrer" className="rounded-lg bg-white p-3 ring-1 ring-slate-200 hover:ring-brand-400">
                    <div className="font-semibold text-slate-900">{stName} Secretary of State registry ↗</div>
                    <div className="mt-0.5 text-slate-500">Look up official incorporation dates and named corporate officers.</div>
                  </a>
                  <a href={`https://www.google.com/search?q=${encodeURIComponent(licenseQ)}`} target="_blank" rel="noreferrer" className="rounded-lg bg-white p-3 ring-1 ring-slate-200 hover:ring-brand-400">
                    <div className="font-semibold text-slate-900">{stName} trade license board ↗</div>
                    <div className="mt-0.5 text-slate-500">Check licensed contractors &amp; how long they&apos;ve held their license.</div>
                  </a>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
