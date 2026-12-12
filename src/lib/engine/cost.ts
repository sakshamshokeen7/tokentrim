import { SECONDS_PER_MONTH } from "../catalog/assumptions";
import type { Catalog, ModelInfo, ProviderInfo } from "../catalog/types";
import type { Plan, WorkloadLine } from "./types";

const HOURS_PER_WEEK = 168;
const PER_MILLION = 1_000_000;

/** Prices and rules that actually apply to one model at one prompt size. */
export interface EffectiveRates {
  input: number;
  output: number;
  cacheRead?: number;
  cacheWrite: number;
  minCacheTokens: number;
  cacheTtlSeconds: number;
  batchDiscount: number;
  batchStacksWithCache: boolean;
}

export function effectiveRates(
  model: ModelInfo,
  provider: ProviderInfo,
  avgInputTokens: number,
): EffectiveRates {
  const long = model.longContext;
  const p = long && avgInputTokens > long.aboveInputTokens ? long : model.prices;

  let multiplier = 1;
  let batchDiscount = model.overrides?.batchDiscount ?? provider.batchDiscount;
  let batchStacksWithCache = model.overrides?.batchStacksWithCache ?? provider.batchStacksWithCache;

  if (model.timeOfDay) {
    // Real-time traffic is assumed to be spread evenly across the week, so it
    // pays a blend of peak and off-peak. Deferrable traffic can run off-peak.
    const { peakHoursPerWeek, offPeakMultiplier } = model.timeOfDay;
    multiplier =
      (peakHoursPerWeek + (HOURS_PER_WEEK - peakHoursPerWeek) * offPeakMultiplier) / HOURS_PER_WEEK;
    batchDiscount = 1 - offPeakMultiplier / multiplier;
    batchStacksWithCache = true;
  }

  return {
    input: p.input * multiplier,
    output: p.output * multiplier,
    cacheRead: p.cacheRead === undefined ? undefined : p.cacheRead * multiplier,
    cacheWrite: (p.cacheWrite ?? p.input) * multiplier,
    minCacheTokens: model.overrides?.minCacheTokens ?? provider.minCacheTokens,
    cacheTtlSeconds: model.overrides?.cacheTtlSeconds ?? provider.cacheTtlSeconds,
    batchDiscount,
    batchStacksWithCache,
  };
}

/**
 * Monthly cost of `requests` real-time requests.
 * With caching, the repeated prefix is written once per TTL window (a cold
 * write) and read from cache on every other request in that window.
 */
function realtimeCost(line: WorkloadLine, r: EffectiveRates, requests: number, cache: boolean): number {
  const inTok = line.avgInputTokens;
  const outputCost = requests * line.avgOutputTokens * r.output;
  const prefix = line.repeatedPrefixShare * inTok;
  const canCache =
    cache && r.cacheRead !== undefined && prefix > 0 && prefix >= r.minCacheTokens && requests > 0;

  if (!canCache) return (requests * inTok * r.input + outputCost) / PER_MILLION;

  const coldWrites = Math.min(requests, SECONDS_PER_MONTH / r.cacheTtlSeconds);
  const hits = requests - coldWrites;
  const inputCost =
    requests * (inTok - prefix) * r.input + coldWrites * prefix * r.cacheWrite + hits * prefix * r.cacheRead!;
  return (inputCost + outputCost) / PER_MILLION;
}

/**
 * Cost of one model serving `requests` of this line. Caching and batch are only
 * used where they lower the cost, so turning a lever on can never add cost
 * (e.g. low-volume traffic where cache writes outweigh reads).
 */
export function portionCost(
  line: WorkloadLine,
  r: EffectiveRates,
  requests: number,
  opts: { cache: boolean; batch: boolean },
): number {
  const uncached = realtimeCost(line, r, requests, false);
  const realtime = opts.cache ? Math.min(uncached, realtimeCost(line, r, requests, true)) : uncached;

  const b = line.batchableShare;
  if (!opts.batch || r.batchDiscount <= 0 || b <= 0) return realtime;

  const batchBase = r.batchStacksWithCache ? realtime : uncached;
  const batched = Math.min(realtime * b, batchBase * b * (1 - r.batchDiscount));
  return realtime * (1 - b) + batched;
}

export function resolveModel(catalog: Catalog, modelId: string): { model: ModelInfo; provider: ProviderInfo } {
  const model = catalog.models.find((m) => m.id === modelId);
  if (!model) throw new Error(`Unknown model: ${modelId}`);
  return { model, provider: catalog.providers[model.provider] };
}

/** Can this model take the line's average prompt and response in one request? */
export function fitsContext(model: ModelInfo, line: WorkloadLine): boolean {
  const { window, maxInput = window } = model.context;
  return line.avgInputTokens <= maxInput && line.avgInputTokens + line.avgOutputTokens <= window;
}

export function ratesFor(catalog: Catalog, modelId: string, line: WorkloadLine): EffectiveRates {
  const { model, provider } = resolveModel(catalog, modelId);
  return effectiveRates(model, provider, line.avgInputTokens);
}

/** Monthly USD cost of running a line under a plan. */
export function planCost(line: WorkloadLine, plan: Plan, catalog: Catalog): number {
  const requests = line.requestsPerMonth;
  const share = plan.routed?.share ?? 0;
  const opts = { cache: plan.cache, batch: plan.batch };

  let total = portionCost(line, ratesFor(catalog, plan.primaryModelId, line), requests * (1 - share), opts);
  if (plan.routed && share > 0) {
    total += portionCost(line, ratesFor(catalog, plan.routed.modelId, line), requests * share, opts);
  }
  return total;
}

/** List-price cost: the model alone, with only the discounts the user already has. */
export function listCost(line: WorkloadLine, modelId: string, catalog: Catalog): number {
  return planCost(
    line,
    { primaryModelId: modelId, cache: !!line.alreadyUsingCache, batch: !!line.alreadyUsingBatch },
    catalog,
  );
}
