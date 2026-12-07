"use client";
import { useMemo, useState } from "react";
import { fmtMoney } from "@/lib/format";

interface Props {
  dealId: number;
  businessName: string;
  location: string;
  price: number;
  buyerCash: number;
  buyerName?: string;
  sellerNote: number;
  sellerNoteStandby: boolean;
  sellerNoteRate: number;
  sellerNoteYears: number;
  sbaLoan: number;
  inventoryIncluded: boolean | null;
  realEstateIncluded: boolean | null;
  first: boolean;
}

export function LoiDraft(p: Props) {
  const [buyer, setBuyer] = useState(p.buyerName ? `${p.buyerName} (or an entity to be formed)` : "[Buyer name / acquisition entity, LLC]");
  const [seller, setSeller] = useState("[Seller / owner name]");
  const [price, setPrice] = useState(p.price);
  const [ddDays, setDdDays] = useState(60);
  const [closeDays, setCloseDays] = useState(90);
  const [transitionDays, setTransitionDays] = useState(90);
  const [nonCompeteYears, setNonCompeteYears] = useState(5);
  const [nonCompeteMiles, setNonCompeteMiles] = useState(50);
  const [copied, setCopied] = useState(false);

  const scale = p.price > 0 ? price / p.price : 1;
  const note = Math.round(p.sellerNote * scale);
  const cash = Math.round(p.buyerCash * scale);
  const cashAtClosing = Math.max(0, price - note);
  const loan = p.sbaLoan > 0 ? Math.round(p.sbaLoan * scale) : Math.max(0, cashAtClosing - cash);
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const text = useMemo(
    () =>
      [
        `LETTER OF INTENT — NON-BINDING`,
        ``,
        `Date: ${today}`,
        `To: ${seller}`,
        `Re: Proposed acquisition of ${p.businessName}${p.location ? ` (${p.location})` : ""} (the "Business")`,
        ``,
        `Dear ${seller},`,
        ``,
        `${buyer} ("Buyer") is pleased to submit this letter of intent to acquire substantially all of the assets of the Business on the following principal terms:`,
        ``,
        `1. Purchase price. ${fmtMoney(price)}, for the operating assets of the Business, including goodwill, customer lists, trade names, phone numbers, websites, equipment and FF&E${p.inventoryIncluded === false ? "; inventory at closing to be purchased separately at seller's cost" : p.inventoryIncluded ? ", and normal levels of inventory" : ""}${p.realEstateIncluded ? ", and the real estate" : ""}. The Business will be delivered free of debt and liens, with a normal level of working capital.`,
        ``,
        `2. Structure.`,
        `   a. Cash at closing: ${fmtMoney(cashAtClosing)}, funded through Buyer equity of approximately ${fmtMoney(cash)} and an SBA 7(a) loan of approximately ${fmtMoney(loan)} (inclusive of working capital, closing costs and SBA fees).`,
        note > 0
          ? `   b. Seller note: ${fmtMoney(note)}, ${p.sellerNoteRate}% interest, amortized over ${p.sellerNoteYears} years${p.sellerNoteStandby ? `, on full standby (no principal or interest payments) for the term of the SBA loan as required by the lender` : `, subordinated to the SBA lender and subject to the lender's standby requirements`}.`
          : `   b. No seller financing.`,
        ``,
        `3. Due diligence. Buyer will complete financial, legal and operational due diligence within ${ddDays} days of Seller's acceptance, including a quality-of-earnings review. Seller will provide 3 years of tax returns, monthly financial statements, customer and vendor information, leases, licences, and employee information.`,
        ``,
        `4. Conditions. Closing is subject to: (a) satisfactory due diligence; (b) Buyer obtaining SBA 7(a) financing on acceptable terms; (c) assignment or new lease on acceptable terms${p.realEstateIncluded ? " (n/a if real estate is included)" : ""}; (d) transfer of required licences and permits; (e) a definitive purchase agreement with customary representations, warranties and indemnities.`,
        ``,
        `5. Transition. Seller will provide up to ${transitionDays} days of full-time transition support after closing at no additional cost, introducing Buyer to key customers, employees and vendors, and will remain available for reasonable questions for 12 months thereafter.`,
        ``,
        `6. Non-compete. Seller agrees not to compete with the Business or solicit its customers or employees for ${nonCompeteYears} years within ${nonCompeteMiles} miles of the Business.`,
        ``,
        `7. Employees. Buyer intends to offer employment to substantially all current employees on comparable terms.`,
        ``,
        `8. Target closing. Within ${closeDays} days of Seller's acceptance, subject to lender timing.`,
        ``,
        `9. Exclusivity. For ${ddDays} days after acceptance, Seller will not solicit, negotiate or accept offers from other parties.`,
        ``,
        `10. Confidentiality. The terms of this letter and all information exchanged are confidential.`,
        ``,
        `11. Non-binding. Except for sections 9 and 10, this letter is a non-binding expression of interest. Binding obligations arise only under a signed definitive purchase agreement.`,
        ``,
        `We look forward to working with you.`,
        ``,
        `Sincerely,`,
        `${buyer}`,
        ``,
        `Accepted and agreed (sections 9 and 10):`,
        `${seller}            Date: ____________`,
      ].join("\n"),
    [buyer, seller, price, note, cash, cashAtClosing, loan, ddDays, closeDays, transitionDays, nonCompeteYears, nonCompeteMiles, p, today],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.6fr]">
      <div className="space-y-4 print:hidden">
        <h2 className="text-lg font-semibold tracking-tight">Draft a letter of intent</h2>
        <p className="text-sm text-slate-600">
          Pre-filled from your deal structure. {p.first ? "An LOI is a short, mostly non-binding offer that gets you exclusivity to do due diligence. " : ""}Edit the terms, then copy or print.
        </p>
        <div className="card space-y-3 p-4">
          <Field label="Buyer (you / your LLC)"><input className="input" value={buyer} onChange={(e) => setBuyer(e.target.value)} /></Field>
          <Field label="Seller"><input className="input" value={seller} onChange={(e) => setSeller(e.target.value)} /></Field>
          <Field label={`Offer price (asking ${fmtMoney(p.price)})`}>
            <input className="input num" value={price.toLocaleString("en-US")} onChange={(e) => setPrice(Number(e.target.value.replace(/[^\d]/g, "")) || 0)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Due diligence (days)"><input className="input num" type="number" value={ddDays} onChange={(e) => setDdDays(Number(e.target.value))} /></Field>
            <Field label="Close within (days)"><input className="input num" type="number" value={closeDays} onChange={(e) => setCloseDays(Number(e.target.value))} /></Field>
            <Field label="Seller transition (days)"><input className="input num" type="number" value={transitionDays} onChange={(e) => setTransitionDays(Number(e.target.value))} /></Field>
            <Field label="Non-compete (yrs / miles)">
              <div className="flex gap-2">
                <input className="input num" type="number" value={nonCompeteYears} onChange={(e) => setNonCompeteYears(Number(e.target.value))} />
                <input className="input num" type="number" value={nonCompeteMiles} onChange={(e) => setNonCompeteMiles(Number(e.target.value))} />
              </div>
            </Field>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="btn-primary" onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy text"}</button>
          <button className="btn-ghost" onClick={() => window.print()}>Print / PDF</button>
        </div>
        <p className="rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          Template for discussion only — not legal advice. Have an M&amp;A attorney review before sending, and check terms with your SBA lender (earnouts aren&apos;t allowed in SBA 7(a) deals; standby notes must meet lender rules).
        </p>
      </div>
      <pre className="card whitespace-pre-wrap p-8 font-serif text-[13.5px] leading-relaxed text-slate-800 print:border-0 print:p-0 print:shadow-none">{text}</pre>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}
