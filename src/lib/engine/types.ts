import type { ProviderId, QualityTier, TaskType } from "../catalog/types";

export const QUALITY_NEEDS = ["must_stay_frontier", "good_enough", "cheapest_that_works"] as const;
export type QualityNeed = (typeof QUALITY_NEEDS)[number];

/** The largest numbers we price. Shared by the form's checks and the server's schema. */
export const WORKLOAD_LIMITS = {
  requestsPerMonth: 10_000_000_000,
  avgInputTokens: 2_000_000,
  avgOutputTokens: 500_000,
  monthlyBill: 100_000_000,
} as const;

/**
 * One workload line, as entered in the form or extracted by the intake LLM.
 * `workloadLineSchema` in ./schema validates it wherever it comes from outside our own code.
 */
export interface WorkloadLine {
  id: string;
  label?: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityNeed: QualityNeed;
  /** Share of each prompt that repeats between requests (a system prompt, say), 0–1. */
  repeatedPrefixShare: number;
  /** Share of requests that can wait up to 24 hours, 0–1. */
  batchableShare: number;
  /** Already on, so not counted as a saving. Default false. */
  alreadyUsingCache?: boolean;
  alreadyUsingBatch?: boolean;
  /** Already sends easy requests to a cheaper model, so routing isn't counted again. Default false. */
  alreadyRouting?: boolean;
  /** What the visitor says this costs today, USD/month. Not priced: only used to warn when our numbers disagree. */
  monthlyBill?: number;
}

export const LEVERS = ["downgrade", "routing", "caching", "batch"] as const;
export type LeverId = (typeof LEVERS)[number];

/** What the line would run on: one primary model, optionally a routed share, and which discounts are on. */
export interface Plan {
  primaryModelId: string;
  routed?: { modelId: string; share: number };
  cache: boolean;
  batch: boolean;
}

export interface LeverResult {
  lever: LeverId;
  applied: boolean;
  /** cost(before this lever) − cost(after it), USD/month. Never negative. */
  saving: number;
  costAfter: number;
  note: string;
}

export interface ModelOption {
  modelId: string;
  name: string;
  provider: string;
  tier: QualityTier;
  /** List prices per 1M tokens and where they come from, so a saved report doesn't depend on today's catalog. */
  prices: { input: number; output: number };
  sourceUrl: string;
  /** Monthly cost after routing, caching and batch, before Meterline. */
  monthlyCost: number;
  isCurrent: boolean;
  tradeoff: string;
}

export interface LineResult {
  lineId: string;
  taskType: TaskType;
  currentModelId: string;
  currentModelName: string;
  recommendedModelId: string;
  recommendedModelName: string;
  baselineMonthly: number;
  selfServeMonthly: number;
  withMeterlineMonthly: number;
  levers: LeverResult[];
  plan: Plan;
  options: ModelOption[];
  reason: string;
  warnings: string[];
}

export type Outcome = "high_savings" | "moderate_savings" | "already_efficient";

export interface ReportResult {
  lines: LineResult[];
  totals: {
    baselineMonthly: number;
    selfServeMonthly: number;
    withMeterlineMonthly: number;
    /** baseline − selfServe */
    monthlySavings: number;
    annualSavings: number;
    /** Extra saving Meterline's discount adds on top of self-serve. */
    meterlineMonthly: number;
    byLever: Record<LeverId, number>;
  };
  outcome: Outcome;
}
