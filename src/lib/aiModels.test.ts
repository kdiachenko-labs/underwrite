import { describe, expect, it } from "vitest";
import { AI_STEPS, DEFAULT_MODEL, modelFor, supportsServerFallback } from "./aiModels";

describe("model per AI step", () => {
  it("defaults every step to Claude Opus 5.5", () => {
    for (const s of AI_STEPS) expect(modelFor(s.step, {})).toBe(DEFAULT_MODEL);
    expect(DEFAULT_MODEL).toBe("claude-opus-5-5");
  });
  it("uses UNDERWRITE_MODEL for steps without their own setting", () => {
    const env = { UNDERWRITE_MODEL: "claude-sonnet-5-5", UNDERWRITE_MODEL_EXTRACT: "claude-haiku-5-5" };
    expect(modelFor("extract", env)).toBe("claude-haiku-5-5");
    expect(modelFor("memo", env)).toBe("claude-sonnet-5-5");
    expect(modelFor(undefined, env)).toBe("claude-sonnet-5-5");
  });
  it("ignores blank settings", () => {
    expect(modelFor("polish", { UNDERWRITE_MODEL_POLISH: "  " })).toBe(DEFAULT_MODEL);
  });
  it("sends refusal fallbacks only to models that have them", () => {
    expect(supportsServerFallback("claude-opus-5-5")).toBe(true);
    expect(supportsServerFallback("claude-sonnet-5-5")).toBe(true);
    expect(supportsServerFallback("claude-haiku-5-5")).toBe(false);
  });
});
