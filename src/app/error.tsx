"use client";
import Link from "next/link";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const missingSchema = /user_settings|schema cache|does not exist|relation/i.test(error.message ?? "");
  return (
    <div className="mx-auto max-w-lg py-12">
      <div className="card space-y-4 p-6">
        <h1 className="text-xl font-semibold text-slate-900">Something went wrong loading this page</h1>
        {missingSchema ? (
          <p className="text-sm text-amber-900 rounded-lg bg-amber-50 p-3">
            The Supabase database tables aren&apos;t created yet. Run <code className="rounded bg-amber-100 px-1">supabase/migrations/001_initial_schema.sql</code> in Supabase → SQL Editor, then click Try again.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            Check your Supabase database schema (<code className="rounded bg-slate-100 px-1">001_initial_schema.sql</code>) and Vercel environment variables (<code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code>, <code className="rounded bg-slate-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>).
          </p>
        )}
        {error.digest && <p className="font-mono text-xs text-slate-400">Error digest: {error.digest}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="btn-primary">Try again</button>
          <Link href="/login" className="btn-ghost">Go to Sign in</Link>
          <a href="/api/health" className="btn-ghost">Check /api/health</a>
        </div>
      </div>
    </div>
  );
}
