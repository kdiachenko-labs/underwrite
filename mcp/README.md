# Underwrite MCP (product 3)

Private-equity math for AI agents, for US small-business acquisitions (Main Street, SBA 7(a)).
**The agent reads; this server does the money math.** Deterministic: same input, same output.
No API key, no network calls, nothing stored.

## Add it to Claude Code

```bash
claude mcp add underwrite -- npx tsx "/absolute/path/to/repo/mcp/server.ts"
```

Or run it here: `npm run mcp` (stdio). Check it: `npm run mcp:smoke`.

Other clients (Claude Desktop, Cursor…): command `npx`, args `["tsx", "/absolute/path/to/repo/mcp/server.ts"]`.

## Tools

| Tool | Use it to |
|---|---|
| `analyze_deal` | Get the full answer in one call: decision, grade, scorecard, quality of earnings, SBA financing, 5-year returns, stress tests, offer, structure, diligence, questions |
| `extract_deal_facts` | Cross-check your own reading of text or a local PDF (rules-based) |
| `underwrite_sba` | SBA structure and DSCR; what-ifs on price, seller note and cash %; fit against a buy box |
| `returns_model` | Year-by-year LBO, IRR, MOIC, value bridge (optionally at another price or cash amount) |
| `stress_test` | Downside cases and the breakeven revenue drop |
| `offer_price` | Opening offer, walk-away and the five anchors behind them |
| `screen_deals` | Sort up to 200 deals into worth a look / close / not for you against a buy box |
| `sba_affordability` | What a buyer's cash can buy |
| `industry_benchmarks` | SDE multiples and margins by industry (keys for `facts.industry`) |

Resources: `underwrite://methodology` (every assumption), `underwrite://benchmarks`.
Prompt: `ic_memo` (read a listing → `analyze_deal` → one-page investment-committee memo).

## Facts

Pass what you know; leave out what you don't. Never guess numbers. Money is annual USD.
`sde` is seller's discretionary earnings ("cash flow"). If only `ebitda` is known, the server
adds a manager's cost to get SDE; if there's no `askingPrice`, it models the industry median
price. Both are reported in `adjustments`.

```json
{ "facts": { "title": "Plumbing & drain company", "industry": "hvac_plumbing", "state": "FL",
  "askingPrice": 1250000, "revenue": 1780000, "sde": 412000, "ebitda": 318000,
  "yearEstablished": 2007, "employees": 10, "ownerInvolvement": "full_time", "revenueTrend": "growing" } }
```

Educational analysis, not investment, legal or tax advice. The code shares its engine with
Underwrite Scout and Deal Check (`src/lib/engine`, `src/lib/pe`, `src/lib/scout`).
