import { describe, expect, it } from "vitest";
import { checkPolish, draftAsText, numberTokens, placeholders } from "./drafts";

const original = {
  subject: "SBA 7(a) pre-check: HVAC acquisition, $2.35M",
  body: `Hi,\n\nAsking price: $2,350,000. SDE: $720,000. Debt coverage 1.55x.\n\nIf you'd rather not hear from me again, just reply "no thanks".\n\nThanks,\nMark\n[Phone] · [Your mailing address]`,
};

describe("checkPolish", () => {
  it("accepts a rewrite that keeps every number, placeholder and the opt-out", () => {
    const ok = { subject: original.subject, body: `Hello,\n\nThe asking price is $2,350,000 with SDE of $720,000; debt coverage is 1.55x.\n\nReply "no thanks" and I won't write again.\n\nBest,\nMark\n[Phone] · [Your mailing address]` };
    expect(checkPolish(original, ok)).toEqual([]);
  });
  it("rejects changed or invented numbers", () => {
    const changed = { ...original, body: original.body.replace("$720,000", "$750,000") };
    expect(checkPolish(original, changed).join(" ")).toMatch(/Dropped or changed numbers.*Added numbers/);
    const invented = { ...original, body: `${original.body}\nI can close in 30 days.` };
    expect(checkPolish(original, invented).join(" ")).toMatch(/Added numbers.*: 30/);
  });
  it("rejects dropped placeholders and opt-out lines", () => {
    const p = checkPolish(original, { ...original, body: original.body.replace(/If you'd rather.*\n/, "").replace(" · [Your mailing address]", "") });
    expect(p.join(" ")).toMatch(/Removed placeholders: \[Your mailing address\]/);
    expect(p.join(" ")).toMatch(/opt-out/);
  });
  it("normalises number formats", () => {
    expect(numberTokens("$1,200,000 and 1.55x and 10%")).toEqual(["$1200000", "1.55x", "10%"]);
    expect(placeholders("[Phone] [Phone] [Email]")).toEqual(["[Phone]", "[Email]"]);
  });
});

describe("draftAsText", () => {
  it("exports emails with headers and letters as plain text", () => {
    expect(draftAsText({ kind: "email", to: "Broker", subject: "Hi", body: "Body" })).toBe("To: Broker\nSubject: Hi\n\nBody\n");
    expect(draftAsText({ kind: "letter", to: "Owner", subject: "x", body: "Dear Owner" })).toBe("Dear Owner\n");
  });
});
