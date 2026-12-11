import { describe, expect, it } from "vitest";
import { defaultCatalog, getModel, PROVIDER_INFO } from "../../catalog";
import { effectiveRates, planCost } from "../cost";
import { line } from "./helpers";

describe("planCost", () => {
  it("prices a plain workload from the published per-token rates", () => {
    // GPT-6.1 Terra: $1 in / $5 out per 1M.
    // 100k req x (1,000 in x $1 + 200 out x $5) / 1M = $200
    const l = line({ provider: "openai", modelId: "gpt-6.1-terra", avgInputTokens: 1_000, avgOutputTokens: 200 });
    const cost = planCost(l, { primaryModelId: "gpt-6.1-terra", cache: false, batch: false }, defaultCatalog);
    expect(cost).toBeCloseTo(200, 6);
  });

  it("switches to long-context prices above the provider threshold", () => {
    const haiku = getModel("claude-haiku-5-5")!;
    const short = effectiveRates(haiku, PROVIDER_INFO.anthropic, 50_000);
    const long = effectiveRates(haiku, PROVIDER_INFO.anthropic, 150_000);
    expect(short.input).toBe(0.1);
    expect(long.input).toBe(0.5);
    expect(long.output).toBe(2.5);
  });
});

describe("DeepSeek time-of-day pricing", () => {
  it("blends peak and off-peak for real-time traffic and treats off-peak as the batch lever", () => {
    const flash = getModel("deepseek-flash")!;
    const r = effectiveRates(flash, PROVIDER_INFO.deepseek, 1_000);
    // 35 peak hours at 1.0 + 133 off-peak hours at 0.5, over 168 hours
    const blend = (35 + 133 * 0.5) / 168;
    expect(r.input).toBeCloseTo(0.3 * blend, 10);
    expect(r.batchDiscount).toBeCloseTo(1 - 0.5 / blend, 10);
    // Moving traffic fully off-peak should land exactly on the off-peak price.
    expect(r.input * (1 - r.batchDiscount)).toBeCloseTo(0.15, 10);
  });
});
