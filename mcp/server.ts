#!/usr/bin/env -S npx tsx
// Underwrite MCP server (stdio). Run: npm run mcp
// Add to Claude Code:  claude mcp add underwrite -- npx tsx /path/to/repo/mcp/server.ts

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import * as t from "./tools";

const json = (v: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(v, null, 1) }] });
const fail = (e: unknown) => ({ isError: true, content: [{ type: "text" as const, text: e instanceof Error ? e.message : String(e) }] });
const safe = <A,>(fn: (a: A) => unknown | Promise<unknown>) => async (a: A) => {
  try {
    return json(await fn(a));
  } catch (e) {
    return fail(e);
  }
};
const RO = { readOnlyHint: true, openWorldHint: false } as const;
const facts = t.schemas.factsInput.describe("What you know about the business. Leave out what you don't know; never guess numbers.");

export function buildServer(): McpServer {
  const server = new McpServer(
    { name: "underwrite", version: t.VERSION },
    { instructions: "Private-equity math for US small-business acquisitions (Main Street, SBA 7(a)). You read the listing, CIM or email; these tools do the money math. Start with analyze_deal for a full answer, or use the step tools. Quote numbers from tool output; don't compute your own. Read underwrite://methodology for the assumptions." },
  );

  server.registerTool("extract_deal_facts", {
    title: "Extract deal facts",
    description: "Rules-based extraction of price, revenue, SDE, EBITDA, location, owner role and more from listing text or a local PDF. You can usually read better yourself: use this as a cross-check, then pass corrected facts to analyze_deal.",
    inputSchema: { text: z.string().optional().describe("Listing, teaser, email or CIM text"), pdf_path: z.string().optional().describe("Absolute path to a local PDF with selectable text") },
    annotations: RO,
  }, safe(t.extractDealFacts));

  server.registerTool("analyze_deal", {
    title: "Full Deal Check (all four steps)",
    description: "One call: SBA underwriting, quality of earnings, 5-year returns (IRR/MOIC), stress tests, a 7-line PE scorecard with a grade, and suggestions (opening offer, walk-away price, structure, diligence list, questions). Returns a decision: good, good_at_lower_price, risky, pass or insufficient.",
    inputSchema: { facts, cash: z.number().optional().describe("Buyer's cash for the down payment; default the standard 10%") },
    annotations: RO,
  }, safe(t.analyzeDealTool));

  server.registerTool("underwrite_sba", {
    title: "SBA 7(a) underwriting",
    description: "Sources and uses, SBA loan, rate, payments, DSCR, cash left after debt, valuation vs industry multiples and rule-based red flags. Pass a buy_box to also score fit against the buyer's criteria; override price, seller note or cash % to test structures.",
    inputSchema: { facts, buy_box: t.schemas.buyBoxInput.optional(), price: z.number().optional(), seller_note_pct: z.number().optional(), buyer_cash_pct: z.number().optional() },
    annotations: RO,
  }, safe(t.underwriteSba));

  server.registerTool("returns_model", {
    title: "5-year returns model (LBO)",
    description: "Year-by-year cash flow, debt paydown, taxes and cash to the owner-investor, a sale in year 5 with no multiple expansion, IRR, MOIC and a value bridge. Optionally at a different price or cash amount.",
    inputSchema: { facts, price: z.number().optional(), cash: z.number().optional() },
    annotations: RO,
  }, safe(t.returnsModel));

  server.registerTool("stress_test", {
    title: "Downside stress tests",
    description: "DSCR under revenue −10% and −20%, rates +2 points, higher manager cost, losing the top customer, and a combined downside; plus the revenue drop at which the loans stop being covered.",
    inputSchema: { facts },
    annotations: RO,
  }, safe(t.stressTest));

  server.registerTool("offer_price", {
    title: "Offer price and structure",
    description: "Opening offer and walk-away price from five anchors (industry median, careful DSCR, lender DSCR, 25% and 18% IRR), plus seller note, transition, working capital, non-compete and diligence suggestions.",
    inputSchema: { facts },
    annotations: RO,
  }, safe(t.offerPrice));

  server.registerTool("screen_deals", {
    title: "Screen many deals against a buy box",
    description: "Sort a batch of deals into worth_a_look, close (missed by one thing) and not_for_you, with the reason for each. The same engine as Underwrite Scout.",
    inputSchema: { deals: z.array(facts).min(1).max(200), buy_box: t.schemas.buyBoxInput },
    annotations: RO,
  }, safe(t.screenDeals));

  server.registerTool("sba_affordability", {
    title: "What can this cash buy?",
    description: "Highest price a buyer's cash supports with an SBA loan (10% down), with a standby seller note, and the cash flow needed to carry it.",
    inputSchema: { cash: z.number(), reserve: z.number().optional(), salary: z.number().optional() },
    annotations: RO,
  }, safe(t.sbaAffordability));

  server.registerTool("industry_benchmarks", {
    title: "Industry multiples and margins",
    description: "SDE multiple range (low/median/high) and typical SDE margin by industry. Omit industry to list all keys.",
    inputSchema: { industry: z.string().optional() },
    annotations: RO,
  }, safe(t.industryBenchmarks));

  server.registerResource("methodology", "underwrite://methodology", { title: "Methodology and assumptions", mimeType: "text/markdown" }, async (uri) => ({ contents: [{ uri: uri.href, text: t.methodology() }] }));
  server.registerResource("benchmarks", "underwrite://benchmarks", { title: "Industry benchmarks", mimeType: "application/json" }, async (uri) => ({ contents: [{ uri: uri.href, text: JSON.stringify(t.industryBenchmarks({}), null, 1) }] }));

  server.registerPrompt("ic_memo", {
    title: "Investment-committee memo",
    description: "Write a one-page IC memo on a small business for sale, with every number from the tools.",
    argsSchema: { listing: z.string().describe("The listing, teaser or CIM text") },
  }, ({ listing }) => ({
    messages: [{
      role: "user",
      content: { type: "text", text: `Read this listing and extract the facts yourself (don't guess numbers). Call analyze_deal with them. Then write a one-page investment-committee memo: thesis, why it could work, why it could fail, what has to be true, the offer and structure, and the questions to ask. Use only numbers from the tool output.\n\n<listing>\n${listing}\n</listing>` },
    }],
  }));

  return server;
}

const isMain = process.argv[1] && /mcp[\\/]server\.ts$/.test(process.argv[1]);
if (isMain) {
  buildServer()
    .connect(new StdioServerTransport())
    .catch((e) => {
      console.error("Underwrite MCP failed to start:", e);
      process.exit(1);
    });
}
