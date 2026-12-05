---
name: user-research
description: Research users for an Underwrite product - real-world evidence from the web plus clearly labelled virtual-user (role-play) sessions against the real app and real deals. Use for "run user research", "test with personas", "will people use it", "is this confusing", or phase 2 of product-lifecycle.
---

# User research

Two layers, always kept apart:

- **Real evidence** (web, real deals, real app output). Link everything.
- **Role-play** (Claude playing personas). Hypotheses only. Say so at the top of every file and in every summary.

## Steps

1. **Question first.** One question the research must answer (from the idea brief's bet). Write it at the top.
2. **Real evidence.** 2–4 searches. Look for behaviour (what people do and pay for), not opinions.
3. **Personas.** Reuse `research/virtual-users/personas.json` and `scout-personas.json`; add one only if a segment is missing. Each needs: goal, money, experience, patience, what makes them quit.
4. **Run against the real thing.** Each persona goes through the actual flow, page by page (use the browser pane or the real functions in a vitest file under `research/`). Use real inputs: a real listing pasted by the user, or `src/lib/data/examples.ts`. Never commit real listings, newsletter content or anyone's personal details: keep them outside the repo. Record what the app actually output.
5. **Measure the same things every round:** time to first useful result, concepts met before it, where they stopped, whether they'd come back (and what would bring them back), and what they misunderstood.
6. **Write it up** in `research/<slug>/study.md`: question, real evidence, protocol, a table per round, what it says, what to change. If you change the product, run a second round on the new version and compare.
7. **Propose the real test.** The cheapest test with real people that would confirm or kill the hypothesis, with a pass bar (e.g. "4 of 5 reach a verdict in under 2 minutes unaided").

## Rules

- Never present role-play numbers as data. "Hypothesis" in the summary, every time.
- If the app's real output contradicts the persona's expectation, the app's output wins: record it.
- Bugs found during research get fixed (or listed) before the next round.
