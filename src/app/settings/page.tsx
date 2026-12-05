import Link from "next/link";
import { SampleDataButton } from "@/components/SampleDataButton";
import { Card, SectionHeader } from "@/components/ui";
import { dbPath, getOwnerName, hasSampleDeals, listDeals } from "@/lib/server/db";
import { aiModel, hasAiKey } from "@/lib/server/env";
import { countRealImports, fictionalListingsOn, listImports, listSearches } from "@/lib/server/scoutDb";

export default function SettingsPage() {
  const deals = listDeals();
  const sampleDeals = deals.filter((d) => d.isSample).length;
  const sampleImports = listImports().filter((i) => i.meta.sample).length;
  const sampleOn = fictionalListingsOn() || hasSampleDeals() || sampleImports > 0;
  const ai = hasAiKey();
  const protectedByPassword = !!process.env.UNDERWRITE_PASSWORD;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings & data</h1>
        <p className="mt-1 text-slate-600">Underwrite runs on this computer. There&apos;s no account and nothing is sent anywhere, except listing text to Anthropic when you add an AI key.</p>
      </div>

      <Card className="p-5">
        <SectionHeader title="You" right={<Link href="/buy-box" className="text-xs font-medium text-brand-700 hover:underline">Edit</Link>} />
        <p className="text-sm text-slate-700">{getOwnerName() ? <>Drafts are signed <strong>{getOwnerName()}</strong>.</> : "No name set: drafts are signed “[Your name]”."} Your name and buy box are on <Link href="/buy-box" className="text-brand-700 underline">My buy box</Link>.</p>
      </Card>

      <Card className="p-5">
        <SectionHeader title="Sample data" />
        {sampleOn ? (
          <>
            <p className="text-sm text-slate-700">
              Loaded: {sampleDeals} sample deal{sampleDeals === 1 ? "" : "s"} in your pipeline, {sampleImports} sample imports, and the fictional listings{fictionalListingsOn() ? " are included in searches" : ""}. Removing them leaves your own deals, listings and searches untouched.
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
          <dt className="text-slate-500">Stored in</dt><dd className="break-all font-mono text-xs text-slate-800">{dbPath()}</dd>
          <dt className="text-slate-500">Deals</dt><dd className="text-slate-800">{deals.length - sampleDeals}{sampleDeals ? ` (+ ${sampleDeals} sample)` : ""}</dd>
          <dt className="text-slate-500">Listings you added</dt><dd className="text-slate-800">{countRealImports()}</dd>
          <dt className="text-slate-500">Saved searches</dt><dd className="text-slate-800">{listSearches().length}</dd>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a href="/api/export" className="btn-ghost">Download a backup (JSON)</a>
          <span className="text-xs text-slate-500">To back up everything, copy the file above while the app is stopped. To start over, delete it.</span>
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeader title="AI (optional)" />
        {ai ? (
          <p className="text-sm text-slate-700">An Anthropic API key is set. AI reads messy emails, PDFs and screenshots and writes the analyst memo (model: <span className="font-mono text-xs">{aiModel()}</span>). The numbers always come from fixed calculations, never from the AI.</p>
        ) : (
          <p className="text-sm text-slate-700">
            No AI key: everything works, and listings are read with rules (check the numbers it found). To add AI, put <code className="rounded bg-slate-100 px-1">ANTHROPIC_API_KEY=sk-ant-…</code> in a file called <code className="rounded bg-slate-100 px-1">config.env</code> in the project folder and restart. Expect roughly 10–15 cents per deal.
          </p>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeader title="Running it on a server" />
        <p className="text-sm text-slate-700">
          {protectedByPassword
            ? "Password protection is on (UNDERWRITE_PASSWORD is set)."
            : "No password is set. That's fine on your own computer. If you run Underwrite on a server, set UNDERWRITE_PASSWORD so the browser asks for it."}{" "}
          Changes are only accepted from Underwrite&apos;s own pages, so other websites can&apos;t edit your data.
        </p>
      </Card>
    </div>
  );
}
