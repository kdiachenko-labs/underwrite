import { NextResponse } from "next/server";
import { addDealEvent, deleteDeal, getDeal, updateDeal } from "@/lib/server/db";
import { DEAL_STATUSES, statusLabel, type DealFacts, type DealStatus, type Structure } from "@/lib/types";

export const runtime = "nodejs";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  const deal = await getDeal(id);
  if (!deal) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as {
    facts?: Partial<DealFacts>;
    structure?: Partial<Structure> | null;
    status?: DealStatus;
    notes?: string;
    /** Tick or untick one deal-path task, as "stageKey:task text". */
    task?: { key: string; done: boolean };
    /** Add a line to the activity log (a call, an email, a meeting). */
    log?: string;
  };
  if (body.status && !DEAL_STATUSES.some((s) => s.key === body.status)) return NextResponse.json({ error: "Bad status" }, { status: 400 });
  let doneTasks: string[] | undefined;
  if (body.task && typeof body.task.key === "string" && body.task.key.length <= 600) {
    const set = new Set(deal.doneTasks);
    if (body.task.done) set.add(body.task.key);
    else set.delete(body.task.key);
    doneTasks = [...set];
  }
  await updateDeal(id, {
    facts: body.facts ? { ...deal.facts, ...body.facts } : undefined,
    structure: body.structure === undefined ? undefined : body.structure,
    status: body.status,
    notes: typeof body.notes === "string" ? body.notes.slice(0, 20_000) : undefined,
    doneTasks,
  });
  if (body.status && body.status !== deal.status) await addDealEvent(id, "status", `${statusLabel(deal.status)} → ${statusLabel(body.status)}`);
  if (typeof body.log === "string" && body.log.trim()) await addDealEvent(id, "note", body.log.trim());
  if (body.task?.done) await addDealEvent(id, "task", `Done: ${body.task.key.replace(/^[a-z_]+:/, "")}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  if (!(await getDeal(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await deleteDeal(id);
  return NextResponse.json({ ok: true });
}
