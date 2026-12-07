import { NextResponse } from "next/server";
import { setFictionalListings } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

/** Show or hide the fictional sample listings in searches. */
export async function PUT(req: Request) {
  const { on } = (await req.json().catch(() => ({}))) as { on?: boolean };
  if (typeof on !== "boolean") return NextResponse.json({ error: "Expected { on: boolean }" }, { status: 400 });
  await setFictionalListings(on);
  return NextResponse.json({ ok: true, on });
}
