# Underwrite

**Find a small business worth buying, and take it from first look to closing.**

Underwrite is a free, open-source app for one person buying a US small business
(typically $250k–$5M, usually with an SBA 7(a) loan and a seller note). It runs on
your own computer. There's no account to create, and your deals stay in one file
on your disk.

![Deal Check: paste a listing, check it, read the verdict, numbers, analyst review and offer](docs/images/getting-started/deal-check-flow.gif)

[![CI](https://github.com/kdiachenko-labs/underwrite/actions/workflows/ci.yml/badge.svg)](https://github.com/kdiachenko-labs/underwrite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node 20+](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)

## What it does for you

Most listings look good on paper, and checking each one properly takes an evening of
spreadsheets. Underwrite does that first pass in about a minute, then keeps the whole
search organised:

1. **Your buy box.** Answer three questions: your cash, what you want to buy, and where.
   Underwrite works out what you can afford with an SBA loan.
2. **Find deals.** Paste listings, broker emails, marketplace alerts and newsletters as
   they arrive. Each business lands in one of three piles (*worth a look*, *close*,
   *not for you*), with the reason why. Re-posts of the same business are merged.
3. **Check a deal.** Paste a listing or drop a teaser PDF and get an analyst's view:
   - is the cash flow real;
   - can it pay its loans after you hire a manager;
   - what you'd earn over 5 years;
   - what would break it;
   - what to offer, and your walk-away price.
4. **Pipeline.** Move deals through Found → Screening → In talks → Offer / LOI →
   Due diligence → Financing & closing → Owned. Each stage has a checklist and a
   drafted next message: broker intro, document request, lender summary. Deals with no
   activity for 14 days are flagged as stalled.
5. **Memo and LOI.** A one-page screening memo for your lender or partner, and a
   non-binding letter of intent pre-filled from your deal structure.
6. **Today.** A home page that tells you what to do next: new matches, stalled deals,
   offers out.

Plus side-by-side comparison, a glossary, and a 9-step guide to buying a business with
SBA (**Learn**).

### How it behaves

- **Your data stays with you.** It's all in one SQLite file (`data/underwrite.sqlite`).
  Download a full backup from **Settings & data** at any time.
- **AI is optional.** Without an API key, listings are read by a rules-based parser
  and everything works. With a Claude API key, messy emails, scanned PDFs and
  screenshots are read better, and the analyst memo is written in plain English.
- **The AI never does the money math.** Financing, valuation, returns and red flags are
  fixed calculations: the same deal always gives the same answer.
- **Nothing is ever sent for you.** Drafts are for you to copy, edit and send yourself.
- **No scraping.** Sites whose terms forbid automated reading, such as BizBuySell, are
  never fetched. Paste the text, save the page as a PDF, or forward their email alerts
  to yourself and paste them in.

## Quick start

You need [Node.js 20 or newer](https://nodejs.org) (the LTS download).

```bash
git clone https://github.com/kdiachenko-labs/underwrite.git
cd underwrite
npm install
npm run dev
```

Open http://localhost:3000 and answer the three setup questions. To look around
first, click **Try it with sample data** (on Today, or in **Settings & data**): it adds fictional listings and
four example deals, and **Remove sample data** takes them out again.

New to buying a business? [GETTING-STARTED.md](GETTING-STARTED.md) walks through a
first deal with screenshots.

### With Docker

```bash
docker build -t underwrite .
docker run -p 3000:3000 -v underwrite-data:/data underwrite
```

Your data lives in the `underwrite-data` volume. To add settings, copy
`config.env.example` to `config.env` and add `--env-file config.env` to the run command.

## Settings

All settings are optional. Copy [`config.env.example`](config.env.example) to
`config.env` in the project folder and fill in what you need. `config.env` is
git-ignored: never commit it.

| Setting | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Turns on AI reading and the analyst memo. Expect roughly 10–15 cents per deal. Check it with `npm run ai:check`. |
| `UNDERWRITE_MODEL` | The Claude model for every AI step (default `claude-opus-5-5`). |
| `UNDERWRITE_MODEL_EXTRACT`, `_REVIEW`, `_MEMO`, `_POLISH` | A model for one step. Reading listings runs most often, so it's the step where a cheaper model pays off. Measure it first: `UNDERWRITE_MODEL_EXTRACT=claude-haiku-5-5 npm run eval:extract -- --ai`. |
| `UNDERWRITE_AI_LOG=1` | Logs the tokens each AI call used. |
| `UNDERWRITE_DB` | Where the database file lives (default `data/underwrite.sqlite`). |
| `UNDERWRITE_PASSWORD` | Asks for a password in the browser. Set it whenever the app is reachable from another machine. |
| `TX_OPEN_DATA_APP_TOKEN` | A free Socrata token, for higher limits when searching Texas public records for off-market businesses. |

### Running it on a server

Underwrite has no user accounts: anyone who can reach it can see and change your
deals. If you run it anywhere other than your own computer:

- set `UNDERWRITE_PASSWORD`;
- put it behind HTTPS, for example with Caddy or nginx;
- keep the database on a persistent volume and back it up.

Changes are only accepted from the app's own pages, so other websites open in your
browser can't edit your deals.

## Use it from Claude (MCP)

The same calculations are available to AI agents as an MCP server: the agent reads the
CIM, and the server does the money math. It's local and deterministic, needs no API
key, and stores nothing.

```bash
claude mcp add underwrite -- npx tsx "$PWD/mcp/server.ts"
```

Check it with `npm run mcp:smoke`. Tools and setup for other clients are in
[mcp/README.md](mcp/README.md).

## Development

```bash
npm run dev        # start the app on http://localhost:3000
npm test           # unit tests (vitest)
npx tsc --noEmit   # type check
npm run lint       # eslint
npm run build      # production build
```

| Path | What's there |
|---|---|
| `src/app/` | Pages and API routes (Next.js App Router) |
| `src/components/` | UI components |
| `src/lib/engine/` | Financing, valuation, buy-box fit, red flags, broker questions (deterministic, unit-tested) |
| `src/lib/pe/` | The analyst model: quality of earnings, 5-year returns, stress tests, scorecard, offer |
| `src/lib/scout/` | Finding deals: listing and email parsing, de-duplication, ranking, deal path and drafts |
| `src/lib/config/` | SBA rules and industry benchmarks, dated and sourced |
| `src/lib/server/` | SQLite storage, AI calls, listing fetcher, rules parser |
| `mcp/` | The MCP server |
| `research/` | Accuracy evals and the studies behind the design |
| `docs/` | Design notes and background research ([docs/README.md](docs/README.md)) |
| `DECISIONS.md` | Every product and technical decision, with the reason |

The stack is Next.js 15, TypeScript, Tailwind CSS 4, better-sqlite3 and zod.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
To report a security problem privately, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE).

*Underwrite is for educational screening. It isn't financial, legal, tax or lending
advice. SBA rules are modelled as of November 2026 (SOP 50 10 8.1): confirm them with
your lender, and use a lawyer, an accountant and a Quality of Earnings review before
you buy.*
