import type { ModelInfo, ProviderId, ProviderInfo } from "./types";

/**
 * Every number here must trace to the URL next to it. PRICING_SOURCES.md is
 * generated from this file (`npm run docs:gen`), so edit prices here only.
 */
export const PRICES_CHECKED = "2026-12-11";

export const PROVIDER_INFO: Record<ProviderId, ProviderInfo> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    cachingUrl: "https://developers.openai.com/api/docs/guides/prompt-caching",
    batchUrl: "https://developers.openai.com/api/docs/guides/batch",
    minCacheTokens: 1024,
    cacheTtlSeconds: 30 * 60,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    notes: [
      "Caching is automatic. GPT-5.6+ models: 1,024-token minimum, 30-minute default TTL, cache writes billed at 1.25x input.",
      "Batch API is 50% off. The pricing page lists a discounted cached-input price under Batch, so we treat batch + cache as stacking (inferred from the table, not stated in prose).",
      "Older models (gpt-4.1, gpt-4o, gpt-4o-mini) have no cache-write charge and no batch cached-input price listed, so for them batch does not stack with cache.",
    ],
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    cachingUrl: "https://platform.claude.com/docs/en/build-with-claude/prompt-caching",
    batchUrl: "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    minCacheTokens: 512,
    cacheTtlSeconds: 5 * 60,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    notes: [
      "Caching is opt-in (cache_control). Default TTL 5 minutes; 5-minute writes cost 1.25x input, reads 0.1x (0.05x on Opus 5.5 and Sonnet 5.5).",
      "Minimum cacheable prompt is 512 tokens on the models listed here.",
      "Batch is 50% off and the pricing page states the caching multipliers stack with the Batch discount.",
      "Haiku 5.5 charges higher rates when a request's prompt is over 100,000 tokens.",
    ],
  },
  google: {
    id: "google",
    name: "Google Gemini",
    pricingUrl: "https://aistudio.google.com/docs/pricing",
    cachingUrl: "https://aistudio.google.com/docs/caching",
    batchUrl: "https://aistudio.google.com/docs/batch-api",
    minCacheTokens: 4096,
    cacheTtlSeconds: 60 * 60,
    batchDiscount: 0.5,
    batchStacksWithCache: true,
    notes: [
      "Implicit caching is on by default for Gemini 2.5 and newer, with no storage fee. Minimum 4,096 input tokens on Gemini 3 and 4.",
      "Implicit cache retention is best-effort and not given as a fixed TTL; we assume 1 hour (assumption). Writes cost the normal input price, so the TTL only affects the hit rate.",
      "Batch is 50% off, and the Batch price table lists discounted context-caching prices, so we treat them as stacking.",
      "gemini-3.8-flash prices double on 2027-01-01 ($1.50 in / $7.50 out / $0.15 cached), per the pricing page.",
    ],
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    cachingUrl: "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching",
    batchUrl: "https://docs.mistral.ai/inference/batch-processing",
    minCacheTokens: 64,
    cacheTtlSeconds: 5 * 60,
    batchDiscount: 0.5,
    batchStacksWithCache: false,
    notes: [
      "Docs: cached prompt tokens are billed at 10% of the model's input price unless the pricing page lists a different cached price. Cache blocks are 64 tokens, which we use as the minimum.",
      "TTL is not stated; we assume 5 minutes (assumption). There is no write surcharge, so this only affects the hit rate.",
      "Batch is 50% off. Whether it combines with cached pricing is not stated, so we assume it does not (conservative).",
      "The mistral.ai/pricing FAQ still quotes $0.5/$1.5 for 'Mistral Large'; the docs pricing table and the Large 4 model card both say $0.7/$2.1, which we use.",
    ],
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    cachingUrl: "https://api-docs.deepseek.com/guides/kv_cache",
    minCacheTokens: 64,
    cacheTtlSeconds: 60 * 60,
    batchDiscount: 0,
    batchStacksWithCache: true,
    notes: [
      "Only two models are on the API (deepseek-v4-pro and deepseek-flash); there is no mid-tier model.",
      "Context caching is automatic with no write surcharge (a miss is billed at the normal input price). Minimum length and TTL are not stated; we assume 64 tokens and 1 hour (assumptions).",
      "No batch API. Off-peak hours are billed at 50% of the peak price. Peak is 01:00-04:00 and 06:00-10:00 UTC on weekdays (35 h/week).",
      "We assume real-time traffic is spread evenly over the week, so its effective price is a blend of 35 peak hours and 133 off-peak hours (60.4% of peak). Deferrable traffic can run fully off-peak (50% of peak), a 17.2% saving on the blend. This is the 'batch' lever for DeepSeek.",
    ],
  },
  together: {
    id: "together",
    name: "Together AI (open-weight)",
    pricingUrl: "https://www.together.ai/pricing",
    cachingUrl: "https://docs.together.ai/docs/prompt-caching",
    batchUrl: "https://docs.together.ai/docs/batch-inference",
    minCacheTokens: 1024,
    cacheTtlSeconds: 60 * 60,
    batchDiscount: 0,
    batchStacksWithCache: false,
    notes: [
      "Open-weight models served by a hosted provider. Groq was considered, but it shows 'Contact sales' instead of per-token prices for its Llama models and Together has no Llama chat models, so we use Together's open-weight lineup.",
      "Caching is automatic with no write charge; entries 'typically last about an hour'. The minimum prefix is not stated, so we assume 1,024 tokens (assumption).",
      "Batch inference discounts currently apply only to audio models; chat models run at standard rates, so the batch lever is 0% here.",
    ],
  },
};

const OPENAI = PROVIDER_INFO.openai.pricingUrl;
const ANTHROPIC = PROVIDER_INFO.anthropic.pricingUrl;
const GOOGLE = PROVIDER_INFO.google.pricingUrl;
const MISTRAL = PROVIDER_INFO.mistral.pricingUrl;
const DEEPSEEK = PROVIDER_INFO.deepseek.pricingUrl;
const TOGETHER = PROVIDER_INFO.together.pricingUrl;
const d = PRICES_CHECKED;

export const MODELS: ModelInfo[] = [
  // --- OpenAI -------------------------------------------------------------
  {
    id: "gpt-6.2-astra",
    provider: "openai",
    name: "GPT-6.2 Astra",
    sizeClass: "flagship",
    prices: { input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10 },
    longContext: { aboveInputTokens: 272_000, input: 16, output: 60, cacheRead: 0.8, cacheWrite: 20 },
    derived: "cacheWrite = 1.25x input (caching guide rule for GPT-5.6+)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    sizeClass: "mid",
    prices: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    derived: "cacheWrite = 1.25x input (caching guide rule for GPT-5.6+)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    name: "GPT-6.1 Terra",
    sizeClass: "mid",
    prices: { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 },
    derived: "cacheWrite = 1.25x input (caching guide rule for GPT-5.6+)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    sizeClass: "small",
    prices: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    derived: "cacheWrite = 1.25x input (caching guide rule for GPT-5.6+)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },
  {
    id: "gpt-4.1",
    provider: "openai",
    name: "GPT-4.1",
    sizeClass: "flagship",
    legacy: true,
    prices: { input: 2, output: 8, cacheRead: 0.5, cacheWrite: 2 },
    overrides: { cacheTtlSeconds: 24 * 60 * 60, batchStacksWithCache: false },
    derived: "cacheWrite = input (no write charge on pre-GPT-5.6 models)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },
  {
    id: "gpt-4o",
    provider: "openai",
    name: "GPT-4o",
    sizeClass: "flagship",
    legacy: true,
    prices: { input: 2.5, output: 10, cacheRead: 1.25, cacheWrite: 2.5 },
    overrides: { cacheTtlSeconds: 24 * 60 * 60, batchStacksWithCache: false },
    derived: "cacheWrite = input (no write charge on pre-GPT-5.6 models)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },
  {
    id: "gpt-4o-mini",
    provider: "openai",
    name: "GPT-4o mini",
    sizeClass: "small",
    legacy: true,
    prices: { input: 0.15, output: 0.6, cacheRead: 0.075, cacheWrite: 0.15 },
    overrides: { cacheTtlSeconds: 24 * 60 * 60, batchStacksWithCache: false },
    derived: "cacheWrite = input (no write charge on pre-GPT-5.6 models)",
    sourceUrl: OPENAI,
    checkedDate: d,
  },

  // --- Anthropic ----------------------------------------------------------
  {
    id: "claude-fable-5-2",
    provider: "anthropic",
    name: "Claude Fable 5.2",
    sizeClass: "flagship",
    prices: { input: 8, output: 40, cacheRead: 0.8, cacheWrite: 10 },
    derived: "cacheWrite = 1.25x and cacheRead = 0.1x input (pricing page multipliers for 'most models')",
    sourceUrl: ANTHROPIC,
    checkedDate: d,
  },
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    sizeClass: "flagship",
    prices: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
    sourceUrl: ANTHROPIC,
    checkedDate: d,
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    sizeClass: "mid",
    prices: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    sourceUrl: ANTHROPIC,
    checkedDate: d,
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    sizeClass: "small",
    prices: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
    longContext: { aboveInputTokens: 100_000, input: 0.5, output: 2.5, cacheRead: 0.05, cacheWrite: 0.625 },
    sourceUrl: ANTHROPIC,
    checkedDate: d,
  },

  // --- Google -------------------------------------------------------------
  {
    id: "gemini-4-carbon",
    provider: "google",
    name: "Gemini 4 Carbon",
    sizeClass: "flagship",
    prices: { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 4 },
    derived: "cacheWrite = input (implicit caching has no write or storage fee)",
    sourceUrl: GOOGLE,
    checkedDate: d,
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    name: "Gemini 3.8 Flash",
    sizeClass: "mid",
    prices: { input: 0.75, output: 3.75, cacheRead: 0.075, cacheWrite: 0.75 },
    derived: "cacheWrite = input (implicit caching has no write or storage fee)",
    sourceUrl: GOOGLE,
    checkedDate: d,
  },
  {
    id: "gemini-3.5-flash-lite",
    provider: "google",
    name: "Gemini 3.5 Flash-Lite",
    sizeClass: "small",
    prices: { input: 0.3, output: 2.5, cacheRead: 0.03, cacheWrite: 0.3 },
    derived: "cacheWrite = input (implicit caching has no write or storage fee)",
    sourceUrl: GOOGLE,
    checkedDate: d,
  },

  // --- Mistral ------------------------------------------------------------
  {
    id: "mistral-large-4-0",
    provider: "mistral",
    name: "Mistral Large 4",
    sizeClass: "flagship",
    prices: { input: 0.7, output: 2.1, cacheRead: 0.07, cacheWrite: 0.7 },
    derived: "cacheWrite = input (no write surcharge documented)",
    sourceUrl: MISTRAL,
    checkedDate: d,
  },
  {
    id: "mistral-small-2603",
    provider: "mistral",
    name: "Mistral Small 4",
    sizeClass: "mid",
    prices: { input: 0.15, output: 0.6, cacheRead: 0.015, cacheWrite: 0.15 },
    derived: "cacheRead = 10% of input (caching docs default; no cached price in the table)",
    sourceUrl: MISTRAL,
    checkedDate: d,
  },
  {
    id: "ministral-3b-2512",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    sizeClass: "small",
    prices: { input: 0.1, output: 0.1, cacheRead: 0.01, cacheWrite: 0.1 },
    derived: "cacheRead = 10% of input (caching docs default; no cached price in the table)",
    sourceUrl: MISTRAL,
    checkedDate: d,
  },

  // --- DeepSeek (listed = peak prices) ------------------------------------
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    sizeClass: "flagship",
    prices: { input: 1.32, output: 3.96, cacheRead: 0.044, cacheWrite: 1.32 },
    timeOfDay: { peakHoursPerWeek: 35, offPeakMultiplier: 0.5 },
    derived: "cacheWrite = cache-miss input price",
    sourceUrl: DEEPSEEK,
    checkedDate: d,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek V4.1 Flash",
    sizeClass: "small",
    prices: { input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0.3 },
    timeOfDay: { peakHoursPerWeek: 35, offPeakMultiplier: 0.5 },
    derived: "cacheWrite = cache-miss input price",
    sourceUrl: DEEPSEEK,
    checkedDate: d,
  },

  // --- Together AI (open-weight) ------------------------------------------
  {
    id: "moonshotai/Kimi-K3.1-Pro",
    provider: "together",
    name: "Kimi K3.1 Pro",
    sizeClass: "flagship",
    prices: { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2 },
    derived: "cacheWrite = input (Together: no charge for writing to the cache)",
    sourceUrl: TOGETHER,
    checkedDate: d,
  },
  {
    id: "zai-org/GLM-5.3-Flash",
    provider: "together",
    name: "GLM-5.3 Flash",
    sizeClass: "mid",
    prices: { input: 0.15, output: 0.5, cacheRead: 0.03, cacheWrite: 0.15 },
    derived: "cacheWrite = input (Together: no charge for writing to the cache)",
    sourceUrl: TOGETHER,
    checkedDate: d,
  },
  {
    id: "Qwen/Qwen3.5-9B",
    provider: "together",
    name: "Qwen3.5 9B",
    sizeClass: "small",
    prices: { input: 0.17, output: 0.25 },
    sourceUrl: TOGETHER,
    checkedDate: d,
  },
];

const byId = new Map(MODELS.map((m) => [m.id, m]));

export function getModel(id: string): ModelInfo | undefined {
  return byId.get(id);
}
