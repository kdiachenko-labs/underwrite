import "server-only";
import path from "path";
import { config } from "dotenv";
import { modelFor, type AiStep } from "../aiModels";

let loaded = false;

/** Load secrets from the project's config.env (git-ignored) once per process. */
export function loadEnv() {
  if (loaded) return;
  config({ path: path.join(process.cwd(), "config.env"), quiet: true });
  config({ path: path.join(process.cwd(), ".env"), quiet: true });
  loaded = true;
}

export function hasAiKey(): boolean {
  loadEnv();
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** The model for one AI step (see src/lib/aiModels.ts); no step = the default model. */
export function aiModel(step?: AiStep): string {
  loadEnv();
  return modelFor(step, process.env);
}
