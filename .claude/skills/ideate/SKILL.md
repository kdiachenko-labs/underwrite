---
name: ideate
description: Turn a product or feature idea for Underwrite (Scout, Deal Check, MCP, or a new product) into a one-page opportunity brief with a falsifiable bet and kill criteria. Use for "I have an idea", "should we build X", "brainstorm features for product N", or phase 1 of product-lifecycle.
---

# Ideate: the opportunity brief

Goal: decide whether an idea deserves research, in one page. Write `docs/ideas/<slug>.md`.

## Steps

1. **Name the person and the moment.** Who exactly (from `src/lib/products.ts` `who`, or new), and the moment they'd reach for this. "A first-time buyer, Sunday night, with a BizBuySell link open" beats "buyers".
2. **The job and today's workaround.** What they do now (spreadsheet, broker call, ChatGPT, nothing) and what it costs them (time, money, a bad deal).
3. **Evidence, 15 minutes max.** 2–4 web searches (`WebSearch`, standard mode): forums (Search Funder, Reddit r/smallbusiness, Acquiring Minds), competitors, pricing. Link every claim. Mark vendor marketing as such.
4. **Generate 3 options, not 1.** Smallest version, the obvious version, a bold version. Note which shared-core module each reuses.
5. **Pick one and write the bet:** "We believe <person> will <behaviour> because <reason>. We'll know when <measurable signal> within <time>."
6. **Kill criteria.** The result that would stop the work (e.g. "fewer than 3 of 5 real buyers finish setup unaided").
7. **Fit check against house rules** (product-lifecycle skill): no scraping, AI optional, no LLM money math. If the idea needs a rule broken, say so plainly.

## Brief template

```markdown
# <Idea> (<date>, product <N or new>)
**Person and moment:** …
**Job / workaround / cost:** …
**Evidence:** - claim ([source](url)) …
**Options:** 1. smallest … 2. obvious … 3. bold …
**Bet:** We believe … We'll know when …
**Kill criteria:** …
**Reuses:** src/lib/… · **New:** …
**Next:** user-research on <question>
```
