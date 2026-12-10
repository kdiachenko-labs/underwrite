import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function codeMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given.trim(), "utf8");
  const b = Buffer.from(expected.trim(), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Server-side instant signup with optional UNDERWRITE_INVITE_CODE gate.
 * Signs the user in immediately with no email confirmation step.
 */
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
  const admin = createSupabaseAdminClient();
  let userId: string | null = null;

  if (admin) {
    // Auto-confirm immediately via Admin API so Supabase never sends a confirmation email.
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: name ? { name } : undefined,
    });
    if (createErr) {
      const msg = /already been registered|already exists/i.test(createErr.message)
        ? "An account with this email already exists. Try signing in instead."
        : createErr.message;
      return NextResponse.json({ error: msg }, { status: /already exists/i.test(msg) ? 409 : 400 });
    }
    const { data: signedIn, error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
    if (signInErr || !signedIn.session) {
      return NextResponse.json({ error: signInErr?.message ?? "Account created, but automatic sign-in failed. Please sign in." }, { status: 500 });
    }
    userId = created.user?.id ?? signedIn.user?.id ?? null;
  } else {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: name ? { name } : undefined },
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return NextResponse.json({ error: "An account with this email already exists. Try signing in instead." }, { status: 409 });
    }
    if (!data.session) {
      return NextResponse.json(
        {
          error:
            "Instant signup requires disabling 'Confirm email' in Supabase (Authentication → Providers → Email) or setting SUPABASE_SECRET_KEY in Vercel.",
        },
        { status: 500 },
      );
    }
    userId = data.user?.id ?? data.session.user?.id ?? null;
  }

  if (userId && name) {
    await supabase.from("user_settings").upsert(
      { user_id: userId, key: "owner_name", value: name, updated_at: new Date().toISOString() },
      { onConflict: "user_id,key" },
    );
  }

  return NextResponse.json({ ok: true });
}
