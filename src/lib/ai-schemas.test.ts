import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { FactsExtractionSchema, normalizeExtractedFacts, ReviewSchema } from "./ai-schemas";
import { aiErrorMessage, AiUnavailableError, extractJsonFromText } from "./server/ai";

describe("Anthropic Structured Output schemas", () => {
  it("keeps FactsExtractionSchema well under Anthropic's 16-union-parameter limit", () => {
    const schema = zodOutputFormat(FactsExtractionSchema).schema as {
      $defs?: Record<string, unknown>;
      properties: Record<string, Record<string, unknown>>;
      required?: string[];
    };
    const propNames = Object.keys(schema.properties);
    const unionProps = propNames.filter((k) => {
      const p = schema.properties[k];
      return Array.isArray(p.type) || "anyOf" in p || "oneOf" in p;
    });
    // Anthropic caps strict structured-output schemas at 16 union-type parameters.
    expect(unionProps.length).toBeLessThanOrEqual(16);
    expect(unionProps.length).toBe(9);
    expect(schema.$defs).toBeUndefined();
    expect(schema.required?.length).toBe(propNames.length);
  });

  it("keeps ReviewSchema free of union-type bloat", () => {
    const schema = zodOutputFormat(ReviewSchema).schema as {
      properties: Record<string, Record<string, unknown>>;
    };
    const unionProps = Object.keys(schema.properties).filter((k) => {
      const p = schema.properties[k];
      return Array.isArray(p.type) || "anyOf" in p || "oneOf" in p;
    });
    expect(unionProps.length).toBe(0);
  });

  it("normalizes compact extracted facts back into DealFacts", () => {
    const facts = normalizeExtractedFacts(
      {
        title: "  Established HVAC Shop  ",
        industry: "hvac_plumbing",
        industryLabel: " Residential HVAC ",
        city: "Austin",
        state: "tx",
        askingPrice: 650000,
        revenue: 1200000,
        sde: 240000,
        ebitda: null,
        yearEstablished: 2012,
        employees: 0,
        realEstateIncluded: "no",
        inventoryIncluded: "yes",
        inventoryValue: 25000,
        ffeValue: 80000,
        sellerFinancingOffered: "unknown",
        sellerFinancingNotes: "   ",
        reasonForSelling: "Retirement",
        ownerInvolvement: "full_time",
        revenueTrend: "growing",
        recurringRevenue: "yes",
        customerConcentrationPct: null,
        homeBased: "no",
        franchise: "unknown",
        leaseInfo: "",
        summary: "  Profitable residential HVAC business.  ",
        listedBy: "",
      },
      "https://example.com/listing",
    );

    expect(facts.title).toBe("Established HVAC Shop");
    expect(facts.state).toBe("TX");
    expect(facts.employees).toBe(0);
    expect(facts.realEstateIncluded).toBe(false);
    expect(facts.inventoryIncluded).toBe(true);
    expect(facts.sellerFinancingOffered).toBeNull();
    expect(facts.sellerFinancingNotes).toBeNull();
    expect(facts.recurringRevenue).toBe(true);
    expect(facts.franchise).toBeNull();
    expect(facts.leaseInfo).toBeNull();
    expect(facts.listedBy).toBeNull();
    expect(facts.sourceUrl).toBe("https://example.com/listing");
  });
});

describe("aiErrorMessage", () => {
  it("surfaces Anthropic's actual error detail on 400 BadRequestError", () => {
    const err = new Anthropic.BadRequestError(
      400,
      { type: "error", error: { type: "invalid_request_error", message: "Schema has too many union types" } },
      undefined,
      new Headers(),
    );
    expect(aiErrorMessage(err)).toBe("AI service error (400): Schema has too many union types");
  });

  it("shows a helpful message for low credit balance errors", () => {
    const err = new Anthropic.BadRequestError(
      400,
      { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } },
      undefined,
      new Headers(),
    );
    expect(aiErrorMessage(err)).toContain("no credits");
  });

  it("falls back to raw message text if APIError body is non-JSON", () => {
    const err = new Anthropic.BadRequestError(400, undefined, "Bad request payload", new Headers());
    expect(aiErrorMessage(err)).toBe("AI service error (400): Bad request payload");
  });

  it("handles AuthenticationError, RateLimitError, and AiUnavailableError", () => {
    expect(aiErrorMessage(new AiUnavailableError("No ANTHROPIC_API_KEY configured"))).toBe("No ANTHROPIC_API_KEY configured");
    expect(aiErrorMessage(new Anthropic.AuthenticationError(401, { error: { message: "invalid x-api-key" } }, undefined, new Headers()))).toContain("API key was rejected");
    expect(aiErrorMessage(new Anthropic.RateLimitError(429, { error: { message: "rate limit" } }, undefined, new Headers()))).toContain("rate limit");
  });
});

describe("extractJsonFromText", () => {
  it("parses raw JSON, fenced JSON, and JSON surrounded by prose", () => {
    expect(extractJsonFromText('{"a":1}')).toEqual({ a: 1 });
    expect(extractJsonFromText("```json\n{\"a\":2}\n```")).toEqual({ a: 2 });
    expect(extractJsonFromText("Here is the JSON:\n{\"a\":3}\nThanks!")).toEqual({ a: 3 });
  });
});
