"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { fmtMoney, fmtPct, fmtX } from "@/lib/format";
import type { DealCheck } from "@/lib/pe";
import { CheckIcon, FitScore, cx } from "../ui";
import type { CheckStatus, Verdict } from "@/lib/types";

type Fit = { score: number; verdict: Verdict; checks: { label: string; status: CheckStatus; detail: string }[] };
type Result = { ok: true; read: { source: string; extraction: "ai" | "rules"; notes: string[] }; check: DealCheck; checkId: string; fit: Fit | null; existingDealId: number | null };

const STEPS = ["Read the deal", "Run the numbers", "PE analyst review", "What to do"];
const money = (n: number | null | undefined) => (n == null ? "—" : fmtMoney(n, { compact: true }));
const pct = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n * 100)}%`);

const TONE: Record<DealCheck["decision"], string> = {
  good: "border-emerald-300 bg-emerald-50 text-emerald-950",
  good_at_lower_price: "border-sky-300 bg-sky-50 text-sky-950",
  risky: "border-amber-300 bg-amber-50 text-amber-950",
  pass: "border-rose-300 bg-rose-50 text-rose-950",
  insufficient: "border-slate-300 bg-slate-50 text-slate-900",
};

function Section({ n, title, sub, children }: { n: number; title: string; sub: string; children: ReactNode }) {
  return (
    <section className="card p-5" id={`step-${n}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-900 text-sm font-semibold text-white">{n}</span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <p className="text-xs text-slate-500">{sub}</p>
        </div>
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
      {rows.map(([k, v]) => (<Fragment key={k}><dt className="text-slate-500">{k}</dt><dd className="font-medium text-slate-900">{v}</dd></Fragment>))}
    </dl>
  );
}

function Dots({ n }: { n: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${n} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (<span key={i} className={cx("h-2 w-2 rounded-full", i <= Math.round(n) ? (n >= 4 ? "bg-emerald-500" : n >= 3 ? "bg-amber-400" : "bg-rose-500") : "bg-slate-200")} />))}
    </span>
  );
}

export function DealCheckApp({ example, aiOn, defaultCash }: { example: string; aiOn: boolean; defaultCash?: number }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [cash, setCash] = useState(defaultCash ? String(defaultCash) : "");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<{ error: string; hint?: string } | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  // Pick up a listing passed from Live Search ("Run Deal Check ->").
  useEffect(() => {
    try {
      const prefill = window.sessionStorage.getItem("underwrite:prefill_check");
      if (prefill) {
        window.sessionStorage.removeItem("underwrite:prefill_check");
        setText(prefill);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  // One request runs all four steps; the stepper shows where it probably is.
  useEffect(() => {
    if (!busy) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), aiOn ? 4000 : 600);
    return () => clearInterval(t);
  }, [busy, aiOn]);

  async function run() {
    setBusy(true);
    setErr(null);
    setRes(null);
    const form = new FormData();
    form.set("text", text);
    form.set("cash", cash);
    if (file) form.set("file", file);
    const r = await fetch("/api/check", { method: "POST", body: form }).catch(() => null);
    const data = r ? await r.json().catch(() => ({ error: "Unexpected response" })) : { error: "Network error" };
    setBusy(false);
    if (!r || !r.ok) return setErr({ error: data.error ?? "Couldn't check this deal", hint: data.hint });
    setRes(data as Result);
    setTimeout(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function pick(f: File | null | undefined) {
    if (!f) return;
    setFile(f);
    setErr(null);
  }

  const c = res?.check;
  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div
          className={cx("rounded-xl border-2 border-dashed p-3 transition", drag ? "border-brand-500 bg-brand-50/40" : "border-slate-200")}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        >
          <textarea
            className="input min-h-36 w-full resize-y border-0 shadow-none focus:ring-0"
            placeholder={"Paste a listing link or the listing text: a broker email, a teaser, a CIM summary…\n\nOr drop a PDF or a screenshot here."}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => { const f = e.clipboardData.files?.[0]; if (f) { e.preventDefault(); pick(f); } }}
          />
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-sm">
            <button type="button" className="btn-ghost" onClick={() => fileRef.current?.click()}>Add PDF or screenshot</button>
            <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
            {file && (<span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{file.name} <button type="button" className="ml-1 text-slate-500 hover:text-slate-900" onClick={() => setFile(null)} aria-label="Remove file">×</button></span>)}
            <button type="button" className="ml-auto text-xs font-medium text-brand-700 hover:underline" onClick={() => { setText(example); setFile(null); }}>Try an example</button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="block text-xs text-slate-500">Your cash for the down payment{defaultCash ? " (from your buy box)" : " (optional)"}</span>
            <span className="mt-1 flex items-center gap-1"><span className="text-slate-500">$</span><input className="input w-40" inputMode="numeric" placeholder="standard 10%" value={cash} onChange={(e) => setCash(e.target.value)} /></span>
          </label>
          <button className="btn-brand ml-auto px-6" disabled={busy || (!text.trim() && !file)} onClick={run}>{busy ? "Checking…" : "Check this deal"}</button>
        </div>
        {!aiOn && (
          <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span>Reading with built-in rules (no AI key set). Add a Claude API key for messy listings, scanned PDFs, screenshots and a written analyst memo.</span>
            <Link href="/settings#ai" className="shrink-0 font-medium text-brand-700 hover:underline">Add API key →</Link>
          </p>
        )}
        {(busy || res) && (
          <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STEPS.map((s, i) => {
              const done = !!res || i < step;
              const now = busy && i === step;
              return (
                <li key={s} className={cx("rounded-lg border px-3 py-2 text-xs", done ? "border-emerald-200 bg-emerald-50 text-emerald-900" : now ? "border-brand-300 bg-brand-50 text-slate-900" : "border-slate-200 text-slate-400")}>
                  <span className="font-semibold">{done ? "✓" : now ? "…" : i + 1}</span> {s}
                </li>
              );
            })}
          </ol>
        )}
        {err && (
          <div className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900">
            <strong>{err.error}</strong>
            {err.hint && <p className="mt-0.5 text-rose-800">{err.hint}</p>}
            {!aiOn && /needs the AI/i.test(`${err.error} ${err.hint ?? ""}`) && (
              <p className="mt-1.5"><Link href="/settings#ai" className="font-medium underline">Add an API key in Settings →</Link></p>
            )}
          </div>
        )}
      </div>

      <div ref={top} />
      {c && res && (
        <>
          <div className={cx("rounded-2xl border-2 p-5", TONE[c.decision])}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-medium uppercase tracking-wide opacity-70">Verdict · {c.facts.title}</div>
                <div className="mt-1 text-2xl font-semibold tracking-tight">{c.decisionLabel}</div>
                <ul className="mt-2 space-y-0.5 text-sm">{c.decisionWhy.slice(0, 3).map((w) => <li key={w}>· {w}</li>)}</ul>
              </div>
              {c.pe.scorecard.grade !== "–" && (<div className="text-center"><div className="text-5xl font-bold leading-none">{c.pe.scorecard.grade}</div><div className="mt-1 text-xs opacity-70">{c.pe.scorecard.overall}/5</div></div>)}
            </div>
            {c.pe.lbo && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  [c.priceEstimated ? "Asking (est.)" : "Asking", money(c.suggestions.ask)],
                  ["Open at", money(c.suggestions.openingOffer)],
                  ["Walk away above", money(c.suggestions.walkAway)],
                  ["Return on your cash", c.pe.lbo.irr != null ? `${pct(c.pe.lbo.irr)} a year` : "Loses money"],
                  ["Pays its loans", fmtX(c.pe.lbo.years[0].dscr)],
                ].map(([k, v]) => (<div key={k} className="rounded-lg bg-white/70 px-3 py-2"><div className="text-[11px] opacity-70">{k}</div><div className="num text-lg font-semibold">{v}</div></div>))}
              </div>
            )}
          </div>

          <AddToPipeline res={res} compact />

          <Section n={1} title="What we read" sub={`From ${res.read.source === "url" ? "the link" : res.read.source === "pdf" ? "the PDF" : res.read.source === "image" ? "the screenshot" : "the text"}, ${res.read.extraction === "ai" ? "read by AI" : "read by rules"}. ${c.pe.qoe.completeness.pct}% of the key facts were there.`}>
            <KV rows={[
              ["Business", `${c.facts.industryLabel}${c.facts.city || c.facts.state ? ` · ${[c.facts.city, c.facts.state].filter(Boolean).join(", ")}` : ""}`],
              ["Asking price", c.priceEstimated ? `not stated (modelled at ${money(c.facts.askingPrice)})` : money(c.facts.askingPrice)],
              ["Revenue", money(c.facts.revenue)],
              ["Cash flow (SDE)", money(c.facts.sde)],
              ["EBITDA", money(c.facts.ebitda)],
              ["Founded · team", `${c.facts.yearEstablished ?? "—"} · ${c.facts.employees ?? "—"} employees`],
              ["Owner's role", c.facts.ownerInvolvement.replace("_", "-")],
              ["Trend · recurring", `${c.facts.revenueTrend} · ${c.facts.recurringRevenue == null ? "unknown" : c.facts.recurringRevenue ? "yes" : "no"}`],
            ]} />
            {c.pe.qoe.completeness.missing.length > 0 && <p className="text-xs text-slate-600"><span className="font-medium">Not in the listing:</span> {c.pe.qoe.completeness.missing.join(", ")}.</p>}
            {c.adjustments.map((n) => <p key={n} className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-900">{n}</p>)}
            {res.read.notes.map((n) => (
              <p key={n} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {n}{" "}
                {!aiOn && /no AI key/i.test(n) && (
                  <Link href="/settings#ai" className="font-semibold underline">Turn on AI reading →</Link>
                )}
              </p>
            ))}
          </Section>

          <Section n={2} title="The numbers" sub="SBA 7(a) financing as a lender would run it: same math every time, no AI.">
            <KV rows={[
              ["Your cash in", `${money(c.numbers.financing.buyerCash)} (${c.numbers.structure.buyerCashPct}% of the project)`],
              ["Seller note", money(c.numbers.financing.sellerNote)],
              ["SBA loan", `${money(c.numbers.financing.sbaLoan)} at ${fmtPct(c.numbers.financing.sbaRate, 2)}, ${c.numbers.structure.sbaYears} years`],
              ["Loan payments", `${money(c.numbers.financing.annualDebtService)} a year`],
              [
                "Pays its loans (DSCR)",
                `${fmtX(c.numbers.financing.dscr)} after paying ${money(c.numbers.structure.ownerSalary)} a year to run it · lenders want 1.25x` +
                  (c.pe.lbo?.years[0].dscr != null && c.numbers.financing.dscr != null && Math.abs(c.pe.lbo.years[0].dscr - c.numbers.financing.dscr) >= 0.05
                    ? ` (Step 3 uses ${fmtX(c.pe.lbo.years[0].dscr)} after earnings adjustments)`
                    : ""),
              ],
              ["Price vs industry", c.numbers.valuation.sdeMultiple ? `${fmtX(c.numbers.valuation.sdeMultiple)} cash flow vs ${fmtX(c.numbers.valuation.benchmark.low)}–${fmtX(c.numbers.valuation.benchmark.high)} typical` : "—"],
            ]} />
            {c.numbers.flags.length > 0 && (
              <ul className="space-y-1.5">
                {c.numbers.flags.slice(0, 6).map((f) => (<li key={f.title} className="text-sm"><span className={cx("mr-2 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase", f.severity === "critical" || f.severity === "high" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800")}>{f.severity}</span><span className="font-medium">{f.title}</span> <span className="text-slate-600">{f.detail}</span></li>))}
              </ul>
            )}
          </Section>

          <Section n={3} title="PE analyst review" sub={`What an investment committee asks: is the cash flow real, what do you earn, what breaks it. ${c.memo.source === "ai" ? "Memo by the AI analyst; every number from the model." : "Memo written from the numbers (AI analyst not used)."}`}>
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-800">{c.memo.thesis}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div><div className="text-xs font-semibold text-emerald-800">Why it could work</div><ul className="mt-1 space-y-1 text-sm text-slate-700">{c.memo.bull.map((b) => <li key={b}>+ {b}</li>)}</ul></div>
                <div><div className="text-xs font-semibold text-rose-800">Why it could fail</div><ul className="mt-1 space-y-1 text-sm text-slate-700">{c.memo.bear.map((b) => <li key={b}>− {b}</li>)}</ul></div>
              </div>
            </div>
            <table className="w-full text-sm">
              <tbody>{c.pe.scorecard.lines.map((l) => (<tr key={l.key} className="border-t border-slate-100 align-top"><td className="py-2 pr-3 font-medium">{l.label}</td><td className="py-2 pr-3"><Dots n={l.score} /></td><td className="py-2 text-slate-600">{l.why}</td></tr>))}</tbody>
            </table>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <div className="section-title">Quality of earnings</div>
                <KV rows={[
                  ["Stated cash flow", money(c.pe.qoe.reportedSde)],
                  ["Haircut", c.pe.qoe.haircutPct ? `${c.pe.qoe.haircutPct}%` : "none"],
                  ["Cash flow we underwrite", money(c.pe.qoe.underwritableSde)],
                  ["Pay for whoever runs it (you or a manager)", money(c.pe.qoe.managerCost)],
                  [
                    "EBITDA after the manager",
                    c.pe.qoe.reportedEbitda != null &&
                    c.pe.qoe.underwritableSde != null &&
                    c.pe.qoe.underwritableEbitda != null &&
                    c.pe.qoe.underwritableEbitda < c.pe.qoe.underwritableSde - c.pe.qoe.managerCost
                      ? `${money(c.pe.qoe.underwritableEbitda)} (capped at stated EBITDA)`
                      : money(c.pe.qoe.underwritableEbitda),
                  ],
                ]} />
                {c.pe.qoe.haircutReasons.map((r) => <p key={r} className="mt-1 text-xs text-slate-600">· {r}</p>)}
              </div>
              {c.pe.stress && (
                <div>
                  <div className="section-title">Stress tests</div>
                  <ul className="mt-1 space-y-1 text-sm">{c.pe.stress.cases.map((s) => (<li key={s.name} className="flex justify-between gap-2"><span>{s.name}</span><span className={cx("num font-medium", s.result === "bankable" ? "text-emerald-700" : s.result === "survives" ? "text-amber-700" : "text-rose-700")}>{fmtX(s.dscr)} · {s.result}</span></li>))}</ul>
                  {c.pe.stress.breakevenRevenueDrop != null && <p className="mt-2 text-xs text-slate-600">Revenue can fall <strong>{pct(c.pe.stress.breakevenRevenueDrop)}</strong> before the loans stop being covered.</p>}
                </div>
              )}
            </div>
            {c.pe.lbo && (
              <div>
                <div className="section-title">Five years of ownership</div>
                <div className="mt-1 overflow-x-auto">
                  <table className="w-full min-w-[480px] text-right text-xs num">
                    <thead className="text-slate-500"><tr><th className="py-1 text-left font-medium">Year</th>{c.pe.lbo.years.map((y) => <th key={y.year} className="font-medium">{y.year}</th>)}</tr></thead>
                    <tbody>
                      {([["Cash flow (SDE)", "sde"], ["EBITDA after manager", "ebitda"], ["Loan payments", "debtService"], ["Tax", "tax"], ["Cash to you", "cashToEquity"], ["Loans left", "debtEnd"]] as const).map(([label, k]) => (
                        <tr key={k} className="border-t border-slate-100"><td className="py-1 text-left text-slate-600">{label}</td>{c.pe.lbo!.years.map((y) => <td key={y.year}>{money(y[k])}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Put in {money(c.pe.lbo.equity)}; sell in year 5 for about {money(c.pe.lbo.exitValue)} ({c.pe.lbo.exitSdeMultiple.toFixed(1)}x, no higher than today).{" "}
                  {c.pe.lbo.irr == null || c.pe.lbo.irr < 0 || (c.pe.lbo.moic ?? 0) < 1
                    ? "At this price and cash flow, the deal loses money over 5 years — leverage works against you when cash flow doesn't cover the debt."
                    : `You get back ${c.pe.lbo.moic?.toFixed(1)}x your money, ${pct(c.pe.lbo.irr)} a year.${c.pe.lbo.irr >= 0.25 ? " Returns look high because the bank lends about 80% of the price: that leverage is also the risk." : ""}`}
                </p>
              </div>
            )}
          </Section>

          <Section n={4} title="What to do" sub="Offer, structure and the checks that would change the answer. Prices computed by the model, not the AI.">
            {c.suggestions.anchors.length > 0 && (
              <div>
                <div className="section-title">What to offer</div>
                {c.suggestions.openingOffer != null && c.suggestions.walkAway != null ? (
                  <p className="mt-1 text-sm">Open around <strong>{money(c.suggestions.openingOffer)}</strong>. Walk away above <strong>{money(c.suggestions.walkAway)}</strong>. Asking: {money(c.suggestions.ask)}.</p>
                ) : (
                  <p className="mt-1 text-sm">No bankable offer price at this cash flow — after paying someone to run it, earnings don&apos;t cover debt. Asking: {money(c.suggestions.ask)}.</p>
                )}
                <ul className="mt-2 space-y-1 text-xs text-slate-600">{c.suggestions.anchors.map((a) => <li key={a.label} className="flex justify-between gap-3"><span>{a.label} <span className="text-slate-400">· {a.why}</span></span><span className="num shrink-0 font-medium text-slate-900">{money(a.price)}</span></li>)}</ul>
              </div>
            )}
            <div>
              <div className="section-title">How to structure it</div>
              <ul className="mt-1 space-y-2 text-sm">{c.suggestions.structure.map((t) => <li key={t.term}><span className="font-medium">{t.term}:</span> {t.suggestion}. <span className="text-xs text-slate-500">{t.why}</span></li>)}</ul>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <div className="section-title">Check before an offer</div>
                <ul className="mt-1 space-y-1 text-sm">{c.suggestions.diligence.filter((d) => d.when === "before_loi").map((d) => <li key={d.item}>☐ {d.item} <span className="text-xs text-slate-500">{d.why}</span></li>)}</ul>
                <div className="section-title mt-3">Then in due diligence</div>
                <ul className="mt-1 space-y-1 text-sm">{c.suggestions.diligence.filter((d) => d.when === "diligence").map((d) => <li key={d.item}>☐ {d.item}</li>)}</ul>
              </div>
              <div>
                <div className="section-title">Ask the seller or broker</div>
                <ol className="mt-1 list-decimal space-y-1 pl-4 text-sm">{c.memo.questions.map((q) => <li key={q}>{q}</li>)}</ol>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div><div className="section-title">What has to be true</div><ul className="mt-1 space-y-1 text-sm">{c.suggestions.mustBeTrue.map((x) => <li key={x}>· {x}</li>)}</ul></div>
              <div><div className="section-title">How to make it worth more</div><ul className="mt-1 space-y-1 text-sm">{c.suggestions.levers.map((x) => <li key={x}>· {x}</li>)}</ul></div>
            </div>
          </Section>

          <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
            <summary className="cursor-pointer font-medium">Assumptions behind these numbers</summary>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">{c.assumptions.map((a) => <li key={a}>· {a}</li>)}</ul>
          </details>
          <AddToPipeline res={res} />
        </>
      )}
      <p className="text-xs text-slate-500">Educational analysis, not investment, legal or tax advice. Nothing is saved until you add the deal to your pipeline.</p>
    </div>
  );
}

/** Fit with your buy box, and one click to put the deal in your pipeline (it then gets its path, checklist and drafts). */
function AddToPipeline({ res, compact }: { res: Result; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [dealId, setDealId] = useState<number | null>(res.existingDealId);
  const add = async () => {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/deals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checkId: res.checkId }) });
    const data = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(data.error ?? "Couldn't add it");
    setDealId(data.id);
    router.push(`/deals/${data.id}/path`);
  };
  const fit = res.fit;
  const misses = fit?.checks.filter((c) => c.status === "fail" || c.status === "warn") ?? [];
  return (
    <div className={cx("card flex flex-wrap items-center gap-4 p-4", !compact && "bg-slate-50")}>
      {fit ? (
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <FitScore score={fit.score} size={44} />
          <div className="min-w-0 text-sm">
            <div className="font-medium text-slate-900">Fit with your buy box: {fit.score}/100</div>
            {misses.length ? (
              <ul className="mt-0.5 space-y-0.5 text-xs text-slate-600">
                {misses.slice(0, compact ? 2 : 4).map((c) => (<li key={c.label} className="flex items-start gap-1.5"><CheckIcon status={c.status} /><span><span className="font-medium">{c.label}:</span> {c.detail}</span></li>))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">Passes every check in your buy box.</p>
            )}
          </div>
        </div>
      ) : (
        <p className="flex-1 text-sm text-slate-600">Set up <Link href="/start" className="text-brand-700 underline">your buy box</Link> to see how this fits what you want.</p>
      )}
      <div className="flex flex-col items-end gap-1">
        {dealId ? (
          <Link href={`/deals/${dealId}/path`} className="btn-ghost text-emerald-700">In your pipeline → open</Link>
        ) : (
          <button className="btn-brand" disabled={busy} onClick={add}>{busy ? "Adding…" : "Add to pipeline"}</button>
        )}
        {!dealId && !compact && <span className="text-[11px] text-slate-500">Get the next step, a checklist for every stage and drafted messages.</span>}
        {err && <span className="text-xs text-rose-700">{err}</span>}
      </div>
    </div>
  );
}
