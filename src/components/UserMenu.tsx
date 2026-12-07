"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function UserMenu({ email }: { email: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="ml-auto flex items-center gap-2 text-xs text-slate-300">
      <span className="hidden max-w-[180px] truncate sm:inline" title={email}>{email}</span>
      <button
        type="button"
        onClick={signOut}
        disabled={busy}
        className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
      >
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}
