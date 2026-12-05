"use client";
import { useState } from "react";
import { GLOSSARY } from "@/lib/glossary";

/** A term with a "?" that explains it in plain English. */
export function Explain({ k, children, show = true }: { k: keyof typeof GLOSSARY; children?: React.ReactNode; show?: boolean }) {
  const [open, setOpen] = useState(false);
  const g = GLOSSARY[k];
  if (!show) return <>{children ?? g.term}</>;
  return (
    <span className="relative inline-flex items-center gap-1">
      {children ?? g.term}
      <button
        type="button"
        aria-label={`What is ${g.term}?`}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold normal-case text-slate-600 hover:bg-brand-100 hover:text-brand-800"
      >
        ?
      </button>
      {open && (
        <span className="absolute left-0 top-6 z-30 w-72 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-slate-700 shadow-lg">
          <span className="mb-1 block font-semibold text-slate-900">{g.term}</span>
          {g.text}
        </span>
      )}
    </span>
  );
}
