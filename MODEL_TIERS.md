<!-- Generated from src/lib/catalog by `npm run docs:gen`. Edit the catalog, not this file. -->

# Model quality tiers

Recommendations only move a workload to a model rated at or above the tier the user asks for, for that task type:

| Quality requirement | Minimum tier |
|---|---|
| Must stay frontier | frontier |
| Good enough is fine | strong |
| Cheapest that works | basic |

## Method

1. **Base tier from one public number.** We use the Artificial Analysis Intelligence Index (https://artificialanalysis.ai/leaderboards/models, checked 2026-12-11), because it is a single composite that covers every provider here on the same scale. Cut-offs: frontier ≥ 55, strong ≥ 40, basic ≥ 20, otherwise limited.
2. **Cross-check with LMArena.** Text (https://arena.ai/leaderboard/text) and WebDev (https://arena.ai/leaderboard/code/webdev) scores are shown below. Every model in the frontier tier is also in the WebDev top 8, which backs the code placements.
3. **Per-task adjustment (judgement).** chat ±0, classification +1, summarisation +1, code ±0, rag ±0, agentic -1. Classification/extraction and summarisation are narrow, well-specified tasks that providers explicitly position their small models for, so a model one tier down does them at the level of the tier above. Agentic, multi-step work compounds errors across steps, so non-frontier models drop one tier there; frontier models are not demoted.
4. **No index score → written judgement.** A few models have no index value on the leaderboard; their placement and reason are listed below.

## Base tiers and evidence

| Model | Listed as | AA Index | LMArena Text | LMArena WebDev | Base tier | Basis |
|---|---|---|---|---|---|---|
| GPT-6.2 Astra | GPT-6.2 Astra (Max) | 62 | n/a | 1772 | frontier | AA Index cut-off |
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

## Where we used judgement

- **The per-task adjustment** above is our call, not a benchmark output. It is the main lever on how aggressive recommendations are, so it is kept in one place (`TASK_ADJUSTMENT` in `src/lib/catalog/tiers.ts`).
- **One composite index for everything.** Task-specific leaderboards (SWE-bench, tool-use benchmarks) would be better for code and agentic placements, but on the day we checked, the SWE-bench Verified table did not render and Artificial Analysis showed no Coding/Agentic sub-index values, so we did not use them.
- **DeepSeek V4 Pro scores below DeepSeek V4.1 Flash** (23 vs 32) because the Pro release is older (0813 vs 1017). We follow the data rather than the product names.
- **Legacy OpenAI models** (GPT-4.1, GPT-4o, GPT-4o mini) are here so people can select what they run today. They are never recommended, so their tier only affects the "your model is below the bar" warning.
- **Kimi K3.1 Pro** is listed on the Kimi K3 Hugging Face card as the newer version of that open-weight model (repo moonshotai/Kimi-K3.1-Pro), and it is the Kimi model Together prices.
