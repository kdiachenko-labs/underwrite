import "server-only";
import { analyzeDeal } from "../engine/analyze";
import type { Analysis } from "../types";
import { getBuyBox, listDeals, type DealRecord } from "./db";

/** Every pipeline deal with its analysis against the buyer's buy box. */
export function analyzedDeals(): { deal: DealRecord; analysis: Analysis }[] {
  const bb = getBuyBox();
  return listDeals().map((deal) => ({ deal, analysis: analyzeDeal(deal.facts, bb, deal.structure ?? undefined) }));
}
