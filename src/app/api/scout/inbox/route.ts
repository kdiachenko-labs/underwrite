import { NextResponse } from "next/server";
import { deleteSampleImports, setFictionalListings } from "@/lib/server/scoutDb";
import { runSampleInbox } from "@/lib/server/scoutInbox";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Run Scout over the built-in fictional sample inbox (broker emails, alerts, a newsletter, a referral) and owner list. */
export async function POST() {
  await setFictionalListings(true);
  return NextResponse.json(await runSampleInbox());
}

/** Remove the sample inbox's imports. */
export async function DELETE() {
  return NextResponse.json({ removed: await deleteSampleImports() });
}
