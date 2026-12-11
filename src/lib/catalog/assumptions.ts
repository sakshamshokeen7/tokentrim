import type { TaskType } from "./types";

/**
 * Numbers the engine relies on that are *our* assumptions, not provider facts.
 * Each one is shown to the user next to the result it affects.
 */

/** Billing month used for volume maths: 30 days. */
export const SECONDS_PER_MONTH = 30 * 24 * 60 * 60;

/** Meterline committed-capacity discount, applied after every self-serve lever. Given in the brief. */
export const METERLINE_DISCOUNT = 0.2;

/**
 * Share of requests a router can send to a small model without the user noticing.
 * Deliberately conservative: RouteLLM (Ong et al., 2024, https://arxiv.org/abs/2406.18665)
 * shows learned routers moving a much larger share of traffic to a weaker model
 * at small quality loss on chat benchmarks. We use lower shares, and lower still
 * where one bad answer is costly (code, multi-step agents).
 * Classification is 0 because the downgrade lever already moves the whole job.
 */
export const ROUTING_SHARE: Record<TaskType, number> = {
  chat: 0.3,
  rag: 0.3,
  summarisation: 0.2,
  code: 0.2,
  agentic: 0.1,
  classification: 0,
};

/** Results-page thresholds from the brief (USD per month). */
export const HIGH_SAVINGS_USD = 1000;
export const LOW_SAVINGS_USD = 50;
