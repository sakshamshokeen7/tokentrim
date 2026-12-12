# Build log

## Day 1 — 2026-12-11
**Hours worked:** 6
**Shipped today:** Next.js scaffold, pricing catalog (22 models from 6 providers, each with a source URL and check date), quality tiers per task, the cost engine, and 21 tests. `PRICING_SOURCES.md` and `MODEL_TIERS.md` are generated from the catalog. I also have drafts of `ARCHITECTURE.md` and the CI workflow, not committed yet.
**Learned:** The cheapest list price isn't always the cheapest model: one with cheap cache reads can win once the system prompt is cached. DeepSeek has no batch API, but off-peak hours are half price.
**Stuck on:** Some models have no benchmark score, so I had to place them in a tier by judgement and write down why. I wanted Llama prices, but Groq only says "contact sales" and Together doesn't list any Llama chat models, so I went with Kimi, GLM and Qwen. Assumptions: the assignment was released on 11 Dec, so it's due 17 Dec; 10–30% of requests are easy enough to send to a small model, depending on the task.
**Tomorrow:** Commit the architecture doc and CI, then start the calculator form and results page.
