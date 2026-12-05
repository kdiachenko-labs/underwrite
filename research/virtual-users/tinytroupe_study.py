"""
Virtual-user validation study for Underwrite, built on Microsoft TinyTroupe
(https://github.com/microsoft/TinyTroupe).

Two parts:
  A. 10 hand-written personas (personas.json) each see Underwrite's REAL output
     for their own deal (engine-outputs.json, produced by run.test.ts) and are
     interviewed with a fixed protocol.
  B. A sampled population of 40 US prospective business buyers rates the
     concept and price (Yes / Maybe / No) — a TinyTroupe market-research run.

Needs an LLM: TinyTroupe supports OpenAI, Azure OpenAI and Ollama.
  1. pip install git+https://github.com/microsoft/TinyTroupe.git@main
  2. Put a config.ini next to this file, e.g.
        [OpenAI]
        API_TYPE=openai          # or: ollama
        MODEL=gpt-5-mini         # or an Ollama model, e.g. qwen3:14b
     and export OPENAI_API_KEY=...   (not needed for Ollama)
  3. python tinytroupe_study.py   -> writes results/*.json and results/*.csv

Simulated people are a way to sharpen hypotheses, not evidence of demand.
Treat the output as input for real customer interviews.
"""

import json
import os
import sys
from pathlib import Path

import pandas as pd
from tinytroupe import control
from tinytroupe.agent import TinyPerson
from tinytroupe.environment import TinyWorld
from tinytroupe.extraction import ResultsExtractor
from tinytroupe.factory import TinyPersonFactory

HERE = Path(__file__).parent
OUT = HERE / "results"
OUT.mkdir(exist_ok=True)

CONCEPT = """
Underwrite is a web app for people buying a small US business (usually $250k-$5M, with an SBA 7(a) loan and a seller note).
You paste any listing — a BizBuySell link, broker email or CIM excerpt — or up to 10 at once. In under a minute it gives:
a verdict (Pursue / Dig deeper / Pass); a full SBA financing model with your cash, the seller note, monthly payments and
debt-service coverage (DSCR); the price vs typical multiples for the industry; how well the deal fits your own buy box
(cash, price range, industries, states, owner role); red flags; questions to ask the broker; a one-page memo for your lender;
and a draft letter of intent. First-time buyers get everything explained in plain English.
"""

PROTOCOL = [
    "On a scale of 1-5, how painful is it today to work out whether a business listing is worth pursuing? What do you use now?",
    "Here is what Underwrite said about the deal you are looking at:\n{report}\nWhat is your honest first reaction? Do you trust the numbers? What is wrong or missing?",
    "Would you paste your next listing into it next week? Answer 1-5 and say why.",
    "Would you pay for it: $0 only / $19 a month / $49 a month / $99 a month / per-deal instead? Pick one and explain.",
    "Where would you most likely discover a tool like this (be specific: a community, podcast, person, search, lender...)?",
    "What is the single biggest reason you would NOT use it?",
]

FIELDS = ["pain_1to5", "current_workaround", "trusts_numbers", "missing_or_wrong", "reuse_1to5",
          "willingness_to_pay", "discovery_channel", "top_objection"]


def report_text(o: dict) -> str:
    return (
        f"Verdict: {o['verdict']} ({'; '.join(o['reasons'])}). Buy-box fit {o['fit']}/100. "
        f"Price multiple {o['multiple']:.2f}x SDE vs typical {o['benchmark']['low']}-{o['benchmark']['high']}x. "
        f"DSCR {o['dscr']:.2f}x. Cash to close ${o['cashToClose']:,}. Cash left after debt and your salary ${o['cashAfterDebt']:,}/yr. "
        f"Max price that still hits 1.25x DSCR: ${o['maxPriceAt125'] or 0:,}. Red flags: {' | '.join(o['flags']) or 'none'}. "
        f"Suggested broker questions: {' / '.join(o['brokerQuestions'][:5])}."
    )


def part_a():
    personas = json.loads((HERE / "personas.json").read_text())
    outputs = {o["id"]: o for o in json.loads((HERE / "engine-outputs.json").read_text())}
    rows = []
    for p in personas:
        agent = TinyPerson(p["name"])
        agent.define("age", p["age"])
        agent.define("nationality", "American" if p["id"] != "andrei" else "Russian-born U.S. permanent resident")
        agent.define("occupation", {"title": p["segment"], "description": p["bio"]})
        agent.define("deal_being_considered", p["deal"])
        agent.define("style", "Honest and specific. Skeptical of software that over-promises. Says no when something is not useful.")

        agent.listen_and_act(f"An interviewer introduces a product:\n{CONCEPT}")
        report = report_text(outputs[p["id"]])
        for q in PROTOCOL:
            agent.listen_and_act(q.format(report=report))

        extractor = ResultsExtractor(
            extraction_objective="Summarize the interviewee's answers to the product interview.",
            situation="A prospective small-business buyer (or lender/broker) was interviewed about Underwrite after seeing its analysis of their own deal.",
            fields=FIELDS,
            fields_hints={"pain_1to5": "integer 1-5", "reuse_1to5": "integer 1-5",
                          "willingness_to_pay": "one of: $0, $19, $49, $99, per-deal"},
        )
        r = extractor.extract_results_from_agent(agent) or {}
        r.update({"id": p["id"], "segment": p["segment"], "verdict_shown": outputs[p["id"]]["verdict"]})
        rows.append(r)
    pd.DataFrame(rows).to_csv(OUT / "part_a_interviews.csv", index=False)
    (OUT / "part_a_interviews.json").write_text(json.dumps(rows, indent=2))
    return rows


def part_b(n=40):
    factory = TinyPersonFactory(
        context="Market research among Americans who are actively looking to buy an existing small business in the next 12 months.",
        sampling_space_description=(
            "U.S. adults actively searching to acquire a small business: first-time buyers from corporate jobs, "
            "experienced owner-acquirers, self-funded and traditional searchers, career-changing executives, "
            "under-capitalized aspiring buyers, strategic add-on buyers. Vary age, region, liquid capital ($20k-$2M), "
            "industry interests, financial literacy and attitude to software tools."
        ),
        total_population_size=n,
    )
    people = factory.generate_people(n, verbose=False)
    world = TinyWorld("Prospective business buyers", people, broadcast_if_no_target=False)
    world.broadcast(f"We are testing a new product.\n{CONCEPT}\nThe paid plan is $39/month (3 free analyses a month). "
                    "Would you sign up for the paid plan in the next 3 months? Answer Yes, No or Maybe, and explain in two sentences.")
    world.run(1)
    extractor = ResultsExtractor(
        extraction_objective="Find whether the person would subscribe. Yes, No or Maybe.",
        situation="Agent was asked whether they would pay $39/month for Underwrite.",
        fields=["response", "justification", "liquid_capital", "experience"],
        fields_hints={"response": "Exactly 'Yes', 'No', 'Maybe' or 'N/A'."},
    )
    df = pd.DataFrame(extractor.extract_results_from_agents(people))
    df.to_csv(OUT / "part_b_population.csv", index=False)
    print(df["response"].value_counts(normalize=True))
    return df


if __name__ == "__main__":
    control.begin(str(OUT / "underwrite_study.cache.json"))
    part_a()
    control.checkpoint()
    if "--skip-population" not in sys.argv:
        part_b()
    control.end()
