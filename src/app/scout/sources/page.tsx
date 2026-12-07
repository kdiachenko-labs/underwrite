import Link from "next/link";
import { FindNav } from "@/components/scout/FindNav";
import { ImportBox } from "@/components/scout/ImportBox";
import { ImportList } from "@/components/scout/ImportList";
import { SampleInbox } from "@/components/scout/SampleInbox";
import { SourcesManager } from "@/components/scout/SourcesManager";
import { Card, SectionHeader } from "@/components/ui";
import { EMAIL_KIND_LABEL, parseOwnerList, SAMPLE_INBOX, SAMPLE_OWNER_LIST, splitEmail } from "@/lib/scout/inbox";
import { scoutPool } from "@/lib/scout/pool";
import { sourceName } from "@/lib/scout/sources";
import { enabledSourceIds, fictionalListingsOn, listImports } from "@/lib/server/scoutDb";

export default async function AddListingsPage() {
  const [all, fictional, enabled] = await Promise.all([listImports(), fictionalListingsOn(), enabledSourceIds()]);
  const mine = all.filter((i) => !i.meta.sample);
  const sampleImported = all.length - mine.length;
  const counts: Record<string, number> = {};
  for (const l of [...(fictional ? scoutPool() : []), ...all]) counts[l.sourceId] = (counts[l.sourceId] ?? 0) + 1;
  const sampleEmails = SAMPLE_INBOX.map((e) => {
    const sp = splitEmail(e.raw);
    return { id: e.id, from: sp.email.fromName ?? sp.email.fromAddress ?? "", subject: sp.email.subject, kindLabel: EMAIL_KIND_LABEL[sp.kind], listings: sp.chunks.length, raw: e.raw };
  });
  return (
    <div className="space-y-6">
      <FindNav active="add" />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="p-5">
          <SectionHeader title="Add listings" sub="Paste broker emails, marketplace alerts, a newsletter, listing text or a CSV of owners. Each business is read, de-duplicated and checked against your buy box." />
          <ImportBox />
        </Card>
        <Card className="p-5 text-sm">
          <SectionHeader title="Where deals come from" />
          <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-slate-600">
            <li>On each marketplace (BizBuySell, BizQuest, DealStream…), save a search for your buy box with email alerts.</li>
            <li>Ask three local brokers in your industries to put you on their new-listings list.</li>
            <li>Once a week, paste what arrived here. Underwrite never visits those sites itself, because their terms forbid automated reading.</li>
          </ol>
          <p className="mt-3 text-xs text-slate-500">Off-market: on a search&apos;s page, open <em>Details</em> to pull real businesses from Texas public records.</p>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeader title={`Your listings (${mine.length})`} sub="Everything you've added. Remove one and it leaves every search." />
        <ImportList
          items={mine.map((i) => ({ importId: i.importId, title: i.facts.title, where: i.facts.city && i.facts.state ? `${i.facts.city}, ${i.facts.state}` : i.facts.state ?? "—", price: i.facts.askingPrice, sde: i.facts.sde, source: sourceName(i.sourceId), extraction: i.extraction, createdAt: i.createdAt }))}
        />
      </Card>

      <details className="card p-4" open={mine.length === 0 && sampleImported === 0}>
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">See how it reads an inbox <span className="font-normal text-slate-500">: six fictional emails and an owner list</span></summary>
        <p className="mt-2 mb-3 max-w-3xl text-xs text-slate-600">
          A broker blast, a marketplace alert digest, a CIM teaser, a newsletter, a market note and a CPA referral, plus an off-market owner list. Underwrite keeps only real businesses, merges the same business seen twice, and checks each one. Every business, broker and address is made up; remove them any time in <Link href="/settings" className="text-brand-700 underline">Settings & data</Link>.
        </p>
        <SampleInbox emails={sampleEmails} ownerList={SAMPLE_OWNER_LIST} ownerRows={parseOwnerList(SAMPLE_OWNER_LIST).length} imported={sampleImported} />
      </details>

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">Sources <span className="font-normal text-slate-500">: switch off the ones you don&apos;t use</span></summary>
        <div className="mt-4"><SourcesManager enabled={enabled} counts={counts} /></div>
      </details>
    </div>
  );
}
