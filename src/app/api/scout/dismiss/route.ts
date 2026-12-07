import { NextResponse } from "next/server";
import { setDismissed } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const { key, dismissed } = (await req.json().catch(() => ({}))) as { key?: string; dismissed?: boolean };
  if (!key || key.length > 40) return NextResponse.json({ error: "Bad key" }, { status: 400 });
  await setDismissed(key, dismissed !== false);
  return NextResponse.json({ ok: true });
}
