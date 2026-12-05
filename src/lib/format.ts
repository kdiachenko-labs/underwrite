export function fmtMoney(v: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (v == null || Number.isNaN(v)) return "—";
  const abs = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (opts.compact) {
    if (abs >= 1_000_000) {
      const n = (abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 2);
      // Trim zeros after the decimal point only ("1.50" -> "1.5"), never in "10" or "20".
      return `${sign}$${n.includes(".") ? n.replace(/\.?0+$/, "") : n}M`;
    }
    if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

export function fmtX(v: number | null | undefined): string {
  if (v == null || Number.isNaN(v) || !Number.isFinite(v)) return "—";
  return `${v.toFixed(2)}x`;
}

export function fmtPct(v: number | null | undefined, digits = 0): string {
  if (v == null || Number.isNaN(v) || !Number.isFinite(v)) return "—";
  return `${v.toFixed(digits)}%`;
}

export function fmtYears(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${v.toFixed(1)} yrs`;
}
