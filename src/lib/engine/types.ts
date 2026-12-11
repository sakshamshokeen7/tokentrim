import { z } from "zod";
import { PROVIDERS, TASK_TYPES } from "../catalog/types";
import type { QualityTier, TaskType } from "../catalog/types";

export const QUALITY_NEEDS = ["must_stay_frontier", "good_enough", "cheapest_that_works"] as const;
export type QualityNeed = (typeof QUALITY_NEEDS)[number];

/**
 * One workload line, as entered in the form or extracted by the intake LLM.
 * The same schema validates the form, the API body and the LLM output.
 */
export const workloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(80).optional(),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1).max(100),
  requestsPerMonth: z.number().int().min(0).max(10_000_000_000),
  avgInputTokens: z.number().int().min(0).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(500_000),
  taskType: z.enum(TASK_TYPES),
  qualityNeed: z.enum(QUALITY_NEEDS),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  alreadyUsingCache: z.boolean().default(false),
  alreadyUsingBatch: z.boolean().default(false),
});

/** Input shape: the two `alreadyUsing*` flags may be omitted (default false). */
export type WorkloadLine = z.input<typeof workloadLineSchema>;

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
  /** Monthly cost after routing, caching and batch, before Meterline. */
  monthlyCost: number;
  isCurrent: boolean;
  tradeoff: string;
}

export interface LineResult {
  lineId: string;
  taskType: TaskType;
  currentModelId: string;
  recommendedModelId: string;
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
