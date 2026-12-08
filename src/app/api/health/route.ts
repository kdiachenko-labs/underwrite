import { NextResponse } from "next/server";
import { hasAiKey } from "@/lib/server/env";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseOk = isSupabaseConfigured();
  let schemaReady = false;
  let schemaError: string | null = null;
  if (supabaseOk) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.from("user_settings").select("key").limit(0);
      if (!error || error.code === "42501") {
        // 42501 for an unauthenticated anon check confirms the table exists and anon is blocked as intended.
        schemaReady = true;
      } else {
        schemaError = `${error.code ?? "DB"}: ${error.message}`;
      }
    } catch (e) {
      schemaError = e instanceof Error ? e.message : String(e);
    }
  }
  return NextResponse.json({
    ok: true,
    edition: "vercel-supabase",
    supabase: supabaseOk,
    schemaReady,
    schemaError,
    ai: hasAiKey(),
    inviteOnly: Boolean(process.env.UNDERWRITE_INVITE_CODE?.trim()),
  });
}
