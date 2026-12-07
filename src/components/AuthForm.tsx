"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface Props {
  mode: "login" | "signup";
  configured: boolean;
  inviteRequired?: boolean;
}

export function AuthForm({ mode, configured, inviteRequired }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setInfo(null);

    try {
      if (mode === "signup") {
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password, inviteCode }),
        });
        const data = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) return setErr(data.error ?? "Couldn't create your account.");
        if (data.needsConfirmation) {
          return setInfo("Account created! Check your email for the confirmation link, then sign in.");
        }
        router.push("/start");
        router.refresh();
        return;
      }

      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setBusy(false);
      if (error) return setErr(error.message);
      const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
      router.push(target);
      router.refresh();
    } catch (e) {
      setBusy(false);
      setErr(e instanceof Error ? e.message : "Authentication failed.");
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="card p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {mode === "login" ? "Sign in to Underwrite" : "Create your Underwrite account"}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {mode === "login"
              ? "Your buy box, saved listings and deal pipeline are private to your account."
              : "Set up your private workspace to screen US small businesses, run SBA math and track deals to closing."}
          </p>
        </div>

        {!configured && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>Supabase isn&apos;t configured yet.</strong> Set <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your Vercel project settings (or <code className="rounded bg-amber-100 px-1">.env.local</code>) and redeploy.
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="label" htmlFor="auth-name">Your name</label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                className="input"
                placeholder="e.g. Alex Morgan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
              />
            </div>
          )}

          <div>
            <label className="label" htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="input"
              placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === "signup" && inviteRequired && (
            <div>
              <label className="label" htmlFor="auth-invite">Invite code</label>
              <input
                id="auth-invite"
                type="text"
                required
                autoComplete="off"
                className="input font-mono"
                placeholder="Enter the invite code shared with you"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
              />
            </div>
          )}

          {err && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">{err}</p>}
          {info && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{info}</p>}

          <button type="submit" className="btn-brand w-full py-2.5" disabled={busy || !configured}>
            {busy ? (mode === "login" ? "Signing in…" : "Creating account…") : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="mt-5 border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
          {mode === "login" ? (
            <>Need an account? <Link href="/signup" className="font-medium text-brand-700 hover:underline">Sign up</Link></>
          ) : (
            <>Already have an account? <Link href="/login" className="font-medium text-brand-700 hover:underline">Sign in</Link></>
          )}
        </p>
      </div>
    </div>
  );
}
