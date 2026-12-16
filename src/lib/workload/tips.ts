import { getModel } from "../catalog";
import { LOW_SAVINGS_USD } from "../catalog/assumptions";
import type { ReportResult, WorkloadLine } from "../engine";
import { formatCount } from "../format";

/**
 * Advice we don't price. How much these save depends on things the form doesn't ask, such as
 * how often people repeat a question, so they carry no figures and never touch the totals.
 */
export interface Tip {
  title: string;
  text: string;
  /** Names of the workloads it applies to, biggest bill first. */
  workloads: string[];
}

const MAX_TIPS = 3;
/** Rough marks for "long enough to be worth a look", in tokens. Ours, not a provider's. */
const LONG_PROMPT = 3_000;
const LONG_FIXED_PART = 2_000;

interface Rule {
  title: string;
  text: string;
  applies: (line: WorkloadLine) => boolean;
}

const fixedTokens = (line: WorkloadLine) => line.avgInputTokens * line.repeatedPrefixShare;

/** True if responses cost more than prompts at the current model's list price. */
function mostlyOutput(line: WorkloadLine): boolean {
  const prices = getModel(line.modelId)?.prices;
  return !!prices && line.avgOutputTokens * prices.output > line.avgInputTokens * prices.input;
}

/** When two rules apply to the same spend, the earlier one wins. */
const RULES: Rule[] = [
  {
    title: "Settle the obvious cases in code",
    text: "Rules or a small classifier may handle the easy items, so only the unclear ones need a model at all.",
    applies: (l) => l.taskType === "classification",
  },
  {
    title: "Send fewer passages",
    text: "Check how many of the retrieved passages the answers really use. A reranker can pick the best few and drop the rest.",
    applies: (l) => l.taskType === "rag" && l.avgInputTokens >= LONG_PROMPT,
  },
  {
    title: "Shorten the history you send",
    text: "Keep the latest messages or steps word for word, and replace the older ones with a short summary.",
    applies: (l) => (l.taskType === "chat" || l.taskType === "agentic") && l.avgInputTokens >= LONG_PROMPT,
  },
  {
    title: "Ask for shorter responses",
    text: "Responses cost more than prompts here. Set a length limit, ask for compact output, and turn reasoning down where the task allows it.",
    applies: mostlyOutput,
  },
  {
    title: "Save answers to common questions",
    text: "If people often ask the same thing, return a saved answer without calling a model. Start with exact matches, and skip anything personal or time-sensitive.",
    applies: (l) => l.taskType === "chat" || l.taskType === "rag",
  },
  {
    title: "Try a small model first",
    text: "If tests can check the result, let a small model go first and call the bigger one only when the tests fail.",
    applies: (l) => l.taskType === "code",
  },
  {
    title: "Trim the fixed part of the prompt",
    text: `More than ${formatCount(LONG_FIXED_PART)} tokens go out unchanged with every request. Cut repeated instructions and any examples that don't change the answer.`,
    applies: (l) => fixedTokens(l) > LONG_FIXED_PART,
  },
];

/** Up to three tips, the ones covering the most spend first. */
export function tipsFor(lines: WorkloadLine[], result: ReportResult): Tip[] {
  // With a bill this small, no change is worth anyone's time.
  if (result.totals.baselineMonthly < LOW_SAVINGS_USD) return [];

  const workloads = lines
    .map((line, i) => ({
      line,
      name: line.label ?? `Workload ${i + 1}`,
      cost: result.lines[i].baselineMonthly,
    }))
    .sort((a, b) => b.cost - a.cost);

  return RULES.map(({ title, text, applies }) => {
    const matches = workloads.filter((w) => applies(w.line));
    return { title, text, workloads: matches.map((w) => w.name), spend: matches.reduce((sum, w) => sum + w.cost, 0) };
  })
    .filter((tip) => tip.workloads.length > 0)
    .sort((a, b) => b.spend - a.spend)
    .slice(0, MAX_TIPS)
    .map(({ title, text, workloads }) => ({ title, text, workloads }));
}
