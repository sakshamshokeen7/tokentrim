import { z } from "zod";
import { PROVIDERS, TASK_TYPES } from "../catalog/types";
import { QUALITY_NEEDS, WORKLOAD_LIMITS, type WorkloadLine } from "./types";

/**
 * Validates a workload line from outside our code: an API body or the intake LLM's output.
 * Kept out of the engine's index so Zod isn't shipped to the browser; the form checks
 * the same limits by hand (see workload/draft.ts).
 */
export const workloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(80).optional(),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1).max(100),
  requestsPerMonth: z.number().int().min(0).max(WORKLOAD_LIMITS.requestsPerMonth),
  avgInputTokens: z.number().int().min(0).max(WORKLOAD_LIMITS.avgInputTokens),
  avgOutputTokens: z.number().int().min(0).max(WORKLOAD_LIMITS.avgOutputTokens),
  taskType: z.enum(TASK_TYPES),
  qualityNeed: z.enum(QUALITY_NEEDS),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  alreadyUsingCache: z.boolean().default(false),
  alreadyUsingBatch: z.boolean().default(false),
  alreadyRouting: z.boolean().default(false),
  monthlyBill: z.number().positive().max(WORKLOAD_LIMITS.monthlyBill).optional(),
});

// Fails to compile if the schema and the WorkloadLine type drift apart.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const schemaMatchesType: Same<z.input<typeof workloadLineSchema>, WorkloadLine> = true;
void schemaMatchesType;
