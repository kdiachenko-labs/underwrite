// Which Claude model each AI step uses. Pure (no server imports) so scripts and tests can use it.
//
//   UNDERWRITE_MODEL            default for every step (claude-opus-5-5 if unset)
//   UNDERWRITE_MODEL_EXTRACT    reading facts from listings, PDFs and screenshots (runs most often)
//   UNDERWRITE_MODEL_REVIEW     the deal review for one buyer
//   UNDERWRITE_MODEL_MEMO       Deal Check's PE analyst memo
//   UNDERWRITE_MODEL_POLISH     rewording outreach drafts (numbers are locked)
//
// Measure before switching a step to a cheaper model: `UNDERWRITE_MODEL_EXTRACT=claude-haiku-5-5 npm run eval:extract -- --ai`.

export type AiStep = "extract" | "review" | "memo" | "polish";

export const AI_STEPS: { step: AiStep; env: string; label: string }[] = [
  { step: "extract", env: "UNDERWRITE_MODEL_EXTRACT", label: "Reading facts from listings, PDFs, screenshots" },
  { step: "review", env: "UNDERWRITE_MODEL_REVIEW", label: "Deal review for a buyer" },
  { step: "memo", env: "UNDERWRITE_MODEL_MEMO", label: "Deal Check analyst memo" },
  { step: "polish", env: "UNDERWRITE_MODEL_POLISH", label: "Polishing outreach drafts" },
];

export const DEFAULT_MODEL = "claude-opus-5-5";

type Env = Record<string, string | undefined>;

/** The model for one step: its own setting, else UNDERWRITE_MODEL, else Claude Opus 5.5. */
export function modelFor(step: AiStep | undefined, env: Env): string {
  const own = step ? env[AI_STEPS.find((s) => s.step === step)!.env]?.trim() : "";
  return own || env.UNDERWRITE_MODEL?.trim() || DEFAULT_MODEL;
}

/**
 * Models that accept server-side refusal fallbacks (`fallbacks: "default"`).
 * Claude Haiku 5.5 has none (a list of fallback models is a 400 there), and older models predate the beta.
 */
const SERVER_FALLBACK_MODELS = new Set(["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);

export function supportsServerFallback(model: string): boolean {
  return SERVER_FALLBACK_MODELS.has(model);
}
