<!-- Generated from src/lib/catalog by `npm run docs:gen`. Edit the catalog, not this file. -->

# Model quality tiers

Recommendations only move a workload to a model rated at or above the tier the user asks for, for that task type:

| Quality requirement | Minimum tier |
|---|---|
| Must stay frontier | frontier |
| Good enough is fine | strong |
| Cheapest that works | basic |

## Method

1. **Base tier from one public number.** We use the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/leaderboards/models, checked 2026-12-11; GPT-6.3 Astra, Gemini 4 Neon and Gemini 4 Hydrogen on 2026-12-12), because it is a single composite that covers every provider here on the same scale. Cut-offs: frontier ≥ 55, strong ≥ 40, basic ≥ 20, otherwise limited.
2. **Cross-check with LMArena.** Text (https://arena.ai/leaderboard/text) and WebDev (https://arena.ai/leaderboard/code/webdev) scores are shown below. Every frontier-tier model that has a WebDev score is at 1,750 or above, which backs the code placements.
3. **Per-task adjustment (judgement).** chat ±0, classification +1, summarisation +1, code ±0, rag ±0, agentic -1. Classification/extraction and summarisation are narrow, well-specified tasks that providers explicitly position their small models for, so a model one tier down does them at the level of the tier above. Agentic, multi-step work compounds errors across steps, so non-frontier models drop one tier there; frontier models are not demoted.
4. **Long prompts.** When the average prompt is over 32,000 tokens, models with a base tier below strong drop one more tier. Models that can't hold the prompt and response are never suggested. See "Long prompts" below.
5. **No index score → written judgement.** A few models have no index value on the leaderboard; their placement and reason are listed below.

## Base tiers and evidence

| Model | Listed as | AA Index | LMArena Text | LMArena WebDev | Base tier | Basis |
|---|---|---|---|---|---|---|
| GPT-6.3 Astra | GPT-6.3 Astra (Max) | 64 | n/a | 1829 | frontier | AA Index cut-off |
| GPT-6.2 Astra (legacy) | GPT-6.2 Astra (Max) | 62 | n/a | 1772 | frontier | AA Index cut-off |
| GPT-6.2 Sol | GPT-6.2 Sol (Max) | 57 | n/a | 1753 | frontier | AA Index cut-off |
| GPT-6.1 Terra | GPT-6.1 Terra (Max) | 51 | n/a | n/a | strong | AA Index cut-off |
| GPT-6 Luna | GPT-6 Luna (Max) | 28 | n/a | n/a | basic | AA Index cut-off |
| GPT-4.1 (legacy) | GPT-4.1 (2025-04-14) | n/a | n/a | n/a | basic | Judgement: Legacy, no index row. LMArena Text rank 152. |
| GPT-4o (legacy) | GPT-4o (2024-08-06) | n/a | n/a | n/a | basic | Judgement: Legacy, no index row. LMArena Text rank 236-251. |
| GPT-4o mini (legacy) | GPT-4o mini (2024-07-18) | n/a | n/a | n/a | limited | Judgement: Legacy, no index row. LMArena Text rank 277. |
| Claude Fable 5.2 | Claude Fable 5.2 (Max) | 65 | 1502 | 1815 | frontier | AA Index cut-off |
| Claude Opus 5.5 | Claude Opus 5.5 (Max/High) | 59 | 1507 | 1817 | frontier | AA Index cut-off |
| Claude Sonnet 5.5 | Claude Sonnet 5.5 (Max/xHigh) | 55 | n/a | 1772 | frontier | AA Index cut-off |
| Claude Haiku 5.5 | Claude Haiku 5.5 (Max) | 37 | n/a | n/a | basic | AA Index cut-off |
| Gemini 4 Carbon | Gemini 4 Carbon (High) | 60 | 1527 | 1758 | frontier | AA Index cut-off |
| Gemini 4 Neon | Gemini 4 Neon (Xhigh) | 62 | n/a | n/a | frontier | AA Index cut-off |
| Gemini 4 Hydrogen | Gemini 4 Hydrogen (Xhigh) | 54 | n/a | n/a | strong | AA Index cut-off |
| Gemini 3.8 Flash | Gemini 3.8 Flash (High) | n/a | 1498 | n/a | strong | Judgement: No Intelligence Index row. LMArena Text 1498 (#11) is within 30 points of #1, but Google calls it a previous-generation Flash model, so we place it one step below frontier. |
| Gemini 3.5 Flash-Lite | Gemini 3.5 Flash-Lite | 12 | n/a | n/a | limited | AA Index cut-off |
| Mistral Large 4 | Mistral Large 4 (High) | 26 | n/a | n/a | basic | AA Index cut-off |
| Mistral Small 4 | Mistral Small 4 (Reasoning) | 4 | n/a | n/a | limited | AA Index cut-off |
| Ministral 3 (3B) | — | n/a | n/a | n/a | limited | Judgement: Listed on Artificial Analysis with no index value. A 3B model; only promoted to basic for the easy tasks below. |
| DeepSeek V4 Pro | DeepSeek V4 Pro 0813 (Max) | 23 | 1458 | n/a | basic | AA Index cut-off |
| DeepSeek V4.1 Flash | DeepSeek V4.1 Flash 1017 (Max) | 32 | n/a | 1657 | basic | AA Index cut-off |
| Kimi K3.1 Pro | Kimi K3.1 Pro | 47 | n/a | n/a | strong | AA Index cut-off |
| GLM-5.3 Flash | GLM-5.3-Flash (Max) | 28 | 1476 | n/a | basic | AA Index cut-off |
| Qwen3.5 9B | — | n/a | n/a | n/a | limited | Judgement: Only the non-reasoning variant is listed on Artificial Analysis, with no index value. A 9B model; only promoted to basic for the easy tasks below. |

## Tier per task type

| Model | chat | classification | summarisation | code | rag | agentic |
|---|---|---|---|---|---|---|
| GPT-6.3 Astra | frontier | frontier | frontier | frontier | frontier | frontier |
| GPT-6.2 Astra | frontier | frontier | frontier | frontier | frontier | frontier |
| GPT-6.2 Sol | frontier | frontier | frontier | frontier | frontier | frontier |
| GPT-6.1 Terra | strong | frontier | frontier | strong | strong | basic |
| GPT-6 Luna | basic | strong | strong | basic | basic | limited |
| GPT-4.1 | basic | strong | strong | basic | basic | limited |
| GPT-4o | basic | strong | strong | basic | basic | limited |
| GPT-4o mini | limited | basic | basic | limited | limited | limited |
| Claude Fable 5.2 | frontier | frontier | frontier | frontier | frontier | frontier |
| Claude Opus 5.5 | frontier | frontier | frontier | frontier | frontier | frontier |
| Claude Sonnet 5.5 | frontier | frontier | frontier | frontier | frontier | frontier |
| Claude Haiku 5.5 | basic | strong | strong | basic | basic | limited |
| Gemini 4 Carbon | frontier | frontier | frontier | frontier | frontier | frontier |
| Gemini 4 Neon | frontier | frontier | frontier | frontier | frontier | frontier |
| Gemini 4 Hydrogen | strong | frontier | frontier | strong | strong | basic |
| Gemini 3.8 Flash | strong | frontier | frontier | strong | strong | basic |
| Gemini 3.5 Flash-Lite | limited | basic | basic | limited | limited | limited |
| Mistral Large 4 | basic | strong | strong | basic | basic | limited |
| Mistral Small 4 | limited | basic | basic | limited | limited | limited |
| Ministral 3 (3B) | limited | basic | basic | limited | limited | limited |
| DeepSeek V4 Pro | basic | strong | strong | basic | basic | limited |
| DeepSeek V4.1 Flash | basic | strong | strong | basic | basic | limited |
| Kimi K3.1 Pro | strong | frontier | frontier | strong | strong | basic |
| GLM-5.3 Flash | basic | strong | strong | basic | basic | limited |
| Qwen3.5 9B | limited | basic | basic | limited | limited | limited |

## Long prompts

Each model's limit, from the provider's own page. A model is only suggested if the average prompt plus response fits.

| Model | Context window (tokens) | Prompt limit | Source | Checked |
|---|---|---|---|---|
| GPT-6.3 Astra | 1,050,000 | 922,000 | https://developers.openai.com/api/docs/models/gpt-6.3-astra | 2026-12-12 |
| GPT-6.2 Astra | 1,050,000 | 922,000 | https://developers.openai.com/api/docs/models/gpt-6.2-astra | 2026-12-12 |
| GPT-6.2 Sol | 1,050,000 | 922,000 | https://developers.openai.com/api/docs/models/gpt-6.2-sol | 2026-12-12 |
| GPT-6.1 Terra | 1,050,000 | 922,000 | https://developers.openai.com/api/docs/models/gpt-6.1-terra | 2026-12-12 |
| GPT-6 Luna | 1,050,000 | 922,000 | https://developers.openai.com/api/docs/models/gpt-6-luna | 2026-12-12 |
| GPT-4.1 | 1,047,576 | — | https://developers.openai.com/api/docs/models/gpt-4.1 | 2026-12-12 |
| GPT-4o | 128,000 | — | https://developers.openai.com/api/docs/models/gpt-4o | 2026-12-12 |
| GPT-4o mini | 128,000 | — | https://developers.openai.com/api/docs/models/gpt-4o-mini | 2026-12-12 |
| Claude Fable 5.2 | 1,000,000 | — | https://platform.claude.com/docs/en/about-claude/models/overview | 2026-12-12 |
| Claude Opus 5.5 | 1,000,000 | — | https://platform.claude.com/docs/en/about-claude/models/overview | 2026-12-12 |
| Claude Sonnet 5.5 | 1,000,000 | — | https://platform.claude.com/docs/en/about-claude/models/overview | 2026-12-12 |
| Claude Haiku 5.5 | 1,000,000 | — | https://platform.claude.com/docs/en/about-claude/models/overview | 2026-12-12 |
| Gemini 4 Carbon | 1,048,576 | — | https://aistudio.google.com/docs/models/gemini-4-carbon | 2026-12-12 |
| Gemini 4 Neon | 1,048,576 | — | https://aistudio.google.com/docs/models/gemini-4-neon | 2026-12-12 |
| Gemini 4 Hydrogen | 1,048,576 | — | https://aistudio.google.com/docs/models/gemini-4-hydrogen | 2026-12-12 |
| Gemini 3.8 Flash | 1,048,576 | — | https://aistudio.google.com/docs/models/gemini-3.8-flash | 2026-12-12 |
| Gemini 3.5 Flash-Lite | 1,048,576 | — | https://aistudio.google.com/docs/models/gemini-3.5-flash-lite | 2026-12-12 |
| Mistral Large 4 | 1,000,000 | — | https://docs.mistral.ai/models/mistral-large-4-0 | 2026-12-12 |
| Mistral Small 4 | 256,000 | — | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | 2026-12-12 |
| Ministral 3 (3B) | 256,000 | — | https://docs.mistral.ai/models/ministral-3-3b-25-12 | 2026-12-12 |
| DeepSeek V4 Pro | 1,000,000 | — | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-12 |
| DeepSeek V4.1 Flash | 1,000,000 | — | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-12 |
| Kimi K3.1 Pro | 1,048,576 | — | https://docs.together.ai/docs/serverless-models | 2026-12-12 |
| GLM-5.3 Flash | 1,048,575 | — | https://docs.together.ai/docs/serverless-models | 2026-12-12 |
| Qwen3.5 9B | 262,144 | — | https://docs.together.ai/docs/serverless-models | 2026-12-12 |

Fitting isn't the same as working well. NoLiMa (https://arxiv.org/abs/2502.05167, Table 3) compared scores on short prompts with scores at 32K tokens:

| Larger / smaller model | Share of short-prompt score kept at 32K |
|---|---|
| GPT-4o / GPT-4o mini | 70% / 16% |
| Llama 3.3 70B / Llama 3.1 8B | 44% / 19% |
| Gemini 1.5 Pro / Gemini 1.5 Flash | 52% / 34% |

Shares are our division of the table's 32K score by its base score. Chroma's Context Rot report (https://www.trychroma.com/research/context-rot) also found that performance falls with input length.

The limits of this evidence: it covers 2024 and 2025 models on synthetic tests, and RULER (https://arxiv.org/abs/2404.06654) is less clear on size, with Llama 3.1 8B scoring above 70B at 128K. The fall with length is well supported. The 32K cut-off, the one-tier step and applying it by base tier are our judgement.

## Where we used judgement

- **The long-prompt rule** above: the direction is measured, the size of the step is not.
- **The per-task adjustment** above is our call, not a benchmark output. It is the main lever on how aggressive recommendations are, so it is kept in one place (`TASK_ADJUSTMENT` in `src/lib/catalog/tiers.ts`).
- **One composite index for everything.** Task-specific leaderboards (SWE-bench, tool-use benchmarks) would be better for code and agentic placements, but on the day we checked, the SWE-bench Verified table did not render and Artificial Analysis showed no Coding/Agentic sub-index values, so we did not use them.
- **DeepSeek V4 Pro scores below DeepSeek V4.1 Flash** (23 vs 32) because the Pro release is older (0813 vs 1017). We follow the data rather than the product names.
- **Legacy OpenAI models** (GPT-6.2 Astra, GPT-4.1, GPT-4o, GPT-4o mini) are here so people can select what they run today. They are never recommended, so their tier only affects the "your model is below the bar" warning.
- **Kimi K3.1 Pro** is listed on the Kimi K3 Hugging Face card as the newer version of that open-weight model (repo moonshotai/Kimi-K3.1-Pro), and it is the Kimi model Together prices.
