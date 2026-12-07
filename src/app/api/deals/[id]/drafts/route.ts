import { NextResponse } from "next/server";
import { addDealEvent, getDeal } from "@/lib/server/db";
import { resetDraft, saveDraft } from "@/lib/server/scoutDb";

export const runtime = "nodejs";

/** Save an edited outreach draft and approve (or un-approve) it. Approval only unlocks copy/export; nothing is ever sent. */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const deal = await getDeal(Number((await ctx.params).id));
  if (!deal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { draftId?: string; subject?: string; body?: string; approved?: boolean };
  const draftId = (b.draftId ?? "").trim();
  if (!/^[a-z_]{2,40}$/.test(draftId) || typeof b.body !== "string") return NextResponse.json({ error: "Bad draft" }, { status: 400 });
  await saveDraft(deal.id, { draftId, subject: (b.subject ?? "").slice(0, 300), body: b.body.slice(0, 20_000), approved: !!b.approved });
  if (b.approved) await addDealEvent(deal.id, "draft", `Approved draft: ${(b.subject ?? draftId).slice(0, 120)}`);
  return NextResponse.json({ ok: true });
}

/** Throw away edits and go back to the template. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const deal = await getDeal(Number((await ctx.params).id));
  if (!deal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await resetDraft(deal.id, new URL(req.url).searchParams.get("draftId") ?? "");
  return NextResponse.json({ ok: true });
}
