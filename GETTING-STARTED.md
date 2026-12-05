# Getting started: for someone buying a business

You're looking at US small businesses for sale (typically $250k–$5M), probably with
an SBA 7(a) loan. This guide gets Underwrite running on your computer in about 10
minutes and walks through what you get.

## What it gives you

Most listings look good on paper. Checking each one properly takes an evening of
spreadsheets or a paid adviser. Underwrite does that first pass in about a minute,
then keeps your whole search in one place:

- **Find deals:** every listing, broker email or newsletter you paste in lands in one
  of three piles (worth a look, close, not for you), with the reason why.
- **Check a deal:** a private-equity analyst's view of one business. Is the cash flow
  real? Can it pay its loans after you hire a manager? What would you earn, what
  would break it, and what should you offer?
- **Pipeline:** each deal moves from first look to closing, with a checklist for every
  stage and a drafted next message. **It never sends anything**: you approve and send
  messages yourself.

**The value:** you stop spending evenings on deals that were never financeable. You go
into the broker call already knowing the questions to ask, your walk-away price, and
whether the bank will lend on it.

![Deal Check in action: paste a listing, check it, read the verdict, numbers, analyst review and offer](docs/images/getting-started/deal-check-flow.gif)

## Step by step

**1. Install Node.js 20 or newer** from [nodejs.org](https://nodejs.org) (the "LTS"
download). That's the only thing you need to install.

**2. Get the code and start it:**

```bash
git clone https://github.com/kdiachenko-labs/underwrite.git
cd underwrite
npm install
npm run dev
```

**3. Open http://localhost:3000 and answer three questions:** what kind of business,
where, and how much cash you can put in. Underwrite shows what that cash can buy with
an SBA loan. Nothing else is needed: no account, no AI key, no payment. Your data stays
on your computer in `data/underwrite.sqlite`.

**4. Look at Today.** This is your home page: new matches, active deals, offers out,
and deals that have stalled. Want to look around before adding your own deals? Click
**Try it with sample data**: it adds fictional listings and four example deals, all
marked *Sample*. Remove them from **Settings & data** when you're done.

![Today: new matches, active deals, offers out, stalled deals, and the next step on each deal](docs/images/getting-started/4-today.jpg)

**5. Check your first deal.** Click **Check a deal**. Paste the listing text or a
broker email, or drop a teaser PDF. Your cash from step 3 is filled in. Click **Check
this deal**.

Links to listing marketplaces such as BizBuySell aren't fetched on purpose, because
their terms forbid automated reading. Use "Print → Save as PDF" on the listing, or
paste the text.

**6. Read the answer.** The screens below come from the built-in example ("Try an
example"), a Tampa plumbing company asking $1.25M.

The verdict and the key numbers sit on top, then how well it fits your buy box, then
what was read from the listing:

![Verdict: good deal at the asking price, grade B, and a 100/100 fit with the buy box](docs/images/getting-started/1-verdict.jpg)

**The numbers** show the SBA structure: $138k of your cash, a $125k seller note and a
$1.14M SBA loan, with $197k a year in loan payments. It covers its loans 1.61x after
paying a $94k manager; banks want 1.25x.

**PE analyst review** gives why it could work and why it could fail, the stress tests
("a 20% revenue drop would leave the loans uncovered") and a grade on 7 lines:

![Analyst review: summary, why it could work or fail, scorecard](docs/images/getting-started/2-analyst-review.jpg)

Below that come 5 years of cash flow and the return on your cash. **What to do** gives:
- your opening offer and walk-away price, and the five price anchors behind them;
- how to structure the deal: seller note, transition, working capital, non-compete;
- documents to ask for before an offer;
- questions for the broker.

![What to do: offer, structure, and checks before an offer](docs/images/getting-started/3-what-to-offer.jpg)

Like it? Click **Add to pipeline**.

**7. Keep finding deals.** Open **Find deals → Add listings** and paste deals as they
arrive: listings, broker emails, marketplace alerts, newsletters, a CSV. Separate
several listings with a line of `---`. Each one lands in a pile with its reasons;
re-posts of the same business are merged. **Add listings** also lists where to find
deals that fit you, and how to set up email alerts on the listing sites.

![Find deals: worth a look, close and not for you, with the reasons for each deal](docs/images/getting-started/5-find-deals.jpg)

**8. Work your pipeline.** **Pipeline** shows every deal by stage: Found, Screening,
In talks, Offer / LOI, Due diligence, Financing & closing, Owned. Move a deal with its
stage menu. Deals with no activity for 14 days are flagged as stalled.

![Pipeline: deals by stage, with the next step on each card](docs/images/getting-started/6-pipeline.jpg)

Open a deal and go to **Path & drafts**. The **next best action** tells you what to do
now. Each stage has a checklist and drafted messages: broker intro, document request,
lender pre-check. Pick a tone (Warm, Direct or Formal), approve a draft, then copy it
into your own email. Keep notes and log calls on the same page. **Memo** gives a
one-page summary for your lender or partner; **LOI** drafts a non-binding letter of
intent.

![Path and drafts: next best action, stage checklist and drafted messages](docs/images/getting-started/7-deal-path.jpg)

**9. Optional: add AI.** Copy `config.env.example` to `config.env` in the project
folder and set your key:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Restart the app. With a key, AI:
- reads messy emails better;
- reads scanned PDFs and screenshots;
- writes the analyst memo in its own words.

Expect roughly 10–15 cents per deal. Run `npm run ai:check` to confirm the key works.
The numbers never come from the AI: they're fixed calculations, so the same deal always
gives the same answer. Never share or commit `config.env`.

**10. Optional: use it from Claude.** If you use Claude Code:

```bash
claude mcp add underwrite -- npx tsx "/full/path/to/underwrite/mcp/server.ts"
```

Then ask Claude something like "analyze this CIM with underwrite". Setup for other apps
is in [mcp/README.md](mcp/README.md).

## Back up your data

Everything is in one file, `data/underwrite.sqlite`. **Settings & data → Download a
backup** saves all of it as JSON. Copy the database file somewhere safe from time to
time as well.

## Know the limits

- **It runs on your own computer.** There's no hosted website. To run it on a server,
  read "Running it on a server" in the [README](README.md) first: set a password and
  use HTTPS.
- **It's screening, not a final answer.** It tells you which deals deserve a lawyer, a
  Quality of Earnings review and a lender call. It doesn't replace them. SBA rules are
  modelled as of November 2026 (SOP 50 10 8.1), so confirm with your lender. This is
  educational analysis, not financial, legal or tax advice.
- **The opening offer can be close to the ask.** When a deal works at the asking price,
  the suggested opening can sit just under it (here $1.24M on $1.25M). Use the price
  anchors table as your negotiating ground.
- **High returns come from the loan.** A figure like "73% a year" is the return on your
  own cash, with the bank lending about 80% of the price. That leverage is also the
  risk, and the stress tests show where it breaks.

## Where to go next

- **Learn** (in the app's menu): the 9 steps to buying a business with SBA, plus a
  glossary.
- [README.md](README.md): settings, Docker, running on a server, and the project layout.
- [docs/08-product-line.md](docs/08-product-line.md): how the analysis works.
