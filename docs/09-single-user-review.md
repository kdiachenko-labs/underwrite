# 09 · Single-user open-source review and rework (2026-12-04)

**The product we want:** an open-source app one person runs on their own computer. It helps that one buyer find businesses worth buying and take one of them from first look to closing. No accounts, no teams, no pricing.

## 1. Review: what's in the way today

The prototype grew as a hosted SaaS for buyers *and* advisory firms. Seen as a single person's tool, about a third of what's on screen serves somebody else.

| What you see | Why it's there | Problem for one buyer |
|---|---|---|
| Log in / Start free / guest sandbox banner / Log out | Hosted accounts (users, sessions, passwords) | You're the only user of your own computer. Sign-up is friction with no benefit. |
| Pricing page, plans, "Free plan: one buyer, one saved search" | SaaS business model | Open source has no plans. The limits make no sense. |
| Workspace switcher, workspace admin, members, roles (owner / analyst / viewer), "act as" | Advisory firms with staff | One person: nobody to invite, no roles. |
| "Buying as" profile switcher, several buyer profiles, fictional Jess and Mark | Coaches running searches for clients | You buy for yourself: one buy box. Two fictional buyers make it unclear whose numbers you see. |
| Client seats, coach review queue (approve or hide a listing for a client) | Coaches curating for clients | There's no one to curate for. |
| Advisor demo, "Run a buyer program?" banner | Selling to advisory firms | Not your job. |
| Marketing landing page as the home page | Converting visitors | The home page should say what to do today. |
| Three analysers: "Check one listing" (`/analyze`), bulk triage, Deal Check (`/check`) | Built at different times | Three ways to do the same thing. |
| Deal feed (`/feed`) next to "My deals" (`/scout`) | Older ranked feed kept after Scout | Two lists of the same listings. |
| Inbound email webhook, a personal forwarding address | Hosted inbox | A program on your laptop can't receive email. The address shown doesn't work. |
| Footer links to Terms and Privacy | Hosted service | Nothing is collected; the data stays in a local file. |

Underneath, every table carries a workspace, a profile and a member. Every request resolves "who is acting, in which tenant, for which client". That's about 200 references across 40 files, a tenancy test suite, and checks that can only fail in a multi-user world.

**What's good and stays:**
- The engine: SBA underwriting, valuation, red flags, the PE analysis (quality of earnings, returns, stress tests, scorecard, offer).
- Scout's matching and three piles.
- Importing emails, newsletters and owner lists.
- The deal path with drafted messages (nothing is ever sent).
- Memo, LOI, compare, Learn.
- The MCP server.

## 2. The single-user product

One buyer, one buy box, one pipeline, data in one local SQLite file. The journey has five steps:

1. **Set up (2 minutes):** three questions (cash, what you want, where), turned into a buy box you can refine any time.
2. **Find:** add what reaches you: broker emails, marketplace alerts, newsletters, a CSV of owners. Scout reads, de-duplicates and underwrites each one, then sorts it: *worth a look*, *close*, *not for you*. Saved searches narrow it further. "Where to look" tells you which sources to set up.
3. **Check:** paste any one listing (link, text, PDF, screenshot) and get the analyst's answer, then add it to the pipeline in one click.
4. **Work the pipeline, end to end:** Found → Screening → In talks (broker or owner, NDA, CIM) → Offer / LOI → Due diligence → Financing & closing → Owned, or Passed. Each deal has:
   - the next best action;
   - the stage's checklist;
   - drafted messages;
   - notes and an activity log;
   - memo and LOI.
5. **Today:** the home page shows what needs you:
   - new matches;
   - deals by stage with their next step;
   - drafts waiting for approval;
   - deals that haven't moved in two weeks.

**Navigation:** Today · Find deals · Check a deal · Pipeline · My buy box · Learn.

**Sample data, never by default.** A fresh install is empty and starts at setup. "Try it with sample data" loads fictional emails, listings and a few pipeline deals, clearly labelled. "Remove sample data" takes them out again.

## 3. Rework plan

| Area | Change |
|---|---|
| Data | New single-user schema in a fresh file (`data/underwrite.sqlite`): settings (buy box, name, preferences), deals, deal activity, searches, sources, imports, dismissed, drafts. No users, sessions, workspaces, members, profiles, roles or reviews. |
| Server | Drop sign-in, sessions, roles, client seats, review queue, tenancy checks, plans. Every route acts for the one local user. |
| Pages removed | `/login`, `/signup`, `/pricing`, `/workspace`, `/terms`, `/privacy`, `/feed`, `/analyze` (redirects to `/check` or `/scout`). |
| API removed | `auth/*`, `profiles/*`, `workspace/*`, `workspaces/*`, `inbound/email`, `scout/review`. |
| UI removed | Workspace and profile switchers, member badge, guest banner, follow-buyer, advisor and pricing copy, "for {buyer}" labels. |
| Home | Today dashboard instead of the marketing page; setup first if there's no buy box. |
| Check | `/check` gets "Add to pipeline" and shows fit with your buy box. |
| Pipeline | Stages extended to the full journey, a board by stage, stage checklists you can tick, an activity log, "stalled" flags. |
| Deal page | One header with tabs: Analysis · Path & drafts · Memo · LOI. |
| Packaging | README for self-hosting, MIT licence, `.env.example`-style config docs, no SaaS copy. |

## 4. Acceptance

1. A fresh clone runs with `npm install && npm run dev`, opens setup, and never asks for an account.
2. Nowhere in the UI: workspace, member, role, plan, pricing, log in, sign up, guest, client, coach, "buying as".
3. Setup → Find (with sample data) → Check → add to pipeline → move through every stage → Owned, all in the browser.
4. Remove sample data leaves an empty, working app.
5. Tests, type-check and lint pass; the MCP server and Deal Check are unchanged in behaviour.
