"use client";
import { useRouter } from "next/navigation";
import { fmtMoney } from "@/lib/format";

export function ImportList({ items }: { items: { importId: number; title: string; where: string; price: number | null; sde: number | null; source: string; extraction: string; createdAt: string }[] }) {
  const router = useRouter();
  if (!items.length) return <p className="text-sm text-slate-500">Nothing imported yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-slate-500">
          <tr><th className="py-1.5 pr-3">Listing</th><th className="pr-3">Where</th><th className="pr-3 text-right">Price</th><th className="pr-3 text-right">SDE</th><th className="pr-3">Source</th><th className="pr-3">Read by</th><th /></tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.importId} className="border-t border-slate-100">
              <td className="max-w-xs truncate py-1.5 pr-3 text-slate-800">{i.title}</td>
              <td className="pr-3 text-slate-600">{i.where}</td>
              <td className="num pr-3 text-right">{fmtMoney(i.price, { compact: true })}</td>
              <td className="num pr-3 text-right">{fmtMoney(i.sde, { compact: true })}</td>
              <td className="pr-3 text-xs text-slate-600">{i.source}</td>
              <td className="pr-3 text-xs text-slate-600">{i.extraction === "ai" ? "AI" : i.extraction === "estimate" ? "Estimate (off-market)" : "Rules (check numbers)"}</td>
              <td className="text-right">
                <button className="text-xs text-slate-500 hover:text-rose-700" onClick={async () => { await fetch(`/api/scout/imports?id=${i.importId}`, { method: "DELETE" }); router.refresh(); }}>Remove</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
