import { NextResponse } from "next/server";
import { asTone } from "@/lib/scout/path";
import { checkPolish } from "@/lib/scout/drafts";
import { aiErrorMessage, aiPolishDraft } from "@/lib/server/ai";
import { hasAiKey } from "@/lib/server/env";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * Polish a template draft with AI. The result is checked by code: if any number,
 * placeholder or opt-out line changed, the template is kept instead.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { subject?: string; body?: string; to?: string; kind?: string; tone?: string; context?: string };
  if (typeof b.body !== "string" || b.body.length < 20) return NextResponse.json({ error: "Nothing to polish" }, { status: 400 });
  if (!hasAiKey()) return NextResponse.json({ error: "No AI key is configured, so the template draft is used. It's ready to send as is." }, { status: 503 });
  const original = { subject: b.subject ?? "", body: b.body };
  try {
    const out = await aiPolishDraft({ ...original, to: b.to ?? "", kind: b.kind ?? "email" }, asTone(b.tone), b.context ?? "");
    const problems = checkPolish(original, out);
    if (problems.length) return NextResponse.json({ error: `AI version rejected, template kept: ${problems.join("; ")}.` }, { status: 422 });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: `${aiErrorMessage(e)}. The template draft is used.` }, { status: 502 });
  }
}
