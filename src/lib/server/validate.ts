import { z } from "zod";
import { BENCHMARK_BY_KEY, US_STATES } from "../config/benchmarks";
import type { BuyBox } from "../types";

const money = z.coerce.number().min(0).max(100_000_000);
const industry = z.string().refine((k) => k in BENCHMARK_BY_KEY, "Unknown industry");
const state = z.string().refine((s) => US_STATES.some(([c]) => c === s), "Unknown state");

const BuyBoxSchema = z.object({
  experience: z.enum(["first_time", "experienced"]),
  liquidCash: money,
  personalReserve: money,
  minPrice: money,
  maxPrice: money,
  minSde: money,
  ownerSalary: money,
  industries: z.array(industry).max(30),
  excludedIndustries: z.array(industry).max(30),
  states: z.array(state).max(60),
  ownerRole: z.enum(["owner_operator", "semi_absentee", "absentee"]),
  riskAppetite: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  notes: z.string().max(2000).default(""),
  sbaEligible: z.boolean().default(true),
  lenderName: z.string().trim().max(80).optional(),
  acquisitionsDone: z.number().int().min(0).max(100).optional(),
  fundsSource: z.enum(["personal", "investors", "mixed"]).optional(),
  proofOfFunds: z.boolean().optional(),
  buyingAsTeam: z.boolean().optional(),
  background: z.string().trim().max(200).optional(),
});

export function parseBuyBox(input: unknown): { ok: true; value: BuyBox } | { ok: false; error: string } {
  const r = BuyBoxSchema.safeParse(input);
  if (!r.success) return { ok: false, error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  if (r.data.maxPrice < r.data.minPrice) return { ok: false, error: "Max price must be at least the min price." };
  return { ok: true, value: r.data };
}
