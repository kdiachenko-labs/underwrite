import Link from "next/link";
import { ScoutSearchForm } from "@/components/scout/ScoutSearchForm";
import { criteriaFromBuyBox } from "@/lib/scout/criteria";
import { getBuyBox } from "@/lib/server/db";
import { enabledSourceIds } from "@/lib/server/scoutDb";

export default async function NewSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 300);
  const [bb, enabled] = await Promise.all([getBuyBox(), enabledSourceIds()]);
  return (
    <div>
      <Link href="/scout/searches" className="text-xs font-medium text-slate-500 hover:text-slate-800">← Searches</Link>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">New search</h1>
      <p className="mt-1 mb-5 text-slate-600">Starts from your buy box. Every filter is optional; the live preview updates as you go.</p>
      <ScoutSearchForm
        mode="create"
        autoParse={!!q}
        initial={{ name: q ? q.slice(0, 60) : "New search", query: q, criteria: criteriaFromBuyBox(bb), cadence: "weekly", tone: "warm" }}
        buyBox={bb}
        enabledSources={enabled}
      />
    </div>
  );
}
