// Plain-English explanations shown to first-time buyers.

export const GLOSSARY: Record<string, { term: string; text: string }> = {
  sde: {
    term: "SDE (cash flow)",
    text: "Seller's Discretionary Earnings: the profit one full-time owner takes home before paying themselves a salary, interest, taxes and one-off costs. Listings call it 'cash flow'. It's the number small businesses are priced on — and the one sellers most often inflate with 'add-backs'.",
  },
  multiple: {
    term: "SDE multiple",
    text: "Price ÷ SDE. A business with $300k SDE asking $900k is priced at 3.0x. Most Main Street businesses sell for 2–3.5x; recurring, owner-independent businesses earn the higher end.",
  },
  dscr: {
    term: "DSCR",
    text: "Debt Service Coverage Ratio: cash flow left after paying yourself, divided by your annual loan payments. 1.25x means you earn $1.25 for every $1 of debt payment. Since Oct 1, 2026 the SBA requires at least 1.25x for business acquisitions, measured on last year's actual cash flow (not projections); below 1.0x the business can't pay its loans.",
  },
  equity: {
    term: "Equity injection (down payment)",
    text: "The cash you put in. For buying a whole business with an SBA 7(a) loan you need at least 10% of the total project cost. A seller note can cover up to half of that 10% only if the seller agrees to get no payments for the full loan term ('full standby').",
  },
  sellerNote: {
    term: "Seller note",
    text: "Part of the price the seller lends you and you pay back over time. It lowers your cash needed and keeps the seller invested in your success. On 'full standby' you pay nothing on it while the SBA loan is outstanding.",
  },
  sba: {
    term: "SBA 7(a) loan",
    text: "A bank loan partly guaranteed by the U.S. Small Business Administration. It's how most people buy businesses under $5M: about 10% down, 10-year term, interest at prime + up to 3%. You personally guarantee it.",
  },
  workingCapital: {
    term: "Working capital",
    text: "Cash the business needs on day one to pay staff, suppliers and rent before customer payments come in. Lenders usually let you finance some of it in the loan.",
  },
  cashOnCash: {
    term: "Cash-on-cash return",
    text: "Cash left each year after your salary and loan payments, divided by the cash you put in. 40% means you get 40 cents back per dollar invested per year.",
  },
  addBacks: {
    term: "Add-backs",
    text: "Expenses the seller adds back to profit because a new owner wouldn't have them (owner's car, family on payroll, one-time repairs). Legitimate add-backs are normal; aggressive ones inflate SDE and the price.",
  },
  standby: {
    term: "Full standby",
    text: "The seller agrees to receive no principal or interest on their note while the SBA loan is outstanding. Only then can the note count toward your required 10% equity.",
  },
  loi: {
    term: "LOI",
    text: "Letter of Intent: a short, mostly non-binding offer stating price, structure and key terms. It gets you exclusivity to do due diligence.",
  },
  qoe: {
    term: "QoE",
    text: "Quality of Earnings: an accountant's review that checks whether the SDE the seller claims is real. Usually $10k–$30k for Main Street deals and worth every dollar.",
  },
};
