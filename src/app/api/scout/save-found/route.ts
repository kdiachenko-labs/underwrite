import { NextResponse } from "next/server";
import { benchmarkFor } from "@/lib/config/benchmarks";
import { affordability } from "@/lib/engine/financing";
import { sizeAtTarget } from "@/lib/scout/publicRecords";
import type { AreaBusiness } from "@/lib/server/areaSearch";
import type { BrokerDeal } from "@/lib/server/brokerSearch";
import { createDeal, getBuyBox, isSetUp } from "@/lib/server/db";
import { createImport, importedRecordIds } from "@/lib/server/scoutDb";
import type { DealFacts } from "@/lib/types";

export const runtime = "nodejs";

type Payload =
  | { kind: "broker"; mode: "screener" | "pipeline"; deal: BrokerDeal }
  | { kind: "area"; mode: "screener" | "pipeline"; business: AreaBusiness };

function brokerToFacts(d: BrokerDeal): DealFacts {
  return {
    title: d.title,
    industry: d.industry,
    industryLabel: d.industryLabel,
    city: d.city,
    state: d.state,
    askingPrice: d.askingPrice,
    revenue: d.revenue,
    sde: d.cashFlow,
    ebitda: null,
    yearEstablished: null,
    employees: null,
    realEstateIncluded: null,
    inventoryIncluded: null,
    inventoryValue: null,
    ffeValue: null,
    sellerFinancingOffered: null,
    sellerFinancingNotes: null,
    reasonForSelling: d.succession.explicitRetirement ? "Owner retiring / succession" : null,
    ownerInvolvement: "unknown",
    revenueTrend: "unknown",
    recurringRevenue: null,
    customerConcentrationPct: null,
    homeBased: null,
    franchise: null,
    leaseInfo: null,
    summary: d.summary || `Listed by ${d.brokerName} (${d.location}).`,
    sourceUrl: d.url,
    listedBy: d.brokerName,
  };
}

function areaToFacts(b: AreaBusiness, target?: { minPrice: number; maxPrice: number; minSde: number }): DealFacts {
  const bench = benchmarkFor(b.industry);
  const est = target ? sizeAtTarget(b.industry, target) : null;
  const where = [b.address, b.city, `${b.state} ${b.zip}`.trim()].filter(Boolean).join(", ");
  return {
    title: `${b.business}${b.city ? ` — ${b.city}` : ""}`,
    industry: b.industry,
    industryLabel: bench.label,
    city: b.city || null,
    state: b.state,
    askingPrice: est?.value ?? null,
    revenue: est?.revenue ?? null,
    sde: est?.sde ?? null,
    ebitda: null,
    yearEstablished: b.yearEstablished,
    employees: null,
    realEstateIncluded: null,
    inventoryIncluded: null,
    inventoryValue: null,
    ffeValue: null,
    sellerFinancingOffered: null,
    sellerFinancingNotes: null,
    reasonForSelling: null,
    ownerInvolvement: "full_time",
    revenueTrend: "unknown",
    recurringRevenue: null,
    customerConcentrationPct: null,
    homeBased: false,
    franchise: false,
    leaseInfo: null,
    summary: `Real off-market business from ${b.dataset}. Operating since ${b.yearEstablished} (${b.yearsInBusiness} years). Address: ${where}.${b.officerName ? ` Public officer on file: ${b.officerName}.` : ""} ${b.succession.impliedOwnerStage ?? ""} Size unknown — verify real revenue and cash flow before making an offer.`,
    sourceUrl: b.recordUrl,
    listedBy: `${b.state} public record (off-market)`,
  };
}

/** Save a live-discovered broker deal or off-market area business into the Screener or directly into the Pipeline. */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as Payload | null;
    if (!body || (body.kind !== "broker" && body.kind !== "area")) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    if (body.kind === "broker") {
      const d = body.deal;
      const facts = brokerToFacts(d);
      if (body.mode === "pipeline") {
        const dealId = await createDeal({
          sourceType: "url",
          sourceUrl: d.url,
          listingText: d.rawText,
          facts,
          extraction: "rules",
          extractionNote: `Imported from ${d.brokerName} via Live Search.`,
          scout: {
            listingKey: d.id,
            sourceId: "local_brokers",
            sourceRef: d.url,
            market: "on",
            contact: d.brokerName,
            signals: d.succession.signals,
            estimated: false,
          },
        });
        return NextResponse.json({ ok: true, dealId });
      }
      const importId = await createImport("local_brokers", d.rawText, facts, "rules", {
        contact: d.brokerName,
        market: "on",
        signals: d.succession.signals,
      });
      return NextResponse.json({ ok: true, importId });
    }

    // Off-market area business
    const b = body.business;
    const setUp = await isSetUp();
    const bb = setUp ? await getBuyBox() : null;
    const target = bb
      ? {
          minPrice: bb.minPrice,
          maxPrice: Math.min(bb.maxPrice, affordability(bb).maxPriceWithStandbyNote || bb.maxPrice),
          minSde: bb.minSde,
        }
      : undefined;
    const facts = areaToFacts(b, target);
    const rawText = `${b.dataset}: ${b.business}, ${b.address}, ${b.city}, ${b.state} ${b.zip}. Operating since ${b.since} (${b.yearsInBusiness} years).${b.officerName ? ` Officer: ${b.officerName}.` : ""}`;

    if (body.mode === "pipeline") {
      const dealId = await createDeal({
        sourceType: "text",
        sourceUrl: b.recordUrl,
        listingText: rawText,
        facts,
        extraction: "rules",
        extractionNote: `Off-market target from ${b.dataset} (${b.succession.label}, ${b.yearsInBusiness} yrs in business). Verify size & owner before reaching out.`,
        scout: {
          listingKey: b.recordId,
          sourceId: "sos_registry",
          sourceRef: b.recordUrl,
          market: "off",
          contact: b.officerName ? `${b.officerName} (public officer on file — write to business address)` : "Owner (write to business address first)",
          estimated: true,
          signals: b.succession.signals,
        },
      });
      return NextResponse.json({ ok: true, dealId });
    }

    const have = await importedRecordIds();
    if (have.has(b.recordId)) {
      return NextResponse.json({ ok: true, alreadySaved: true });
    }
    const importId = await createImport("sos_registry", rawText, facts, "estimate", {
      contact: b.officerName ? `${b.officerName} (write to business address)` : "Owner (write to business address)",
      market: "off",
      estimated: true,
      signals: b.succession.signals,
      emailKind: "public_record",
      publicRecord: { dataset: b.dataset, url: b.recordUrl, recordId: b.recordId },
    });
    return NextResponse.json({ ok: true, importId });
  } catch (e) {
    console.error("[api/scout/save-found]", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not save item." }, { status: 500 });
  }
}
