import { NextResponse } from "next/server";
import { analyzeDeal } from "@/lib/engine/analyze";
import { rememberCheck } from "@/lib/server/checkCache";
import { getBuyBox, isSetUp, listDeals } from "@/lib/server/db";
import { checkDeal, MAX_FILE_BYTES, type CheckInput } from "@/lib/server/dealCheck";

export const runtime = "nodejs";
export const maxDuration = 120;

// A per-IP limit keeps a runaway script (or a shared server) from running up AI costs.
const hits = new Map<string, number[]>();
const LIMIT = 30;
const WINDOW_MS = 60 * 60 * 1000;
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

/** POST multipart (text, file, cash) or JSON ({ text, cash }). Returns the four-step Deal Check. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return NextResponse.json({ error: "Too many checks in the last hour. Try again later." }, { status: 429 });
  const input: CheckInput = {};
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) return NextResponse.json({ error: "Couldn't read the upload." }, { status: 400 });
    input.text = String(form.get("text") ?? "");
    const cash = Number(String(form.get("cash") ?? "").replace(/[^\d]/g, ""));
    input.cash = cash > 0 ? cash : null;
    const file = form.get("file");
    if (file && typeof file !== "string" && file.size > 0) {
      if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "That file is over 10 MB." }, { status: 413 });
      input.file = { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) };
    }
  } else {
    const body = (await req.json().catch(() => ({}))) as { text?: string; cash?: number };
    input.text = body.text ?? "";
    input.cash = body.cash && body.cash > 0 ? body.cash : null;
  }
  const setUp = await isSetUp();
  const bb = setUp ? await getBuyBox() : null;
  const effectiveBb = bb && input.cash ? { ...bb, liquidCash: input.cash + bb.personalReserve } : bb;
  if (effectiveBb) input.buyBox = effectiveBb;
  const r = await checkDeal(input);
  if (!r.ok) return NextResponse.json({ error: r.error, hint: r.hint }, { status: 422 });
  const sourceUrl = r.read.source === "url" ? (input.text ?? "").trim() : null;
  const [checkId, deals] = await Promise.all([
    rememberCheck({ facts: r.check.facts, text: r.text.slice(0, 100_000), sourceUrl, extraction: r.read.extraction }),
    listDeals(),
  ]);
  // How it fits your buy box (using the cash entered on this check), and whether it's already in your pipeline.
  const a = effectiveBb ? analyzeDeal(r.check.facts, effectiveBb) : null;
  const t = r.check.facts.title.trim().toLowerCase();
  const existing = deals.find((d) => (sourceUrl && d.sourceUrl === sourceUrl) || (d.facts.title.trim().toLowerCase() === t && d.facts.askingPrice === r.check.facts.askingPrice)) ?? null;
  return NextResponse.json({
    ok: true, read: r.read, check: r.check, checkId,
    fit: a ? { score: a.fit.score, verdict: a.verdict, checks: a.fit.checks.map((c) => ({ label: c.label, status: c.status, detail: c.detail })) } : null,
    existingDealId: existing?.id ?? null,
  });
}
