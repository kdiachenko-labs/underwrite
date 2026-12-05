import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { buildServer } from "./server";

const plumbing = { title: "Plumbing & drain company, Tampa", industry: "hvac_plumbing", state: "FL", askingPrice: 1_250_000, revenue: 1_780_000, sde: 412_000, ebitda: 318_000, yearEstablished: 2007, employees: 10, ownerInvolvement: "full_time", revenueTrend: "growing" };

async function connect() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const server = buildServer();
  const client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}
const body = (r: unknown) => JSON.parse((r as { content: { text: string }[] }).content[0].text);

describe("Underwrite MCP server", () => {
  it("lists its tools, resources and prompt", async () => {
    const c = await connect();
    const tools = (await c.listTools()).tools.map((t) => t.name);
    expect(tools).toEqual(expect.arrayContaining(["extract_deal_facts", "analyze_deal", "underwrite_sba", "returns_model", "stress_test", "offer_price", "screen_deals", "sba_affordability", "industry_benchmarks"]));
    expect((await c.listResources()).resources.map((r) => r.uri)).toContain("underwrite://methodology");
    expect((await c.listPrompts()).prompts.map((p) => p.name)).toContain("ic_memo");
  });

  it("runs a full Deal Check from an agent's facts", async () => {
    const c = await connect();
    const r = body(await c.callTool({ name: "analyze_deal", arguments: { facts: plumbing } }));
    expect(r.decision).toBe("good");
    expect(r.returns.irr).toBeGreaterThan(0.18);
    expect(r.offer.openingOffer).toBeLessThanOrEqual(r.offer.walkAway);
    expect(r.scorecard).toHaveLength(7);
  });

  it("screens a batch into piles, and reports bad input as a tool error", async () => {
    const c = await connect();
    const r = body(await c.callTool({ name: "screen_deals", arguments: { deals: [plumbing, { ...plumbing, title: "Ohio shop", state: "OH" }, { title: "Bar", industry: "restaurant", state: "CA", askingPrice: 9_000_000, sde: 100_000 }], buy_box: { liquidCash: 250_000, states: ["FL"], industries: ["hvac_plumbing"] } } }));
    expect(r.counts).toEqual({ worth_a_look: 1, close: 1, not_for_you: 1 });
    const bad = await c.callTool({ name: "stress_test", arguments: { facts: { title: "No numbers" } } });
    expect(bad.isError).toBe(true);
  });

  it("extracts facts from text", async () => {
    const c = await connect();
    const r = body(await c.callTool({ name: "extract_deal_facts", arguments: { text: "Asking Price: $950,000\nGross Revenue (2025): $2,100,000\nCash Flow: $310,000\nCommercial janitorial company in Columbus, OH" } }));
    expect(r.facts).toMatchObject({ askingPrice: 950_000, revenue: 2_100_000, sde: 310_000 });
  });
});
