"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DEFAULT_MODEL } from "@/lib/aiModels";
import { Card, SectionHeader, cx } from "./ui";

interface Props {
  initialEnabled: boolean;
  initialKeyHint: string | null;
  initialDefaultModel: string;
  initialExtractModel: string;
  hosted?: boolean;
}

const MODEL_OPTIONS = [
  { value: "", label: `Default (${DEFAULT_MODEL})` },
  { value: "claude-haiku-5-5", label: "claude-haiku-5-5 (fastest & cheapest for parsing)" },
  { value: "claude-sonnet-5-5", label: "claude-sonnet-5-5 (balanced)" },
  { value: "claude-opus-5-5", label: "claude-opus-5-5 (most thorough)" },
];

export function AiSettingsCard({ initialEnabled, initialKeyHint, initialDefaultModel, initialExtractModel, hosted }: Props) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [keyHint, setKeyHint] = useState(initialKeyHint);
  const [apiKey, setApiKey] = useState("");
  const [extractModel, setExtractModel] = useState(initialExtractModel === initialDefaultModel ? "" : initialExtractModel);
  const [defaultModel, setDefaultModel] = useState(initialDefaultModel === DEFAULT_MODEL ? "" : initialDefaultModel);
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("save");
    setMsg(null);
    const body: { apiKey?: string; extractModel: string; defaultModel: string } = { extractModel, defaultModel };
    if (apiKey.trim()) body.apiKey = apiKey.trim();
    const r = await fetch("/api/settings/ai", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setMsg({ tone: "err", text: data.error ?? "Couldn't save AI settings." });
    setEnabled(!!data.enabled);
    setKeyHint(data.keyHint ?? null);
    setApiKey("");
    setMsg({ tone: "ok", text: data.enabled ? "Saved to local config.env. AI reading is active immediately — no restart needed." : "Model settings saved." });
    router.refresh();
  }

  async function testKey() {
    setBusy("test");
    setMsg(null);
    const r = await fetch("/api/settings/ai", { method: "POST" });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok || !data.ok) return setMsg({ tone: "err", text: data.error ?? "Connection test failed." });
    setMsg({ tone: "ok", text: `Connected cleanly using ${data.model}.` });
  }

  async function removeKey() {
    setBusy("remove");
    setMsg(null);
    const r = await fetch("/api/settings/ai", { method: "DELETE" });
    const data = await r.json().catch(() => ({}));
    setBusy(null);
    if (!r.ok) return setMsg({ tone: "err", text: data.error ?? "Couldn't remove key." });
    setEnabled(false);
    setKeyHint(null);
    setApiKey("");
    setMsg({ tone: "ok", text: "API key removed. Underwrite is back in rules-only mode." });
    router.refresh();
  }

  return (
    <Card className="p-5">
      <SectionHeader
        title="AI reading & analyst memo (optional)"
        right={
          <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", enabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600")}>
            {enabled ? `Active (${keyHint ?? "set"})` : "Off · rules only"}
          </span>
        }
      />
      <p className="text-sm text-slate-600">
        Without a key, everything works on built-in rules. Adding an Anthropic API key lets AI read messy copy-pasted listings, broker emails, scanned PDFs and screenshots, and write the analyst memo in plain English.{" "}
        <strong>AI never does the money math</strong> — SBA financing, returns and offer prices stay fixed calculations.
      </p>

      {hosted ? (
        <div className="mt-4 space-y-3">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
            <dt className="text-slate-500">Reading listings &amp; PDFs</dt><dd className="font-mono text-xs text-slate-800">{initialExtractModel}</dd>
            <dt className="text-slate-500">Analyst memo &amp; reviews</dt><dd className="font-mono text-xs text-slate-800">{initialDefaultModel}</dd>
          </dl>
          <p className="text-xs text-slate-500">
            Hosted on Vercel: <code className="rounded bg-slate-100 px-1">ANTHROPIC_API_KEY</code> and optional <code className="rounded bg-slate-100 px-1">UNDERWRITE_MODEL_EXTRACT</code> / <code className="rounded bg-slate-100 px-1">UNDERWRITE_MODEL</code> are managed in Vercel Project Settings → Environment Variables.
          </p>
          {enabled && (
            <button type="button" className="btn-ghost" disabled={busy != null} onClick={testKey}>
              {busy === "test" ? "Testing…" : "Test connection"}
            </button>
          )}
          {msg && (
            <p className={cx("rounded-lg px-3 py-2 text-sm", msg.tone === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900")}>
              {msg.text}
            </p>
          )}
        </div>
      ) : (
      <form onSubmit={save} className="mt-4 space-y-4">
        <div>
          <label className="label" htmlFor="anthropic-key">
            Anthropic API key{" "}
            <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" className="font-normal text-brand-700 underline">
              Get a key ↗
            </a>
          </label>
          <input
            id="anthropic-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            className="input font-mono text-xs"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={enabled ? `Current key: ${keyHint} — paste a new key to replace it` : "sk-ant-api03-…"}
          />
          <p className="mt-1 text-xs text-slate-500">
            Saved only to your local <code className="rounded bg-slate-100 px-1">config.env</code> file (git-ignored, never included in JSON backups). Expect ~1–15¢ per deal depending on model.
          </p>
        </div>

        <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-slate-700">Model options (optional)</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Reading listings &amp; PDFs</span>
              <select className="input" value={extractModel} onChange={(e) => setExtractModel(e.target.value)}>
                {MODEL_OPTIONS.map((o) => (
                  <option key={o.value || "default"} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Analyst memo &amp; reviews</span>
              <select className="input" value={defaultModel} onChange={(e) => setDefaultModel(e.target.value)}>
                {MODEL_OPTIONS.map((o) => (
                  <option key={o.value || "default"} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className="btn-primary" disabled={busy != null || (!apiKey.trim() && !enabled && !extractModel && !defaultModel)}>
            {busy === "save" ? "Saving…" : enabled ? "Save changes" : "Save & enable AI"}
          </button>
          {enabled && (
            <>
              <button type="button" className="btn-ghost" disabled={busy != null} onClick={testKey}>
                {busy === "test" ? "Testing…" : "Test connection"}
              </button>
              <button type="button" className="ml-auto text-xs font-medium text-rose-700 hover:underline" disabled={busy != null} onClick={removeKey}>
                {busy === "remove" ? "Removing…" : "Remove key"}
              </button>
            </>
          )}
        </div>

        {msg && (
          <p className={cx("rounded-lg px-3 py-2 text-sm", msg.tone === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900")}>
            {msg.text}
          </p>
        )}
      </form>
      )}
    </Card>
  );
}
