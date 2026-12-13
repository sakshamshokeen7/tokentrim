<!-- Generated from src/lib/catalog by `npm run docs:gen`. Edit the catalog, not this file. -->

# Pricing sources

Every price the cost engine uses, with the official page it came from. All prices are USD per 1M tokens, standard (non-priority) tier, checked 2026-12-11.

Where a number is computed from a rule on the provider's page instead of read from a table, the line says so ("derived").

## OpenAI

- gpt-6.3-astra: input $8 / output $40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-12
- gpt-6.3-astra prompt caching: write $10 / read $0.4 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-12
- gpt-6.3-astra prompts over 272,000 tokens: input $16 / output $60 / cache read $0.8 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-12
- gpt-6.2-astra (legacy, selectable as current model only): input $8 / output $40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-6.2-astra prompt caching: write $10 / read $0.4 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = 1.25x input (caching guide rule for GPT-5.6+))
- gpt-6.2-astra prompts over 272,000 tokens: input $16 / output $60 / cache read $0.8 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-6.2-sol: input $2 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-6.2-sol prompt caching: write $2.5 / read $0.1 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = 1.25x input (caching guide rule for GPT-5.6+))
- gpt-6.1-terra: input $1 / output $5 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-6.1-terra prompt caching: write $1.25 / read $0.05 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = 1.25x input (caching guide rule for GPT-5.6+))
- gpt-6-luna: input $0.1 / output $0.5 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-6-luna prompt caching: write $0.125 / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = 1.25x input (caching guide rule for GPT-5.6+))
- gpt-4.1 (legacy, selectable as current model only): input $2 / output $8 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-4.1 prompt caching: write $2 / read $0.5 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = input (no write charge on pre-GPT-5.6 models))
- gpt-4o (legacy, selectable as current model only): input $2.5 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-4o prompt caching: write $2.5 / read $1.25 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = input (no write charge on pre-GPT-5.6 models))
- gpt-4o-mini (legacy, selectable as current model only): input $0.15 / output $0.6 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-11
- gpt-4o-mini prompt caching: write $0.15 / read $0.075 per 1M tokens — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11 (derived: cacheWrite = input (no write charge on pre-GPT-5.6 models))
- Batch: 50% off, stacks with caching — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-11
- Caching rules used: minimum 1024 prefix tokens, cache lifetime 30 min — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-11

Notes:
- Caching is automatic. GPT-5.6+ models: 1,024-token minimum, 30-minute default TTL, cache writes billed at 1.25x input.
- Batch API is 50% off. The pricing page lists a discounted cached-input price under Batch, so we treat batch + cache as stacking (inferred from the table, not stated in prose).
- Older models (gpt-4.1, gpt-4o, gpt-4o-mini) have no cache-write charge and no batch cached-input price listed, so for them batch does not stack with cache.

## Anthropic

- claude-fable-5-2: input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- claude-fable-5-2 prompt caching: write $10 / read $0.2 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-12
- claude-opus-5-5: input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- claude-opus-5-5 prompt caching: write $5 / read $0.2 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-12
- claude-sonnet-5-5: input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- claude-sonnet-5-5 prompt caching: write $2.5 / read $0.1 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-12
- claude-haiku-5-5: input $0.1 / output $0.5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- claude-haiku-5-5 prompt caching: write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-12
- claude-haiku-5-5 prompts over 100,000 tokens: input $0.5 / output $2.5 / cache read $0.05 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-12
- Batch: 50% off, stacks with caching — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-11
- Caching rules used: minimum 512 prefix tokens, cache lifetime 5 min — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-11

Notes:
- Caching is opt-in (cache_control). Default TTL 5 minutes; 5-minute writes cost 1.25x input, reads 0.1x (0.05x on Opus 5.5 and Sonnet 5.5, 0.025x on Fable 5.2).
- Minimum cacheable prompt is 512 tokens on the models listed here.
- Batch is 50% off and the pricing page states the caching multipliers stack with the Batch discount.
- Haiku 5.5 charges higher rates when a request's prompt is over 100,000 tokens.

## Google Gemini

- gemini-4-carbon: input $4 / output $20 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-11
- gemini-4-carbon prompt caching: write $4 / read $0.2 per 1M tokens — https://aistudio.google.com/docs/caching — checked 2026-12-11 (derived: cacheWrite = input (implicit caching has no write or storage fee))
- gemini-4-neon: input $3 / output $15 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-12
- gemini-4-neon prompt caching: write $3 / read $0.15 per 1M tokens — https://aistudio.google.com/docs/caching — checked 2026-12-12
- gemini-4-hydrogen: input $1.5 / output $7.5 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-12
- gemini-4-hydrogen prompt caching: write $1.5 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching — checked 2026-12-12
- gemini-3.8-flash: input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-11
- gemini-3.8-flash prompt caching: write $0.75 / read $0.075 per 1M tokens — https://aistudio.google.com/docs/caching — checked 2026-12-11 (derived: cacheWrite = input (implicit caching has no write or storage fee))
- gemini-3.5-flash-lite: input $0.3 / output $2.5 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-11
- gemini-3.5-flash-lite prompt caching: write $0.3 / read $0.03 per 1M tokens — https://aistudio.google.com/docs/caching — checked 2026-12-11 (derived: cacheWrite = input (implicit caching has no write or storage fee))
- Batch: 50% off, stacks with caching — https://aistudio.google.com/docs/batch-api — checked 2026-12-11
- Caching rules used: minimum 4096 prefix tokens, cache lifetime 60 min — https://aistudio.google.com/docs/caching — checked 2026-12-11

Notes:
- Implicit caching is on by default for Gemini 2.5 and newer, with no storage fee. Minimum 4,096 input tokens on Gemini 3 and 4.
- Implicit cache retention is best-effort and not given as a fixed TTL; we assume 1 hour (assumption). Writes cost the normal input price, so the TTL only affects the hit rate.
- Batch is 50% off, and the Batch price table lists discounted context-caching prices, so we treat them as stacking.
- gemini-3.8-flash prices double on 2027-01-01 ($1.50 in / $7.50 out / $0.15 cached), per the pricing page.
- From 2027-01-12, cache writes on Gemini 4 models will cost 1.25x the input price, per the pricing page. Until then they cost the normal input price, which is what we use.

## Mistral

- mistral-large-4-0: input $0.7 / output $2.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-11
- mistral-large-4-0 prompt caching: write $0.7 / read $0.07 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-11 (derived: cacheWrite = input (no write surcharge documented))
- mistral-small-2603: input $0.15 / output $0.6 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-11
- mistral-small-2603 prompt caching: write $0.15 / read $0.015 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-11 (derived: cacheRead = 10% of input (caching docs default; no cached price in the table))
- ministral-3b-2512: input $0.1 / output $0.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-11
- ministral-3b-2512 prompt caching: write $0.1 / read $0.01 per 1M tokens — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-11 (derived: cacheRead = 10% of input (caching docs default; no cached price in the table))
- Batch: 50% off, does not stack with caching — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-11
- Caching rules used: minimum 64 prefix tokens, cache lifetime 5 min — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-11

Notes:
- Docs: cached prompt tokens are billed at 10% of the model's input price unless the pricing page lists a different cached price. Cache blocks are 64 tokens, which we use as the minimum.
- TTL is not stated; we assume 5 minutes (assumption). There is no write surcharge, so this only affects the hit rate.
- Batch is 50% off. Whether it combines with cached pricing is not stated, so we assume it does not (conservative).
- The mistral.ai/pricing FAQ still quotes $0.5/$1.5 for 'Mistral Large'; the docs pricing table and the Large 4 model card both say $0.7/$2.1, which we use.

## DeepSeek

- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens (peak price; off-peak is 50%) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- deepseek-v4-pro prompt caching: write $1.32 / read $0.044 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache — checked 2026-12-11 (derived: cacheWrite = cache-miss input price)
- deepseek-flash: input $0.3 / output $1.2 per 1M tokens (peak price; off-peak is 50%) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- deepseek-flash prompt caching: write $0.3 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/guides/kv_cache — checked 2026-12-11 (derived: cacheWrite = cache-miss input price)
- Batch: no batch discount — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-11
- Caching rules used: minimum 64 prefix tokens, cache lifetime 60 min — https://api-docs.deepseek.com/guides/kv_cache — checked 2026-12-11

Notes:
- Only two models are on the API (deepseek-v4-pro and deepseek-flash); there is no mid-tier model.
- Context caching is automatic with no write surcharge (a miss is billed at the normal input price). Minimum length and TTL are not stated; we assume 64 tokens and 1 hour (assumptions).
- No batch API. Off-peak hours are billed at 50% of the peak price. Peak is 01:00-04:00 and 06:00-10:00 UTC on weekdays (35 h/week).
- We assume real-time traffic is spread evenly over the week, so its effective price is a blend of 35 peak hours and 133 off-peak hours (60.4% of peak). Deferrable traffic can run fully off-peak (50% of peak), a 17.2% saving on the blend. This is the 'batch' lever for DeepSeek.

## Together AI (open-weight)

- moonshotai/Kimi-K3.1-Pro: input $2 / output $10 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- moonshotai/Kimi-K3.1-Pro prompt caching: write $2 / read $0.2 per 1M tokens — https://docs.together.ai/docs/prompt-caching — checked 2026-12-11 (derived: cacheWrite = input (Together: no charge for writing to the cache))
- zai-org/GLM-5.3-Flash: input $0.15 / output $0.5 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- zai-org/GLM-5.3-Flash prompt caching: write $0.15 / read $0.03 per 1M tokens — https://docs.together.ai/docs/prompt-caching — checked 2026-12-11 (derived: cacheWrite = input (Together: no charge for writing to the cache))
- Qwen/Qwen3.5-9B: input $0.17 / output $0.25 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-11
- Qwen/Qwen3.5-9B prompt caching: no cached-input price published — https://www.together.ai/pricing — checked 2026-12-11
- Batch: no batch discount — https://docs.together.ai/docs/batch-inference — checked 2026-12-11
- Caching rules used: minimum 1024 prefix tokens, cache lifetime 60 min — https://docs.together.ai/docs/prompt-caching — checked 2026-12-11

Notes:
- Open-weight models served by a hosted provider. Groq was considered, but it shows 'Contact sales' instead of per-token prices for its Llama models and Together has no Llama chat models, so we use Together's open-weight lineup.
- Caching is automatic with no write charge; entries 'typically last about an hour'. The minimum prefix 'varies by model' (their example caches 21 tokens), so we assume 1,024 tokens to be safe (assumption).
- Batch inference discounts currently apply only to audio models; chat models run at standard rates, so the batch lever is 0% here.

## Not from a provider

- Meterline committed capacity: flat 20% off list price, as given in the assignment brief.
- Routing shares (assumption, see ARCHITECTURE.md): chat 30%, rag 30%, summarisation 20%, code 20%, agentic 10%, classification 0%.
