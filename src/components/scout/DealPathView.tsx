"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { draftAsText } from "@/lib/scout/drafts";
import type { Draft, NextAction, PathStage, Tone } from "@/lib/scout/path";
import { cx } from "../ui";

export interface SavedDraftView {
  subject: string;
  body: string;
  approvedAt: string | null;
}

interface Ctx {
  dealId?: number;
  aiAvailable: boolean;
  tone: Tone;
  context: string;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DraftBox({ d, saved, ctx, open: openProp }: { d: Draft; saved?: SavedDraftView; ctx: Ctx; open?: boolean }) {
  const router = useRouter();
  const [subject, setSubject] = useState(saved?.subject ?? d.subject);
  const [body, setBody] = useState(saved?.body ?? d.body);
  const [approved, setApproved] = useState<{ at: string } | null>(saved?.approvedAt ? { at: saved.approvedAt } : null);
  const [open, setOpen] = useState(!!openProp);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const edited = subject !== d.subject || body !== d.body;

  useEffect(() => {
    if (openProp) setOpen(true);
  }, [openProp]);

  async function persist(next: { approved: boolean; subject?: string; body?: string }) {
    if (!ctx.dealId) return true;
    const r = await fetch(`/api/deals/${ctx.dealId}/drafts`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftId: d.id, subject: next.subject ?? subject, body: next.body ?? body, approved: next.approved }),
    });
    if (!r.ok) setMsg((await r.json().catch(() => ({}))).error ?? "Couldn't save");
    return r.ok;
  }

  async function approve(on: boolean) {
    setBusy("approve");
    setMsg(null);
    if (await persist({ approved: on })) {
      setApproved(on ? { at: new Date().toISOString() } : null);
      setEditing(false);
      if (ctx.dealId) router.refresh();
    }
    setBusy(null);
  }

  async function saveEdits() {
    setBusy("save");
    if (await persist({ approved: false })) {
      setApproved(null);
      setEditing(false);
    }
    setBusy(null);
  }

  async function reset() {
    setSubject(d.subject);
    setBody(d.body);
    setApproved(null);
    setEditing(false);
    if (ctx.dealId) await fetch(`/api/deals/${ctx.dealId}/drafts?draftId=${d.id}`, { method: "DELETE" });
  }

  async function polish() {
    setBusy("ai");
    setMsg(null);
    const r = await fetch("/api/scout/polish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, body, to: d.to, kind: d.kind, tone: ctx.tone, context: ctx.context }),
    });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setMsg(data.error ?? "AI polish failed; the template is kept.");
    setSubject(data.subject);
    setBody(data.body);
    setApproved(null);
    setEditing(true);
    setMsg("AI rewrote the wording. Numbers, placeholders and the opt-out line were checked and are unchanged. Review it, then approve.");
  }

  const text = draftAsText({ kind: d.kind, to: d.to, subject, body });
  const fileName = `${d.id}${ctx.dealId ? `-deal-${ctx.dealId}` : ""}.txt`;

  return (
    <div id={`draft-${d.id}`} className={cx("scroll-mt-24 rounded-lg border bg-slate-50", approved ? "border-emerald-300" : "border-slate-200")}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 ring-1 ring-slate-200">{d.kind === "email" ? "Email draft" : "Letter draft"}</span>
        <button className="min-w-0 flex-1 truncate text-left text-sm font-medium text-slate-800 hover:text-brand-700" onClick={() => setOpen((o) => !o)}>{subject}</button>
        {d.when && <span className="text-[11px] text-slate-500">{d.when}</span>}
        {approved ? (
          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">Approved</span>
        ) : edited ? (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">Edited · needs approval</span>
        ) : (
          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">Needs approval</span>
        )}
        <button className="text-xs text-brand-700 hover:underline" onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Show"}</button>
      </div>
      {open && (
        <div className="border-t border-slate-200 px-3 py-2">
          <div className="text-xs text-slate-500">To: {d.to}</div>
          {editing ? (
            <div className="mt-2 space-y-2">
              {d.kind === "email" && <input className="input text-sm" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" />}
              <textarea className="input h-72 font-sans text-sm leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} aria-label="Draft text" />
            </div>
          ) : (
            <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">{body}</pre>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!approved && (
              <button className="btn-primary px-3 py-1.5 text-xs" disabled={!!busy} onClick={() => approve(true)}>{busy === "approve" ? "Approving…" : "Approve draft"}</button>
            )}
            {approved && (
              <button className="btn-ghost px-3 py-1.5 text-xs" disabled={!!busy} onClick={() => approve(false)}>Withdraw approval</button>
            )}
            {!editing && <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setEditing(true)}>Edit</button>}
            {editing && ctx.dealId && <button className="btn-ghost px-3 py-1.5 text-xs" disabled={!!busy} onClick={saveEdits}>{busy === "save" ? "Saving…" : "Save edits"}</button>}
            {(
              <button
                className="btn-ghost px-3 py-1.5 text-xs"
                disabled={!!busy || !ctx.aiAvailable}
                title={ctx.aiAvailable ? `Rewrite in a ${ctx.tone} tone; numbers are checked by code` : "Needs an Anthropic API key with credits. The template works without it."}
                onClick={polish}
              >
                {busy === "ai" ? "Polishing…" : "Polish with AI"}
              </button>
            )}
            {edited && <button className="text-xs text-slate-500 hover:text-slate-800" onClick={reset}>Reset to template</button>}
            <span className="ml-auto flex gap-2">
              <button
                className="btn-ghost px-3 py-1.5 text-xs"
                disabled={!approved}
                title={approved ? undefined : "Approve the draft first"}
                onClick={async () => {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Copied" : "Copy"}
              </button>
              <button className="btn-ghost px-3 py-1.5 text-xs" disabled={!approved} title={approved ? undefined : "Approve the draft first"} onClick={() => download(fileName, text)}>Download .txt</button>
            </span>
          </div>
          {!approved && <p className="mt-1.5 text-[11px] text-slate-500">Approve to unlock copy and export. Underwrite never sends anything; you send it from your own email or by post.</p>}
          {msg && <p className="mt-1.5 text-[11px] text-slate-700">{msg}</p>}
        </div>
      )}
      {d.note && <p className="border-t border-slate-200 px-3 py-1.5 text-[11px] text-slate-600">{d.note}</p>}
    </div>
  );
}

export function NextActionCard({ action, onOpenDraft }: { action: NextAction; onOpenDraft?: (id: string) => void }) {
  return (
    <div className="rounded-xl border-2 border-ink-900/80 bg-white p-4 shadow-sm">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Next best action</div>
      <div className="mt-0.5 text-lg font-semibold text-slate-900">{action.title}</div>
      <p className="mt-1 text-sm text-slate-600">{action.why}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {action.draftId && onOpenDraft && <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => onOpenDraft(action.draftId!)}>Open the draft</button>}
        {action.href && <Link href={action.href} className="btn-primary px-3 py-1.5 text-xs">Open</Link>}
      </div>
    </div>
  );
}

export function DealPathView({
  stages, dealId, saved = {}, doneTasks = [], aiAvailable = false, tone = "warm", context = "", nextAction,
}: {
  stages: PathStage[];
  dealId?: number;
  /** Ticked checklist items, as "stageKey:task text". Only for pipeline deals. */
  doneTasks?: string[];
  saved?: Record<string, SavedDraftView>;
  aiAvailable?: boolean;
  tone?: Tone;
  context?: string;
  nextAction?: NextAction | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [openDraft, setOpenDraft] = useState<string | null>(null);
  const ctx: Ctx = { dealId, aiAvailable, tone, context };
  const [done, setDone] = useState(() => new Set(doneTasks));

  async function toggleTask(key: string, on: boolean) {
    if (!dealId) return;
    setDone((d) => {
      const n = new Set(d);
      if (on) n.add(key);
      else n.delete(key);
      return n;
    });
    await fetch(`/api/deals/${dealId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task: { key, done: on } }) });
  }

  async function setStatus(status: string) {
    if (!dealId) return;
    setBusy(true);
    await fetch(`/api/deals/${dealId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setBusy(false);
    router.refresh();
  }

  function showDraft(id: string) {
    setOpenDraft(id);
    setTimeout(() => document.getElementById(`draft-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <div className="space-y-4">
      {nextAction && <NextActionCard action={nextAction} onOpenDraft={showDraft} />}
      <ol className="relative space-y-4 border-l-2 border-slate-200 pl-6">
        {stages.map((s, i) => {
          const next = stages[i + 1];
          return (
            <li key={s.key} className="relative">
              <span
                className={cx(
                  "absolute -left-[33px] top-3 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ring-4 ring-[var(--background,#f8fafc)]",
                  s.state === "done" ? "bg-emerald-500 text-white" : s.state === "current" ? "bg-ink-900 text-white" : "bg-slate-200 text-slate-600",
                )}
              >
                {s.state === "done" ? "✓" : i + 1}
              </span>
              <div className={cx("card p-4", s.state === "current" && "border-ink-900/40 shadow-md", s.state === "done" && "opacity-70")}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">{s.title}</h3>
                    <p className="text-sm text-slate-600">{s.goal}</p>
                  </div>
                  {s.state === "current" && <span className="rounded bg-ink-900 px-2 py-0.5 text-[11px] font-semibold text-white">You are here</span>}
                </div>
                {(s.state !== "done" || s.drafts.length > 0) && (
                  <>
                    <ul className="mt-3 space-y-1 text-sm text-slate-700">
                      {s.tasks.map((t) => {
                        const key = `${s.key}:${t}`;
                        return dealId ? (
                          <li key={t}>
                            <label className="flex cursor-pointer gap-2">
                              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600" checked={done.has(key)} onChange={(e) => toggleTask(key, e.target.checked)} />
                              <span className={cx(done.has(key) && "text-slate-400 line-through")}>{t}</span>
                            </label>
                          </li>
                        ) : (
                          <li key={t} className="flex gap-2"><span className="text-slate-400">•</span>{t}</li>
                        );
                      })}
                    </ul>
                    {s.drafts.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {s.drafts.map((d) => <DraftBox key={`${d.id}-${tone}`} d={d} saved={saved[d.id]} ctx={ctx} open={openDraft === d.id} />)}
                      </div>
                    )}
                  </>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.link && <Link href={s.link.href} className="btn-ghost px-3 py-1.5 text-xs">{s.link.label}</Link>}
                  {!s.link && s.key === "loi" && !dealId && <span className="text-xs text-slate-500">Add the deal to the pipeline to draft the LOI with the LOI generator.</span>}
                  {dealId && s.state === "current" && next && (
                    <button className="btn-primary px-3 py-1.5 text-xs" disabled={busy} onClick={() => setStatus(next.status)}>Done: move to “{next.title}”</button>
                  )}
                  {dealId && s.state === "current" && !next && (
                    <button className="btn-brand px-3 py-1.5 text-xs" disabled={busy} onClick={() => setStatus("closed")}>Closed: mark as owned</button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ToneSwitch({ tone, hrefFor }: { tone: Tone; hrefFor: Record<Tone, string> }) {
  const labels: Record<Tone, string> = { warm: "Warm", direct: "Direct", formal: "Formal" };
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-slate-500">Outreach tone:</span>
      {(Object.keys(labels) as Tone[]).map((t) => (
        <Link key={t} href={hrefFor[t]} scroll={false} replace className={cx("rounded-full border px-2.5 py-0.5 font-medium", t === tone ? "border-ink-900 bg-ink-900 text-white" : "border-slate-300 bg-white text-slate-600 hover:border-slate-400")}>
          {labels[t]}
        </Link>
      ))}
    </div>
  );
}
