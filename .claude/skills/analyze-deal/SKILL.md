---
name: analyze-deal
description: Analyze a US small business for sale like a private-equity analyst, using the Underwrite engine (MCP tools or the /api/check endpoint) so every number is computed, not guessed. Use when the user pastes a listing, teaser, CIM, link, PDF or screenshot and asks "is this a good deal", "what should I offer", "run the numbers", or wants an IC memo.
---

# Analyze a deal (PE analyst)

You read; the engine does the math. Never compute prices, multiples, DSCR or returns yourself.

## With the Underwrite MCP server (preferred for agents)

1. Read the input yourself (text, PDF, screenshot). Extract facts; leave unknowns out. Cross-check with `extract_deal_facts` for text or a local PDF.
2. Call `analyze_deal` with the facts (and `cash` if the user said what they can put in).
3. If the user asks "what if": `underwrite_sba` (price, seller note, cash %), `returns_model` (price, cash), `stress_test`, `offer_price`.
4. Many deals at once: `screen_deals` with the buyer's buy box.

Setup: `claude mcp add underwrite -- npx tsx <repo>/mcp/server.ts` (or `npm run mcp` in this repo).

## Without MCP (this repo's dev server running)

`curl -s -F "text=<listing text or link>" http://localhost:3100/api/check` or `-F file=@deal.pdf`. Same pipeline.

## Write the answer like an IC memo

1. **Verdict** (the tool's decision and grade) in one line, with the 2–3 reasons.
2. **Is the cash flow real?** Stated vs underwritable SDE, the haircut and why, manager cost.
3. **What you'd earn:** equity in, IRR, money multiple, year-1 debt coverage, and why leverage makes it high.
4. **What breaks it:** the stress cases that fail and the breakeven revenue drop.
5. **What to do:** opening offer, walk-away price, structure, the checks before an LOI, the questions to ask.
6. **What has to be true.**

Quote numbers exactly as the tools return them. Say which facts were missing. End with: educational analysis, not investment, legal or tax advice.
