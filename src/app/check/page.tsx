import { DealCheckApp } from "@/components/check/DealCheckApp";
import { EXAMPLES } from "@/lib/data/examples";
import { getBuyBox, isSetUp } from "@/lib/server/db";
import { hasAiKey } from "@/lib/server/env";

export const metadata = { title: "Check a deal: is this business a good deal? · Underwrite" };

/** One listing in, a private-equity analyst's answer out, then one click into the pipeline. */
export default async function CheckPage() {
  const bb = (await isSetUp()) ? await getBuyBox() : null;
  const cash = bb ? Math.max(0, bb.liquidCash - bb.personalReserve) : undefined;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Is this business a good deal?</h1>
        <p className="mt-2 text-slate-600">
          Paste a link or the listing text, or drop in a PDF or a screenshot. You get what a private-equity analyst would tell you: whether the cash flow is real, what you&apos;d earn, what breaks it, and what to offer. Then add it to your pipeline in one click.
        </p>
      </div>
      <DealCheckApp example={EXAMPLES[0].text} aiOn={hasAiKey()} defaultCash={cash || undefined} />
    </div>
  );
}
