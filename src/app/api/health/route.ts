import { NextResponse } from "next/server";
import { hasAiKey } from "@/lib/server/env";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    edition: "vercel-supabase",
    supabase: isSupabaseConfigured(),
    ai: hasAiKey(),
    inviteOnly: Boolean(process.env.UNDERWRITE_INVITE_CODE?.trim()),
  });
}
