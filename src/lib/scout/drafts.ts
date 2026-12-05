// Guard rails for AI-polished outreach. The model may change wording and tone,
// never facts: every number, money amount, date and [placeholder] in the
// template must survive, it may not add new numbers, and an opt-out line must
// stay. Pure; safe on server and client.

const NUM = /\$?\d[\d,]*(?:\.\d+)?(?:\s*(?:%|(?:x|k|mm|m|million|thousand)\b))?/gi;

function norm(t: string): string {
  return t.toLowerCase().replace(/\s+/g, "").replace(/,/g, "").replace(/\.0+(?=\D|$)/, "");
}

/** Numbers and money amounts in a text, normalised so "$1,200,000" and "$1200000" compare equal. */
export function numberTokens(text: string): string[] {
  return [...new Set((text.match(NUM) ?? []).map(norm).filter((t) => /\d/.test(t)))];
}

export function placeholders(text: string): string[] {
  return [...new Set(text.match(/\[[^\]\n]{1,40}\]/g) ?? [])];
}

const OPT_OUT = /no thanks|opt out|unsubscribe|won't contact you again|not contact you again/i;

/** Problems with a polished draft compared with its template. Empty = safe to show. */
export function checkPolish(original: { subject: string; body: string }, polished: { subject: string; body: string }): string[] {
  const problems: string[] = [];
  const before = `${original.subject}\n${original.body}`;
  const after = `${polished.subject}\n${polished.body}`;
  const a = new Set(numberTokens(after));
  const b = new Set(numberTokens(before));
  const lost = [...b].filter((t) => !a.has(t));
  const added = [...a].filter((t) => !b.has(t));
  if (lost.length) problems.push(`Dropped or changed numbers: ${lost.slice(0, 5).join(", ")}`);
  if (added.length) problems.push(`Added numbers that weren't in the template: ${added.slice(0, 5).join(", ")}`);
  const missing = placeholders(before).filter((p) => !after.includes(p));
  if (missing.length) problems.push(`Removed placeholders: ${missing.join(", ")}`);
  if (OPT_OUT.test(original.body) && !OPT_OUT.test(polished.body)) problems.push("Removed the opt-out line (required for follow-up emails under CAN-SPAM)");
  if (!polished.body.trim() || polished.body.length > original.body.length * 1.6 + 200) problems.push("Length changed too much");
  return problems;
}

/** Plain-text export of a draft. */
export function draftAsText(d: { kind: "email" | "letter"; to: string; subject: string; body: string }): string {
  return d.kind === "email" ? `To: ${d.to}\nSubject: ${d.subject}\n\n${d.body}\n` : `${d.body}\n`;
}
