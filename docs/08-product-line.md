# 08 · The product line: three products, one engine (2026-11-30)

| # | Product | Promise | For | Where |
|---|---|---|---|---|
| 1 | **Underwrite Scout** | Forward or paste the deals you get; every week Scout says which few are worth your time. | Active buyers, searchers, buyer coaches | `/start`, `/scout/[id]` (docs/07) |
| 2 | **Deal Check** | Paste a link, text, PDF or screenshot of one deal; get a private-equity analyst's answer. | Anyone looking at one business for sale | `/check`, `POST /api/check` |
| 3 | **Underwrite MCP** | PE math for AI agents: the agent reads, we do the money math. | Searchers and analysts using Claude or other agents; AI deal tools | `npm run mcp` (`mcp/`) |

The registry in code is `src/lib/products.ts`: users, job, stage, code paths and how to verify each product. The lifecycle skills read it.

## 1. Why three, and why one engine

- **Different moments, same question.** Scout answers it every week for a stream of deals; Deal Check answers it once for one deal, with no account; the MCP answers it inside someone else's AI agent. The question ("is this deal good, and what do I offer?") and the math are the same.
- **Real evidence** (links):
  - General AI assistants can summarise a CIM, but a 2026 buyer guide warns they take the seller's profit number at face value and apply generic multiples: don't let them set the price ([BigIdeasDB](https://bigideasdb.com/how-to-use-ai-to-analyze-a-business-for-sale)). That's the gap Deal Check fills: a haircut on add-backs, a paid manager, real SBA math.
  - Lenders are moving the same way: LoanBud launched AI-assisted CIM review with a first-pass SBA spread to check financeability early ([briefglance](https://briefglance.com/articles/loanbud-launches-ai-platform-to-de-risk-small-business-acquisitions)). Its answers take 1–2 business days; Deal Check takes a minute.
  - Paid valuation products exist (ValuBot.AI: a free instant estimate, $745 for a professional report) ([BVResources](https://www.bvresources.com/articles/bvwire/valubotai-recently-did-over-13-billion-in-valuations-of-small-businesses)). They value the business; they don't say what *you* earn, what breaks it, or what to offer.
  - Private-markets MCP servers today are **data** servers (PitchBook, Preqin, DealRoom) ([Affinity](https://www.affinity.co/blog/essential-mcps-private-capital), [Preqin](https://preqin.com/our-products/preqin-mcp)). We found no MCP server doing Main Street SBA and returns math. An agent asked to "run an LBO" does the arithmetic in its head; we give it a calculator it can trust.
- **One engine** (`SHARED_CORE`): `src/lib/engine` (SBA underwriting, valuation, flags), `src/lib/pe` (new: earnings quality, returns, stress, scorecard, offers), `src/lib/scout` (matching). Fix a rule once; all three products change.

## 2. Deal Check (product 2)

**Flow (3 concepts: input, verdict, steps):**
1. Paste a link or text, or drop a PDF or screenshot. Optional: your cash.
2. One click. Four steps run, shown as a stepper:
   1. **Read the deal**: facts, what's missing, what we filled in (EBITDA-only → SDE; no price → industry median, labelled).
   2. **The numbers**: SBA 7(a) structure, payments, DSCR, price vs industry, red flags.
   3. **PE analyst review**: quality of earnings (haircut, manager cost), 7-line scorecard and grade, 5-year returns (IRR, MOIC), stress tests, memo (thesis, why it could work or fail).
   4. **What to do**: opening offer and walk-away price from 5 anchors, structure (seller note, transition, working-capital peg, non-compete), checks before an LOI, questions, what has to be true, value levers.
3. A verdict on top: *Good deal at the asking price · Good deal, but only at a lower price · Risky · Pass · Not enough information*, with a grade A–F.

**Deterministic vs AI:**

| Part | Who does it | Without an AI key |
|---|---|---|
| Reading text and links | AI (zod schema), fallback rules | Rules (`heuristic.ts`), labelled "read by rules" |
| Reading PDFs | Text layer via `unpdf`; scanned PDFs → AI document reading | Text PDFs work; scans ask for pasted text |
| Reading screenshots | AI vision | Asks for text or a PDF |
| All numbers: SBA, QoE, returns, stress, scorecard, offer prices | `src/lib/pe`, `src/lib/engine` | Same |
| Analyst memo (thesis, bull/bear, questions) | AI, given only the model's numbers | Written from the numbers |

**Rules:** we don't fetch listing marketplaces whose terms forbid automated reading (`NO_FETCH_HOSTS`: BizBuySell, BizQuest, LoopNet, BusinessesForSale, DealStream, BizBen, BusinessBroker.net). The page asks for a PDF ("Print → Save as PDF"), a screenshot or pasted text instead. Nothing pasted or uploaded is stored. The public endpoint is limited to 30 checks per IP per hour. Educational analysis, not advice.

**PE method** (all in `src/lib/pe/assumptions.ts`, listed on the page and in the MCP's `underwrite://methodology`):
- *Quality of earnings:* a manager replaces the owner (salary by size, $65k–$140k + 10% payroll costs) → EBITDA. Add-backs get a haircut (up to 25%) when the margin is >5 points above the industry, add-backs exceed one owner's pay, revenue is declining, or revenue isn't stated.
- *Returns:* 5-year hold; growth by stated trend (+5% / +2% / +1% / −4%); 25% tax after interest and 15-year goodwill amortisation; maintenance capex 1.5% of revenue; exit at no more than the entry multiple and the industry median, less 6% selling costs. IRR, MOIC and a value bridge that sums to the gain.
- *Stress:* revenue −10% / −20% (40% contribution margin), rates +2 points, manager +25%, top customer lost, combined; the breakeven revenue drop.
- *Scorecard:* price, quality of earnings, pays its loans, survives a bad year, returns, durability, runs without the seller: 1–5 each, weighted → A–F.
- *Offer:* opening = lowest of the industry median, careful DSCR (1.5x) and 25% IRR prices; walk-away = lowest of the lender DSCR (1.25x), 18% IRR and the top of the industry range; neither above the ask.

## 3. Underwrite MCP (product 3)

Stdio server, `@modelcontextprotocol/sdk` 1.32. **Deterministic only**: the agent is already an LLM; it reads the document and talks to the user, we do the math. No API key, no network, no storage. See `mcp/README.md`.

| Tool | Does |
|---|---|
| `analyze_deal` | The whole Deal Check in one call |
| `extract_deal_facts` | Rules-based facts from text or a local PDF (a cross-check for the agent's own reading) |
| `underwrite_sba` | SBA structure, payments, DSCR, valuation, flags; what-ifs on price, seller note, cash %; buy-box fit |
| `returns_model` | 5-year LBO: years, IRR, MOIC, bridge |
| `stress_test` | Downside cases and breakeven |
| `offer_price` | Anchors, opening offer, walk-away, structure, diligence |
| `screen_deals` | A batch into worth a look / close / not for you (Scout's engine) |
| `sba_affordability` | What a buyer's cash can buy |
| `industry_benchmarks` | Multiples and margins by industry |

Resources: `underwrite://methodology`, `underwrite://benchmarks`. Prompt: `ic_memo`.

## 4. The lifecycle (skills in `.claude/skills/`)

`product-lifecycle` runs an idea through: **ideate** (`docs/ideas/`) → **user-research** (`research/<slug>/`, real evidence vs labelled role-play) → **product-spec** (`docs/NN-*.md`, DECISIONS) → **build-feature** (core first, then web, API and MCP surfaces) → **verify-release** (tests, browser, MCP smoke, persona re-test, PROGRESS, local commit). Plus **analyze-deal**: how an agent should analyse a deal with the MCP tools. Products 2 and 3 went through it on 2026-11-30: `docs/ideas/deal-check.md`, `docs/ideas/underwrite-mcp.md`, `research/deal-check/study.md`.

## 5. Acceptance criteria (all checked 2026-11-30)

1. `/check`: example text → verdict, grade and four steps, without an account and without an AI key. ✔ (browser)
2. A text PDF is read and analysed; a scanned PDF or screenshot without an AI key gets a clear "paste the text" message. ✔ (curl)
3. A bizbuysell.com link is refused with the PDF/screenshot alternative. ✔ (curl)
4. EBITDA-only and unpriced deals are valued, with the fill-ins stated. ✔ (`pe.test.ts`)
5. The returns bridge sums to the equity gain; opening offer ≤ walk-away ≤ ask. ✔ (`pe.test.ts`)
6. The MCP server lists 9 tools, 2 resources and 1 prompt, runs `analyze_deal` and `screen_deals`, and reports bad input as a tool error. ✔ (`mcp/server.test.ts`, `npm run mcp:smoke`)

## 6. Next

1. **Real test, Deal Check:** 5 buyers each bring a deal they're looking at. Pass: 4 of 5 get a verdict in under 2 minutes unaided, and 3 of 5 say the offer range changed what they'd do.
2. **Real test, MCP:** 3 searchers who already use Claude add the server and analyse one real CIM. Pass: they trust the numbers enough to quote them to a broker or lender.
3. Live AI check of PDF/screenshot reading and the memo once the API account has credits (`npm run ai:check`). Then compare extraction models with `UNDERWRITE_MODEL_EXTRACT=… npm run eval:extract -- --ai` (Opus 5.5 vs Sonnet 5.5 vs Haiku 5.5) and keep the cheapest that holds accuracy.
4. Deal Check → Scout handoff: "Save this deal" into a free account.
5. Hosted MCP (Streamable HTTP) with API keys, if agents outside this machine need it; pricing per call.
6. Sector-specific QoE rules (e.g. route density for pest control, enrollment for childcare).
