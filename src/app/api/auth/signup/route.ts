import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function codeMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given.trim(), "utf8");
  const b = Buffer.from(expected.trim(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Server-side signup with optional UNDERWRITE_INVITE_CODE gate to protect shared AI credits. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { name?: string; email?: string; password?: string; inviteCode?: string };
  const email = (b.email ?? "").trim().toLowerCase();
  const password = b.password ?? "";
  const name = (b.name ?? "").trim().slice(0, 80);

  if (!email || !email.includes("@")) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });

  const requiredCode = process.env.UNDERWRITE_INVITE_CODE?.trim();
  if (requiredCode && !codeMatches(b.inviteCode ?? "", requiredCode)) {
    return NextResponse.json({ error: "Invalid invite code." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: name ? { name } : undefined,
      emailRedirectTo: `${origin}/auth/callback?next=/start`,
    },
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // If email confirmation is disabled in Supabase, session is active immediately.
  if (data.session && name) {
    await supabase.from("user_settings").upsert(
      { user_id: data.user!.id, key: "owner_name", value: name, updated_at: new Date().toISOString() },
      { onConflict: "user_id,key" },
    );
  }

  return NextResponse.json({ ok: true, needsConfirmation: !data.session });
}
