import { describe, expect, it } from "vitest";
import { defaultCatalog, MODELS, TASK_TYPES, getModel } from "../../catalog";
import { analyzeLine, analyzeWorkload } from "../recommend";
import { QUALITY_NEEDS, type WorkloadLine } from "../types";
import { leverSaving, line, rng } from "./helpers";

describe("levers never double-count", () => {
  it("per-lever savings add up exactly to baseline − optimised, on random multi-line workloads", () => {
    const rand = rng(42);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

    for (let w = 0; w < 50; w++) {
      const lines: WorkloadLine[] = Array.from({ length: 1 + Math.floor(rand() * 4) }, (_, i) => {
        const m = pick(MODELS);
        return {
          id: `w${w}-l${i}`,
          provider: m.provider,
          modelId: m.id,
          requestsPerMonth: Math.floor(10 ** (1 + rand() * 6)),
          avgInputTokens: Math.floor(10 ** (1 + rand() * 5)),
          avgOutputTokens: Math.floor(10 ** (1 + rand() * 3.5)),
          taskType: pick(TASK_TYPES),
          qualityNeed: pick(QUALITY_NEEDS),
          repeatedPrefixShare: rand(),
          batchableShare: rand(),
          alreadyUsingCache: rand() < 0.2,
          alreadyUsingBatch: rand() < 0.2,
          alreadyRouting: rand() < 0.2,
        };
      });

      const report = analyzeWorkload(lines);
      for (const r of report.lines) {
        const sum = r.levers.reduce((a, l) => a + l.saving, 0);
        expect(sum).toBeCloseTo(r.baselineMonthly - r.selfServeMonthly, 6);
        for (const l of r.levers) expect(l.saving).toBeGreaterThanOrEqual(0);
        expect(r.selfServeMonthly).toBeLessThanOrEqual(r.baselineMonthly + 1e-9);
      }
      const byLever = Object.values(report.totals.byLever).reduce((a, b) => a + b, 0);
      expect(byLever).toBeCloseTo(report.totals.monthlySavings, 6);
    }
  });

  it("prices caching on the replacement model, not the model being replaced", () => {
    // Opus with a big cacheable prefix, but "cheapest that works" moves it off Opus.
    const l = line({
      qualityNeed: "cheapest_that_works",
      taskType: "classification",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 4_000,
      repeatedPrefixShare: 0.8,
    });
    const r = analyzeLine(l);
    expect(r.recommendedModelId).not.toBe("claude-opus-5-5");
    // Opus caching alone would save far more than caching the cheap model does.
    const opusOnlyCaching = analyzeLine({ ...l, qualityNeed: "must_stay_frontier", taskType: "chat" });
    expect(leverSaving(r.levers, "caching")).toBeLessThan(leverSaving(opusOnlyCaching.levers, "caching"));
  });
});

describe("prompt caching lever", () => {
  it("does nothing when the prefix is below the provider minimum", () => {
    // Sonnet minimum is 512 tokens; 20% of 2,000 = 400.
    const r = analyzeLine(
      line({ modelId: "claude-sonnet-5-5", qualityNeed: "must_stay_frontier", repeatedPrefixShare: 0.2 }),
    );
    const caching = r.levers.find((l) => l.lever === "caching")!;
    expect(caching.applied).toBe(false);
    expect(caching.saving).toBe(0);
    expect(caching.note).toMatch(/minimum/);
  });

  it("reports $0, never a negative saving, when low volume means every request is a cold write", () => {
    // 1,000 requests/month vs a 5-minute TTL: each request lands in a new cache
    // window, so Anthropic's 1.25x write price would make caching cost more.
    const low = line({
      qualityNeed: "must_stay_frontier",
      requestsPerMonth: 1_000,
      repeatedPrefixShare: 0.9,
      taskType: "code",
    });
    const r = analyzeLine(low);
    expect(leverSaving(r.levers, "caching")).toBe(0);

    const high = analyzeLine({ ...low, requestsPerMonth: 1_000_000 });
    expect(leverSaving(high.levers, "caching")).toBeGreaterThan(0);
  });

  it("is skipped when the user already caches, and the baseline already includes it", () => {
    const base = line({ qualityNeed: "must_stay_frontier", requestsPerMonth: 1_000_000, repeatedPrefixShare: 0.7 });
    const without = analyzeLine(base);
    const withCache = analyzeLine({ ...base, alreadyUsingCache: true });
    expect(leverSaving(withCache.levers, "caching")).toBe(0);
    expect(withCache.levers.find((l) => l.lever === "caching")!.note).toMatch(/already/i);
    expect(withCache.baselineMonthly).toBeLessThan(without.baselineMonthly);
  });
});

describe("batch lever", () => {
  it("is skipped when the user already batches", () => {
    const base = line({ qualityNeed: "must_stay_frontier", batchableShare: 0.6 });
    expect(leverSaving(analyzeLine(base).levers, "batch")).toBeGreaterThan(0);
    const r = analyzeLine({ ...base, alreadyUsingBatch: true });
    expect(leverSaving(r.levers, "batch")).toBe(0);
  });

  it("calls it off-peak, not batch, for a DeepSeek user who already defers traffic", () => {
    const r = analyzeLine(
      line({ provider: "deepseek", modelId: "deepseek-v4-pro", batchableShare: 0.5, alreadyUsingBatch: true }),
    );
    expect(r.levers.find((l) => l.lever === "batch")!.note).toMatch(/off-peak/);
  });

  it("gives 50% off the deferrable share on a provider with a Batch API", () => {
    // Classification on a small model: no downgrade, no routing, no caching.
    const l = line({
      provider: "openai",
      modelId: "gpt-6-luna",
      taskType: "classification",
      qualityNeed: "must_stay_frontier",
      batchableShare: 0.4,
    });
    const r = analyzeLine(l);
    expect(leverSaving(r.levers, "batch")).toBeCloseTo(r.baselineMonthly * 0.4 * 0.5, 6);
  });

  it("explains a $0 batch lever when the provider won't stack batch with cache", () => {
    // Mistral has a 50% batch discount, but batched traffic loses the cache price.
    // Here caching the 480-token prefix beats batching the whole job uncached.
    const r = analyzeLine(
      line({
        provider: "mistral",
        modelId: "ministral-3b-2512",
        taskType: "classification",
        qualityNeed: "cheapest_that_works",
        requestsPerMonth: 200_000,
        avgInputTokens: 800,
        avgOutputTokens: 20,
        repeatedPrefixShare: 0.6,
        batchableShare: 1,
      }),
    );
    const batch = r.levers.find((l) => l.lever === "batch")!;
    expect(batch.saving).toBe(0);
    expect(batch.note).toMatch(/doesn't combine batch and cache/);
  });
});

describe("downgrade + routing", () => {
  it("keeps a frontier model for must_stay_frontier but still routes easy requests to a small model", () => {
    const r = analyzeLine(line({ qualityNeed: "must_stay_frontier", taskType: "chat" }));
    expect(defaultCatalog.tierOf(r.recommendedModelId, "chat")).toBe("frontier");
    const routing = r.levers.find((l) => l.lever === "routing")!;
    expect(routing.applied).toBe(true);
    expect(r.plan.routed).toBeDefined();
    expect(getModel(r.plan.routed!.modelId)!.sizeClass).toBe("small");
    expect(r.plan.routed!.share).toBe(0.3);
  });

  it("tells the user to check the small model's answers before routing", () => {
    const r = analyzeLine(line({ qualityNeed: "must_stay_frontier", taskType: "chat" }));
    expect(r.levers.find((l) => l.lever === "routing")!.note).toMatch(/check a sample/i);
  });

  it("is not counted again when the user already routes easy requests", () => {
    const base = line({ qualityNeed: "must_stay_frontier", taskType: "chat" });
    const without = analyzeLine(base);
    const r = analyzeLine({ ...base, alreadyRouting: true });
    const routing = r.levers.find((l) => l.lever === "routing")!;
    expect(routing.applied).toBe(false);
    expect(routing.note).toMatch(/already/i);
    expect(r.plan.routed).toBeUndefined();
    expect(r.baselineMonthly).toBe(without.baselineMonthly);
    expect(r.selfServeMonthly).toBeGreaterThan(without.selfServeMonthly);
  });

  it("does not route classification jobs (the downgrade already covers them)", () => {
    const r = analyzeLine(line({ taskType: "classification" }));
    expect(r.levers.find((l) => l.lever === "routing")!.applied).toBe(false);
    expect(r.plan.routed).toBeUndefined();
  });
});
