// Retirement & succession readiness scoring for both broker listings and
// off-market public-registry businesses. Pure TS — safe on server & client.
//
// IMPORTANT: Never fabricates a person's personal birthdate. Instead, scores
// verifiable public business signals (years in operation, direct retirement
// wording in a listing, independent single-location structure, named officer
// on public record) and generates legal 1-click verification links.

export type SuccessionTier = "high" | "medium" | "low";

export interface SuccessionAssessment {
  /** 0–100 composite score from verifiable public signals. */
  score: number;
  tier: SuccessionTier;
  label: string;
  /** Plain-English implied career stage (clearly framed as an estimate from company age). */
  impliedOwnerStage: string | null;
  /** True when the text explicitly mentions retirement / retiring / succession. */
  explicitRetirement: boolean;
  /** Bullet reasons backing the score. */
  signals: string[];
}

const RETIREMENT_RE = /\b(retir(?:e|ing|ement|ed)|ready to retire|owner(?:s)? (?:are |is )?(?:looking to )?retir|succession|semi-retir|winding down|health reasons|moving on after \d+ years|slowing down)\b/i;
const FAMILY_LEGACY_RE = /\b(family[- ]owned|second[- ]generation|2nd generation|third[- ]generation|founder[- ]led|founded in 19[5-9]\d|established (?:in )?19[5-9]\d|over (?:2[0-9]|3[0-9]|4[0-9]|5[0-9]) years)\b/i;

export interface SuccessionInput {
  /** Year the business started / incorporated (from state registry or listing). */
  yearEstablished?: number | null;
  /** Number of locations (1 = classic independent owner-operator). */
  outlets?: number | null;
  /** Public officer / chairman / owner name from state registry (optional). */
  officerName?: string | null;
  /** Free text (listing title, description, reasonForSelling). */
  text?: string | null;
  /** Current year (injectable for deterministic tests). */
  currentYear?: number;
}

export function assessSuccession(input: SuccessionInput): SuccessionAssessment {
  const now = input.currentYear ?? new Date().getFullYear();
  const years =
    input.yearEstablished != null && input.yearEstablished >= 1900 && input.yearEstablished <= now
      ? now - input.yearEstablished
      : null;
  const blob = input.text ?? "";
  const explicitRetirement = RETIREMENT_RE.test(blob);
  const familyLegacy = FAMILY_LEGACY_RE.test(blob);

  let score = 15;
  const signals: string[] = [];

  if (explicitRetirement) {
    score += 45;
    signals.push("Listing explicitly mentions retirement or succession");
  }

  let impliedOwnerStage: string | null = null;
  if (years != null) {
    if (years >= 30) {
      score += 45;
      impliedOwnerStage = `Operating ${years} yrs (since ${input.yearEstablished}) — original founder likely 60–75+`;
      signals.push(`Operating ${years} years (since ${input.yearEstablished}): prime retirement window`);
    } else if (years >= 25) {
      score += 38;
      impliedOwnerStage = `Operating ${years} yrs (since ${input.yearEstablished}) — original founder likely 55–70`;
      signals.push(`Operating ${years} years (since ${input.yearEstablished}): strong succession window`);
    } else if (years >= 20) {
      score += 30;
      impliedOwnerStage = `Operating ${years} yrs (since ${input.yearEstablished}) — original founder likely 50–65`;
      signals.push(`Operating ${years} years (since ${input.yearEstablished}): approaching typical retirement window`);
    } else if (years >= 15) {
      score += 20;
      impliedOwnerStage = `Operating ${years} yrs (since ${input.yearEstablished}) — established owner`;
      signals.push(`Operating ${years} years (since ${input.yearEstablished})`);
    } else if (years >= 10) {
      score += 10;
      signals.push(`Operating ${years} years (since ${input.yearEstablished})`);
    }
  }

  if (familyLegacy && !explicitRetirement) {
    score += 12;
    signals.push("Long-standing family-owned / founder-led language");
  }

  if (input.outlets === 1) {
    score += 8;
    signals.push("Single-location independent company (not a chain)");
  } else if (input.outlets != null && input.outlets >= 2 && input.outlets <= 3) {
    score += 4;
    signals.push(`${input.outlets} locations (regional independent)`);
  }

  if (input.officerName && input.officerName.trim().length >= 4) {
    score += 7;
    signals.push(`Public officer on file: ${input.officerName.trim()}`);
  }

  score = Math.max(0, Math.min(100, score));
  const tier: SuccessionTier = explicitRetirement || score >= 65 ? "high" : score >= 40 ? "medium" : "low";
  const label = explicitRetirement
    ? "Retiring owner"
    : tier === "high"
      ? "High retirement likelihood"
      : tier === "medium"
        ? "Possible succession"
        : "Early / verify owner";

  return { score, tier, label, impliedOwnerStage, explicitRetirement, signals };
}

/** Legal 1-click research URLs to verify the actual owner, tenure & background. */
export function ownerVerificationLinks(business: string, city?: string | null, state?: string | null, officerName?: string | null) {
  const cleanBiz = business.replace(/\b(LLC|INC\.?|CORP\.?|LTD\.?|CO\.?|LLP|LP|PC|PLLC)\b/gi, "").replace(/\s+/g, " ").trim();
  const loc = [city, state].filter(Boolean).join(" ");
  const ownerQuery = officerName
    ? `"${officerName}" "${cleanBiz}" ${loc}`.trim()
    : `"${cleanBiz}" ${loc} (owner OR president OR founder)`.trim();
  const linkedInQuery = officerName
    ? `site:linkedin.com/in "${officerName}" "${cleanBiz}"`
    : `site:linkedin.com/in "${cleanBiz}" ${loc} (owner OR president OR founder)`.trim();
  const websiteQuery = `"${cleanBiz}" ${loc} "about" OR "since"`.trim();

  return {
    googleOwner: `https://www.google.com/search?q=${encodeURIComponent(ownerQuery)}`,
    linkedIn: `https://www.google.com/search?q=${encodeURIComponent(linkedInQuery)}`,
    websiteHistory: `https://www.google.com/search?q=${encodeURIComponent(websiteQuery)}`,
  };
}
