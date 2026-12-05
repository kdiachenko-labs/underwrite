import Link from "next/link";
import { notFound } from "next/navigation";
import { ScoutSearchForm } from "@/components/scout/ScoutSearchForm";
import { getBuyBox } from "@/lib/server/db";
import { enabledSourceIds, getSearch } from "@/lib/server/scoutDb";

export default async function EditSearch({ params }: { params: Promise<{ id: string }> }) {
  const s = getSearch(Number((await params).id));
  if (!s) notFound();
  return (
    <div>
      <Link href={`/scout/${s.id}`} className="text-xs font-medium text-slate-500 hover:text-slate-800">← {s.name}</Link>
      <h1 className="mt-1 mb-5 text-2xl font-semibold tracking-tight">Edit search</h1>
      <ScoutSearchForm
        mode="edit"
        searchId={s.id}
        initial={{ name: s.name, query: s.query, criteria: s.criteria, cadence: s.cadence, tone: s.tone }}
        buyBox={getBuyBox()}
        enabledSources={enabledSourceIds()}
      />
    </div>
  );
}
