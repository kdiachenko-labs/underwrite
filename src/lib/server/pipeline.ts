import "server-only";
import { analyzeDeal } from "../engine/analyze";
import { asTone, buildDealPath, nextBestAction, type NextAction, type PathStage, type Tone } from "../scout/path";
import { SOURCE_BY_ID } from "../scout/sources";
import { ACTIVE_STATUSES, type Analysis, type BuyBox } from "../types";
import { getBuyBox, getOwnerName, listDeals, type DealRecord } from "./db";

/** Days without any change after which an active deal counts as stalled. */
export const STALL_DAYS = 14;

export interface PipelineItem {
  deal: DealRecord;
  analysis: Analysis;
  stages: PathStage[];
  action: NextAction | null;
  /** Days since the deal last changed. */
  idleDays: number;
  stalled: boolean;
  /** Ticked and total checklist items in the current stage. */
  tasks: { done: number; total: number };
}

export function daysSince(ts: string): number {
  const normalized = ts.includes("T") ? ts : ts.replace(" ", "T") + "Z";
  const t = Date.parse(normalized);
  return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86_400_000)) : 0;
}

/** The deal path for one deal: stages, checklists and drafts, signed with the owner's name. */
export async function dealPath(deal: DealRecord, analysis: Analysis, bb: BuyBox, tone?: Tone, ownerName?: string): Promise<PathStage[]> {
  const sc = deal.scout;
  const name = ownerName !== undefined ? ownerName : await getOwnerName();
  return buildDealPath({
    analysis, buyBox: bb, buyerName: name || "[Your name]", market: sc?.market ?? "on",
    contact: sc?.contact ?? deal.facts.listedBy, sourceLabel: sc ? SOURCE_BY_ID[sc.sourceId]?.name : null, sourceRef: sc?.sourceRef,
    status: deal.status, dealId: deal.id, tone: tone ?? asTone(sc?.tone),
  });
}

export async function pipelineItem(deal: DealRecord, bb?: BuyBox, ownerName?: string): Promise<PipelineItem> {
  const buyBox = bb ?? (await getBuyBox());
  const analysis = analyzeDeal(deal.facts, buyBox, deal.structure ?? undefined);
  const stages = await dealPath(deal, analysis, buyBox, undefined, ownerName);
  const active = ACTIVE_STATUSES.includes(deal.status);
  const cur = stages.find((s) => s.state === "current");
  const idleDays = daysSince(deal.updatedAt);
  return {
    deal, analysis, stages, idleDays,
    action: active ? nextBestAction(stages, analysis, deal.scout?.market ?? "on") : null,
    stalled: active && idleDays >= STALL_DAYS,
    tasks: cur ? { done: cur.tasks.filter((t) => deal.doneTasks.includes(`${cur.key}:${t}`)).length, total: cur.tasks.length } : { done: 0, total: 0 },
  };
}

/** Every deal with its analysis, current stage and next step. */
export async function pipelineItems(): Promise<PipelineItem[]> {
  const [bb, ownerName, deals] = await Promise.all([getBuyBox(), getOwnerName(), listDeals()]);
  return Promise.all(deals.map((d) => pipelineItem(d, bb, ownerName)));
}
