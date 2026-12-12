export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;
export type ProviderId = (typeof PROVIDERS)[number];

/** Position of a model inside its own provider's lineup (not a quality judgement). */
export type SizeClass = "flagship" | "mid" | "small";

/** All prices are USD per 1M tokens, exactly as published unless `derived` says otherwise. */
export interface TokenPrices {
  input: number;
  output: number;
  /** Price of a cached-prefix read. Undefined = provider publishes no cache price for this model. */
  cacheRead?: number;
  /** Price of writing the prefix into the cache (a cache miss on a cacheable prefix). */
  cacheWrite?: number;
}

export interface LongContextPricing extends TokenPrices {
  /** Requests whose prompt is above this many input tokens pay these prices instead. */
  aboveInputTokens: number;
}

/**
 * Time-of-day pricing (DeepSeek). Listed prices are the peak prices; off-peak
 * is `offPeakMultiplier` of them during all hours outside `peakHoursPerWeek`.
 */
export interface TimeOfDayPricing {
  peakHoursPerWeek: number;
  offPeakMultiplier: number;
}

/** How much text one request can hold, from the provider's model page. */
export interface ContextLimit {
  /** Prompt and response together, in tokens. */
  window: number;
  /** Separate cap on the prompt alone, where the provider publishes one. */
  maxInput?: number;
  sourceUrl: string;
  checkedDate: string;
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  pricingUrl: string;
  cachingUrl: string;
  batchUrl?: string;
  /** Minimum prefix length (tokens) before caching applies. */
  minCacheTokens: number;
  /** How long a cache entry lives without use. Drives the cold-write model. */
  cacheTtlSeconds: number;
  /** Discount on deferrable traffic, 0–1. 0 = no batch/off-peak option. */
  batchDiscount: number;
  /** Can cached-input pricing be combined with the batch discount? */
  batchStacksWithCache: boolean;
  /** Free-text notes that end up in PRICING_SOURCES.md. */
  notes: string[];
}

export interface ModelInfo {
  id: string;
  provider: ProviderId;
  name: string;
  sizeClass: SizeClass;
  prices: TokenPrices;
  context: ContextLimit;
  longContext?: LongContextPricing;
  timeOfDay?: TimeOfDayPricing;
  /** Older model kept so users can pick it as their *current* model. Never recommended. */
  legacy?: boolean;
  /** Per-model overrides of provider caching/batch rules. */
  overrides?: Partial<
    Pick<ProviderInfo, "minCacheTokens" | "cacheTtlSeconds" | "batchDiscount" | "batchStacksWithCache">
  >;
  /** Which price fields were computed from a documented rule rather than read off a table. */
  derived?: string;
  sourceUrl: string;
  checkedDate: string;
}

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** Quality tier of a model *for a given task*. "limited" = never recommended for it. */
export const QUALITY_TIERS = ["limited", "basic", "strong", "frontier"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export function tierRank(tier: QualityTier): number {
  return QUALITY_TIERS.indexOf(tier);
}

/** Everything the engine needs to know about the market. Injected so tests can use fixtures. */
export interface Catalog {
  models: ModelInfo[];
  providers: Record<ProviderId, ProviderInfo>;
  /** `inputTokens` is the average prompt length: long prompts lower some ratings. */
  tierOf(modelId: string, task: TaskType, inputTokens?: number): QualityTier;
}
