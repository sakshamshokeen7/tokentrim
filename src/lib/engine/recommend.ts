import { HIGH_SAVINGS_USD, LOW_SAVINGS_USD, METERLINE_DISCOUNT } from "../catalog/assumptions";
import { defaultCatalog } from "../catalog";
import { LONG_PROMPT_TOKENS } from "../catalog/tiers";
import { tierRank } from "../catalog/types";
import type { Catalog, QualityTier, TaskType } from "../catalog/types";
import { fitsContext, listCost, resolveModel } from "./cost";
import { buildLeverChain, type LeverChain } from "./levers";
import { LEVERS } from "./types";
import type { LeverId, LineResult, ModelOption, Outcome, QualityNeed, ReportResult, WorkloadLine } from "./types";

export const REQUIRED_TIER: Record<QualityNeed, QualityTier> = {
  must_stay_frontier: "frontier",
  good_enough: "strong",
  cheapest_that_works: "basic",
};

const TASK_LABEL: Record<TaskType, string> = {
  chat: "chat",
  classification: "classification/extraction",
  summarisation: "summarisation",
  code: "code generation",
  rag: "RAG/Q&A",
  agentic: "agentic work",
};

const pct = (x: number) => `${Math.round(x * 100)}%`;

interface Candidate {
  modelId: string;
  chain: LeverChain;
  finalCost: number;
  tier: QualityTier;
}

/**
 * Models we may switch this line to: not legacy, able to hold the prompt and
 * response, rated at or above the required tier for the task, and no more expensive than the current model at list price
 * (lever 1 is a *downgrade*). The current model is always a candidate.
 */
function candidatesFor(line: WorkloadLine, catalog: Catalog): Candidate[] {
  const need = tierRank(REQUIRED_TIER[line.qualityNeed]);
  const currentList = listCost(line, line.modelId, catalog);

  return catalog.models
    .filter(
      (m) =>
        m.id === line.modelId ||
        (!m.legacy &&
          fitsContext(m, line) &&
          tierRank(catalog.tierOf(m.id, line.taskType, line.avgInputTokens)) >= need &&
          listCost(line, m.id, catalog) <= currentList),
    )
    .map((m) => {
      const chain = buildLeverChain(line, m.id, catalog);
      return {
        modelId: m.id,
        chain,
        finalCost: chain.costs[chain.costs.length - 1],
        tier: catalog.tierOf(m.id, line.taskType, line.avgInputTokens),
      };
    })
    .sort(
      (a, b) =>
        a.finalCost - b.finalCost ||
        Number(b.modelId === line.modelId) - Number(a.modelId === line.modelId) ||
        tierRank(b.tier) - tierRank(a.tier) ||
        a.modelId.localeCompare(b.modelId),
    );
}

function tradeoff(c: Candidate, line: WorkloadLine, catalog: Catalog, currentCost: number): string {
  if (c.modelId === line.modelId) return "Your current model, with the cost levers applied.";
  const currentTier = catalog.tierOf(line.modelId, line.taskType, line.avgInputTokens);
  const cheaper = currentCost > 0 ? 1 - c.finalCost / currentCost : 0;
  const cost = cheaper > 0 ? `${pct(cheaper)} cheaper than staying put` : "about the same cost";
  const diff = tierRank(c.tier) - tierRank(currentTier);
  if (diff > 0) return `Rated higher than your current model for ${TASK_LABEL[line.taskType]}, and ${cost}.`;
  if (diff === 0) return `Same quality tier for ${TASK_LABEL[line.taskType]}, ${cost}.`;
  return `A step down in tier (${c.tier}) that still meets your bar, ${cost}.`;
}

function reasonFor(line: WorkloadLine, best: Candidate, catalog: Catalog): string {
  const current = resolveModel(catalog, line.modelId).model;
  const chosen = resolveModel(catalog, best.modelId).model;
  const task = TASK_LABEL[line.taskType];
  const applied = best.chain.levers.filter((l) => l.applied).sort((a, b) => b.saving - a.saving);

  if (applied.length === 0) {
    return `${current.name} is already the cheapest option that meets your quality bar for ${task}.`;
  }
  if (best.modelId !== line.modelId) {
    return `We rate ${chosen.name} ${best.tier} for ${task}, which meets your bar, and it costs less than ${current.name} for this traffic.`;
  }
  const top = applied[0];
  return `Keep ${current.name}; the biggest win is ${top.lever}: ${top.note.charAt(0).toLowerCase()}${top.note.slice(1)}`;
}

function warningsFor(line: WorkloadLine, recommendedId: string, catalog: Catalog): string[] {
  const out: string[] = [];
  const { model } = resolveModel(catalog, line.modelId);
  const need = REQUIRED_TIER[line.qualityNeed];
  if (tierRank(catalog.tierOf(line.modelId, line.taskType, line.avgInputTokens)) < tierRank(need)) {
    out.push(
      recommendedId === line.modelId
        ? `${model.name} is rated below "${need}" for ${TASK_LABEL[line.taskType]}, and every model that meets that bar costs more. We only suggest cheaper models, not upgrades.`
        : `${model.name} is rated below "${need}" for ${TASK_LABEL[line.taskType]}, so the switch is an upgrade as well as a saving.`,
    );
  }
  if (!fitsContext(model, line)) {
    const limit = model.context.maxInput ?? model.context.window;
    out.push(`${model.name} accepts up to ${limit.toLocaleString("en-US")} tokens, so requests this long would fail. Check your token counts.`);
  }
  if (line.avgInputTokens > LONG_PROMPT_TOKENS) {
    out.push(
      `Models get less accurate on prompts over ${LONG_PROMPT_TOKENS.toLocaleString("en-US")} tokens, so we rate weaker models a step lower here. Test on your own prompts before switching.`,
    );
  }
  if (model.legacy) out.push(`${model.name} has been replaced by newer models that do more for the same price or less.`);
  if (model.timeOfDay) out.push("DeepSeek bills by time of day; we assume your real-time traffic is spread evenly over the week.");
  if (model.longContext && line.avgInputTokens > model.longContext.aboveInputTokens) {
    out.push(`Prompts over ${model.longContext.aboveInputTokens.toLocaleString("en-US")} tokens are billed at ${model.name}'s long-context rate.`);
  }
  return out;
}

export function analyzeLine(line: WorkloadLine, catalog: Catalog = defaultCatalog): LineResult {
  const { model: current } = resolveModel(catalog, line.modelId); // throws on unknown model
  const candidates = candidatesFor(line, catalog);
  const best = candidates[0];
  const { chain } = best;
  const baseline = chain.costs[0];
  const selfServe = chain.costs[chain.costs.length - 1];
  const currentOption = candidates.find((c) => c.modelId === line.modelId)!;

  const options: ModelOption[] = candidates.slice(0, 3).map((c) => {
    const { model } = resolveModel(catalog, c.modelId);
    return {
      modelId: c.modelId,
      name: model.name,
      provider: catalog.providers[model.provider].name,
      tier: c.tier,
      prices: { input: model.prices.input, output: model.prices.output },
      sourceUrl: model.sourceUrl,
      monthlyCost: c.finalCost,
      isCurrent: c.modelId === line.modelId,
      tradeoff: tradeoff(c, line, catalog, currentOption.finalCost),
    };
  });

  return {
    lineId: line.id,
    taskType: line.taskType,
    currentModelId: line.modelId,
    currentModelName: current.name,
    recommendedModelId: best.modelId,
    recommendedModelName: resolveModel(catalog, best.modelId).model.name,
    baselineMonthly: baseline,
    selfServeMonthly: selfServe,
    withMeterlineMonthly: selfServe * (1 - METERLINE_DISCOUNT),
    levers: chain.levers,
    plan: chain.plans[chain.plans.length - 1],
    options,
    reason: reasonFor(line, best, catalog),
    warnings: warningsFor(line, best.modelId, catalog),
  };
}

export function classifyOutcome(monthlySavings: number): Outcome {
  if (monthlySavings > HIGH_SAVINGS_USD) return "high_savings";
  if (monthlySavings < LOW_SAVINGS_USD) return "already_efficient";
  return "moderate_savings";
}

export function analyzeWorkload(lines: WorkloadLine[], catalog: Catalog = defaultCatalog): ReportResult {
  const results = lines.map((l) => analyzeLine(l, catalog));
  const sum = (f: (r: LineResult) => number) => results.reduce((acc, r) => acc + f(r), 0);

  const byLever = Object.fromEntries(
    LEVERS.map((lever) => [
      lever,
      sum((r) => r.levers.find((l) => l.lever === lever)?.saving ?? 0),
    ]),
  ) as Record<LeverId, number>;

  const baselineMonthly = sum((r) => r.baselineMonthly);
  const selfServeMonthly = sum((r) => r.selfServeMonthly);
  const withMeterlineMonthly = sum((r) => r.withMeterlineMonthly);
  const monthlySavings = baselineMonthly - selfServeMonthly;

  return {
    lines: results,
    totals: {
      baselineMonthly,
      selfServeMonthly,
      withMeterlineMonthly,
      monthlySavings,
      annualSavings: monthlySavings * 12,
      meterlineMonthly: selfServeMonthly - withMeterlineMonthly,
      byLever,
    },
    outcome: classifyOutcome(monthlySavings),
  };
}
