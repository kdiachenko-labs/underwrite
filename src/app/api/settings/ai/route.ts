import { NextResponse } from "next/server";
import { resetAiClient, testAiConnection } from "@/lib/server/ai";
import { aiKeyHint, aiModel, hasAiKey, saveAiSettings } from "@/lib/server/env";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL_RE = /^[a-zA-Z0-9._:-]{3,80}$/;

const isHosted = () => Boolean(process.env.VERCEL);

function statusPayload() {
  return {
    enabled: hasAiKey(),
    keyHint: aiKeyHint(),
    defaultModel: aiModel(),
    extractModel: aiModel("extract"),
    hosted: isHosted(),
  };
}

/** Current AI status (key is always masked, never returned in full). */
export async function GET() {
  return NextResponse.json(statusPayload());
}

/** Save or update the Anthropic API key and optional model choices in local config.env. */
export async function PUT(req: Request) {
  if (isHosted()) {
    return NextResponse.json({ error: "On Vercel, set ANTHROPIC_API_KEY in Project Settings → Environment Variables." }, { status: 400 });
  }
  const b = (await req.json().catch(() => ({}))) as { apiKey?: string; defaultModel?: string | null; extractModel?: string | null };
  const patch: { apiKey?: string | null; defaultModel?: string | null; extractModel?: string | null } = {};

  if (typeof b.apiKey === "string") {
    const key = b.apiKey.trim();
    if (key.length > 0 && key.length < 12) return NextResponse.json({ error: "That API key looks too short." }, { status: 400 });
    if (key.length > 300 || /[\r\n\s]/.test(key)) return NextResponse.json({ error: "API keys can't contain spaces or line breaks." }, { status: 400 });
    if (key) patch.apiKey = key;
  }

  for (const [field, raw] of [["defaultModel", b.defaultModel], ["extractModel", b.extractModel]] as const) {
    if (raw === undefined) continue;
    if (raw === null || raw.trim() === "") {
      patch[field] = null;
    } else {
      const m = raw.trim();
      if (!MODEL_RE.test(m)) return NextResponse.json({ error: `Invalid model name: ${m}` }, { status: 400 });
      patch[field] = m;
    }
  }

  try {
    saveAiSettings(patch);
    resetAiClient();
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't save settings." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, ...statusPayload() });
}

/** Test the currently configured Anthropic API key with a minimal request. */
export async function POST() {
  const res = await testAiConnection();
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}

/** Remove the stored Anthropic API key and return to rules-only mode. */
export async function DELETE() {
  if (isHosted()) {
    return NextResponse.json({ error: "On Vercel, manage ANTHROPIC_API_KEY in Project Settings → Environment Variables." }, { status: 400 });
  }
  saveAiSettings({ apiKey: null });
  resetAiClient();
  return NextResponse.json({ ok: true, ...statusPayload() });
}
