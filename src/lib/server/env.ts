import "server-only";
import fs from "fs";
import path from "path";
import { config } from "dotenv";
import { modelFor, type AiStep } from "../aiModels";

let loaded = false;

export function configEnvPath(cwd = process.cwd()): string {
  return path.join(cwd, "config.env");
}

/** Load secrets from the project's config.env (git-ignored) once per process. */
export function loadEnv() {
  if (loaded) return;
  config({ path: configEnvPath(), quiet: true });
  config({ path: path.join(process.cwd(), ".env"), quiet: true });
  loaded = true;
}

export function hasAiKey(): boolean {
  loadEnv();
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

/** Mask an API key for display so the full secret is never sent back to the browser. */
export function maskApiKey(key: string | undefined | null): string | null {
  const k = key?.trim();
  if (!k) return null;
  if (k.length <= 10) return "••••";
  return `${k.slice(0, 7)}…${k.slice(-4)}`;
}

export function aiKeyHint(): string | null {
  loadEnv();
  return maskApiKey(process.env.ANTHROPIC_API_KEY);
}

/** The model for one AI step (see src/lib/aiModels.ts); no step = the default model. */
export function aiModel(step?: AiStep): string {
  loadEnv();
  return modelFor(step, process.env);
}

/** Pure helper: update or remove KEY=value lines in a dotenv file while preserving comments and other keys. */
export function updateEnvContent(existing: string, updates: Record<string, string | null>): string {
  const lines = existing ? existing.replace(/\r\n/g, "\n").split("\n") : [];
  const remaining = new Map(Object.entries(updates));
  const out: string[] = [];

  for (const line of lines) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=/);
    if (m && remaining.has(m[1])) {
      const val = remaining.get(m[1]);
      remaining.delete(m[1]);
      if (val != null && val !== "") out.push(`${m[1]}=${val}`);
      continue;
    }
    out.push(line);
  }

  for (const [key, val] of remaining) {
    if (val != null && val !== "") out.push(`${key}=${val}`);
  }

  // Drop trailing blank lines, keep one final newline if non-empty.
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.length ? `${out.join("\n")}\n` : "";
}

function cleanValue(v: string | null | undefined): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  if (/[\r\n\0]/.test(trimmed)) throw new Error("Invalid setting value.");
  return trimmed;
}

export interface AiSettingsPatch {
  apiKey?: string | null;
  defaultModel?: string | null;
  extractModel?: string | null;
}

/**
 * Persist AI settings to the local git-ignored config.env (mode 0600) and apply
 * them immediately to process.env so no server restart is needed.
 */
export function saveAiSettings(patch: AiSettingsPatch, cwd = process.cwd()): void {
  loadEnv();
  const updates: Record<string, string | null> = {};
  const key = cleanValue(patch.apiKey);
  const def = cleanValue(patch.defaultModel);
  const ext = cleanValue(patch.extractModel);
  if (key !== undefined) updates.ANTHROPIC_API_KEY = key;
  if (def !== undefined) updates.UNDERWRITE_MODEL = def;
  if (ext !== undefined) updates.UNDERWRITE_MODEL_EXTRACT = ext;
  if (!Object.keys(updates).length) return;

  const file = configEnvPath(cwd);
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const next = updateEnvContent(existing, updates);
  fs.writeFileSync(file, next, { encoding: "utf8", mode: 0o600 });
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    // Ignore on filesystems that don't support POSIX modes.
  }

  for (const [k, v] of Object.entries(updates)) {
    if (v == null) delete process.env[k];
    else process.env[k] = v;
  }
}
