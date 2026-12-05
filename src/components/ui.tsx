import type { ReactNode } from "react";
import type { CheckStatus, FlagSeverity, Verdict } from "@/lib/types";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export const VERDICT_META: Record<Verdict, { label: string; tone: string; dot: string; blurb: string }> = {
  pursue: { label: "Pursue", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500", blurb: "Worth a call with the broker." },
  dig_deeper: { label: "Dig deeper", tone: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500", blurb: "Could work — get answers first." },
  pass: { label: "Pass", tone: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500", blurb: "Doesn't work as listed." },
};

export function VerdictBadge({ verdict, size = "sm" }: { verdict: Verdict; size?: "sm" | "lg" }) {
  const m = VERDICT_META[verdict];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full font-semibold ring-1", m.tone, size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs")}>
      <span className={cx("h-1.5 w-1.5 rounded-full", m.dot)} />
      {m.label}
    </span>
  );
}

export function FitScore({ score, size = 48 }: { score: number; size?: number }) {
  const r = (size - 6) / 2;
  const c = Math.round(2 * Math.PI * r * 100) / 100;
  const color = score >= 70 ? "#059669" : score >= 50 ? "#d97706" : "#e11d48";
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} title={`Buy-box fit ${score}/100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e2e8f0" strokeWidth={5} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={5} fill="none" strokeDasharray={c} strokeDashoffset={Math.round(c * (1 - score / 100) * 100) / 100} strokeLinecap="round" />
      </svg>
      <span className="num absolute text-sm font-bold text-slate-900" style={{ fontSize: size / 3.4 }}>{score}</span>
    </div>
  );
}

export const SEVERITY_META: Record<FlagSeverity, { label: string; tone: string }> = {
  critical: { label: "Critical", tone: "bg-rose-600 text-white" },
  high: { label: "High", tone: "bg-rose-100 text-rose-800" },
  medium: { label: "Medium", tone: "bg-amber-100 text-amber-800" },
  low: { label: "Low", tone: "bg-slate-100 text-slate-700" },
};

export function SeverityBadge({ severity }: { severity: FlagSeverity }) {
  const m = SEVERITY_META[severity];
  return <span className={cx("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", m.tone)}>{m.label}</span>;
}

export function CheckIcon({ status }: { status: CheckStatus }) {
  const map = {
    pass: { c: "bg-emerald-100 text-emerald-700", s: "✓" },
    warn: { c: "bg-amber-100 text-amber-700", s: "!" },
    fail: { c: "bg-rose-100 text-rose-700", s: "✕" },
    unknown: { c: "bg-slate-100 text-slate-500", s: "?" },
  }[status];
  return <span className={cx("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold", map.c)}>{map.s}</span>;
}

export function Stat({ label, value, sub, tone }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "warn" }) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx("num mt-0.5 text-lg font-semibold", tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-rose-700" : tone === "warn" ? "text-amber-700" : "text-slate-900")}>{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("card", className)}>{children}</div>;
}

export function SectionHeader({ title, right, sub }: { title: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="font-medium text-slate-800">{title}</div>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

/** Off-market targets: the numbers are estimates, so there is no buy/pass verdict yet. */
export function ResearchBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-800 ring-1 ring-violet-200" title="Numbers are estimates. Get financials before judging this deal.">
      <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
      Research
    </span>
  );
}

/** A range around an estimate (plus or minus 20%), so estimates never look exact. */
export function estRange(v: number | null | undefined): string {
  if (v == null) return "—";
  const f = (n: number) => (n >= 1e6 ? "$" + (n / 1e6).toFixed(1) + "M" : "$" + Math.round(n / 1e3) + "k");
  return f(v * 0.8) + "–" + f(v * 1.2);
}

/** Marks fictional sample data. */
export function SampleTag() {
  return <span className="rounded bg-amber-100 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900">Sample</span>;
}
