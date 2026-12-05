# 07: The simple workflow (2026-11-30)

**One promise:** forward or paste the deals you get. Each week Scout tells you
which few are worth your time, and what to do next.

Research behind it: `research/virtual-users/usage-study.md` (usage, Rounds 1 and 2),
role-played on the real app with a week of real newsletter deals. The deals came from a
paid newsletter, so they aren't included in this repo.

## 1. The three steps

| Step | Screen | What the user does | What we decided |
|---|---|---|---|
| 1. Say what you want | `/start` | Bought before? What kind of business? Where (region buttons or states)? Cash you can put in. | Everything else is filled in and shown under "What we filled in for you". The price ceiling is the plain 10%-down SBA ceiling, or ~30% down if not SBA-eligible. Minimum cash flow is a floor (lowest price ÷ 4), not a target. |
| 2. Add deals | "+ Add deals" on the list | Paste a listing, email or newsletter, or forward to the workspace address | One box everywhere. Newsletters that quote only EBITDA use it as cash flow (labelled). Deals with no price get a labelled estimate. |
| 3. Read the verdicts | `/scout/[id]` | Three piles: **Worth a look**, **Close** (missed by one thing, says which), **Not for you** (collapsed, with reasons) | When nothing fits, the close pile comes first. Settings, sources and numbers sit under "Details". |

## 2. Rules

- **One set of criteria per buyer.** Saving "What I want" (`/start` or the full form) updates every list built from it. Lists built from a typed query keep their own filters.
- **Plain words first, jargon in small print.** Nav: Home · My deals · Check one listing · Pipeline · What I want · Learn. Form: "Cash flow you need (SDE)", "What you'll pay yourself", "How careful should we be?".
- **Location the way listings say it.** Region words ("Midwest", "Southeast") match the states in them; "relocatable" businesses count anywhere.
- **The demo is all fictional; a real account is all yours.** No real deals in demo sandboxes.
- **One buyer, one list.** A solo account with one list goes straight to it from "My deals".

## 3. What changed in the code

- `src/lib/scout/quickStart.ts`: answers → full buy box, plus the plain-English assumptions.
- `src/app/start`, `src/components/StartForm.tsx`, `POST /api/start`. Sign-up now lands on `/start`.
- `src/app/scout/[id]/page.tsx`: three piles, an "Add deals" box, close-first when empty, "Details" for the rest.
- `src/lib/server/scoutDb.ts` `syncBuyBoxSearches`, called when a buy box is saved.
- `src/lib/config/regions.ts`, plus the location rules in `hardFilter`. More industry words: body shop, car hauling, caterer, equipment repair, grocery, garage doors.
- `src/components/BuyBoxForm.tsx`: "What you're looking for", what and where first, plain labels, a stronger over-budget warning with a one-click fix, and "about you" collapsed at the end.

## 4. Next (from Round 2)

Done: the header's "Buying as" follows the list on screen (hidden for one-buyer accounts), and thin lists show "Where to find deals that fit" with the exact alert to set up (`src/lib/scout/whereToLook.ts`).

1. Add-on buyer mode.
2. Bulk client setup for coaches.
3. Thesis search in words.
4. **Real test:** 5 buyers, one week of their real email. Pass: 4 of 5 reach their list in under 3 minutes unaided, and 3 of 5 return the next Monday.
