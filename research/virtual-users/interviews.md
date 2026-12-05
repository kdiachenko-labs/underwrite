# Virtual-user interviews (run 2026-11-25)

**How these were produced.** Each virtual user is defined in `personas.json`
(bio, buy box, and the deal they're looking at). Their own listing was run
through the real Underwrite engine (`run.test.ts` → `engine-outputs.json`),
and the persona was then interviewed with the 6-question protocol in
`tinytroupe_study.py`.

TinyTroupe itself could not drive the conversation: it needs an OpenAI,
Azure OpenAI or Ollama model, and none is configured on this machine (the
Anthropic key has no credits, and TinyTroupe has no Anthropic client). So the
answers below were **role-played by Claude** following the same protocol,
grounded in each persona's actual report. They are a structured hypothesis
check, not customer evidence. Re-run them with TinyTroupe once a model is
available, then with real people.

Protocol: (1) pain today 1–5 + workaround · (2) reaction to *their own* report,
trust, what's wrong/missing · (3) reuse next week 1–5 · (4) price ·
(5) where they'd find it · (6) biggest reason not to use it.

---

### 1. Jess Morgan — first-time buyer, $150k, FL/GA (core P2)
Deal: pool service route, Tampa, $640k, SDE $228k → **Pursue**, fit 90, DSCR 1.50x, $69k down.
1. **5.** "I paste listings into ChatGPT and the BizBuySell calculator and still don't know if I'm being dumb."
2. "The plain-English paragraph is the first time the SBA math actually made sense. I trust the arithmetic. What I don't trust is the $228k — and it doesn't tell me what a normal churn rate is for pool routes." Missing: how to verify SDE, industry-specific KPIs.
3. **5.** "I'd paste every listing I look at."
4. **$19/mo.** "I'd pay $49 if it stopped me from one bad deal, but I can't know that up front."
5. Codie Sanchez / Acquiring Minds YouTube, r/smallbusiness, the BizBuySell blog.
6. "If the listing is fake, the analysis is fake. Help me check the tax returns."

### 2. Mark Delgado — experienced acquirer, $900k, TX/OK (core P1)
Deal: commercial electrical contractor, San Antonio, $3.6M, SDE $910k → **Dig deeper** (priced 3.96x; top 2 GCs = 45%).
1. **4.** "I get 30 broker emails a week. My analyst friend builds the model for the 3 I like; the other 27 I eyeball."
2. "Concentration flag is exactly the right kill-shot. The structure math matches what my lender gives me. But I need to **edit add-backs** — that SDE includes a $95k 'one-time' equipment add-back I'd never accept — and I want my own lender terms saved, plus a global DSCR that includes my existing companies."
3. **4** — "for triage, yes; I'd keep Excel for the 3 finalists."
4. **$49/mo now; $99** if it ingests broker emails automatically and keeps a CRM of brokers.
5. His SBA lender, broker relationships, ETA Twitter/X, Searchfunder.
6. "If I still have to copy-paste 30 emails, I won't."

### 3. Priya Raman — self-funded searcher (MBA), $600k with investors
Deal: payroll & bookkeeping firm, Columbus, $2.9M, SDE $780k → **Pursue**, but "priced above market" (3.72x vs 2.0–3.5x).
1. **3.** "I have templates and an analyst-grade model."
2. "Math's right, but the benchmark is Main Street. A $2.9M recurring B2B firm with 93% retention trades at 4x+; you'd scare my investors. And it missed the real risk: the founder CPA personally handles the top 40 clients." Missing: CIM/PDF upload, key-person risk, size-adjusted multiples.
3. **3.**
4. **$49/mo** if it reads CIM PDFs; otherwise $0.
5. Searchfunder, Stanford/Booth ETA conferences, searcher WhatsApp groups.
6. "Benchmarks aren't credible above $2M."

### 4. Dave Kowalski — career-change executive, $600k, Midwest
Deal: sheet-metal fabricator, Akron, $2.4M, SDE $640k → **Dig deeper** (owner full-time, 38% customer, DSCR 1.28x vs his 1.5x comfort).
1. **4.** "I can read a P&L. I can't tell if 3.75x is crazy for a fab shop."
2. "The owner-dependence and concentration flags are what my gut said. I'll still have my CPA rebuild it." Missing: real-estate option modelling (seller offered RE separately), conventional + SBA 504 for the building.
3. **3.**
4. **Per-deal: ~$75** for a lender-ready memo; no subscription.
5. SBDC/SCORE workshops, LinkedIn, his CPA, exit-planning seminars.
6. "I'm not uploading my financials to some app."

### 5. Sam Ortiz — aspiring buyer, $40k, AZ
Deal: laundromat, Mesa, $520k, SDE $138k → **Pass** (DSCR 0.97x; needs $55k down vs $35k; can afford up to ~$320k).
1. **3.**
2. "Brutal but fair. I thought I could do no-money-down. Seeing 'you can afford up to $320k' is actually useful." Missing: creative financing (seller-financed, partners, ROBS), smaller deals.
3. **4** (if free).
4. **$0.**
5. TikTok, YouTube, r/smallbusiness, Codie Sanchez newsletter.
6. "It killed my dream deal." (He'd share it, though: "this tool roasted my deal".)

### 6. Maria Chen — strategic add-on buyer, owns a pest-control company, NC
Deal: residential pest control, Greensboro, $980k, SDE $310k → **Dig deeper** because the owner works full-time and she wants absentee.
1. **3.**
2. "Wrong for me: I'm folding the routes into my company, so the owner leaving is the *point* and I don't need a GM. I need route-density synergies and my own company's cash flow in the DSCR." Trust: partial.
3. **2** — **4** with an add-on mode.
4. **$49/mo** with add-on mode.
5. Industry association (NPMA/state PCO), her bank, peer owners.
6. "Not built for owners buying competitors."

### 7. Tanya Brooks — SBA loan officer, Atlanta (channel)
Deal: dental lab, $1.45M, SDE $420k → **Pursue**, DSCR 1.44x.
1. **5** (for her job). "70% of buyers who call me aren't ready — wrong cash, crazy price, no tax returns."
2. "This is close to my pre-screen. Real underwriting uses tax-return cash flow and a global DSCR with personal debts, so label it a pre-screen. The memo is the useful part — if buyers sent me that, I'd answer the same day."
3. **4** — as a referral tool, not for herself.
4. Her bank won't buy software. Would co-brand a "get pre-screened before you call us" link; open to paying per qualified, packaged referral if compliance allows.
5. NAGGL, lender LinkedIn, BDO peer groups.
6. "Compliance won't let me officially endorse a third-party tool."

### 8. Rob Harlan — Main Street business broker, Dallas (channel / gatekeeper)
Ran his own listing: auto repair & tire shop, Plano, $1.15M, SDE $310k → **Pursue**, DSCR 1.26x, but flagged "priced above market" (3.71x vs 2.0–3.0x).
1. **2** (his problem is unqualified buyers, not analysis).
2. Defensive: "Your auto repair range is low — and buyers will wave this at me." But: "'Max price at 1.25x DSCR = $1.155M' — that's my asking price. If you badge my listing 'SBA-financeable at asking', I'd put that in every teaser."
3. **2.**
4. **$0**; would use a free "SBA-ready listing" check.
5. IBBA, Transworld/Sunbelt franchise networks, BizBuySell broker newsletter.
6. "A tool that trashes my pricing in public."

### 9. Kevin Walsh — DIY skeptic, $300k, CO
Deal: landscaping & snow, Denver, $1.7M, SDE $455k → **Dig deeper** (3.74x vs 2.0–3.2x).
1. **2.** "My 12-tab sheet plus ChatGPT does this."
2. "Numbers match my sheet. Bulk triage is genuinely faster than my sheet." Missing: CSV/Google Sheets export, saved custom assumptions.
3. **3.**
4. **$0**; maybe $19 for bulk triage.
5. Searchfunder, X, Hacker News.
6. "Subscription fatigue — free sheet + ChatGPT is good enough."

### 10. Andrei Petrov — green-card holder, $350k, WA
Deal: express car wash, Tacoma, $1.9M, SDE $520k → **Dig deeper**, flagged **Not SBA-eligible** (since March 2026).
1. **5.** "I found out about the citizenship rule from your tool. Two brokers didn't mention it."
2. "Trust is high now. Missing: what the deal looks like with a conventional loan at 25% down, or more seller financing."
3. **5.**
4. **$49/mo.**
5. Immigrant-founder WhatsApp/Telegram groups, E-2/immigration attorneys, local ethnic chambers of commerce.
6. None, if non-SBA financing is modelled.

---

## Scorecard

| # | Persona | Verdict shown | Pain | Trusts math | Reuse | Pays | Discovery |
|---|---|---|---|---|---|---|---|
| 1 | Jess (first-time) | Pursue | 5 | Yes | 5 | $19 | YouTube / Reddit |
| 2 | Mark (experienced) | Dig deeper | 4 | Yes, wants add-back edits | 4 | $49 → $99 | Lender, brokers, X |
| 3 | Priya (searcher) | Pursue* | 3 | Math yes, benchmarks no | 3 | $49 if CIM upload | Searchfunder |
| 4 | Dave (exec) | Dig deeper | 4 | Partly (CPA) | 3 | ~$75/deal | SBDC, CPA, LinkedIn |
| 5 | Sam (under-capitalized) | Pass | 3 | Yes | 4 | $0 | TikTok / YouTube |
| 6 | Maria (add-on) | Dig deeper* | 3 | Partly | 2 (4 w/ add-on mode) | $49 if add-on | Trade association |
| 7 | Tanya (lender) | Pursue | 5 | Yes, as pre-screen | 4 (refers) | Co-brand / per referral | NAGGL |
| 8 | Rob (broker) | Pursue | 2 | Disputes benchmark | 2 | $0 (free badge) | IBBA |
| 9 | Kevin (skeptic) | Dig deeper | 2 | Yes | 3 | $0–19 | Searchfunder, HN |
| 10 | Andrei (green card) | Dig deeper | 5 | Yes | 5 | $49 | Immigrant groups |

\* verdict judged wrong or incomplete by the persona.

Buyers only (excluding lender and broker, n=8): mean pain **3.6**, reuse ≥ 4: **4/8**,
any willingness to pay: **6/8** (3 conditional on a missing feature),
unconditional ≥ $39/mo: **2/8** (Mark, Andrei).
