import type { QualityTier, TaskType } from "../catalog";
import type { LeverId, QualityNeed } from "../engine";

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification: "Classification or extraction",
  summarisation: "Summarisation",
  code: "Code generation",
  rag: "RAG or Q&A",
  agentic: "Agentic, multi-step",
};

export const QUALITY_LABELS: Record<QualityNeed, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const TIER_LABELS: Record<QualityTier, string> = {
  frontier: "Frontier",
  strong: "Strong",
  basic: "Basic",
  limited: "Limited",
};

export const LEVER_LABELS: Record<LeverId, string> = {
  downgrade: "Switch model",
  routing: "Route easy requests",
  caching: "Cache prompts",
  batch: "Batch what can wait",
};
