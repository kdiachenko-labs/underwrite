import { notFound } from "next/navigation";
import { DealHeader } from "@/components/DealHeader";
import { LoiDraft } from "@/components/LoiDraft";
import { analyzeDeal } from "@/lib/engine/analyze";
import { getBuyBox, getDeal, getOwnerName } from "@/lib/server/db";

export default async function LoiPage({ params }: { params: Promise<{ id: string }> }) {
  const [deal, bb, buyerName] = await Promise.all([getDeal(Number((await params).id)), getBuyBox(), getOwnerName()]);
  if (!deal) notFound();
  const a = analyzeDeal(deal.facts, bb, deal.structure ?? undefined);
  return (
    <div className="space-y-5">
      <DealHeader deal={deal} verdict={a.verdict} tab="loi" />
      <LoiDraft
        dealId={deal.id}
        businessName={a.facts.title}
        location={a.facts.city && a.facts.state ? `${a.facts.city}, ${a.facts.state}` : a.facts.state ?? ""}
        price={a.structure.purchasePrice}
        buyerCash={Math.round(a.financing.buyerCash)}
        buyerName={buyerName}
        sellerNote={Math.round(a.financing.sellerNote)}
        sellerNoteStandby={a.structure.sellerNoteStandby}
        sellerNoteRate={a.structure.sellerNoteRate}
        sellerNoteYears={a.structure.sellerNoteYears}
        sbaLoan={Math.round(a.financing.sbaLoan)}
        inventoryIncluded={a.facts.inventoryIncluded}
        realEstateIncluded={a.facts.realEstateIncluded}
        first={bb.experience === "first_time"}
      />
    </div>
  );
}
