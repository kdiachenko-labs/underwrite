# Progress log

Newest first. Times are US Pacific.

## Not yet checked
- **The AI path against the live API.** It's type-checked and falls back to the rules engine on any error. With a funded key, run `npm run ai:check`.

## 2026-12-06 — Fixes from a first-time buyer walkthrough
Installed from GitHub into an empty folder and used it as a first-time buyer ($180k cash, home services in the Southeast).
- **One deal, one set of numbers.** Check a deal valued the business with an industry manager's salary ($72k); the pipeline and fit used the buyer's own ($90k). The same deal read "1.31x, bankable" on one screen and "not SBA-financeable" on another, with different walk-away and opening prices. Once a buy box exists, every number now uses the buyer's salary, and the deal path's opening offer is the one Check a deal shows.
- **Owner's hours are read from the text** ("about 30 hours a week" → part-time). Transition advice now differs for full-time, part-time, unknown and absentee owners instead of saying "works full-time" when the listing doesn't say.
- **Buying power** on Today is rounded like the setup screen ($1.67M vs $1.65M before). The standby seller-note figure explains the rule and that many sellers say no.
- **Broker drafts** name up to four industries and say regions ("the Southeast") instead of listing every state code.
- **npm audit: 0 vulnerabilities** (was 4: cross-spawn and minimatch updated; postcss pinned to 8.5.34 through an override, since Next 15 ships an older one).
- 5 new tests (125 in all); tsc, eslint and the production build pass.

## 2026-12-04 — Removed third-party content; privacy check
- Removed the 20 real deals copied from a paid newsletter (`research/virtual-users/smb-deal-hunter-*.csv`), the study built on them (`buybox-*`) and the Deal Check run over them (`research/deal-check/`). The write-ups that cite them now say the deals aren't included.
- Removed the old hosted-service business plan (docs 01–06: market research, strategy, go-to-market, legal-risk notes, Scout pricing, launch plan). References now point at docs 07–09.
- Privacy check over every tracked file: no personal names, emails, phone numbers, street addresses, local paths or keys. The only emails are fictional `.example` addresses; Texas public-record test rows are made up. The `user-research` skill now says never to commit real listings or personal details.

## 2026-12-04 — Ready to open-source
- **Docs for strangers:** README rewritten for one person self-hosting (what it does, how it behaves, quick start, Docker, settings, running on a server, MCP, development). New LICENSE (MIT), CONTRIBUTING.md (with the house rules), SECURITY.md (private reporting; what the guards cover), docs/README.md (design notes vs background research), `config.env.example` documenting every setting.
- **GitHub:** CI workflow (type check, lint, tests, build on Node 20), bug and idea issue forms, a PR checklist.
- **Packaging:** the Docker image stores data at `/data/underwrite.sqlite` (it still pointed at the old `.db` name); package.json gets licence, description, keywords and `engines: node >=20`; eslint ignores the local `.next-build` folder.
- **GETTING-STARTED.md** follows the single-user app (setup, Today, Check a deal, Find deals, Pipeline, Path & drafts, backup). All screenshots and the Deal Check GIF re-recorded: the old ones showed Log in, Pricing and Start free.
- **Leftovers from the multi-user app fixed:** match reasons said "Added by your team" and "New in your inbox"; source tips said "forward to your workspace inbox"; unused advisory-firm client profiles removed.
- **Pipeline cards:** the stage menu overflowed narrow columns; it now wraps under the date.
- **Audit:** no keys or `config.env` anywhere in the tree or git history.
- Checks: tsc clean, eslint clean, 122 tests pass, production build passes. Not checked: the Docker image (Docker isn't installed here) and the CI workflow on GitHub.

## 2026-12-04 — One buyer, one buy box, one pipeline
- Reworked from a hosted multi-tenant SaaS into a single-user app (review in `docs/09-single-user-review.md`): no accounts, workspaces, profiles, roles or pricing. Today page, Find deals, Check a deal, a 7-stage pipeline board with checklists, stall flags and an activity log, Settings & data with opt-in sample data and a JSON backup.

## 2026-12-03 — A model setting for each AI step, and prompt caching
- **One setting per AI step** (`src/lib/aiModels.ts`): `UNDERWRITE_MODEL_EXTRACT`, `_REVIEW`, `_MEMO`, `_POLISH`, each falling back to `UNDERWRITE_MODEL`, then Claude Opus 5.5. Nothing changes until you set one.
- Refusal fallbacks are sent only to models that have them; Claude Haiku 5.5 has none, and a fallback list there would be rejected.
- **Prompt caching:** the fixed instructions are marked cacheable. The industry list moved from each extraction request into those instructions so it's reused too. Reviews and memos now record the model that actually answered (a fallback model if the first declined).
- `npm run ai:check` lists the model per step and reads one example twice through the app's own code, to show whether the second call read from the cache. `eval:extract -- --ai` names the model it tested, so cheaper models can be compared.
- Checks: tests (4 new), tsc and eslint clean; ai:check gives the right message with no credits and with a bad key.
- Not checked: a real AI call, cache hits, and Sonnet/Haiku accuracy; all need credits on the account.

## 2026-11-30 — Three products: Deal Check (2) and the Underwrite MCP (3), plus lifecycle skills
- **Product line** (`docs/08-product-line.md`, registry `src/lib/products.ts`): 1 Underwrite Scout (built), 2 Deal Check, 3 Underwrite MCP, all on one engine.
- **New PE engine** (`src/lib/pe`, deterministic, unit-tested): quality of earnings (manager cost, add-back haircut), 5-year returns (IRR, MOIC, value bridge), stress tests and breakeven, a 7-line scorecard with grade A–F, and offer suggestions (opening, walk-away, 5 anchors, structure, diligence, levers, what has to be true). EBITDA-only and unpriced deals are filled in and labelled.
- **Deal Check** (`/check`, public, no account): paste a link or text, or drop a PDF or screenshot → four steps (read → numbers → PE analyst → what to do) and a verdict. Text PDFs are read without AI; scans and screenshots need the AI key; listing marketplaces are never fetched (PDF/screenshot/paste instead). AI writes the memo only, from the model's numbers. 30 checks per IP per hour; nothing stored.
- **Underwrite MCP** (`mcp/`, `npm run mcp`): stdio server, 9 deterministic tools (`analyze_deal`, `underwrite_sba`, `returns_model`, `stress_test`, `offer_price`, `screen_deals`, …), methodology and benchmarks resources, an `ic_memo` prompt. `npm run mcp:smoke` starts it like Claude Code would.
- **Lifecycle skills** (`.claude/skills/`): product-lifecycle, ideate, user-research, product-spec, build-feature, verify-release, analyze-deal. Products 2 and 3 went through them: idea briefs in `docs/ideas/`, a study in `research/deal-check/` (20 real newsletter deals: 6 good, 1 lower price, 10 risky, 3 pass; role-played reactions labelled as such).
- Also: the rules parser reads "Gross Revenue (2025): $…" and "revenue has been stable". Fixed an old bug in the shared money formatter: $10M showed as "$1M" and $20M as "$2M" (every product).
- Checks: all tests, tsc and eslint clean; Deal Check checked in the browser (desktop and phone) with text, a PDF, a blocked link and a screenshot without AI; MCP checked in-process and over real stdio.
- Not checked: AI reading of PDFs/screenshots and the AI memo (the API account has no credits; the fallbacks are what ran).

## 2026-11-30 — Deal list: header follows the buyer; empty lists say where to look
- Opening a buyer's deal list makes that buyer the active one, so the header's "Buying as" (and Home, Pipeline, "Change") match what's on screen. Accounts with one buyer no longer show the "Buying as" control at all.
- A list with fewer than 3 matches gets a **"Where to find deals that fit"** card (`src/lib/scout/whereToLook.ts`): it says whether it's the deals ("of 20 deals, 0 were laundromats in Arizona") or the criteria, then gives the exact listing-site alert to set (search words, state, price, cash flow) and forward to the Scout address, how to get on local brokers' lists (IBBA directory), Texas public records for Texas buyers, and which one thing to widen. Open when the list is empty, collapsed when it has 1–2 matches. We still don't scrape listing sites: the buyer sets the alert.
- 117 tests; tsc and eslint clean; checked in the browser (desktop and phone).

## 2026-11-30 — Simple workflow: three questions, one list, three piles
- Usage study (`research/virtual-users/usage-study.md`): real-world evidence (searchers have "a filter problem", hundreds of listings per deal, 1–2 years) and two role-played rounds. Round 1: day-1 users met 5–11 concepts before seeing their own list. Round 2 on the new flow: 3 concepts, ~1–3 minutes.
- Built: `/start` (bought before? what, where, cash), where sign-up now lands; the deal list leads with **Worth a look / Close / Not for you** and an **Add deals** box; buy-box searches follow the buy box; plain-English nav ("My deals", "What I want", "Check one listing") and form labels; region words and "relocatable" handled in matching; more industry words for real listings.
- Round 2 caught and fixed a quick-start bug: price ceilings used the seller-note stretch and ignored SBA eligibility.
- Spec: `docs/07-simple-workflow.md`. Decisions 43–44. The demo database is fully fictional again.
- Still open: "Buying as" header on other buyers' lists, empty-list source suggestions, add-on mode, coach bulk setup.

## 2026-11-30 — Virtual-user test: setting up a buy box, with real deals
- `research/virtual-users/buybox-interviews.md`: 10 personas (role-played by AI) walk the real `/buy-box` form, then react to their own results on 20 real SMB Deal Hunter deals (`buybox-run.test.ts` → `buybox-outputs.json`).
- Findings: none of the 5 first-time buyers knew the term "buy box"; Jess would quit at the "About you" block. 9 of 10 real buy boxes match 0 of 20 national newsletter deals, so near misses must come first. Rules-only extraction misfiles real deals (body shop → retail, car hauler → other), and "Midwest" gives no state. 4 of 10 couldn't tell demo from real.
- Recommended next: keep the demo fully fictional; a three-question start (what, where, cash); plain-English labels; fix industry classification on real text; metro radius and "relocatable"; near misses first.

## 2026-11-30 — Deal Scout: real deals from SMB Deal Hunter
- Read the four latest public deal issues of the SMB Deal Hunter newsletter (smbdealhunter.xyz; robots.txt allows public posts) and imported their 20 deals as a CSV, facts and links only, no commentary. None matches Jess's or Mark's buy box. Closest: a California childcare center for Jess (location only) and a New Jersey HVAC company for Mark (location only).
- Importer: newsletters that quote only EBITDA now use it as cash flow (conservative, labelled), and deals with no asking price get a Scout estimate at the industry median multiple, flagged as an estimate and off-market. `/api/scout/imports` accepts the `smb_deal_hunter` and `marketplace_alerts` sources.
- BizBuySell is not imported automatically: its terms forbid it. The route is its saved-search alert emails, pasted or forwarded into Scout.

## 2026-11-30 — Deal Scout: real businesses from Texas public records
- New source **Texas public records (sales-tax permits)**: on any saved search, **Find real Texas businesses** asks the Texas Comptroller's open dataset (data.texas.gov, no key) for the search's industries, optional cities and minimum years. It imports up to 25 real, long-running Texas corporations and LLCs, badged "Real business · public record" with a link to the state record.
- Size isn't in the record, so each one is shown at the buyer's target size, and the page says so. Older companies rank slightly higher among off-market targets.
- New checkbox on the search page: include or hide the **fictional sample listings** for the workspace.
- Checks: 105 tests, tsc, eslint. Browser-checked on Mark's "Off-market trades, Texas" search against the live API (25 real HVAC, electrical and pest-control companies), at desktop and 375px.
- Optional: set `TX_OPEN_DATA_APP_TOKEN` (free Socrata app token) for higher rate limits. The portal takes ~5–10 s per query and sometimes drops a connection; Scout retries once.

## 2026-11-28 — Deal Scout, round 2: sourcing research, sample inbox, approvals

- The Deal Scout side session started after Scout was already built on main (decision 22), so this round filled the gaps against the original brief instead of rebuilding.
- **Research** (`docs/05-deal-scout.md`, rewritten): every source with its legal position, reliability and cost (on-market: forwarded emails, alerts, viewed pages, licensed feeds; off-market: licence boards, registries, tenure signals, Google Places API, data vendors, associations, referrals, direct outreach under CAN-SPAM/TCPA). Competitor survey with sources: OffDeal, Rejigg, BizScout, Kumo, Searcher OS, Grata/SourceScrub, DealStratum, Portwatch, SMB Deal Hunter, Axial.
- **Decision** (29–34): Scout stays an add-on, sold as the Scout plan at $79/mo, plus Off-market (+$99), Team ($199) and Advisor ($99 + $15/client) plans. Inbox-first sourcing; approval before copy/export; AI may polish wording, never numbers; business-level off-market signals only.
- **Built:**
  - Email parser: headers, kind, one chunk per business, broker per block; owner-list parser with headcount estimates.
  - Fictional sample inbox (6 emails + owner list) runnable from `/scout`; pasted emails use the same path.
  - Financeability (and the highest SBA-workable price) on every result.
  - Buy box and Scout settings (sources, cadence, outreach tone) on each search.
  - Deal path: next best action, tone switch, broker follow-up, document request and owner NDA drafts; approve → copy / .txt export; approvals saved per deal.
  - Optional AI polish of drafts, rejected by code if numbers, placeholders or the opt-out change.
- **Checks:** 79 tests pass (new: inbox parsing, owner lists, tone, financeability, next best action, polish guard, sample-inbox import, draft approvals); `tsc` and eslint clean. Checked in the browser at desktop and 375px mobile widths (no horizontal overflow): sample inbox run, shortlist, listing path, approval, tone switch, pipeline path with saved approval, off-market owner letter.
- Found and fixed: the dev preview inherited this machine's shell Anthropic key, so "Polish with AI" would have billed that key. The preview now strips it, and the app uses only `config.env` (decision 34).
- Not verified: AI extraction and AI polish against the live API (the project key has no credits).

## 2026-11-25 (late) — pitch deck, fact check, rules update
- ✅ **Pitch deck** (19 slides, private Claude artifact): problem → product screenshots → market → evidence → model → GTM → plan → team → ask. Placeholders to fill: founder, contact, demo link, funding ask.
- ✅ **Fact check** (`docs/04-data-legal-risks.md`): refreshed SBA acquisition-loan counts (~7,200 in FY2026), confirmed BizScout's round, flagged unverified claims.
- ✅ **Engine updated to SOP 50 10 8.1** (Oct 1, 2026): SBA minimum DSCR for acquisitions is now 1.25x on historical cash flow (was 1.15x); new Quality of Earnings flag at $3M+; $10M combined 7(a)+504 noted. Decision 21.
- ✅ **Extraction eval** (`npm run eval:extract`): found and fixed 5 bugs in the rules-only extractor (synthetic accuracy 75% → 100%). Real-listing accuracy still unmeasured; it needs real listings and API credits.
- 🔄 **Deal Scout** (AI that sources deals and drives them to close) is being designed and prototyped in a separate session on its own branch.
- 28 tests pass; tsc and eslint clean.

## 2026-11-25 (day 1, evening) — validation & go-to-market
- ✅ Found and installed Microsoft **TinyTroupe** (virtual-user simulation); its offline unit tests run; built `research/virtual-users/tinytroupe_study.py` (10 personas see their own Underwrite report + 40-person pricing survey). Full run needs an OpenAI key or Ollama.
- ✅ Ran 10 virtual users through the real engine; interviews role-played on the same protocol (`research/virtual-users/interviews.md`).
- ✅ Fixed 6 engine defects they exposed (parser bugs, concentration, SBA citizenship rule, size-adjusted multiples, key-person risk, blocking flags). 23 tests pass.
- ✅ `docs/03-validation-and-go-to-market.md`: hypothesis verdicts (go; consumer WTP weak → free core + partners + per-deal memos), 9 distribution channels, 90-day bootstrap plan with kill criteria.

## 2026-11-25 (day 1)
- ✅ **Working prototype** — `npm run dev`, then follow the demo script in README.
- ✅ Core: paste link/text → facts (AI or rules parser) → deterministic SBA model →
  verdict, buy-box fit, valuation, red flags (incl. customer concentration).
- ✅ Rules-based playbook: broker questions per industry, missing info, next steps,
  plain-English walkthrough — the product works with zero AI.
- ✅ Bulk triage (10 listings at once), deal feed (24 fictional samples) ranked per
  persona, pipeline with statuses (pre-seeded for both demo personas), side-by-side compare.
- ✅ Printable deal memo for lenders/partners; LOI draft generator.
- ✅ Buy box editor with live "what can I afford"; Learn page + glossary for first-timers.
- ✅ Two demo personas (Jess first-time, Mark experienced) — switch in the header.
- ✅ 21 unit tests (financing math, verdicts, persona ranking, parser, playbook);
  type-check, lint and production build pass. Checked in the browser on desktop and mobile widths.
- ✅ Research, strategy (incl. roadmap & validation plan) and decisions docs.
- ✅ Project set up: git repo (local only, nothing pushed), secrets ignored, Mac kept awake.

## 2026-11-26 — Deal Scout, multi-tenancy

- The side session for Deal Scout never started (no activity, no branch), so Scout was built in this checkout.
- Reviewed [SMB Deal Hunter](https://www.smbdealhunter.xyz/): a newsletter plus a coaching program, not software. Lessons are in docs/05 §2.
- **Multi-tenant:**
  - Workspaces, members with roles, and buyer profiles per workspace.
  - All pages and API routes are scoped to the workspace, and roles are enforced on the server.
  - Two demo tenants: "Demo buyers" (Jess, Mark) and "Harbor Search Partners", an advisory firm with two client buyers.
  - The old database migrates automatically.
- **Deal Scout (`/scout`):**
  - Typed search ("HVAC in Texas under $3M…"), and a ~30-parameter search form with a live preview. Saved searches show "new" badges.
  - Source catalog of 19 sources, each with its access method and compliance notes, switchable per workspace.
  - Paste or CSV import into a private workspace pool.
  - De-duplication across marketplaces, filters with reasons, full SBA underwriting, and an explainable Scout score.
  - Off-market targets with estimates and seller signals.
  - **Deal path** with drafted broker intro, seller questions, owner letter + follow-up, lender pre-check, LOI, diligence and close; saving to the pipeline tracks stages (`/deals/<id>/path`).
- Home page shows Scout top picks. The nav replaces "Deal feed" with "Deal Scout"; the feed is still at `/feed`.
- Tests: 49 passing (new: 15 Scout engine/parser/path, 6 tenancy). tsc and eslint clean. All pages return 200; the cross-tenant and role checks were also verified over HTTP.
- Docs: docs/05-deal-scout.md; decisions 22–28.

## 2026-11-29 — Merge, virtual-user test, launch readiness

- Tested the Deal Scout session's branch (79 tests, tsc, lint, browser) and fast-forwarded main to it.
- Fixed what testing found:
  - the price ceiling ignored the $5M SBA loan cap;
  - empty searches were a dead end (now: closest misses and what to loosen);
  - vet and dental practices weren't flagged as needing a licensed owner;
  - sample-inbox names clashed with demo names.
- Virtual-user study of Scout:
  - All 12 personas were run through the real Scout (`research/virtual-users/scout-run.test.ts`) and interviewed in role-play (`scout-interviews.md`).
  - Verdict: not ready as self-serve $79; ready as a concierge Advisor pilot for buyer coaches once 8 blockers are fixed.
- Fixed the blockers:
  - **Drafts:** truthful drafts (new "About you" buy-box fields).
  - **SBA:** eligibility respected everywhere.
  - **Estimates:** shown as ranges with a Research badge.
  - **Ranking:** a guard for first-time buyers; clearer labels.
  - **Advisor workflow:** client seats, review queue, coach-branded digest.
  - **Email:** inbound email webhook.
- Launch basics:
  - **Accounts:** sign-in, invites, demo sandboxes.
  - **Public pages:** landing, pricing, draft Terms and Privacy.
  - **Plans:** Free-plan limit.
  - **Operations:** `npm run admin`, Docker/Fly.io files. The build excludes secrets and the database.
- Checks: 94 tests; tsc and eslint clean. The production standalone build was smoke-tested: accounts are enforced in production, and session cookies are Secure and HttpOnly.
- Open, for you: name check, company/legal review, hosting, inbound email provider, AI credits, Stripe links, coach outreach (docs/06).
