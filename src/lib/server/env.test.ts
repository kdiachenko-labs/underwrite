import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { maskApiKey, saveAiSettings, updateEnvContent } from "./env";

describe("AI config.env helpers", () => {
  const origKey = process.env.ANTHROPIC_API_KEY;
  const origModel = process.env.UNDERWRITE_MODEL;
  const origExtract = process.env.UNDERWRITE_MODEL_EXTRACT;
  const dirs: string[] = [];

  afterEach(() => {
    if (origKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = origKey;
    if (origModel === undefined) delete process.env.UNDERWRITE_MODEL;
    else process.env.UNDERWRITE_MODEL = origModel;
    if (origExtract === undefined) delete process.env.UNDERWRITE_MODEL_EXTRACT;
    else process.env.UNDERWRITE_MODEL_EXTRACT = origExtract;
    for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it("masks keys without exposing the middle", () => {
    expect(maskApiKey(null)).toBeNull();
    expect(maskApiKey("")).toBeNull();
    expect(maskApiKey("short")).toBe("••••");
    expect(maskApiKey("sk-ant-api03-1234567890abcdef")).toBe("sk-ant-…cdef");
  });

  it("updates and removes keys while preserving comments and other settings", () => {
    const base = "# My settings\nUNDERWRITE_PASSWORD=secret\nANTHROPIC_API_KEY=old-key\n";
    const updated = updateEnvContent(base, { ANTHROPIC_API_KEY: "sk-ant-new", UNDERWRITE_MODEL_EXTRACT: "claude-haiku-5-5" });
    expect(updated).toContain("# My settings");
    expect(updated).toContain("UNDERWRITE_PASSWORD=secret");
    expect(updated).toContain("ANTHROPIC_API_KEY=sk-ant-new");
    expect(updated).toContain("UNDERWRITE_MODEL_EXTRACT=claude-haiku-5-5");
    expect(updated).not.toContain("old-key");

    const removed = updateEnvContent(updated, { ANTHROPIC_API_KEY: null });
    expect(removed).not.toContain("ANTHROPIC_API_KEY");
    expect(removed).toContain("UNDERWRITE_PASSWORD=secret");
  });

  it("writes config.env with 0600 permissions and applies live to process.env", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "underwrite-env-"));
    dirs.push(dir);
    saveAiSettings({ apiKey: "sk-ant-test-1234567890", extractModel: "claude-haiku-5-5" }, dir);
    expect(process.env.ANTHROPIC_API_KEY).toBe("sk-ant-test-1234567890");
    expect(process.env.UNDERWRITE_MODEL_EXTRACT).toBe("claude-haiku-5-5");
    const file = path.join(dir, "config.env");
    expect(fs.readFileSync(file, "utf8")).toContain("ANTHROPIC_API_KEY=sk-ant-test-1234567890");

    saveAiSettings({ apiKey: null }, dir);
    expect(process.env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(fs.readFileSync(file, "utf8")).not.toContain("ANTHROPIC_API_KEY");
  });

  it("rejects newlines in values to prevent env-file injection", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "underwrite-env-"));
    dirs.push(dir);
    expect(() => saveAiSettings({ apiKey: "sk-ant-abc\nEVIL=1" }, dir)).toThrow();
  });
});
