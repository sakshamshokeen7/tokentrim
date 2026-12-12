/**
 * Generates PRICING_SOURCES.md and MODEL_TIERS.md from src/lib/catalog, so the
 * docs can never drift from the numbers the engine uses.
 *
 *   npm run docs:gen     write the files
 *   npm run docs:check   fail (exit 1) if the committed files are out of date
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { MODELS, PROVIDER_INFO, PRICES_CHECKED } from "../src/lib/catalog/models";
import { ROUTING_SHARE, METERLINE_DISCOUNT } from "../src/lib/catalog/assumptions";
import {
  AA_THRESHOLDS,
  BENCHMARKS,
  BENCHMARK_SOURCES,
  LONG_PROMPT_TOKENS,
  TASK_ADJUSTMENT,
  baseTier,
  tierFor,
} from "../src/lib/catalog/tiers";
import { PROVIDERS, TASK_TYPES } from "../src/lib/catalog/types";

const ROOT = join(__dirname, "..");
const HEADER = "<!-- Generated from src/lib/catalog by `npm run docs:gen`. Edit the catalog, not this file. -->\n";

const usd = (n: number) => `$${Number(n.toFixed(4))}`;

function pricingSources(): string {
  const out: string[] = [
    HEADER,
    "# Pricing sources\n",
    `Every price the cost engine uses, with the official page it came from. All prices are USD per 1M tokens, standard (non-priority) tier, checked ${PRICES_CHECKED}.\n`,
    "Where a number is computed from a rule on the provider's page instead of read from a table, the line says so (\"derived\").\n",
  ];

  for (const p of PROVIDERS) {
    const info = PROVIDER_INFO[p];
    out.push(`## ${info.name}\n`);
    for (const m of MODELS.filter((x) => x.provider === p)) {
      const tag = m.legacy ? " (legacy, selectable as current model only)" : "";
      const tod = m.timeOfDay ? " (peak price; off-peak is 50%)" : "";
      out.push(
        `- ${m.id}${tag}: input ${usd(m.prices.input)} / output ${usd(m.prices.output)} per 1M tokens${tod} — ${m.sourceUrl} — checked ${m.checkedDate}`,
      );
      if (m.prices.cacheRead !== undefined) {
        out.push(
          `- ${m.id} prompt caching: write ${usd(m.prices.cacheWrite ?? m.prices.input)} / read ${usd(m.prices.cacheRead)} per 1M tokens — ${info.cachingUrl} — checked ${m.checkedDate}${m.derived ? ` (derived: ${m.derived})` : ""}`,
        );
      } else {
        out.push(`- ${m.id} prompt caching: no cached-input price published — ${m.sourceUrl} — checked ${m.checkedDate}`);
      }
      if (m.longContext) {
        const lc = m.longContext;
        out.push(
          `- ${m.id} prompts over ${lc.aboveInputTokens.toLocaleString("en-US")} tokens: input ${usd(lc.input)} / output ${usd(lc.output)} / cache read ${usd(lc.cacheRead ?? 0)} per 1M tokens — ${m.sourceUrl} — checked ${m.checkedDate}`,
        );
      }
    }
    const batch =
      info.batchDiscount > 0
        ? `${Math.round(info.batchDiscount * 100)}% off${info.batchStacksWithCache ? ", stacks with caching" : ", does not stack with caching"}`
        : "no batch discount";
    out.push(`- Batch: ${batch} — ${info.batchUrl ?? info.pricingUrl} — checked ${PRICES_CHECKED}`);
    out.push(
      `- Caching rules used: minimum ${info.minCacheTokens} prefix tokens, cache lifetime ${info.cacheTtlSeconds / 60} min — ${info.cachingUrl} — checked ${PRICES_CHECKED}`,
    );
    out.push("", "Notes:", ...info.notes.map((n) => `- ${n}`), "");
  }

  out.push("## Not from a provider\n");
  out.push(`- Meterline committed capacity: flat ${METERLINE_DISCOUNT * 100}% off list price, as given in the assignment brief.`);
  out.push(
    `- Routing shares (assumption, see ARCHITECTURE.md): ${Object.entries(ROUTING_SHARE)
      .map(([t, s]) => `${t} ${Math.round(s * 100)}%`)
      .join(", ")}.`,
  );
  return out.join("\n") + "\n";
}

function modelTiers(): string {
  const out: string[] = [
    HEADER,
    "# Model quality tiers\n",
    "Recommendations only move a workload to a model rated at or above the tier the user asks for, for that task type:\n",
    "| Quality requirement | Minimum tier |",
    "|---|---|",
    "| Must stay frontier | frontier |",
    "| Good enough is fine | strong |",
    "| Cheapest that works | basic |",
    "",
    "## Method\n",
    `1. **Base tier from one public number.** We use the ${BENCHMARK_SOURCES.aaIndex.name} (${BENCHMARK_SOURCES.aaIndex.url}, checked ${BENCHMARK_SOURCES.aaIndex.checked}), because it is a single composite that covers every provider here on the same scale. Cut-offs: ${AA_THRESHOLDS.filter((t) => Number.isFinite(t.min))
      .map((t) => `${t.tier} ≥ ${t.min}`)
      .join(", ")}, otherwise limited.`,
    `2. **Cross-check with LMArena.** Text (${BENCHMARK_SOURCES.arenaText.url}) and WebDev (${BENCHMARK_SOURCES.arenaWebdev.url}) scores are shown below. Every frontier-tier model that has a WebDev score is at 1,750 or above, which backs the code placements.`,
    "3. **Per-task adjustment (judgement).** " +
      Object.entries(TASK_ADJUSTMENT)
        .map(([t, s]) => `${t} ${s > 0 ? `+${s}` : s === 0 ? "±0" : s}`)
        .join(", ") +
      ". Classification/extraction and summarisation are narrow, well-specified tasks that providers explicitly position their small models for, so a model one tier down does them at the level of the tier above. Agentic, multi-step work compounds errors across steps, so non-frontier models drop one tier there; frontier models are not demoted.",
    `4. **Long prompts.** When the average prompt is over ${LONG_PROMPT_TOKENS.toLocaleString("en-US")} tokens, models with a base tier below strong drop one more tier. Models that can't hold the prompt and response are never suggested. See "Long prompts" below.`,
    "5. **No index score → written judgement.** A few models have no index value on the leaderboard; their placement and reason are listed below.",
    "",
    "## Base tiers and evidence\n",
    "| Model | Listed as | AA Index | LMArena Text | LMArena WebDev | Base tier | Basis |",
    "|---|---|---|---|---|---|---|",
  ];

  for (const m of MODELS) {
    const b = BENCHMARKS[m.id];
    const basis = b.aaIndex !== undefined ? "AA Index cut-off" : `Judgement: ${b.judgement?.reason ?? ""}`;
    out.push(
      `| ${m.name}${m.legacy ? " (legacy)" : ""} | ${b.listedAs ?? "—"} | ${b.aaIndex ?? "n/a"} | ${b.arenaText ?? "n/a"} | ${b.arenaWebdev ?? "n/a"} | ${baseTier(m.id)} | ${basis} |`,
    );
  }

  out.push("", "## Tier per task type\n");
  out.push(`| Model | ${TASK_TYPES.join(" | ")} |`);
  out.push(`|---|${TASK_TYPES.map(() => "---").join("|")}|`);
  for (const m of MODELS) {
    out.push(`| ${m.name} | ${TASK_TYPES.map((t) => tierFor(m.id, t)).join(" | ")} |`);
  }

  out.push(
    "",
    "## Long prompts\n",
    "Each model's limit, from the provider's own page. A model is only suggested if the average prompt plus response fits.\n",
    "| Model | Context window (tokens) | Prompt limit | Source | Checked |",
    "|---|---|---|---|---|",
    ...MODELS.map(
      ({ name, context: c }) =>
        `| ${name} | ${c.window.toLocaleString("en-US")} | ${c.maxInput?.toLocaleString("en-US") ?? "—"} | ${c.sourceUrl} | ${c.checkedDate} |`,
    ),
    "",
    "Fitting isn't the same as working well. NoLiMa (https://arxiv.org/abs/2502.05167, Table 3) compared scores on short prompts with scores at 32K tokens:\n",
    "| Larger / smaller model | Share of short-prompt score kept at 32K |",
    "|---|---|",
    "| GPT-4o / GPT-4o mini | 70% / 16% |",
    "| Llama 3.3 70B / Llama 3.1 8B | 44% / 19% |",
    "| Gemini 1.5 Pro / Gemini 1.5 Flash | 52% / 34% |",
    "",
    "Shares are our division of the table's 32K score by its base score. Chroma's Context Rot report (https://www.trychroma.com/research/context-rot) also found that performance falls with input length.\n",
    "The limits of this evidence: it covers 2024 and 2025 models on synthetic tests, and RULER (https://arxiv.org/abs/2404.06654) is less clear on size, with Llama 3.1 8B scoring above 70B at 128K. The fall with length is well supported. The 32K cut-off, the one-tier step and applying it by base tier are our judgement.",
    "",
    "## Where we used judgement\n",
    "- **The long-prompt rule** above: the direction is measured, the size of the step is not.",
    "- **The per-task adjustment** above is our call, not a benchmark output. It is the main lever on how aggressive recommendations are, so it is kept in one place (`TASK_ADJUSTMENT` in `src/lib/catalog/tiers.ts`).",
    "- **One composite index for everything.** Task-specific leaderboards (SWE-bench, tool-use benchmarks) would be better for code and agentic placements, but on the day we checked, the SWE-bench Verified table did not render and Artificial Analysis showed no Coding/Agentic sub-index values, so we did not use them.",
    "- **DeepSeek V4 Pro scores below DeepSeek V4.1 Flash** (23 vs 32) because the Pro release is older (0813 vs 1017). We follow the data rather than the product names.",
    "- **Legacy OpenAI models** (GPT-6.2 Astra, GPT-4.1, GPT-4o, GPT-4o mini) are here so people can select what they run today. They are never recommended, so their tier only affects the \"your model is below the bar\" warning.",
    "- **Kimi K3.1 Pro** is listed on the Kimi K3 Hugging Face card as the newer version of that open-weight model (repo moonshotai/Kimi-K3.1-Pro), and it is the Kimi model Together prices.",
    "",
  );
  return out.join("\n");
}

const files: Record<string, string> = {
  "PRICING_SOURCES.md": pricingSources(),
  "MODEL_TIERS.md": modelTiers(),
};

const check = process.argv.includes("--check");
let stale = false;
for (const [name, content] of Object.entries(files)) {
  const path = join(ROOT, name);
  if (check) {
    const current = existsSync(path) ? readFileSync(path, "utf8") : "";
    if (current !== content) {
      console.error(`${name} is out of date. Run \`npm run docs:gen\` and commit the result.`);
      stale = true;
    }
  } else {
    writeFileSync(path, content);
    console.log(`wrote ${name}`);
  }
}
if (stale) process.exit(1);
