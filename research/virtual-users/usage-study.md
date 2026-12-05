# Will people actually use it? Usage study and the simple workflow (2026-11-30)

> **Read this first.** Round 1 and Round 2 are **role-played by an AI (Claude)**:
> no real people took part, so every number is a hypothesis. The real parts:
> the app as it is in the repo (checked page by page), 20 real deals from one week
> of a paid newsletter (not included in this repo), and the web evidence below, with links.

## 0. What the real world says (not simulated)

- **The job is filtering, not finding.** A Leland coaching piece: "Most searchers
  don't have a deal problem. They have a filter problem." A broad buy box matches
  ~40,000 companies, so every listing becomes a "maybe"
  ([Leland](https://www.joinleland.com/offering/32ff5144-bb19-487a-a672-02ae26ba2de8)).
- **The volume is large and the funnel is long.** BizBuySell has 45,000+ active
  listings ([review](https://businessbrokerfinder.us.com/?p=2299)). A broker's rough
  funnel: hundreds of listings → ~20 NDAs → ~10 visits → ~5 offers → 1 close
  ([Morgan & Westfield](https://morganandwestfield.com/?p=10964)). The whole thing
  takes **1–2 years** ([BizBuySell](https://www.bizbuysell.com/learning-center/article/how-long-buy-business/)).
- **The existing alerts don't work well, and people pay for workarounds.**
  Searchers on Search Funder report BizBuySell "instant" alerts arrive late or not
  at all ([thread](https://searchfunder.com/post/bizbuysell-and-bizquest-searching-best-practices)).
  The suggested workaround is to download listings as CSV and filter with AI. Others
  pay ~$35/month for a scraper
  ([Apify](https://apify.com/acquistion-automation/bizbuysell-scraper/issues/open)),
  which we won't build.
- **Competitors have users but little independent proof.** BizScout claims
  100,000+ buyers and a Transworld partnership; we found no independent reviews
  ([IFA press release](https://www.franchise.org/2026/01/worlds-largest-business-brokerage-joins-forces-with-bizscout-in-industry-first-marketplace-partnership/),
  [Capterra](https://www.capterra.co.uk/software/1324324/BizScout)).

**What this means for usage:** an active buyer has a **weekly** job: "from all the
listings and emails I got this week, which few are worth my time, and what do I do
next?" It lasts as long as the search (months to two years). It ends when they buy,
so churn after success is built in. The product has to win that weekly 15 minutes;
nothing else matters as much.

---

## Round 1: four weeks with the app as it is today

**Protocol:** each persona signs up, then lives with the product for 4 weeks. Every
step is the app as built: sign-up → Home (paste a listing) → Deal Scout (searches,
sources, imports) → a deal page → drafts. Real deals in week 1 are the 20 SMB Deal
Hunter deals. In weeks 2–4 they get their usual mail (broker emails, alerts).
Recorded: where they stop, how many concepts they had to learn, whether they
come back, and what brings them back.

| Persona | Day 1: got to a useful result? | Concepts met on day 1 | Week 2 | Week 4 | Weekly habit? |
|---|---|---|---|---|---|
| Jess (first-time, Tampa) | **Partly.** Pasted one BizBuySell listing on Home and loved the verdict. Never found Deal Scout's point: "Scout, saved search, sources, imports… which one is *my* list?" | 9 | Back once, to paste a listing | Gone | No: "I'd use it when I find a listing, not every week" |
| Mark (experienced, Dallas) | **Yes**, after 20 min: found the forwarding address on Scout → Sources & imports, forwarded 30 broker emails | 7 | Back: reads the shortlist Monday | Back | **Yes, if forwarding works for real** |
| Dave (exec, Cleveland) | **No.** "Buy box", then "saved search" with *its own* filters: "Which one is the truth?" Gave up at the search filter page | 10 | Came back after his CPA asked about one listing | Gone | No |
| Sam (under-cap., Phoenix) | **No.** The starter buy box (not his) gave matches that weren't laundromats; he never changed it | 6 | Gone | — | No |
| Maria (pest add-on, Raleigh) | **Partly.** Found the owner list idea exciting; national newsletters gave nothing | 8 | Back for one owner letter | Gone | Only if it finds owners in her area |
| Kevin (skeptic, Denver) | **Yes**, used Analyze → bulk triage on his own sheet | 5 | Back | Back, for bulk triage only | Yes, for one feature |
| Priya (searcher) | **Partly.** Wanted to import 40 CIMs a month; the industry buckets hid half of them | 7 | Back | Fading | Only with better classification |
| Renee (coach, 25 clients) | **Yes, with help.** Needs a person to set it up: "my analysts will live in the weekly list" | 11 | Back (team) | Back (team) | **Yes, as a team tool** |

**What Round 1 says:**
1. **The analyzer earns the first "wow"** (paste one listing, get a verdict). The weekly loop doesn't, because it's hidden behind too many concepts. Day-1 users met **5–11 concepts** before seeing a list of *their* deals.
2. **Criteria live in two places** (buy box and each saved search's own filters). 3 of 8 asked which one counts.
3. **New accounts start from criteria the user never chose** (a starter buy box). Sam never fixed his and gave up on matches that weren't laundromats.
4. **Getting deals in is the real setup step**, and it's buried (Scout → Sources & imports → a forwarding address in a stat card).
5. **Who keeps using it:** people with *volume*: Mark (30+ emails a week), Renee's team, Kevin for bulk triage. First-timers come for single listings, so the honest model for them is "paste a listing when you find one", plus a weekly nudge.

**Answer to "are people really going to use it?"** Hypothesis: **yes for people
with deal flow** (experienced buyers, searchers, coaches' teams), weekly, for the
length of their search. **Occasionally for first-timers**, when they find a
listing. Both need the same thing: **one list, one box to add deals, one verdict
per deal.** Today's product makes both work too hard to reach it.

---

## The simple workflow

**One promise:** *Forward or paste the deals you get. Every week, Scout tells you
which few are worth your time, and what to do next.*

**Three steps, one screen:**

1. **Say what you want** (under a minute). Three questions in plain words:
   *What kind of business? Where? How much cash can you put in?*
   Price range, the cash flow you need, salary and risk get sensible defaults,
   shown as "We assumed… change".
2. **Add deals** (one box). Paste a listing, an email or a newsletter, or forward to
   your Scout address. Same box everywhere.
3. **Read the verdicts** (one list, three piles):
   - **Worth a look**: fits you and an SBA loan works. One line why, plus one button: *Write to the broker*.
   - **Close**: missed by one thing, and it says which ("$100k over your max", "in California").
   - **Not for you**: collapsed, with the reason counts.

**Everything else steps back:** pipeline, deal path, sources, off-market, Learn and
workspaces stay, but under the deal or under "More", not in the first-run path.

**Rules that keep it simple:**
- **One set of criteria per buyer.** The search follows "What you want"; advanced filters are optional.
- **Plain words first, jargon in small print:** "cash flow (SDE)", "what you'll pay yourself", "how careful should we be".
- **Zero matches is an answer, not an empty box:** "0 of 20 fit this week. 3 missed by one thing."
- **The demo is all fictional; a real account is all yours.** No mixing.

---

## What we built from this

See `docs/07-simple-workflow.md` for the exact changes. Round 2 below re-tests them.

---

## Round 2: the same people on the simple flow

**Protocol:** sign up → `/start` (the three questions) → their deal list with three
piles → add the 20 real newsletter deals through the one "Add deals" box. Each
persona's answers are their own buy box (what, where, usable cash); everything else
is what `/start` fills in. Their lists below are the app's real output for those
answers (rules-only extraction).

**A bug Round 2 caught before anyone saw it:** the first version set the price ceiling to
the most the cash could buy *with the seller carrying part of the down payment*,
and ignored SBA eligibility. Jess ($110k) got a $2.05M ceiling and Andrei (not
SBA-eligible) $5.55M. Fixed: the default is now the plain 10%-down SBA ceiling,
or about 30% down for buyers who can't use SBA (Jess $250k–$1M, Andrei $250k–$950k).
The numbers below are after the fix.

| Persona | Time to their list (est.) | Concepts on day 1 | Worth a look / Close (20 real deals) | Reaction | Weekly habit? |
|---|---|---|---|---|---|
| Jess | ~2 min | 3 | 0 / 5 | "Three questions I can answer. Zero 'worth a look', but the close pile says the car hauler is $200k over and the childcare center is in California. Now I understand *why*, and the 'with an SBA loan you can buy up to $1M' line is the most useful sentence in the app." | **Yes, if my BizBuySell alerts flow in by themselves** |
| Mark | ~1 min | 3 | 1 / 2 | "The relocatable dental-repair deal is a real find; I'd have binned it as 'Kansas'. The forwarding address sits right under the piles now." | **Yes** |
| Dave | ~3 min | 3 | 1 / 5 | "'Midwest' as a button, finally. Plain labels on the full form too. I'd still call my CPA before trusting the price." | Probably, with alerts |
| Priya | ~1 min | 3 | 1 / 6 | "Dental X-ray repair is filed as B2B now, correctly. My 6 close ones are all 'industry not in search', so the buckets still don't fit a thesis." | Fading without thesis search |
| Sam | ~1 min | 3 | 0 / 0 | "Clear, fast… and nothing. A national newsletter never has an Arizona laundromat. Tell me where to look instead." | No |
| Maria | ~2 min | 3 | 0 / 0 | "Still no 'I own a company and want to add to it'." | Only with an add-on mode and local owners |
| Kevin | ~1 min | 3 | 0 / 3 | "'What we filled in for you' is honest; I like that it shows its assumptions. I'd still rather upload my sheet." | For bulk triage only |
| Andrei | ~2 min | 3 | 0 / 0 | "The start page says 'without an SBA loan, about 30% down'. That's the first time a tool got my situation right." | Yes, if it finds car washes |
| Renee (coach) | ~2 min per client | 3 | n/a | "Worth a look / close / not for you *is* my Zoom agenda. I need to set up 25 clients from a spreadsheet." | **Yes (team)** |

**Round 1 → Round 2 (role-play estimates):**
- Concepts before seeing your own list: **5–11 → 3**.
- Time to your own list: **~15–20 min → ~1–3 min**.
- Personas who understood why a deal didn't fit: **3 of 8 → 9 of 9**.
- Weekly-habit "yes": **2 of 8 → 4 of 9**, plus 2 conditional on automatic alerts.

**What's still wrong (next):**
1. ~~**The header still says "Buying as Mark" on Jess's list.**~~ Fixed: opening a list makes its buyer the active one; one-buyer accounts don't show the control.
2. ~~**Empty lists should say where to look.**~~ Fixed: Sam, Maria and Andrei's 0/0 lists now say "it's the deals, not your criteria" and give the exact alert to set up and forward, plus local brokers.
3. **Add-on buyers** (Maria): a third answer to "bought before?": "I own one and want to add to it".
4. **Coaches:** create clients' lists from an intake spreadsheet.
5. **Thesis search** (Priya): let a buyer describe the kind of business in words, as well as picking industries.

## Answer: will people really use it?

**Hypothesis, to test with 5 real buyers:**
- **Yes, weekly, for people who get deal flow:** experienced buyers, searchers and coaches' teams. They have 20–40 emails a week and a filter problem. One list with three piles is what they'd open every Monday.
- **First-timers will use it if deals arrive without effort.** They won't paste listings every week. The make-or-break is the forwarding address plus a ready-made alert setup guide ("set this exact BizBuySell alert, forward it here").
- **Nobody uses it for a national newsletter alone.** Real buy boxes match 0–1 of 20 deals a week from one national newsletter. It's a supplement, not the source.

**The cheapest real test:** 5 buyers from Search Funder or Acquiring Minds. They forward one week of their real emails and set up through `/start`, and we watch. Success: 4 of 5 reach their list in under 3 minutes without help, and 3 of 5 come back the next Monday unprompted.
