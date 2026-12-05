# Deal Check: one deal in, a PE analyst's answer out (2026-11-30, product 2)

**Person and moment:** a buyer (often first-time) with one listing open: a BizBuySell page, a broker's teaser PDF, a screenshot from a newsletter. They want to know tonight whether to call the broker.

**Job / workaround / cost:** "Is this a good deal, and what should I offer?" Today: a spreadsheet template, a ChatGPT paste (which takes the seller's SDE at face value), or paying for a valuation ($745 at ValuBot.AI) or waiting 1–2 days for a lender's pre-qual. Cost: hours per deal, or worse, an LOI on numbers that don't carry the loan.

**Evidence:**
- General AI assistants summarise CIMs but accept the seller's profit and apply generic multiples ([BigIdeasDB buyer guide, Oct 2026](https://bigideasdb.com/how-to-use-ai-to-analyze-a-business-for-sale)).
- Lenders want early financeability checks: LoanBud's AI CIM review + SBA spread, answers in 1–2 business days ([briefglance](https://briefglance.com/articles/loanbud-launches-ai-platform-to-de-risk-small-business-acquisitions)).
- Instant valuations exist but stop at "what it's worth" ([BVResources on ValuBot.AI](https://www.bvresources.com/articles/bvwire/valubotai-recently-did-over-13-billion-in-valuations-of-small-businesses)). (Vendor claims, not verified.)

**Options:** 1. smallest: the existing `/analyze` page, unlocked without an account. 2. obvious: a public page with any input (link, text, PDF, screenshot) and the four PE steps. 3. bold: a browser extension that runs Deal Check on any listing page.

**Bet:** We believe a buyer with one deal will paste it into Deal Check instead of a spreadsheet or ChatGPT, because it gives a verdict, an offer range and the questions to ask in a minute. We'll know when 4 of 5 real buyers get a verdict unaided in under 2 minutes and 3 of 5 say the offer range changed what they'd do.

**Kill criteria:** fewer than 2 of 5 trust the numbers enough to use the offer range; or most real inputs are screenshots/scans that rules can't read and the AI cost per check is above what a free product can carry.

**Reuses:** `src/lib/engine` (SBA, flags, playbook), `heuristic.ts`, `ai.ts`. **New:** `src/lib/pe` (QoE, returns, stress, scorecard, offers), `/check`, `/api/check`, PDF/screenshot reading.

**Next:** run it over a week of real newsletter deals (done; the deals aren't included in this repo), then 5 real buyers.
