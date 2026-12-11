import { describe, expect, it } from "vitest";
import { MODELS, PROVIDERS, PROVIDER_INFO } from ".";
import { BENCHMARKS, tierFor } from "./tiers";

describe("catalog", () => {
  it("covers flagship, mid and smallest for every provider (DeepSeek has no mid model)", () => {
    for (const p of PROVIDERS) {
      const sizes = new Set(MODELS.filter((m) => m.provider === p && !m.legacy).map((m) => m.sizeClass));
      expect(sizes.has("flagship"), `${p} flagship`).toBe(true);
      expect(sizes.has("small"), `${p} small`).toBe(true);
      if (p !== "deepseek") expect(sizes.has("mid"), `${p} mid`).toBe(true);
    }
  });

  it("traces every price to an official https URL with a check date, and every model to a tier source", () => {
    for (const m of MODELS) {
      expect(m.sourceUrl).toMatch(/^https:\/\//);
      expect(m.checkedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(m.sourceUrl).toBe(PROVIDER_INFO[m.provider].pricingUrl);
      const b = BENCHMARKS[m.id];
      expect(b, `benchmark entry for ${m.id}`).toBeDefined();
      expect(b.aaIndex !== undefined || b.judgement !== undefined).toBe(true);
    }
  });

  it("promotes easy tasks and demotes agentic work for non-frontier models", () => {
    expect(tierFor("claude-haiku-5-5", "chat")).toBe("basic");
    expect(tierFor("claude-haiku-5-5", "classification")).toBe("strong");
    expect(tierFor("claude-haiku-5-5", "agentic")).toBe("limited");
    expect(tierFor("claude-opus-5-5", "agentic")).toBe("frontier");
  });
});
