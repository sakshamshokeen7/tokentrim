import { describe, expect, it } from "vitest";
import { defaultCatalog, getModel, MODELS, PROVIDER_INFO } from "../../catalog";
import { tierRank, type Catalog, type ModelInfo } from "../../catalog/types";
import { fitsContext, listCost } from "../cost";
import { analyzeLine, analyzeWorkload, classifyOutcome, REQUIRED_TIER } from "../recommend";
import { line } from "./helpers";

const fixtureModel = (m: Partial<ModelInfo> & Pick<ModelInfo, "id" | "provider" | "prices">): ModelInfo => ({
  name: m.id,
  sizeClass: "mid",
  context: { window: 1_000_000, sourceUrl: "https://example.com", checkedDate: "2026-12-11" },
  sourceUrl: "https://example.com",
  checkedDate: "2026-12-11",
  ...m,
});

describe("top-3 ranking", () => {
  it("ranks a model with cheap caching above one with a lower list price", () => {
    const catalog: Catalog = {
      providers: PROVIDER_INFO,
      tierOf: () => "frontier",
      models: [
        fixtureModel({ id: "current", provider: "openai", sizeClass: "flagship", prices: { input: 10, output: 10 } }),
        // Lowest list price, but no cache pricing at all.
        fixtureModel({ id: "low-list", provider: "together", prices: { input: 1, output: 1 } }),
        // Higher list price, very cheap cache reads.
        fixtureModel({
          id: "cheap-cache",
          provider: "anthropic",
          prices: { input: 1.5, output: 1, cacheRead: 0.05, cacheWrite: 1.875 },
        }),
      ],
    };
    const l = line({
      provider: "openai",
      modelId: "current",
      taskType: "classification",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      repeatedPrefixShare: 0.9,
    });

    expect(listCost(l, "low-list", catalog)).toBeLessThan(listCost(l, "cheap-cache", catalog));

    const r = analyzeLine(l, catalog);
    expect(r.recommendedModelId).toBe("cheap-cache");
    expect(r.options.map((o) => o.modelId)).toEqual(["cheap-cache", "low-list", "current"]);
    expect(r.options[2].isCurrent).toBe(true);
  });

  it("returns at most three options, cheapest first", () => {
    const r = analyzeLine(line({ qualityNeed: "cheapest_that_works", taskType: "summarisation" }));
    expect(r.options.length).toBeLessThanOrEqual(3);
    const costs = r.options.map((o) => o.monthlyCost);
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
  });
});

describe("recommendations stay defensible", () => {
  it("never recommends a legacy model, a model below the bar, or one pricier than today at list", () => {
    for (const m of MODELS) {
      for (const need of ["must_stay_frontier", "good_enough", "cheapest_that_works"] as const) {
        const l = line({ provider: m.provider, modelId: m.id, qualityNeed: need, taskType: "rag" });
        const r = analyzeLine(l);
        if (r.recommendedModelId === m.id) continue;
        const rec = MODELS.find((x) => x.id === r.recommendedModelId)!;
        expect(rec.legacy).toBeFalsy();
        expect(tierRank(defaultCatalog.tierOf(rec.id, "rag"))).toBeGreaterThanOrEqual(tierRank(REQUIRED_TIER[need]));
        expect(listCost(l, rec.id, defaultCatalog)).toBeLessThanOrEqual(listCost(l, m.id, defaultCatalog));
      }
    }
  });

  it("says so honestly when the setup is already efficient", () => {
    const l = line({
      provider: "mistral",
      modelId: "ministral-3b-2512",
      taskType: "classification",
      qualityNeed: "cheapest_that_works",
      requestsPerMonth: 10_000,
      avgInputTokens: 300,
      avgOutputTokens: 20,
    });
    const report = analyzeWorkload([l]);
    expect(report.totals.monthlySavings).toBeCloseTo(0, 9);
    expect(report.outcome).toBe("already_efficient");
    expect(report.lines[0].reason).toMatch(/already the cheapest/);
  });

  it("applies Meterline's 20% after every self-serve lever", () => {
    const report = analyzeWorkload([line({ requestsPerMonth: 2_000_000 })]);
    expect(report.totals.withMeterlineMonthly).toBeCloseTo(report.totals.selfServeMonthly * 0.8, 6);
  });

  it("maps savings to the results-page outcome thresholds", () => {
    expect(classifyOutcome(1_500)).toBe("high_savings");
    expect(classifyOutcome(400)).toBe("moderate_savings");
    expect(classifyOutcome(49.99)).toBe("already_efficient");
  });
});

describe("long prompts", () => {
  const longJob = (avgInputTokens: number) =>
    line({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      taskType: "summarisation",
      qualityNeed: "cheapest_that_works",
      requestsPerMonth: 1_000,
      avgInputTokens,
      avgOutputTokens: 400,
    });

  it("never suggests or routes to a model the prompt doesn't fit in", () => {
    for (const taskType of ["summarisation", "chat", "rag"] as const) {
      for (const avgInputTokens of [100_000, 256_000, 900_000]) {
        const r = analyzeLine({ ...longJob(avgInputTokens), taskType });
        const ids = [...r.options.map((o) => o.modelId), r.plan.routed?.modelId].filter((id) => id !== undefined);
        for (const id of ids) {
          expect(getModel(id)!.context.window, `${id} at ${avgInputTokens}`).toBeGreaterThanOrEqual(avgInputTokens + 400);
        }
      }
    }
  });

  it("counts the response as well as the prompt", () => {
    const small = getModel("ministral-3b-2512")!;
    const l = line({ avgInputTokens: small.context.window - 100, avgOutputTokens: 100 });
    expect(fitsContext(small, l)).toBe(true);
    expect(fitsContext(small, { ...l, avgOutputTokens: 101 })).toBe(false);
  });

  it("respects a separate prompt limit", () => {
    expect(fitsContext(getModel("gpt-6-luna")!, line({ avgInputTokens: 930_000, avgOutputTokens: 100 }))).toBe(false);
  });

  it("stops picking a 3B model once prompts pass 32K tokens, and says why", () => {
    expect(analyzeLine(longJob(32_000)).recommendedModelId).toBe("ministral-3b-2512");
    const r = analyzeLine(longJob(32_001));
    expect(r.recommendedModelId).not.toBe("ministral-3b-2512");
    expect(r.warnings.join(" ")).toMatch(/less accurate on prompts over 32,000 tokens/);
  });

  it("flags a current model that can't hold the prompt", () => {
    const r = analyzeLine(line({ provider: "openai", modelId: "gpt-4o", avgInputTokens: 200_000 }));
    expect(r.warnings.join(" ")).toMatch(/accepts up to 128,000 tokens/);
  });
});
