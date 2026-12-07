import { NextResponse } from "next/server";
import { recallCheck } from "@/lib/server/checkCache";
import { createDeal } from "@/lib/server/db";

export const runtime = "nodejs";

/** Add a checked deal to the pipeline: { checkId } from Check a deal. */
export async function POST(req: Request) {
  const { checkId } = (await req.json().catch(() => ({}))) as { checkId?: string };
  const c = checkId ? await recallCheck(checkId) : null;
  if (!c) return NextResponse.json({ error: "That check has expired. Run the check again, then add it." }, { status: 410 });
  const id = await createDeal({
    sourceType: c.sourceUrl ? "url" : "text", sourceUrl: c.sourceUrl, listingText: c.text, facts: c.facts, extraction: c.extraction,
    extractionNote: c.extraction === "rules" ? "Read with rules (no AI): check the numbers under “Edit the numbers”." : null,
  });
  return NextResponse.json({ id });
}
