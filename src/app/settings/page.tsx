import Link from "next/link";
import { AiSettingsCard } from "@/components/AiSettingsCard";
import { SampleDataButton } from "@/components/SampleDataButton";
import { Card, SectionHeader } from "@/components/ui";
import { getOwnerName, listDeals } from "@/lib/server/db";
import { aiKeyHint, aiModel, hasAiKey } from "@/lib/server/env";
import { countRealImports, fictionalListingsOn, listImports, listSearches } from "@/lib/server/scoutDb";
import { getCurrentUser } from "@/lib/supabase/auth";

export default async function SettingsPage() {
  const [user, ownerName, deals, imports, realImports, searches, fictional] = await Promise.all([
    getCurrentUser(),
    getOwnerName(),
    listDeals(),
    listImports(),
    countRealImports(),
    listSearches(),
    fictionalListingsOn(),
  ]);
  const sampleDeals = deals.filter((d) => d.isSample).length;
  const sampleImports = imports.filter((i) => i.meta.sample).length;
  const sampleOn = fictional || sampleDeals > 0 || sampleImports > 0;
  const ai = hasAiKey();
  const hosted = Boolean(process.env.VERCEL);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings &amp; data</h1>
        <p className="mt-1 text-slate-600">Your buy box, saved listings and deal pipeline are stored privately in Supabase Postgres and isolated to your account.</p>
      </div>

      <Card className="p-5">
        <SectionHeader title="Account" right={<Link href="/buy-box" className="text-xs font-medium text-brand-700 hover:underline">Edit buy box</Link>} />
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-slate-500">Signed in as</dt><dd className="font-medium text-slate-900">{user?.email ?? "—"}</dd>
          <dt className="text-slate-500">Draft signature</dt><dd className="text-slate-800">{ownerName || "Not set (“[Your name]”)"}</dd>
        </dl>
      </Card>

      <Card className="p-5">
        <SectionHeader title="Sample data" />
        {sampleOn ? (
          <>
            <p className="text-sm text-slate-700">
              Loaded: {sampleDeals} sample deal{sampleDeals === 1 ? "" : "s"} in your pipeline, {sampleImports} sample imports, and the fictional listings{fictional ? " are included in searches" : ""}. Removing them leaves your own deals, listings and searches untouched.
            </p>
            <div className="mt-3"><SampleDataButton mode="remove" /></div>
          </>
        ) : (
          <>
            <p className="text-sm text-slate-700">Fictional broker emails, listings and four pipeline deals at different stages, so you can try everything before your own deals arrive. Clearly marked, and removable in one click.</p>
            <div className="mt-3"><SampleDataButton mode="load" /></div>
          </>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeader title="Your data" />
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-slate-500">Storage</dt><dd className="text-slate-800">Supabase Postgres (Row Level Security enabled)</dd>
          <dt className="text-slate-500">Deals</dt><dd className="text-slate-800">{deals.length - sampleDeals}{sampleDeals ? ` (+ ${sampleDeals} sample)` : ""}</dd>
          <dt className="text-slate-500">Listings you added</dt><dd className="text-slate-800">{realImports}</dd>
          <dt className="text-slate-500">Saved searches</dt><dd className="text-slate-800">{searches.length}</dd>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a href="/api/export" className="btn-ghost">Download a backup (JSON)</a>
          <span className="text-xs text-slate-500">Exports only your account&apos;s deals, buy box, searches, imports and drafts.</span>
        </div>
      </Card>

      <div id="ai">
        <AiSettingsCard
          initialEnabled={ai}
          initialKeyHint={aiKeyHint()}
          initialDefaultModel={aiModel()}
          initialExtractModel={aiModel("extract")}
          hosted={hosted}
        />
      </div>
    </div>
  );
}
