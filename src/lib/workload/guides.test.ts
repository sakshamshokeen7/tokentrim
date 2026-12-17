import { describe, expect, it } from "vitest";
import { PROVIDER_INFO } from "../catalog";
import { guideFor } from "./guides";

const plan = (primaryModelId: string) => ({ primaryModelId, cache: true, batch: true });

describe("guideFor", () => {
  it("links each change to the docs of the provider it happens on", () => {
    expect(guideFor("caching", plan("gpt-6.2-sol"))?.url).toBe(PROVIDER_INFO.openai.cachingUrl);
    expect(guideFor("batch", plan("claude-opus-5-5"))?.url).toBe(PROVIDER_INFO.anthropic.batchUrl);
    expect(guideFor("downgrade", plan("gpt-6.2-sol"))).toEqual({
      text: "GPT-6.2 Sol's model page",
      url: "https://developers.openai.com/api/docs/models/gpt-6.2-sol",
    });
  });

  it("points DeepSeek users to off-peak prices, since DeepSeek has no Batch API", () => {
    expect(guideFor("batch", plan("deepseek-v4-pro"))).toEqual({
      text: "DeepSeek's off-peak prices",
      url: PROVIDER_INFO.deepseek.pricingUrl,
    });
  });

  it("has no link for routing or for a model it doesn't know", () => {
    expect(guideFor("routing", plan("gpt-6.2-sol"))).toBeUndefined();
    expect(guideFor("caching", plan("gpt-retired"))).toBeUndefined();
  });
});
