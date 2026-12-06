// "Make it happen": the deal path from first contact to closing, with drafted
// messages. Drafts only. Scout never sends anything; the buyer reviews and
// sends from their own email or mail.

import { SBA_RULES } from "../config/sba";
import { benchmarkFor } from "../config/benchmarks";
import { REGIONS } from "../config/regions";
import { computeFinancing, defaultWorkingCapital } from "../engine/financing";
import { buildPlaybook } from "../engine/playbook";
import { fmtMoney, fmtX } from "../format";
import { runDealCheck } from "../pe";
import type { Analysis, BuyBox, DealStatus } from "../types";

export interface Draft {
  id: string;
  kind: "email" | "letter";
  to: string;
  subject: string;
  body: string;
  /** Compliance or etiquette note shown next to the draft. */
  note?: string;
  /** When to send, relative to the stage start. */
  when?: string;
}

/** How outreach drafts sound. Set per saved search; switchable on the deal path. */
export type Tone = "warm" | "direct" | "formal";

export const TONES: { key: Tone; label: string; hint: string }[] = [
  { key: "warm", label: "Warm", hint: "Friendly and personal. Good for owners and most brokers." },
  { key: "direct", label: "Direct", hint: "Short and to the point. For busy brokers who get dozens of inquiries." },
  { key: "formal", label: "Formal", hint: "Professional letter style. For M&A advisors, attorneys and lenders." },
];

export function asTone(v: unknown): Tone {
  return v === "direct" || v === "formal" ? v : "warm";
}

const VOICE: Record<Tone, { hi: string; dear: (who: string) => string; thanks: string; signoff: string; call: string; intro: (what: string) => string }> = {
  warm: {
    hi: "Hi,", dear: () => "Dear Owner,", thanks: "Thanks so much,", signoff: "Best regards,",
    call: "Do you have 20 minutes this week for a quick call?",
    intro: (what) => `I came across ${what} and would love to learn more.`,
  },
  direct: {
    hi: "Hi,", dear: () => "Hello,", thanks: "Thanks,", signoff: "Thanks,",
    call: "Can we talk for 15 minutes this week?",
    intro: (what) => `I'm interested in ${what}.`,
  },
  formal: {
    hi: "Dear [Name],", dear: (who) => `Dear ${who},`, thanks: "Kind regards,", signoff: "Kind regards,",
    call: "Would you be available for a brief call this week?",
    intro: (what) => `I am writing regarding ${what}, which I would like to evaluate.`,
  },
};

export interface PathStage {
  key: string;
  title: string;
  goal: string;
  tasks: string[];
  drafts: Draft[];
  state: "done" | "current" | "next";
  /** Pipeline status this stage corresponds to. */
  status: DealStatus;
  link?: { href: string; label: string };
}

export interface PathInput {
  analysis: Analysis;
  buyBox: BuyBox;
  buyerName: string;
  market: "on" | "off";
  contact?: string | null;
  sourceLabel?: string | null;
  sourceRef?: string | null;
  status?: DealStatus;
  dealId?: number | null;
  tone?: Tone;
}

const ORDER: DealStatus[] = ["new", "reviewing", "contacted", "loi", "diligence", "closing", "closed"];

function industries(bb: BuyBox, fallback: string) {
  if (!bb.industries.length) return fallback.toLowerCase();
  const names = bb.industries.slice(0, 4).map((k) => benchmarkFor(k).label.split(" (")[0].split(" / ")[0].toLowerCase().replace(/\bhvac\b/, "HVAC").replace(/\bb2b\b/, "B2B"));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0];
}

/** Where the buyer is looking, the way a person says it: "the Southeast", "Texas and Oklahoma", not nine state codes. */
export function whereLooking(states: string[]): string {
  if (!states.length) return "the US";
  const left = new Set(states);
  const parts: string[] = [];
  for (const r of REGIONS) {
    if (r.states.every((s) => left.has(s))) {
      parts.push(r.label === "Texas & South Central" ? "Texas and the South Central states" : `the ${r.label}`);
      r.states.forEach((s) => left.delete(s));
    }
  }
  parts.push(...left);
  if (parts.length > 4) return "several states";
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}` : parts[0];
}

export function buildDealPath(input: PathInput): PathStage[] {
  let p = input;
  const { analysis: a, buyBox: bb } = p;
  const f = a.facts;
  const fin = a.financing;
  const pb = buildPlaybook(a, bb);
  // Internal references and inbox-type sources mean nothing to a broker.
  p = { ...p, sourceRef: p.sourceRef && !/^IMPORT-/i.test(p.sourceRef) ? p.sourceRef : null, sourceLabel: p.sourceLabel && !/inbox|import|alert|referral/i.test(p.sourceLabel) ? p.sourceLabel : null };
  const tone = p.tone ?? "warm";
  const v = VOICE[tone];
  const name = p.buyerName.replace(/ [—-] .*$/, "");
  const where = f.city && f.state ? `${f.city}, ${f.state}` : f.state ?? "location not disclosed";
  const usable = Math.max(0, bb.liquidCash - bb.personalReserve);
  // Only what the buyer has confirmed in their buy box; placeholders for the rest (drafts are approved before use).
  const sba = bb.sbaEligible !== false;
  const credibility = [
    `${fmtMoney(usable, { compact: true })} available for the down payment and closing costs${bb.fundsSource === "investors" ? " from committed investors" : bb.fundsSource === "mixed" ? " (personal funds plus investors)" : ""}${bb.proofOfFunds ? " (proof of funds available)" : ""}`,
    sba ? (bb.lenderName ? `Planning SBA 7(a) financing; already working with ${bb.lenderName}` : "Planning SBA 7(a) financing") : "Financing with a conventional loan and/or seller financing (not SBA)",
    bb.acquisitionsDone ? `${bb.buyingAsTeam ? "We've" : "I've"} completed ${bb.acquisitionsDone} acquisition${bb.acquisitionsDone === 1 ? "" : "s"} before` : bb.background?.trim() || "[One line about your background]",
  ];
  const we = !!bb.buyingAsTeam;
  const offerLow = a.valuation.fairPriceLow;
  const offerHigh = a.valuation.fairPriceHigh;
  const price = a.structure.purchasePrice;
  // The same opening offer Check a deal shows for this buyer, so the two screens agree.
  const opening = a.facts.askingPrice ? runDealCheck(a.facts, { buyBox: bb }).suggestions.openingOffer : null;

  const stages: Omit<PathStage, "state">[] = [];

  if (p.market === "off") {
    stages.push({
      key: "approach", status: "new", title: "Approach the owner",
      goal: "Open a confidential conversation with an owner who isn't selling yet.",
      tasks: [
        "Check the business is still independent and the owner is still running it (website, reviews, registry).",
        "Mail the letter first. Letters get read; cold emails get ignored.",
        "Follow up by email after ~10 days, and once more at ~30 days. Then stop.",
        "Log every contact here so you never message an owner who said no.",
      ],
      drafts: [
        {
          id: "owner_letter", kind: "letter", to: `Owner, ${f.title.replace(/ — .*$/, "")}`, when: "Day 0",
          subject: `A question about the future of ${f.title.replace(/ — .*$/, "")}`,
          body: `${v.dear("[Owner's name]")}

My name is ${name}. I'm looking to buy one well-run ${benchmarkFor(f.industry).label.split(" (")[0].toLowerCase()} business in the ${where} area and run it for the long term.${f.yearEstablished ? ` You've built something that has served customers since ${f.yearEstablished}, and that is exactly what I'm looking for.` : ""}

I'm not a broker and I'm not looking to flip the company. I'd keep the name, the team and the way you treat customers. If you ever think about retirement or stepping back, a sale can be structured around you: a gradual handover, staying on as an adviser, or carrying part of the price as a note.

${tone === "direct" ? "If you'd consider it, now or in a few years, I'd value a confidential 20-minute call." : "If that's of any interest, now or in a few years, I'd value a confidential 20-minute conversation. No obligation, and nothing leaves the two of us."}

${tone === "formal" ? "Yours sincerely," : "Sincerely,"}
${name}
[Phone] · [Email]
[Your mailing address]`,
          note: "Owner letters are the safest first contact. If you follow up by email, include your mailing address and honour any \"no thanks\" (CAN-SPAM). Never use auto-dialled calls or texts (TCPA).",
        },
        {
          id: "owner_followup", kind: "email", to: "Owner", when: "Day 10",
          subject: `Following up on my letter: ${f.title.replace(/ — .*$/, "")}`,
          body: `${tone === "formal" ? v.dear("[Owner's name]") : "Hello,"}

I wrote to you last week about the future of your business. I know letters like mine can feel out of the blue, so I'll keep this short: if you'd ever consider a sale or succession plan, I'd welcome a no-pressure conversation, whenever suits you.

If you'd rather not hear from me again, just reply "no thanks" and I won't contact you again.

${v.signoff}
${name}
[Your mailing address]`,
          note: "One follow-up, one final note at ~30 days, then stop.",
        },
      ],
    });
    stages.push({
      key: "first_call", status: "reviewing", title: "First conversation",
      goal: "Learn the owner's goals and timeline. Don't talk price yet.",
      tasks: [
        "Ask about the owner's story, what they're proudest of and what worries them about stepping back.",
        "Understand their timeline and what they'd want for their team.",
        "Ask if they'd share 3 years of tax returns under an NDA so you can make a serious offer.",
        "Replace the estimates with real numbers as soon as you get them.",
      ],
      drafts: [
        {
          id: "owner_nda", kind: "email", to: "Owner", when: "After the first call",
          subject: `Thank you, and next steps for ${f.title.replace(/ — .*$/, "")}`,
          body: `${tone === "formal" ? v.dear("[Owner's name]") : "Hello,"}

Thank you for taking the time to talk${tone === "direct" ? "." : ". I enjoyed hearing how you built the business, and I understand how much your team and customers matter to you."}

As promised, I've attached a mutual NDA so everything you share stays confidential. Once it's signed, these would let me make a serious offer:
• Business tax returns for the last 3 years
• Profit and loss statements and balance sheets for the same years, plus year to date
• A list of the owner's personal or one-off expenses that run through the business (add-backs)
• Roughly how revenue splits across your largest customers (names not needed)
• Headcount by role, and how long key people have been with you

There's no rush. Whenever suits you is fine.

${v.signoff}
${name}
[Phone] · [Your mailing address]`,
          note: "Only send this after the owner agreed on the call to share information.",
        },
      ],
    });
  } else {
    stages.push({
      key: "contact", status: "new", title: "Contact the broker",
      goal: "Get the NDA signed and the CIM in hand, and make the broker see you as a serious buyer.",
      tasks: [
        "Send the intro below the same day. Brokers answer prepared, funded buyers first.",
        "Attach a one-page buyer profile and proof of funds (redact account numbers).",
        "Sign the NDA promptly; read the non-solicit clause.",
      ],
      drafts: [
        {
          id: "broker_intro", kind: "email", to: p.contact ?? "Listing broker",
          subject: `${f.title}${p.sourceRef ? ` (ref ${p.sourceRef})` : ""}: NDA and CIM request`,
          body: `${v.hi}

${v.intro(`your listing for ${f.title}${p.sourceLabel ? ` on ${p.sourceLabel}` : ""}`)} ${we ? "We're" : "I'm"} actively looking to buy ${bb.industries.length ? `${/^(hvac|[aeiou])/i.test(industries(bb, f.industryLabel)) ? "an" : "a"} ${industries(bb, f.industryLabel)} business` : "a business"} in ${whereLooking(bb.states)}, and this one fits what ${we ? "we're" : "I'm"} looking for.

A bit about ${we ? "us" : "me"}:
${credibility.map((c) => `• ${c}`).join("\n")}

Please send over the NDA. Once it's signed, ${we ? "we'd" : "I'd"} appreciate the CIM and the latest financial summary.

${v.call}

${v.thanks}
${name}
[Phone]`,
          note: "Personal one-to-one emails like this are fine. Don't bulk-email brokers from scraped lists.",
        },
        {
          id: "broker_followup", kind: "email", to: p.contact ?? "Listing broker", when: "Day 3, if no reply",
          subject: `Re: ${f.title}${p.sourceRef ? ` (ref ${p.sourceRef})` : ""}: NDA and CIM request`,
          body: `${v.hi}

Following up on ${we ? "our" : "my"} note about ${f.title}. ${we ? "We're" : "I'm"} ready to sign the NDA today${sba && bb.lenderName ? ` and ${bb.lenderName} is ready to look at the numbers` : ""}. ${tone === "direct" ? "Could you send it over?" : "Could you send it over when you have a moment?"}

${bb.proofOfFunds ? `${we ? "We've" : "I've"} attached ${we ? "our" : "my"} buyer profile and proof of funds again.` : `${we ? "We're" : "I'm"} happy to share a short buyer profile.`}

${v.thanks}
${name}
[Phone]`,
          note: "One polite follow-up. If there's still no answer, call the broker's office yourself.",
        },
      ],
    });
    stages.push({
      key: "review", status: "reviewing", title: "Review the CIM and talk to the seller",
      goal: "Decide whether the numbers are real and whether the business survives without the seller.",
      tasks: [
        "Edit the deal's numbers to match the tax returns, not the listing.",
        ...pb.missingInfo.slice(0, 4).map((m) => `Get: ${m}`),
        "Seller call: use the questions below.",
      ],
      drafts: [
        {
          id: "doc_request", kind: "email", to: p.contact ?? "Listing broker", when: "After the NDA is signed",
          subject: `${f.title}: document request`,
          body: `${v.hi}

Thanks for sending the NDA; the signed copy is attached. To review the business properly, could you share:

• Business tax returns for the last 3 years, and year-to-date P&L and balance sheet
• The add-back schedule behind the ${fmtMoney(f.sde, { compact: true })} SDE figure
• Revenue by customer for the last 2 years (anonymised is fine)
• Employee list by role, tenure and pay (no names needed yet)
• The lease (or a summary), and any licences or permits the business needs
• Equipment and vehicle list, with any loans against them
${pb.missingInfo.slice(0, 3).map((m) => `• ${m}`).join("\n")}

${v.thanks}
${name}`,
          note: "Ask for tax returns, not only the CIM. Lenders underwrite to the returns.",
        },
        {
          id: "seller_questions", kind: "email", to: p.contact ?? "Listing broker",
          subject: `${f.title}: questions before a seller call`,
          body: `${v.hi}

Thanks for the CIM. Before I speak with the owner, here are the questions I'd like to cover:

${pb.brokerQuestions.slice(0, 8).map((q, i) => `${i + 1}. ${q}`).join("\n")}

Happy to take these on the call if that's easier.

${v.signoff}
${name}`,
        },
      ],
    });
  }

  const est = p.market === "off";
  stages.push({
    key: "lender", status: "contacted", title: sba ? "Lender intro & pre-check" : "Lender intro (conventional financing)",
    goal: est ? "Talk to lenders once the owner has shared real financials, not before." : "Know the deal can be financed before you make an offer.",
    tasks: sba
      ? [
          est ? "Wait for tax returns: lenders won't pre-check estimates." : "Send the summary to two or three SBA preferred lenders active in this industry.",
          fin.dscr != null && fin.dscr < SBA_RULES.dscrFloor
            ? `At this price, debt coverage is ${fmtX(fin.dscr)}, under the SBA 1.25x minimum. Ask lenders what price or seller note would work.`
            : `Debt coverage at the ${est ? "estimated value" : "asking price"} is ${fmtX(fin.dscr)} (SBA minimum 1.25x on last year's cash flow).`,
          ...(price >= SBA_RULES.qoeRequiredFromPrice ? ["At $3M+ the lender must order a Quality of Earnings report; budget for it."] : []),
          "Ask any lender that offers to pay a referral fee to disclose it on SBA Form 159.",
        ]
      : [
          "Your buy box says not every owner meets the SBA citizenship rule, so plan on a conventional bank loan and/or a larger seller note.",
          "Expect 20–30% down and a shorter repayment term; the SBA numbers on this page are a best case, not your case.",
          "Ask lenders whether a different ownership structure would qualify for SBA.",
        ],
    drafts: est ? [] : [
      {
        id: "lender_precheck", kind: "email", to: sba ? "SBA lender" : "Business lender",
        subject: `${sba ? "SBA 7(a) pre-check" : "Acquisition financing"}: ${f.industryLabel.split(" (")[0]} acquisition, ${fmtMoney(price, { compact: true })}`,
        body: `${tone === "formal" ? "Dear [Name]," : "Hi,"}

${we ? "We're" : "I'm"} evaluating the acquisition below and would value a quick read on ${sba ? "SBA 7(a) financing" : "acquisition financing (we can't use SBA: not every owner meets the citizenship rule)"} before ${we ? "we submit" : "I submit"} an LOI.

• Business: ${f.title}, ${where}${f.yearEstablished ? `, established ${f.yearEstablished}` : ""}
• Asking price: ${fmtMoney(price)}
• Revenue: ${fmtMoney(f.revenue)} · SDE: ${fmtMoney(f.sde)} (from the listing; tax returns to follow)
• Buyer cash available: ${fmtMoney(usable, { compact: true })}${f.sellerFinancingOffered ? " · seller financing offered" : ""}
${sba ? `• ${we ? "Our" : "My"} math: debt coverage ${fmtX(fin.dscr)} after a ${fmtMoney(a.structure.ownerSalary, { compact: true })} owner salary, with ${fmtMoney(fin.sellerNote, { compact: true })} seller note${a.structure.sellerNoteStandby ? " on full standby" : ""} and SBA loan ~${fmtMoney(fin.sbaLoan, { compact: true })}` : "• What down payment and term would you need on a deal like this?"}

Does this look financeable, and what would you need from ${we ? "us" : "me"} to issue a pre-qualification letter?

${v.thanks}
${name}`,
      },
    ],
  });

  stages.push({
    key: "loi", status: "loi", title: "Make the offer (LOI)",
    goal: "A non-binding LOI that wins exclusivity and protects you in diligence.",
    tasks: [
      offerLow && offerHigh
        ? `Fair range for this business: ${fmtMoney(offerLow, { compact: true })}–${fmtMoney(offerHigh, { compact: true })} (industry multiples).${price > offerHigh ? ` The asking price is above it; open near ${fmtMoney(opening ?? Math.round((offerLow + offerHigh) / 2 / 10_000) * 10_000, { compact: true })} and explain why.` : ""}`
        : "Set your offer once you have real SDE from the tax returns.",
      "Include: SBA financing contingency, QoE and diligence contingency, 60–90 days exclusivity, seller transition and non-compete.",
      "Ask for a seller note, part of it on full standby (helps the SBA equity rule).",
    ],
    drafts: [],
    link: p.dealId ? { href: `/deals/${p.dealId}/loi`, label: "Open the LOI draft" } : undefined,
  });

  stages.push({
    key: "diligence", status: "diligence", title: "Due diligence",
    goal: "Confirm what you're buying before the money moves.",
    tasks: [
      price >= SBA_RULES.qoeRequiredFromPrice ? "Quality of Earnings report (required by SBA at $3M+)." : "Quality of Earnings or a CPA review of the add-backs (strongly recommended).",
      "Tie bank statements to reported revenue for 24 months.",
      "Lease assignment and landlord consent; licences and permits that must transfer.",
      "Talk to key employees and top customers (after the seller agrees).",
      "M&A attorney reviews the purchase agreement; agree the working-capital target.",
    ],
    drafts: [],
  });

  stages.push({
    key: "close", status: "closing", title: "Financing and closing",
    goal: "Fund the loan, sign, and start the transition.",
    tasks: [
      "SBA forms (lender will send): borrower information, personal financial statement, and Form 159 if any fees were paid to agents.",
      "Equity injection deposited and documented.",
      "Transition plan: first 100 days, customer and employee announcements.",
    ],
    drafts: [],
  });

  const idx = p.status === "passed" ? -1 : Math.max(0, ORDER.indexOf(p.status ?? "new"));
  const stageIdx = (s: DealStatus) => ORDER.indexOf(s);
  let currentSet = false;
  return stages.map((s) => {
    const si = stageIdx(s.status);
    let state: PathStage["state"] = "next";
    if (idx === ORDER.length - 1) state = "done";
    else if (si < idx) state = "done";
    else if (!currentSet && idx >= 0) {
      state = "current";
      currentSet = true;
    }
    return { ...s, state };
  });
}


// ---------- financeability and next best action ----------

export interface Financeability {
  status: "financeable" | "tight" | "not_at_asking" | "not_eligible" | "unknown";
  dscr: number | null;
  /** Highest price that still reaches the SBA 1.25x minimum with this structure. */
  maxPrice: number | null;
  label: string;
}

/**
 * Highest price (to $5k) that still reaches the SBA 1.25x minimum with this deal's
 * structure. Working capital follows the same default rule as the engine, so the
 * answer matches what the deal report shows when you enter that price.
 */
function maxPriceAtFloor(a: Analysis): number | null {
  const { sde, revenue } = a.facts;
  if (sde == null || sde <= 0) return null;
  const s = a.structure;
  const defaultWc = s.workingCapital === defaultWorkingCapital(revenue, s.purchasePrice);
  const ratio = s.purchasePrice > 0 ? s.workingCapital / s.purchasePrice : 0;
  // A price "works" when debt coverage meets the SBA floor AND the 7(a) loan stays under the program cap.
  const works = (price: number) => {
    const f = computeFinancing({ ...s, purchasePrice: price, workingCapital: defaultWc ? defaultWorkingCapital(revenue, price) : price * ratio }, sde, revenue);
    return (f.dscr ?? 0) >= SBA_RULES.dscrFloor && f.withinSbaCap;
  };
  if (!works(10_000)) return 0;
  let lo = 10_000;
  let hi = 25_000_000;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (works(mid)) lo = mid;
    else hi = mid;
  }
  let out = Math.floor(lo / 5_000) * 5_000;
  while (out > 10_000 && !works(out)) out -= 5_000;
  return out;
}

/** Can this be financed with SBA 7(a) at the asking price, and if not, at what price? */
export function financeability(a: Analysis, estimated = false): Financeability {
  const d = a.financing.dscr;
  const price = a.structure.purchasePrice;
  if (a.flags.some((f) => f.title === "Not SBA-eligible"))
    return { status: "not_eligible", dscr: d, maxPrice: null, label: "Not SBA-eligible for this buyer: plan conventional or seller financing" };
  const maxPrice = maxPriceAtFloor(a);
  if (d == null || maxPrice == null) return { status: "unknown", dscr: d, maxPrice, label: "Need SDE to check SBA financing" };
  const capped = maxPrice > 0 && !computeFinancing({ ...a.structure, purchasePrice: maxPrice + 100_000 }, a.facts.sde, a.facts.revenue).withinSbaCap;
  const ceiling = `${capped ? "the $5M SBA loan cap limits the price to" : "works up to"} ~${fmtMoney(maxPrice, { compact: true })}`;
  const at = estimated ? "the estimated value" : "asking";
  if (d < SBA_RULES.dscrFloor) {
    return { status: "not_at_asking", dscr: d, maxPrice, label: maxPrice > 0 ? `Not SBA-financeable at ${fmtMoney(price, { compact: true })}${estimated ? " (estimate)" : ""}; ${ceiling}` : "Cash flow can't support SBA debt" };
  }
  if (d < 1.4) return { status: "tight", dscr: d, maxPrice, label: `Financeable but tight at ${at} (${fmtX(d)}); ${ceiling}` };
  return { status: "financeable", dscr: d, maxPrice, label: `SBA-financeable at ${at} (${fmtX(d)}); ${ceiling}` };
}

export interface NextAction {
  stageKey: string;
  title: string;
  why: string;
  /** Draft to open, if the action is a message. */
  draftId?: string;
  href?: string;
}

/** The single most useful thing to do next on this deal, with the draft that does it. */
export function nextBestAction(stages: PathStage[], a: Analysis, market: "on" | "off"): NextAction | null {
  const cur = stages.find((s) => s.state === "current") ?? (stages.every((s) => s.state === "done") ? null : stages[0]);
  if (!cur) return null;
  const fin = financeability(a);
  const priceGap = fin.status === "not_at_asking" && fin.maxPrice
    ? ` At the asking price debt coverage is ${fmtX(fin.dscr)}, under the SBA 1.25x minimum; it works up to about ${fmtMoney(fin.maxPrice, { compact: true })}, so go in knowing the price has to move.`
    : "";
  switch (cur.key) {
    case "approach":
      return { stageKey: cur.key, draftId: "owner_letter", title: "Mail the owner letter", why: `Owners who aren't selling read letters; cold emails get deleted. These numbers are estimates, so the goal is a conversation, not an offer.${priceGap}` };
    case "first_call":
      return { stageKey: cur.key, draftId: "owner_nda", title: "Send the NDA and ask for financials", why: "Replace the estimates with tax returns before you spend more time." };
    case "contact":
      return { stageKey: cur.key, draftId: "broker_intro", title: market === "on" ? "Send the broker intro today" : "Make first contact", why: `Brokers answer funded, prepared buyers first, and good listings go under LOI within weeks. The intro asks for the NDA and CIM.${priceGap}` };
    case "review":
      return { stageKey: cur.key, draftId: "doc_request", title: "Request the documents", why: "The CIM is the seller's story. Tax returns, the add-back schedule and revenue by customer are what a lender will underwrite." };
    case "lender":
      if (market === "off") return { stageKey: cur.key, title: "Get real financials first", why: "Lenders won't look at estimates. Once the owner shares tax returns, update the numbers here and the lender email appears." };
      if (fin.status === "not_eligible") return { stageKey: cur.key, draftId: "lender_precheck", title: "Talk to a conventional lender", why: "SBA isn't available for this ownership, so check down payment and terms with a bank before you offer." };
      return fin.status === "not_at_asking"
        ? { stageKey: cur.key, draftId: "lender_precheck", title: "Ask lenders what price works", why: `Debt coverage at asking is ${fmtX(fin.dscr)}, under the SBA 1.25x minimum. It reaches 1.25x at about ${fmtMoney(fin.maxPrice, { compact: true })}. Get a lender's view before you offer.` }
        : { stageKey: cur.key, draftId: "lender_precheck", title: "Send the lender pre-check", why: `Debt coverage is ${fmtX(fin.dscr)}. A pre-qualification letter makes your LOI stronger.` };
    case "loi":
      return { stageKey: cur.key, href: cur.link?.href, title: "Draft the LOI", why: fin.maxPrice ? `Offer within the fair range; keep the price at or under ~${fmtMoney(fin.maxPrice, { compact: true })} so the SBA loan works.` : "Offer once you have real SDE from the tax returns." };
    case "diligence":
      return { stageKey: cur.key, title: "Start diligence: QoE and bank tie-out", why: "Confirm the earnings before the money moves. Book the Quality of Earnings or CPA review first; it takes the longest." };
    case "close":
      return { stageKey: cur.key, title: "Work the lender's closing checklist", why: "Equity injection documented, SBA forms signed, transition plan agreed." };
    default:
      return { stageKey: cur.key, title: cur.title, why: cur.goal };
  }
}

/** Short, factual deal context for the AI polish step (it may not change these numbers). */
export function draftContext(a: Analysis, market: "on" | "off"): string {
  const f = a.facts;
  return [
    `${f.title} (${f.industryLabel}), ${f.city && f.state ? `${f.city}, ${f.state}` : f.state ?? "location unknown"}`,
    market === "off" ? "Off-market: not for sale; numbers are estimates" : "Listed for sale",
    `Price ${fmtMoney(a.structure.purchasePrice)}, revenue ${fmtMoney(f.revenue)}, SDE ${fmtMoney(f.sde)}, DSCR ${fmtX(a.financing.dscr)}`,
  ].join("\n");
}
