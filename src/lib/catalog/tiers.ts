import type { QualityTier, TaskType } from "./types";
import { QUALITY_TIERS, tierRank } from "./types";

/**
 * Quality tiers are not hand-picked per model. Each model gets a *base tier*
 * from one public number (Artificial Analysis Intelligence Index), then a
 * documented per-task adjustment. Where a model has no index score we fall back
 * to a written judgement, and say so. MODEL_TIERS.md is generated from this file.
 */

export const BENCHMARK_SOURCES = {
  aaIndex: {
    name: "Artificial Analysis Intelligence Index",
    url: "https://artificialanalysis.ai/leaderboards/models",
    checked: "2026-12-11; GPT-6.3 Astra, Gemini 4 Neon and Gemini 4 Hydrogen on 2026-12-12",
  },
  arenaText: {
    name: "LMArena Text leaderboard (score)",
    url: "https://arena.ai/leaderboard/text",
    checked: "2026-12-11 (leaderboard dated 2026-11-22)",
  },
  arenaWebdev: {
    name: "LMArena WebDev leaderboard (score)",
    url: "https://arena.ai/leaderboard/code/webdev",
    checked: "2026-12-11 (leaderboard dated 2026-12-10)",
  },
} as const;

export interface BenchmarkEntry {
  /** Name the model is listed under on the leaderboard, so a reader can find the row. */
  listedAs?: string;
  aaIndex?: number;
  arenaText?: number;
  arenaWebdev?: number;
  /** Used only when there is no aaIndex. */
  judgement?: { tier: QualityTier; reason: string };
}

export const BENCHMARKS: Record<string, BenchmarkEntry> = {
  "claude-fable-5-2": { listedAs: "Claude Fable 5.2 (Max)", aaIndex: 65, arenaText: 1502, arenaWebdev: 1815 },
  "gpt-6.3-astra": { listedAs: "GPT-6.3 Astra (Max)", aaIndex: 64, arenaWebdev: 1829 },
  "gpt-6.2-astra": { listedAs: "GPT-6.2 Astra (Max)", aaIndex: 62, arenaWebdev: 1772 },
  "gemini-4-carbon": { listedAs: "Gemini 4 Carbon (High)", aaIndex: 60, arenaText: 1527, arenaWebdev: 1758 },
  "gemini-4-neon": { listedAs: "Gemini 4 Neon (Xhigh)", aaIndex: 62 },
  "claude-opus-5-5": { listedAs: "Claude Opus 5.5 (Max/High)", aaIndex: 59, arenaText: 1507, arenaWebdev: 1817 },
  "gpt-6.2-sol": { listedAs: "GPT-6.2 Sol (Max)", aaIndex: 57, arenaWebdev: 1753 },
  "claude-sonnet-5-5": { listedAs: "Claude Sonnet 5.5 (Max/xHigh)", aaIndex: 55, arenaWebdev: 1772 },
  "gemini-4-hydrogen": { listedAs: "Gemini 4 Hydrogen (Xhigh)", aaIndex: 54 },
  "gpt-6.1-terra": { listedAs: "GPT-6.1 Terra (Max)", aaIndex: 51 },
  "moonshotai/Kimi-K3.1-Pro": { listedAs: "Kimi K3.1 Pro", aaIndex: 47 },
  "claude-haiku-5-5": { listedAs: "Claude Haiku 5.5 (Max)", aaIndex: 37 },
  "deepseek-flash": { listedAs: "DeepSeek V4.1 Flash 1017 (Max)", aaIndex: 32, arenaWebdev: 1657 },
  "gpt-6-luna": { listedAs: "GPT-6 Luna (Max)", aaIndex: 28 },
  "zai-org/GLM-5.3-Flash": { listedAs: "GLM-5.3-Flash (Max)", aaIndex: 28, arenaText: 1476 },
  "mistral-large-4-0": { listedAs: "Mistral Large 4 (High)", aaIndex: 26 },
  "deepseek-v4-pro": { listedAs: "DeepSeek V4 Pro 0813 (Max)", aaIndex: 23, arenaText: 1458 },
  "gemini-3.5-flash-lite": { listedAs: "Gemini 3.5 Flash-Lite", aaIndex: 12 },
  "mistral-small-2603": { listedAs: "Mistral Small 4 (Reasoning)", aaIndex: 4 },
  "gemini-3.8-flash": {
    listedAs: "Gemini 3.8 Flash (High)",
    arenaText: 1498,
    judgement: {
      tier: "strong",
      reason:
        "No Intelligence Index row. LMArena Text 1498 (#11) is within 30 points of #1, but Google calls it a previous-generation Flash model, so we place it one step below frontier.",
    },
  },
  "ministral-3b-2512": {
    judgement: {
      tier: "limited",
      reason: "Listed on Artificial Analysis with no index value. A 3B model; only promoted to basic for the easy tasks below.",
    },
  },
  "Qwen/Qwen3.5-9B": {
    judgement: {
      tier: "limited",
      reason: "Only the non-reasoning variant is listed on Artificial Analysis, with no index value. A 9B model; only promoted to basic for the easy tasks below.",
    },
  },
  "gpt-4.1": {
    listedAs: "GPT-4.1 (2025-04-14)",
    judgement: { tier: "basic", reason: "Legacy, no index row. LMArena Text rank 152." },
  },
  "gpt-4o": {
    listedAs: "GPT-4o (2024-08-06)",
    judgement: { tier: "basic", reason: "Legacy, no index row. LMArena Text rank 236-251." },
  },
  "gpt-4o-mini": {
    listedAs: "GPT-4o mini (2024-07-18)",
    judgement: { tier: "limited", reason: "Legacy, no index row. LMArena Text rank 277." },
  },
};

/** Base tier cut-offs on the AA Intelligence Index. */
export const AA_THRESHOLDS: { min: number; tier: QualityTier }[] = [
  { min: 55, tier: "frontier" },
  { min: 40, tier: "strong" },
  { min: 20, tier: "basic" },
  { min: -Infinity, tier: "limited" },
];

/**
 * Per-task adjustment to the base tier, in tier steps.
 * Judgement, explained in MODEL_TIERS.md:
 * - classification/extraction and summarisation are narrow, well-specified tasks,
 *   so a model one tier down already does them at the level of the tier above;
 * - agentic/multi-step work compounds errors across steps, so non-frontier models
 *   drop a tier.
 */
export const TASK_ADJUSTMENT: Record<TaskType, number> = {
  chat: 0,
  classification: +1,
  summarisation: +1,
  code: 0,
  rag: 0,
  agentic: -1,
};

/**
 * Benchmark scores mostly come from short prompts, and accuracy falls as prompts
 * grow. NoLiMa (https://arxiv.org/abs/2502.05167, Table 3) measured it at 32K
 * tokens: in all three larger/smaller pairs the smaller model kept less of its
 * short-prompt score (GPT-4o 70% vs GPT-4o mini 16%). So above this length,
 * models whose base tier is below "strong" drop one tier.
 * The direction is measured; the cut-off and the single step are our judgement.
 */
export const LONG_PROMPT_TOKENS = 32_000;

export function baseTier(modelId: string): QualityTier {
  const b = BENCHMARKS[modelId];
  if (!b) return "limited";
  if (b.aaIndex !== undefined) {
    return AA_THRESHOLDS.find((t) => b.aaIndex! >= t.min)!.tier;
  }
  return b.judgement?.tier ?? "limited";
}

export function tierFor(modelId: string, task: TaskType, inputTokens = 0): QualityTier {
  const base = baseTier(modelId);
  const i = QUALITY_TIERS.indexOf(base);
  let step = TASK_ADJUSTMENT[task];
  // Frontier models are not demoted for agentic work: they define the bar.
  if (step < 0 && base === "frontier") step = 0;
  if (inputTokens > LONG_PROMPT_TOKENS && tierRank(base) < tierRank("strong")) step -= 1;
  const j = Math.min(QUALITY_TIERS.length - 1, Math.max(0, i + step));
  return QUALITY_TIERS[j];
}
