import { Fragment } from "react";
import type { WhereToLook } from "@/lib/scout/whereToLook";

/** Shown when a deal list is empty or thin: is it the deals or the criteria, and exactly where to look next. */
export function WhereToLookCard({ look, open }: { look: WhereToLook; open: boolean }) {
  return (
    <details id="where" className="card border-sky-200 bg-sky-50/40 p-5" open={open}>
      <summary className="cursor-pointer text-sm font-semibold text-slate-900">{open ? "Where to find deals that fit" : "Want more deals like these? Where to look"}</summary>
      <p className="mt-2 text-sm text-slate-700">{look.diagnosis}</p>
      <ol className="mt-4 space-y-4">
        {look.steps.map((st, i) => (
          <li key={st.title} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-800">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-slate-900">{st.title}</div>
              <p className="mt-0.5 text-sm text-slate-600">{st.detail}</p>
              {st.settings && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-white px-3 py-2 text-xs">
                  {st.settings.map(([k, v]) => (<Fragment key={k}><dt className="text-slate-500">{k}</dt><dd className="break-words font-medium text-slate-900">{v}</dd></Fragment>))}
                </dl>
              )}
              {st.href && <a href={st.href} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-medium text-brand-700 hover:underline">Broker directory (IBBA) ↗</a>}
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
