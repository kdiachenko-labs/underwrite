// Starts the real MCP server over stdio, as Claude Code would, and calls two tools.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "smoke", version: "1" });
await client.connect(new StdioClientTransport({ command: "npx", args: ["tsx", "mcp/server.ts"], stderr: "inherit" }));
const tools = (await client.listTools()).tools.map((t) => t.name);
console.log(`tools (${tools.length}): ${tools.join(", ")}`);
const r = await client.callTool({ name: "analyze_deal", arguments: { facts: { title: "Pest control route, Raleigh", industry: "pest_control", state: "NC", askingPrice: 1_600_000, revenue: 1_500_000, sde: 480_000, recurringRevenue: true, revenueTrend: "growing", ownerInvolvement: "part_time", yearEstablished: 2009, employees: 12 } } });
const out = JSON.parse((r.content as { text: string }[])[0].text);
console.log(`analyze_deal: ${out.decisionLabel} · grade ${out.grade} · IRR ${Math.round(out.returns.irr * 100)}% · open ${out.offer.openingOffer} · walk away ${out.offer.walkAway}`);
await client.close();
