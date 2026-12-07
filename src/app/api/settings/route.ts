import { NextResponse } from "next/server";
import { setOwnerName } from "@/lib/server/db";

export const runtime = "nodejs";

/** Your name, used to sign drafted messages. */
export async function PUT(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { name?: string };
  if (typeof b.name !== "string") return NextResponse.json({ error: "Expected { name }" }, { status: 400 });
  await setOwnerName(b.name);
  return NextResponse.json({ ok: true });
}
