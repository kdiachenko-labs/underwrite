"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Load or remove the fictional sample data (inbox, listings and a few pipeline deals). */
export function SampleDataButton({ mode, className }: { mode: "load" | "remove"; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/sample-data", { method: mode === "load" ? "POST" : "DELETE" }).catch(() => null);
    const data = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : null;
    setBusy(false);
    if (!r?.ok) return setErr(data?.error ?? "Couldn't update sample data. Please try again.");
    router.refresh();
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" onClick={go} disabled={busy} className={className ?? (mode === "load" ? "btn-ghost" : "btn-ghost text-rose-700")}>
        {busy ? (mode === "load" ? "Loading sample data…" : "Removing…") : mode === "load" ? "Try it with sample data" : "Remove sample data"}
      </button>
      {err && <span className="mt-1 text-xs text-rose-700">{err}</span>}
    </span>
  );
}
