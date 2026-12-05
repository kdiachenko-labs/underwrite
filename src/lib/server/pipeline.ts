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

export function daysSince(sqliteUtc: string): number {
  const t = Date.parse(sqliteUtc.replace(" ", "T") + "Z");
  return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86_400_000)) : 0;
}

/** The deal path for one deal: stages, checklists and drafts, signed with the owner's name. */
export function dealPath(deal: DealRecord, analysis: Analysis, bb: BuyBox, tone?: Tone): PathStage[] {
  const sc = deal.scout;
  return buildDealPath({
    analysis, buyBox: bb, buyerName: getOwnerName() || "[Your name]", market: sc?.market ?? "on",
    contact: sc?.contact ?? deal.facts.listedBy, sourceLabel: sc ? SOURCE_BY_ID[sc.sourceId]?.name : null, sourceRef: sc?.sourceRef,
    status: deal.status, dealId: deal.id, tone: tone ?? asTone(sc?.tone),
  });
}

export function pipelineItem(deal: DealRecord, bb: BuyBox = getBuyBox()): PipelineItem {
  const analysis = analyzeDeal(deal.facts, bb, deal.structure ?? undefined);
  const stages = dealPath(deal, analysis, bb);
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
export function pipelineItems(): PipelineItem[] {
  const bb = getBuyBox();
  return listDeals().map((d) => pipelineItem(d, bb));
}
