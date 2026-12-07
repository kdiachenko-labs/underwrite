import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { analyzeDeal } from "@/lib/engine/analyze";
import { maxPriceForDscr } from "@/lib/engine/financing";
import { buildPlaybook } from "@/lib/engine/playbook";
import { SBA_RULES } from "@/lib/config/sba";
import { fmtMoney, fmtPct, fmtX, fmtYears } from "@/lib/format";
import { DealHeader } from "@/components/DealHeader";
import { getBuyBox, getDeal, getOwnerName } from "@/lib/server/db";

const VERDICT_TXT = { pursue: "PURSUE", dig_deeper: "DIG DEEPER", pass: "PASS" } as const;

export default async function MemoPage({ params }: { params: Promise<{ id: string }> }) {
  const [deal, bb, owner] = await Promise.all([getDeal(Number((await params).id)), getBuyBox(), getOwnerName()]);
  if (!deal) notFound();
  const a = analyzeDeal(deal.facts, bb, deal.structure ?? undefined);
  const pb = buildPlaybook(a, bb);
  const r = deal.review;
  const { facts, financing: f, structure: s, valuation: v } = a;
  const maxPrice = maxPriceForDscr(s, facts.sde, facts.revenue, SBA_RULES.dscrLenderTarget);
  const flags = [...a.flags, ...(r?.risks ?? []).map((x) => ({ ...x, source: "ai" as const }))];

  return (
    <div className="space-y-5">
    <DealHeader deal={deal} verdict={a.verdict} tab="memo" />
    <div className="flex items-center justify-between print:hidden">
      <p className="text-sm text-slate-600">A one-page screening memo for a lender, partner or adviser. Print it or save it as a PDF.</p>
      <PrintButton />
    </div>
    <div className="mx-auto max-w-[820px] bg-white p-10 text-[13px] leading-relaxed text-slate-800 shadow-sm print:max-w-none print:p-0 print:shadow-none">

      <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Acquisition screening memo</div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">{facts.title}</h1>
          <div className="text-slate-600">
            {facts.industryLabel} · {facts.city && facts.state ? `${facts.city}, ${facts.state}` : facts.state ?? "Location n/a"}
            {facts.yearEstablished ? ` · Est. ${facts.yearEstablished}` : ""}
            {facts.employees != null ? ` · ${facts.employees} employees` : ""}
          </div>
        </div>
        <div className="text-right">
          <div className="rounded border-2 border-slate-900 px-3 py-1 text-sm font-bold tracking-wide">{VERDICT_TXT[a.verdict]}</div>
          <div className="mt-1 text-[11px] text-slate-500">Buy-box fit {a.fit.score}/100</div>
        </div>
      </div>

      <section className="mt-4">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Summary</h2>
        <p className="mt-1">{r?.summary ?? pb.summary}</p>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-6">
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Key figures</h2>
          <table className="num mt-1 w-full">
            <tbody>
              <M k="Asking price" v={fmtMoney(facts.askingPrice)} />
              <M k="Modelled purchase price" v={fmtMoney(s.purchasePrice)} />
              <M k="Revenue" v={fmtMoney(facts.revenue)} />
              <M k="SDE (stated)" v={fmtMoney(facts.sde)} />
              <M k="SDE margin" v={fmtPct(v.sdeMargin)} />
              <M k="SDE multiple" v={`${fmtX(v.sdeMultiple)} (industry ${fmtX(v.benchmark.low)}–${fmtX(v.benchmark.high)})`} />
              <M k="Fair value range" v={v.fairPriceLow != null ? `${fmtMoney(v.fairPriceLow)}–${fmtMoney(v.fairPriceHigh)}` : "—"} />
              <M k="Max price at 1.25x DSCR" v={fmtMoney(maxPrice)} />
            </tbody>
          </table>
        </div>
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Proposed structure (SBA 7(a))</h2>
          <table className="num mt-1 w-full">
            <tbody>
              <M k="Total project cost" v={fmtMoney(f.projectCost)} />
              <M k={`Buyer equity (${s.buyerCashPct}%)`} v={fmtMoney(f.buyerCash)} />
              <M k={`Seller note (${s.sellerNotePct}%${s.sellerNoteStandby ? ", full standby" : `, ${s.sellerNoteRate}% / ${s.sellerNoteYears} yrs`})`} v={fmtMoney(f.sellerNote)} />
              <M k={`SBA loan incl. fee (${fmtPct(f.sbaRate, 2)}, ${s.sbaYears} yrs)`} v={fmtMoney(f.sbaLoan)} />
              <M k="Annual debt service" v={fmtMoney(f.annualDebtService)} />
              <M k="Owner salary / GM" v={fmtMoney(s.ownerSalary)} />
              <M k="DSCR" v={fmtX(f.dscr)} strong />
              <M k="Cash after debt / cash-on-cash" v={`${fmtMoney(f.annualCashAfterDebt)} / ${f.cashOnCash != null ? fmtPct(f.cashOnCash * 100) : "—"}`} />
              <M k="Equity payback" v={fmtYears(f.paybackYears)} />
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4">
        <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Risks &amp; red flags</h2>
        <ul className="mt-1 space-y-1">
          {flags.length === 0 && <li>None identified at screening stage.</li>}
          {flags.map((fl, i) => (
            <li key={i}><span className="font-semibold uppercase text-[10px]">[{fl.severity}]</span> <span className="font-semibold">{fl.title}.</span> {fl.detail}</li>
          ))}
        </ul>
      </section>

      <section className="mt-4 grid grid-cols-2 gap-6">
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Information requested</h2>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">{(r?.missingInfo ?? pb.missingInfo).map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Questions for seller / broker</h2>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">{(r?.brokerQuestions ?? pb.brokerQuestions).map((x, i) => <li key={i}>{x}</li>)}</ol>
        </div>
      </section>

      {deal.notes && (
        <section className="mt-4">
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Buyer notes</h2>
          <p className="mt-1 whitespace-pre-wrap">{deal.notes}</p>
        </section>
      )}

      <div className="mt-6 border-t border-slate-200 pt-2 text-[10px] text-slate-400">
        Prepared with Underwrite on {new Date().toLocaleDateString("en-US")} {owner ? `for ${owner}` : ""}. Figures are based on seller-provided listing data and have not been verified.
        SBA assumptions: {SBA_RULES.minEquityPct}% minimum equity injection, prime {SBA_RULES.primeRate}% + up to 3.00%, guarantee fee estimated. Screening analysis only — not lending, legal or financial advice.
      </div>
    </div>
    </div>
  );
}

function M({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <tr className={strong ? "font-bold" : ""}>
      <td className="py-0.5 pr-2 text-slate-600">{k}</td>
      <td className="py-0.5 text-right">{v}</td>
    </tr>
  );
}
