// The product line: three products on one engine. The lifecycle skills in
// .claude/skills read this to know what exists, where it lives and how to check it.
// Pure; safe anywhere.

export type ProductKey = "scout" | "check" | "mcp";
export type Stage = "idea" | "research" | "spec" | "build" | "verify" | "launched";

export interface Product {
  key: ProductKey;
  number: 1 | 2 | 3;
  name: string;
  oneLiner: string;
  who: string;
  /** The weekly or one-off job it does for that person. */
  job: string;
  stage: Stage;
  surfaces: string[];
  code: string[];
  spec: string;
  /** How to prove it works end to end. */
  verify: string[];
}

/** Shared by every product: change these once, all three change. */
export const SHARED_CORE = [
  "src/lib/engine/ (SBA 7(a) underwriting, valuation, flags, playbook)",
  "src/lib/pe/ (quality of earnings, returns model, stress tests, scorecard, offer suggestions)",
  "src/lib/scout/ (matching, piles, sources, where-to-look)",
  "src/lib/server/heuristic.ts (rules-based extraction) and src/lib/server/ai.ts (optional AI reading and memo)",
  "src/lib/config/ (SBA rules, industry benchmarks, regions, industry words)",
];

export const PRODUCTS: Product[] = [
  {
    key: "scout",
    number: 1,
    name: "Underwrite (the app)",
    oneLiner: "One buyer's deal search and pipeline: add the listings you get, see which fit, and work each deal from first look to closing.",
    who: "One person buying a small business, running the open-source app on their own computer",
    job: "Weekly triage of 20–40 listings and broker emails, then taking the best ones through talks, LOI, diligence and closing",
    stage: "verify",
    surfaces: ["/ (Today)", "/start", "/scout (Find deals)", "/deals (pipeline board)", "/deals/[id] (analysis, path, memo, LOI)", "/buy-box", "/settings"],
    code: ["src/app", "src/components", "src/lib/scout", "src/lib/server/db.ts", "src/lib/server/scoutDb.ts", "src/lib/server/pipeline.ts"],
    spec: "docs/09-single-user-review.md, docs/07-simple-workflow.md",
    verify: ["npm test", "Fresh data file: setup, load sample data, Find deals shows three piles, add a deal, move it to Owned", "Settings: remove sample data leaves an empty working app"],
  },
  {
    key: "check",
    number: 2,
    name: "Deal Check",
    oneLiner: "Paste a link, text, PDF or screenshot of one deal; get a private-equity analyst's answer.",
    who: "Anyone looking at one business for sale",
    job: "Is this one deal good, and what should I offer? Answered in a minute, then one click into the pipeline",
    stage: "build",
    surfaces: ["/check", "POST /api/check"],
    code: ["src/app/check", "src/components/check", "src/app/api/check", "src/lib/server/dealCheck.ts", "src/lib/pe"],
    spec: "docs/08-product-line.md",
    verify: ["npm test", "Open /check, Try an example, Check this deal: four steps and a verdict", "curl -F file=@teaser.pdf localhost:3100/api/check"],
  },
  {
    key: "mcp",
    number: 3,
    name: "Underwrite MCP",
    oneLiner: "Private-equity math for AI agents: the agent reads, we do the money math.",
    who: "Searchers and analysts using Claude or other agents; AI deal-sourcing tools; developers",
    job: "Give an agent trustworthy SBA, returns and offer math it shouldn't do in its head",
    stage: "build",
    surfaces: ["stdio MCP server: npm run mcp", "9 tools, 2 resources, 1 prompt"],
    code: ["mcp/server.ts", "mcp/tools.ts", "scripts/mcp-smoke.mts"],
    spec: "docs/08-product-line.md, mcp/README.md",
    verify: ["npm test (mcp/server.test.ts)", "npm run mcp:smoke"],
  },
];

export const productByKey = (k: ProductKey) => PRODUCTS.find((p) => p.key === k)!;
