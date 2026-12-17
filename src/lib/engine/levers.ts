import { ROUTING_SHARE } from "../catalog/assumptions";
import { tierRank } from "../catalog/types";
import type { Catalog, ModelInfo } from "../catalog/types";
import { fitsContext, listCost, planCost, ratesFor, resolveModel } from "./cost";
import type { LeverId, LeverResult, Plan, WorkloadLine } from "./types";

const EPSILON = 1e-9;

const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * Lever order, and why:
 * 1. downgrade – changes the price sheet every later lever is computed on.
 *    Caching savings on a model we are replacing are not real, so it goes first.
 * 2. routing   – splits traffic between the model chosen in step 1 and a small
 *    model. Running it after step 1 means we never count "move to a cheaper
 *    model" twice (once as downgrade, once as routing).
 * 3. caching   – priced with the providers of the models from steps 1–2.
 * 4. batch     – discounts the deferrable share of whatever caching left.
 * Meterline's committed-capacity discount comes after all four (see recommend.ts).
 */
export const LEVER_ORDER: readonly LeverId[] = ["downgrade", "routing", "caching", "batch"];

/** Cheapest small model good enough for the task, if routing makes sense for this line. */
export function routingTarget(line: WorkloadLine, primaryId: string, catalog: Catalog): ModelInfo | undefined {
  const share = ROUTING_SHARE[line.taskType];
  if (share <= 0) return undefined;
  const { model: primary } = resolveModel(catalog, primaryId);
  if (primary.sizeClass === "small") return undefined;

  const primaryList = listCost(line, primaryId, catalog);
  const candidates = catalog.models
    .filter(
      (m) =>
        m.sizeClass === "small" &&
        !m.legacy &&
        m.id !== primaryId &&
        fitsContext(m, line) &&
        tierRank(catalog.tierOf(m.id, line.taskType, line.avgInputTokens)) >= tierRank("basic"),
    )
    .map((m) => ({ m, cost: listCost(line, m.id, catalog) }))
    .filter((c) => c.cost < primaryList)
    .sort((a, b) => a.cost - b.cost || a.m.id.localeCompare(b.m.id));

  return candidates[0]?.m;
}

function routingSkipReason(line: WorkloadLine, primaryId: string, catalog: Catalog): string {
  if (line.alreadyRouting) return "You already send easy requests to a cheaper model, so it isn't counted again.";
  if (line.taskType === "classification") return "Not used for classification: the model change already moves the whole job.";
  if (resolveModel(catalog, primaryId).model.sizeClass === "small") return "Already on a small model.";
  return "No cheaper small model is rated good enough for this task.";
}

const tokens = (n: number) => n.toLocaleString("en-US");

function cachingNote(line: WorkloadLine, plan: Plan, catalog: Catalog, saving: number): string {
  if (line.alreadyUsingCache) return "You already use prompt caching, so it is already in your current cost.";
  const prefix = Math.round(line.repeatedPrefixShare * line.avgInputTokens);
  if (prefix <= 0) return "No repeated prefix to cache.";
  const r = ratesFor(catalog, plan.primaryModelId, line);
  const { provider } = resolveModel(catalog, plan.primaryModelId);
  if (r.cacheRead === undefined) return `${provider.name} publishes no cached-input price for this model.`;
  if (prefix < r.minCacheTokens)
    return `The ${tokens(prefix)}-token prefix is below ${provider.name}'s ${tokens(r.minCacheTokens)}-token caching minimum.`;
  if (saving <= EPSILON) return "Too few requests per cache lifetime: cache writes would cost more than the reads save.";
  return `Cache the ${tokens(prefix)}-token repeated prefix.`;
}

function batchNote(line: WorkloadLine, plan: Plan, catalog: Catalog, saving: number): string {
  if (line.alreadyUsingBatch)
    return resolveModel(catalog, line.modelId).model.timeOfDay
      ? "You already run deferrable traffic off-peak, so it is already in your current cost."
      : "You already batch deferrable traffic, so it is already in your current cost.";
  if (line.batchableShare <= 0) return "No traffic can wait 24 hours.";
  const { model, provider } = resolveModel(catalog, plan.primaryModelId);
  const r = ratesFor(catalog, plan.primaryModelId, line);
  if (r.batchDiscount <= 0) return `${provider.name} offers no batch discount for this model.`;
  if (saving <= EPSILON && plan.cache && !r.batchStacksWithCache)
    return `${provider.name} doesn't combine batch and cache discounts, and caching alone is cheaper here.`;
  if (saving <= EPSILON) return "Batching would not lower the cost of this traffic.";
  const how = model.timeOfDay ? "off-peak" : "through the Batch API";
  return `Run the ${pct(line.batchableShare)} of traffic that can wait ${how} (${pct(r.batchDiscount)} off).`;
}

export interface LeverChain {
  /** plans[0] is today, plans[i] is after lever i. */
  plans: Plan[];
  costs: number[];
  levers: LeverResult[];
}

/** Apply the four self-serve levers in order for a given replacement model. */
export function buildLeverChain(line: WorkloadLine, chosenId: string, catalog: Catalog): LeverChain {
  const s0: Plan = {
    primaryModelId: line.modelId,
    cache: !!line.alreadyUsingCache,
    batch: !!line.alreadyUsingBatch,
  };
  const s1: Plan = { ...s0, primaryModelId: chosenId };

  let target = line.alreadyRouting ? undefined : routingTarget(line, chosenId, catalog);
  let s2: Plan = target ? { ...s1, routed: { modelId: target.id, share: ROUTING_SHARE[line.taskType] } } : s1;
  // Every state must cost no more than the one before it; otherwise the lever is not applied.
  if (target && planCost(line, s2, catalog) > planCost(line, s1, catalog)) {
    target = undefined;
    s2 = s1;
  }
  const s3: Plan = { ...s2, cache: true };
  const s4: Plan = { ...s3, batch: true };

  const plans = [s0, s1, s2, s3, s4];
  const costs = plans.map((p) => planCost(line, p, catalog));
  const saving = (i: number) => Math.max(0, costs[i - 1] - costs[i]);

  const current = resolveModel(catalog, line.modelId).model;
  const chosen = resolveModel(catalog, chosenId).model;

  const notes: Record<LeverId, string> = {
    downgrade:
      chosenId === line.modelId
        ? "No cheaper model meets your quality bar for this task."
        : `Switch from ${current.name} to ${chosen.name}.`,
    routing: target
      ? `Send ${pct(ROUTING_SHARE[line.taskType])} of easy requests to ${target.name}. Check a sample of its answers before moving traffic, and send anything it gets wrong back to ${chosen.name}.`
      : routingSkipReason(line, chosenId, catalog),
    caching: cachingNote(line, s2, catalog, saving(3)),
    batch: batchNote(line, s3, catalog, saving(4)),
  };

  const levers = LEVER_ORDER.map((lever, idx) => {
    const i = idx + 1;
    const s = saving(i);
    return { lever, applied: s > EPSILON, saving: s, costAfter: costs[i], note: notes[lever] };
  });

  return { plans, costs, levers };
}
