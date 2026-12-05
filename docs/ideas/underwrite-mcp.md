# Underwrite MCP: PE math for AI agents (2026-11-30, product 3)

**Person and moment:** a searcher or analyst who already works in Claude (or another agent), with a CIM in the chat, asking "run an LBO on this" or "what should I offer?".

**Job / workaround / cost:** the agent does the arithmetic in its head: amortisation, DSCR, IRR. It sounds right and is often wrong, and nobody can audit it. Cost: a wrong number quoted to a broker or lender.

**Evidence:**
- Private-markets MCP servers today are data servers: PitchBook, Preqin, DealRoom, ListAlpha ([Affinity](https://www.affinity.co/blog/essential-mcps-private-capital), [Preqin MCP](https://preqin.com/our-products/preqin-mcp), [Grata](https://grata.com/resources/what-are-mcp-servers-why-do-they-matter-for-dealmakers)).
- LBO "skills" for agents exist as prompts, not calculators ([TypingMind agentii-ai-lbo](https://www.typingmind.com/skills/agentii-ai-lbo)). We found no MCP server doing Main Street SBA + returns math.

**Options:** 1. smallest: one `analyze_deal` tool. 2. obvious: the four steps as separate tools plus batch screening, deterministic, local stdio. 3. bold: hosted MCP with API keys, per-call pricing, and listing-feed tools.

**Bet:** We believe agent users will call these tools instead of letting the model do the math, because the numbers are consistent, explainable and match what an SBA lender runs. We'll know when 3 searchers analyse a real CIM through it and quote the numbers to a broker or lender.

**Kill criteria:** agents don't pick the tools without being told (tool descriptions fail), or users don't trust them more than the model's own math.

**Reuses:** the whole engine (`src/lib/engine`, `src/lib/pe`, `src/lib/scout`), `heuristic.ts`. **New:** `mcp/server.ts`, `mcp/tools.ts`.

**Next:** in-process and stdio smoke tests; then 3 real users.
