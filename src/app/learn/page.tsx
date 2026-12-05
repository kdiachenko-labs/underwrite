import Link from "next/link";
import { GLOSSARY } from "@/lib/glossary";
import { SBA_RULES } from "@/lib/config/sba";

const STEPS: { t: string; d: string; tool?: { href: string; label: string } }[] = [
  { t: "Define your buy box", d: "How much cash you can put down, the salary you need, industries you'd enjoy running, where you'll live, and whether you'll run it yourself. This decides what 'a good deal' means for you.", tool: { href: "/buy-box", label: "Set your buy box" } },
  { t: "Know what you can afford", d: `With an SBA 7(a) loan you need at least ${SBA_RULES.minEquityPct}% of the total project cost in cash. $100k down typically buys a business priced around $900k — if its cash flow can pay you and cover the loan 1.25×.`, tool: { href: "/", label: "See your buying power" } },
  { t: "Screen lots of listings fast", d: "Serious buyers look at 50–200 listings to buy one. Most fail on price, cash flow or owner dependence. Spend 2 minutes on each, not 2 weeks.", tool: { href: "/feed", label: "Open the deal feed" } },
  { t: "Underwrite the good ones", d: "Check the price against industry multiples, run the SBA math, and list the red flags and questions before you call the broker.", tool: { href: "/analyze", label: "Analyze a listing" } },
  { t: "Talk to the broker and seller", d: "Sign the NDA, get the CIM and 3 years of tax returns. Ask why they're selling, what the owner does every day, and who the biggest customers are." },
  { t: "Get a lender's read early", d: "Send the financials to 1–2 SBA lenders before you fall in love. They'll tell you quickly whether the deal is financeable." },
  { t: "Make an offer (LOI)", d: "A short letter with price, structure (cash, seller note, SBA loan), transition period and a due-diligence window. Use 'max price at 1.25x DSCR' as your anchor." },
  { t: "Due diligence", d: "Quality of Earnings review, legal review, lease, licences, customer and employee checks. This is where you verify the SDE is real." },
  { t: "Close and transition", d: "SBA loan closes, you take over, the seller trains you. The first 100 days are about keeping customers and staff — change little, learn everything." },
];

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight">Buying your first business, step by step</h1>
      <p className="mt-1 text-slate-600">The standard path for Main Street deals financed with an SBA 7(a) loan and a seller note.</p>

      <ol className="mt-6 space-y-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="card flex gap-4 p-4">
            <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-900 text-sm font-bold text-white">{i + 1}</span>
            <div className="flex-1">
              <div className="font-semibold text-slate-900">{s.t}</div>
              <p className="mt-0.5 text-sm text-slate-600">{s.d}</p>
            </div>
            {s.tool && <Link href={s.tool.href} className="btn-ghost h-fit shrink-0 px-3 py-1.5 text-xs">{s.tool.label} →</Link>}
          </li>
        ))}
      </ol>

      <h2 className="mt-10 text-lg font-semibold">Glossary</h2>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        {Object.values(GLOSSARY).map((g) => (
          <div key={g.term} className="card p-4">
            <dt className="font-semibold text-slate-900">{g.term}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-slate-600">{g.text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-xs text-slate-400">SBA rules as of {SBA_RULES.asOf}. Always confirm with your lender.</p>
    </div>
  );
}
