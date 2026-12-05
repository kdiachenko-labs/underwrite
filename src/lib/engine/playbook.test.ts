import { describe, expect, it } from "vitest";
import { DEMO_PROFILES, SAMPLE_LISTINGS } from "../data/samples";
import { analyzeDeal } from "./analyze";
import { buildPlaybook } from "./playbook";

const jess = DEMO_PROFILES[0].buyBox;
const mark = DEMO_PROFILES[1].buyBox;
const byId = (id: string) => SAMPLE_LISTINGS.find((s) => s.id === id)!.facts;

describe("buildPlaybook", () => {
  it("asks industry-specific questions", () => {
    const pb = buildPlaybook(analyzeDeal(byId("s09"), jess), jess); // laundromat
    expect(pb.brokerQuestions.some((q) => /washers|dryers/i.test(q))).toBe(true);
    expect(pb.brokerQuestions.length).toBeLessThanOrEqual(10);
  });

  it("explains the deal in plain English with the real numbers", () => {
    const a = analyzeDeal(byId("s10"), jess);
    const pb = buildPlaybook(a, jess);
    expect(pb.plainEnglish).toContain("$205,000");
    expect(pb.plainEnglish).toMatch(/DSCR/);
  });

  it("tells a buyer to walk away from a pass", () => {
    const a = analyzeDeal(byId("s16"), jess); // declining restaurant, excluded industry
    expect(a.verdict).toBe("pass");
    expect(buildPlaybook(a, jess).nextSteps[0]).toMatch(/walk away|pass/i);
  });

  it("suggests lender pre-qualification on a pursue", () => {
    const a = analyzeDeal(byId("s01"), mark);
    expect(a.verdict).toBe("pursue");
    expect(buildPlaybook(a, mark).nextSteps.join(" ")).toMatch(/lender/i);
  });
});

describe("persona ranking", () => {
  it("never tells a first-timer to pursue a deal with a high-severity flag and fit misses", () => {
    for (const s of SAMPLE_LISTINGS) {
      const a = analyzeDeal(s.facts, jess);
      if (a.verdict === "pursue") {
        expect(a.fit.checks.some((c) => c.status === "fail")).toBe(false);
        expect(a.flags.some((f) => f.severity === "critical")).toBe(false);
        expect(a.financing.dscr!).toBeGreaterThanOrEqual(1.25);
      }
    }
  });

  it("gives each persona a different shortlist", () => {
    const pursue = (bb: typeof jess) => SAMPLE_LISTINGS.filter((s) => analyzeDeal(s.facts, bb).verdict === "pursue").map((s) => s.id);
    const j = pursue(jess);
    const m = pursue(mark);
    expect(j.length).toBeGreaterThan(2);
    expect(m.length).toBeGreaterThan(2);
    expect(j.filter((x) => m.includes(x))).toHaveLength(0);
  });
});
