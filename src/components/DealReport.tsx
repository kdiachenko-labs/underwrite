"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeDeal } from "@/lib/engine/analyze";
import { maxPriceForDscr } from "@/lib/engine/financing";
import { buildPlaybook, type Playbook } from "@/lib/engine/playbook";
import { SBA_RULES } from "@/lib/config/sba";
import { fmtMoney, fmtPct, fmtX, fmtYears } from "@/lib/format";
import type { AiReview, BuyBox, DealFacts, Flag, Structure } from "@/lib/types";
import type { DealRecord } from "@/lib/server/db";
import { Explain } from "./Explain";
import { FactsEditor } from "./FactsEditor";
import { CheckIcon, FitScore, SeverityBadge, Stat, VERDICT_META, VerdictBadge, cx } from "./ui";

function useDebouncedSave(id: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (body: object, delay = 600) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      fetch(`/api/deals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    }, delay);
  };
}

export function DealReport({ deal, buyBox: bb, aiEnabled }: { deal: DealRecord; buyBox: BuyBox; aiEnabled: boolean }) {
  const first = bb.experience === "first_time";
  const [facts, setFacts] = useState<DealFacts>(deal.facts);
  const [overrides, setOverrides] = useState<Partial<Structure>>(deal.structure ?? {});
  const [review, setReview] = useState<AiReview | null>(deal.review);
  const [reviewState, setReviewState] = useState<"idle" | "loading" | "error">("idle");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [showFacts, setShowFacts] = useState(deal.extraction === "rules");
  const save = useDebouncedSave(deal.id);

  const a = useMemo(() => analyzeDeal(facts, bb, overrides), [facts, bb, overrides]);
  const s = a.structure;
  const f = a.financing;
  const playbook = useMemo(() => buildPlaybook(a, bb), [a, bb]);
  const maxPrice = useMemo(() => maxPriceForDscr(s, facts.sde, facts.revenue, SBA_RULES.dscrLenderTarget), [s, facts.sde, facts.revenue]);

  const setStructure = (patch: Partial<Structure>) => {
    const next = { ...overrides, ...patch };
    setOverrides(next);
    save({ structure: next });
  };
  const resetStructure = () => {
    setOverrides({});
    save({ structure: null }, 0);
  };
  const updateFacts = (next: DealFacts) => {
    setFacts(next);
    save({ facts: next });
  };

  const runReview = async () => {
    setReviewState("loading");
    setReviewError(null);
    try {
      const res = await fetch(`/api/deals/${deal.id}/review`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review failed");
      setReview(data.review);
      setReviewState("idle");
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : "Review failed");
      setReviewState("error");
    }
  };

  const autoRan = useRef(false);
  useEffect(() => {
    if (!review && aiEnabled && !autoRan.current && facts.askingPrice && facts.sde) {
      autoRan.current = true;
      runReview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allFlags: Flag[] = [
    ...a.flags,
    ...(review?.risks ?? []).map((r) => ({ ...r, source: "ai" as const })),
  ].sort((x, y) => ["critical", "high", "medium", "low"].indexOf(x.severity) - ["critical", "high", "medium", "low"].indexOf(y.severity));

  const vm = VERDICT_META[a.verdict];
  const usable = bb.liquidCash - bb.personalReserve;
  const structureEdited = Object.keys(overrides).length > 0;

  return (
    <div className="space-y-6">
      {deal.extractionNote && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {deal.extractionNote}{" "}
          <button className="font-medium underline" onClick={() => setShowFacts(true)}>Review the numbers</button>
        </div>
      )}

      {/* Verdict banner */}
      <div className={cx("card overflow-hidden")}>
        <div className="grid gap-0 lg:grid-cols-[1.2fr_2fr]">
          <div className={cx("flex items-center gap-4 p-5", a.verdict === "pursue" ? "bg-emerald-50" : a.verdict === "pass" ? "bg-rose-50" : "bg-amber-50")}>
            <FitScore score={a.fit.score} size={72} />
            <div>
              <VerdictBadge verdict={a.verdict} size="lg" />
              <div className="mt-1.5 text-sm font-medium text-slate-800">{vm.blurb}</div>
              <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                {a.verdictReasons.slice(0, 4).map((r) => (<li key={r}>• {r}</li>))}
              </ul>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3 xl:grid-cols-6">
            <Stat label="Asking price" value={fmtMoney(facts.askingPrice, { compact: true })} sub={s.purchasePrice !== facts.askingPrice ? `modelled at ${fmtMoney(s.purchasePrice, { compact: true })}` : undefined} />
            <Stat label={<Explain k="sde" show={first}>SDE</Explain>} value={fmtMoney(facts.sde, { compact: true })} sub={a.valuation.sdeMargin != null ? `${fmtPct(a.valuation.sdeMargin)} margin` : undefined} />
            <Stat label={<Explain k="multiple" show={first}>Multiple</Explain>} value={fmtX(a.valuation.sdeMultiple)} sub={`typical ${fmtX(a.valuation.benchmark.low)}–${fmtX(a.valuation.benchmark.high)}`} tone={a.valuation.position === "above" ? "bad" : a.valuation.position === "below" ? "warn" : "good"} />
            <Stat label={<Explain k="dscr" show={first}>DSCR</Explain>} value={fmtX(f.dscr)} sub="SBA minimum 1.25x" tone={f.dscr == null ? undefined : f.dscr >= 1.25 ? "good" : f.dscr >= 1.0 ? "warn" : "bad"} />
            <Stat label="Cash to close" value={fmtMoney(f.buyerCash, { compact: true })} sub={`you have ${fmtMoney(usable, { compact: true })}`} tone={f.buyerCash <= usable ? "good" : "bad"} />
            <Stat label="Yours after debt" value={fmtMoney(f.annualCashAfterDebt, { compact: true })} sub={`/yr + ${fmtMoney(s.ownerSalary, { compact: true })} salary`} tone={f.annualCashAfterDebt > 0 ? "good" : "bad"} />
          </div>
        </div>
      </div>

      {/* AI summary */}
      <AiSummary review={review} playbook={playbook} state={reviewState} error={reviewError} aiEnabled={aiEnabled} first={first} onRun={runReview} />

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        {/* LEFT: Financing */}
        <div className="space-y-6">
          <div className="card p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="section-title">SBA financing model</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  <Explain k="sba" show={first}>SBA 7(a)</Explain> · {s.sbaYears}-yr term · prime {fmtPct(s.primeRate, 2)} + {fmtPct(f.sbaRate - s.primeRate, 2)} = {fmtPct(f.sbaRate, 2)}. Drag the sliders to try structures.
                </p>
              </div>
              {structureEdited && <button className="text-xs font-medium text-brand-700 hover:underline" onClick={resetStructure}>Reset</button>}
            </div>

            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Slider label="Purchase price" value={s.purchasePrice} min={Math.round((facts.askingPrice ?? 500_000) * 0.5)} max={Math.round((facts.askingPrice ?? 500_000) * 1.2)} step={5_000} fmt={(v) => fmtMoney(v)} onChange={(v) => setStructure({ purchasePrice: v })} />
              <Slider label={<Explain k="equity" show={first}>Your cash</Explain>} value={s.buyerCashPct} min={5} max={40} step={1} fmt={(v) => `${v}% · ${fmtMoney((f.projectCost * v) / 100, { compact: true })}`} onChange={(v) => setStructure({ buyerCashPct: v })} />
              <Slider label={<Explain k="sellerNote" show={first}>Seller note</Explain>} value={s.sellerNotePct} min={0} max={30} step={1} fmt={(v) => `${v}% · ${fmtMoney((s.purchasePrice * v) / 100, { compact: true })}`} onChange={(v) => setStructure({ sellerNotePct: v })} />
              <Slider label="Your salary (or manager)" value={s.ownerSalary} min={0} max={300_000} step={5_000} fmt={(v) => fmtMoney(v)} onChange={(v) => setStructure({ ownerSalary: v })} />
              <Slider label={<Explain k="workingCapital" show={first}>Working capital</Explain>} value={s.workingCapital} min={0} max={Math.max(300_000, s.workingCapital)} step={5_000} fmt={(v) => fmtMoney(v)} onChange={(v) => setStructure({ workingCapital: v })} />
              <Slider label="Capex reserve / yr" value={s.capexReserve} min={0} max={200_000} step={5_000} fmt={(v) => fmtMoney(v)} onChange={(v) => setStructure({ capexReserve: v })} />
            </div>
            <label className="mt-4 flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={s.sellerNoteStandby} onChange={(e) => setStructure({ sellerNoteStandby: e.target.checked })} />
              <span>
                Seller note on <Explain k="standby" show={first}>full standby</Explain> — no payments during the SBA term; counts toward up to half of the 10% injection.
              </span>
            </label>
            {!f.meetsEquityRule && (
              <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                Equity injection is {fmtPct(f.equityInjectionPct, 1)} — SBA requires at least 10% of project cost (a standby seller note can cover up to half).
              </div>
            )}

            <div className="mt-5 grid gap-5 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div>
                <div className="label">Sources &amp; uses</div>
                <table className="num w-full text-sm">
                  <tbody>
                    <Tr k="Purchase price" v={fmtMoney(s.purchasePrice)} />
                    <Tr k="Working capital" v={fmtMoney(s.workingCapital)} />
                    <Tr k={`Closing costs (${s.closingCostPct}%)`} v={fmtMoney(f.closingCosts)} />
                    <Tr k="Total project" v={fmtMoney(f.projectCost)} strong />
                    <tr><td colSpan={2} className="pt-2" /></tr>
                    <Tr k="Your cash" v={fmtMoney(f.buyerCash)} />
                    <Tr k={`Seller note${s.sellerNoteStandby ? " (standby)" : ""}`} v={fmtMoney(f.sellerNote)} />
                    <Tr k="SBA loan" v={fmtMoney(f.sbaLoanBase)} />
                    <Tr k="+ SBA guarantee fee (financed)" v={fmtMoney(f.guaranteeFee)} muted />
                  </tbody>
                </table>
              </div>
              <div>
                <div className="label">Annual cash flow</div>
                <table className="num w-full text-sm">
                  <tbody>
                    <Tr k="SDE" v={fmtMoney(facts.sde)} />
                    <Tr k="− Your salary" v={fmtMoney(-s.ownerSalary)} />
                    {s.capexReserve > 0 && <Tr k="− Capex reserve" v={fmtMoney(-s.capexReserve)} />}
                    <Tr k="= Cash for debt" v={fmtMoney(f.adjustedCashFlow)} strong />
                    <Tr k={`− SBA (${fmtMoney(f.sbaMonthlyPayment)}/mo)`} v={fmtMoney(-f.sbaMonthlyPayment * 12)} />
                    <Tr k={`− Seller note (${fmtMoney(f.sellerNoteMonthlyPayment)}/mo)`} v={fmtMoney(-f.sellerNoteMonthlyPayment * 12)} />
                    <Tr k="= Left for you" v={fmtMoney(f.annualCashAfterDebt)} strong tone={f.annualCashAfterDebt >= 0 ? "good" : "bad"} />
                  </tbody>
                </table>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Stat label={<Explain k="cashOnCash" show={first}>Cash-on-cash</Explain>} value={f.cashOnCash != null ? fmtPct(f.cashOnCash * 100) : "—"} />
                  <Stat label="Cash payback" value={fmtYears(f.paybackYears)} />
                </div>
              </div>
            </div>

            <DscrBar dscr={f.dscr} />

            {maxPrice != null && facts.askingPrice != null && (
              <div className={cx("mt-4 rounded-lg px-4 py-3 text-sm", maxPrice >= facts.askingPrice ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900")}>
                <span className="font-semibold">Max price that still hits 1.25x DSCR: {fmtMoney(maxPrice)}</span>
                {maxPrice >= facts.askingPrice
                  ? a.valuation.position === "above"
                    ? ` — financing isn't the constraint here, value is: the asking price is already above the fair range (${fmtMoney(a.valuation.fairPriceLow, { compact: true })}–${fmtMoney(a.valuation.fairPriceHigh, { compact: true })}).`
                    : ` — ${fmtMoney(maxPrice - facts.askingPrice, { compact: true })} of headroom above the asking price with this structure.`
                  : ` — ${fmtMoney(facts.askingPrice - maxPrice, { compact: true })} below asking. ${first ? "That's a reasonable anchor for your offer, or ask for a bigger seller note." : "Use as an LOI anchor or restructure with more seller paper."}`}
              </div>
            )}
          </div>

          {/* Valuation */}
          <div className="card p-5">
            <h2 className="section-title">Is the price fair?</h2>
            <p className="mt-0.5 text-xs text-slate-500">Asking price vs typical <Explain k="multiple" show={first}>SDE multiples</Explain> for {a.valuation.industryLabel}.</p>
            <ValuationBar low={a.valuation.benchmark.low} median={a.valuation.benchmark.median} high={a.valuation.benchmark.high} value={a.valuation.sdeMultiple} />
            <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
              <Stat label="Fair range (stated SDE)" value={a.valuation.fairPriceLow != null ? `${fmtMoney(a.valuation.fairPriceLow, { compact: true })}–${fmtMoney(a.valuation.fairPriceHigh, { compact: true })}` : "—"} />
              <Stat label="SDE margin" value={fmtPct(a.valuation.sdeMargin)} sub={`typical ${a.valuation.typicalMargin.low}–${a.valuation.typicalMargin.high}%`} />
              <Stat label="Revenue multiple" value={fmtX(f.revenueMultiple)} />
            </div>
            {first && (
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Fair value assumes the stated SDE is real. Ask for 3 years of tax returns and check every <Explain k="addBacks">add-back</Explain> — that&apos;s where most overpaying happens.
              </p>
            )}
          </div>
        </div>

        {/* RIGHT: fit + flags */}
        <div className="space-y-6">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="section-title">Fit with your buy box</h2>
              <Link href="/buy-box" className="text-xs font-medium text-brand-700 hover:underline">Edit buy box</Link>
            </div>
            <ul className="space-y-2.5">
              {a.fit.checks.map((c) => (
                <li key={c.key} className="flex gap-2.5 text-sm">
                  <CheckIcon status={c.status} />
                  <div>
                    <div className="font-medium text-slate-800">{c.label}</div>
                    <div className="text-xs text-slate-500">{c.detail}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-5">
            <h2 className="section-title">Red flags &amp; risks <span className="ml-1 text-xs font-normal text-slate-400">{allFlags.length}</span></h2>
            {allFlags.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No flags found. Still verify everything in due diligence.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {allFlags.map((fl, i) => (
                  <li key={i} className="text-sm">
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={fl.severity} />
                      <span className="font-medium text-slate-800">{fl.title}</span>
                      {fl.source === "ai" && <span className="text-[10px] uppercase tracking-wide text-violet-600">AI</span>}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{fl.detail}</p>
                  </li>
                ))}
              </ul>
            )}
            {!review && aiEnabled && reviewState === "loading" && <p className="mt-3 text-xs text-slate-400">AI is reviewing the listing for more risks…</p>}
          </div>

          {(review?.strengths ?? playbook.strengths).length > 0 && (
            <div className="card p-5">
              <h2 className="section-title">What&apos;s good</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {(review?.strengths ?? playbook.strengths).map((x, i) => (<li key={i} className="flex gap-2"><span className="text-emerald-600">✓</span>{x}</li>))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ListCard title="Questions to ask the broker" items={review?.brokerQuestions ?? playbook.brokerQuestions} numbered copy />
        <ListCard title="Missing information" sub="Get these before an LOI" items={review?.missingInfo ?? playbook.missingInfo} />
        <ListCard title="Next steps" items={review?.nextSteps ?? playbook.nextSteps} numbered />
      </div>

      {/* Facts editor */}
      <div className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="section-title">Numbers from the listing</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {deal.extraction === "ai" ? "Extracted by AI — check them against the listing." : deal.extraction === "rules" ? "Parsed with rules — please check every field." : "From the sample listing."} Edit anything and the analysis updates instantly.
            </p>
          </div>
          <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setShowFacts((v) => !v)}>{showFacts ? "Hide" : "Review & edit"}</button>
        </div>
        {showFacts && <FactsEditor facts={facts} onChange={updateFacts} />}
      </div>

      <div>
        <details className="card p-5">
          <summary className="section-title cursor-pointer">Original listing text</summary>
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-xs leading-relaxed text-slate-600">{deal.listingText}</pre>
        </details>
      </div>
    </div>
  );
}

function AiSummary({ review, playbook, state, error, aiEnabled, first, onRun }: { review: AiReview | null; playbook: Playbook; state: "idle" | "loading" | "error"; error: string | null; aiEnabled: boolean; first: boolean; onRun: () => void }) {
  if (review)
    return (
      <div className="card border-violet-200 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-violet-600">AI analyst&apos;s take</div>
            <p className="mt-1 text-[15px] leading-relaxed text-slate-800">{review.summary}</p>
            {first && review.plainEnglish && (
              <div className="mt-3 rounded-lg bg-violet-50 p-3 text-sm leading-relaxed text-slate-700">
                <div className="mb-1 text-xs font-semibold text-violet-700">In plain English</div>
                {review.plainEnglish}
              </div>
            )}
          </div>
          <button className="btn-ghost shrink-0 px-3 py-1.5 text-xs" onClick={onRun} disabled={state === "loading"}>{state === "loading" ? "Re-running…" : "Re-run"}</button>
        </div>
        <div className="mt-2 text-[11px] text-slate-400">Generated {new Date(review.generatedAt).toLocaleString()} · {review.model} · educational, not advice</div>
      </div>
    );
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Bottom line</div>
          <p className="mt-1 text-[15px] leading-relaxed text-slate-800">{playbook.summary}</p>
          {first && (
            <div className="mt-3 rounded-lg bg-brand-50 p-3 text-sm leading-relaxed text-slate-700">
              <div className="mb-1 text-xs font-semibold text-brand-700">In plain English</div>
              {playbook.plainEnglish}
            </div>
          )}
        </div>
        {aiEnabled && state !== "loading" && (
          <button className="btn-primary shrink-0" onClick={onRun}>{state === "error" ? "Retry AI review" : "Get AI review"}</button>
        )}
      </div>
      <div className="mt-3 text-xs">
        {state === "loading" && (
          <span className="flex items-center gap-2 text-slate-500">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
            An AI analyst is reviewing this deal{first ? " and writing it up in plain English" : ""}… (~20–40 s)
          </span>
        )}
        {state === "error" && <span className="text-amber-700">AI review unavailable: {error} Showing the built-in analysis instead.</span>}
        {!aiEnabled && (
          <span className="text-slate-400">
            Built-in analysis. <Link href="/settings#ai" className="text-brand-700 underline">Add an API key in Settings</Link> for an AI analyst review.
          </span>
        )}
      </div>
    </div>
  );
}

function ListCard({ title, sub, items, numbered, copy }: { title: string; sub?: string; items: string[]; numbered?: boolean; copy?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="section-title">{title}</h2>
          {sub && <p className="text-xs text-slate-500">{sub}</p>}
        </div>
        {copy && (
          <button
            className="text-xs font-medium text-brand-700 hover:underline"
            onClick={() => {
              navigator.clipboard.writeText(items.map((x, i) => `${i + 1}. ${x}`).join("\n"));
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
      <ol className="mt-3 space-y-2 text-sm text-slate-700">
        {items.map((x, i) => (
          <li key={i} className="flex gap-2">
            <span className="num w-4 shrink-0 text-slate-400">{numbered ? `${i + 1}.` : "•"}</span>
            <span>{x}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Slider({ label, value, min, max, step, fmt, onChange }: { label: React.ReactNode; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="label mb-0">{label}</span>
        <span className="num text-sm font-semibold text-slate-900">{fmt(value)}</span>
      </div>
      <input type="range" className="mt-1.5 w-full" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Tr({ k, v, strong, muted, tone }: { k: string; v: string; strong?: boolean; muted?: boolean; tone?: "good" | "bad" }) {
  return (
    <tr className={cx(strong && "border-t border-slate-100 font-semibold", muted && "text-slate-400")}>
      <td className="py-1 pr-2 text-slate-600">{k}</td>
      <td className={cx("py-1 text-right", tone === "good" && "text-emerald-700", tone === "bad" && "text-rose-700")}>{v}</td>
    </tr>
  );
}

function DscrBar({ dscr }: { dscr: number | null }) {
  const max = 2.5;
  const pos = dscr == null ? null : Math.round(Math.min(1, Math.max(0, dscr / max)) * 1000) / 1000;
  return (
    <div className="mt-5">
      <div className="label">Debt coverage <span className="normal-case tracking-normal text-slate-400">· red = can&apos;t pay · amber = under the SBA 1.25 minimum · green = meets it</span></div>
      <div className="relative mt-2 h-3 rounded-full" style={{ background: "linear-gradient(to right, #fecdd3 0%, #fecdd3 40%, #fde68a 40%, #fde68a 50%, #a7f3d0 50%, #6ee7b7 100%)" }}>
        {pos != null && <div className="absolute -top-1 h-5 w-1 rounded bg-slate-900" style={{ left: `calc(${pos * 100}% - 2px)` }} />}
      </div>
      <div className="num relative mt-1 h-4 text-[10px] text-slate-500">
        <span className="absolute" style={{ left: 0 }}>0x</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${(1.0 / max) * 100}%` }}>1.0</span>
        <span className="absolute -translate-x-1/2 font-semibold text-slate-700" style={{ left: `${(1.25 / max) * 100}%` }}>1.25</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${(1.5 / max) * 100}%` }}>1.5</span>
        <span className="absolute right-0">2.5x+</span>
      </div>
    </div>
  );
}

function ValuationBar({ low, median, high, value }: { low: number; median: number; high: number; value: number | null }) {
  const lo = Math.max(0, low - 1.5);
  const hi = high + 1.5;
  const p = (x: number) => Math.round(((Math.min(hi, Math.max(lo, x)) - lo) / (hi - lo)) * 1000) / 10;
  return (
    <div className="mt-5">
      <div className="relative h-3 rounded-full bg-slate-100">
        <div className="absolute h-3 rounded-full bg-brand-200" style={{ left: `${p(low)}%`, width: `${p(high) - p(low)}%` }} />
        <div className="absolute h-3 w-0.5 bg-brand-700" style={{ left: `${p(median)}%` }} />
        {value != null && (
          <div className="absolute -top-6 -translate-x-1/2 text-center" style={{ left: `${p(value)}%` }}>
            <div className="num whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">{fmtX(value)} asking</div>
            <div className="mx-auto h-4 w-0.5 bg-slate-900" />
          </div>
        )}
      </div>
      <div className="num relative mt-1 h-4 text-[10px] text-slate-500">
        <span className="absolute -translate-x-1/2" style={{ left: `${p(low)}%` }}>{fmtX(low)}</span>
        <span className="absolute -translate-x-1/2 font-semibold text-brand-700" style={{ left: `${p(median)}%` }}>{fmtX(median)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${p(high)}%` }}>{fmtX(high)}</span>
      </div>
    </div>
  );
}

