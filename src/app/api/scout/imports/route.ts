import { NextResponse } from "next/server";
import { deleteImport } from "@/lib/server/scoutDb";
import { importText } from "@/lib/server/scoutInbox";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Add listings you received: forwarded emails or listings (--- between them), a CSV, or an owner list. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { text?: string; sourceId?: string };
  const text = (b.text ?? "").trim();
  if (text.length < 20) return NextResponse.json({ error: "Paste at least one listing or a CSV." }, { status: 400 });
  if (text.length > 500_000) return NextResponse.json({ error: "That's too much at once (500k characters max)." }, { status: 400 });
  const sourceId = ["broker_inbox", "smb_deal_hunter", "marketplace_alerts"].includes(b.sourceId ?? "") ? b.sourceId! : "manual_import";
  const out = await importText(text, sourceId);
  if ("error" in out) return NextResponse.json({ error: out.error }, { status: 400 });
  return NextResponse.json({ imported: out.results.flatMap((r) => r.imported), results: out.results });
}

export async function DELETE(req: Request) {
  await deleteImport(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
