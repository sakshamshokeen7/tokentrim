import { z } from "zod";
import { getModel, TASK_TYPES } from "../catalog";
import { QUALITY_NEEDS, workloadLineSchema, type WorkloadLine } from "../engine";
import { formatCount } from "../format";

/**
 * A workload line as it sits in the form. Numbers stay as typed ("40k", "", "abc")
 * until the user asks for a calculation, so half-finished input survives a reload.
 */
export const lineDraftSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(80),
  // A saved model can disappear from the catalog; ask again rather than crash.
  modelId: z.string().transform((id) => (getModel(id) ? id : "")),
  requests: z.string().max(40),
  inputTokens: z.string().max(40),
  outputTokens: z.string().max(40),
  taskType: z.enum(TASK_TYPES),
  qualityNeed: z.enum(QUALITY_NEEDS),
  repeatedPercent: z.number().min(0).max(100),
  batchablePercent: z.number().min(0).max(100),
  alreadyUsingCache: z.boolean(),
  alreadyUsingBatch: z.boolean(),
});

export type LineDraft = z.output<typeof lineDraftSchema>;

export const MAX_LINES = 10;

export const REQUIRED_FIELDS = ["modelId", "requests", "inputTokens", "outputTokens"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];
export type DraftErrors = Partial<Record<RequiredField, string>>;

export type ParsedDraft = { ok: true; line: WorkloadLine } | { ok: false; errors: DraftErrors };

export function blankDraft(id: string): LineDraft {
  return {
    id,
    label: "",
    modelId: "",
    requests: "",
    inputTokens: "",
    outputTokens: "",
    taskType: "chat",
    qualityNeed: "good_enough",
    repeatedPercent: 0,
    batchablePercent: 0,
    alreadyUsingCache: false,
    alreadyUsingBatch: false,
  };
}

export function isBlank(draft: LineDraft): boolean {
  const blank = blankDraft(draft.id);
  return (Object.keys(blank) as (keyof LineDraft)[]).every((key) => draft[key] === blank[key]);
}

/** Next free "line-N" id. */
export function nextLineId(drafts: LineDraft[]): string {
  const used = drafts.map((d) => Number(d.id.replace("line-", "")) || 0);
  return `line-${Math.max(0, ...used) + 1}`;
}

const SUFFIX = { "": 1, k: 1e3, m: 1e6, b: 1e9 } as const;

/** Reads counts the way people write them: 40000, 40,000, 1,00,000, 40k, 1.2M. */
export function parseCount(text: string): number | undefined {
  const match = /^(\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(\.\d+)?\s*([kmb]?)$/i.exec(text.trim());
  if (!match) return undefined;
  const [, digits, fraction = "", suffix] = match;
  const base = Number(digits.replaceAll(",", "") + fraction);
  return Math.round(base * SUFFIX[suffix.toLowerCase() as keyof typeof SUFFIX]);
}

const SCHEMA_FIELD: Record<string, RequiredField> = {
  requestsPerMonth: "requests",
  avgInputTokens: "inputTokens",
  avgOutputTokens: "outputTokens",
};

const MISSING: Record<Exclude<RequiredField, "modelId">, string> = {
  requests: "Enter how many requests you send a month, like 40000 or 40k.",
  inputTokens: "Enter the average prompt length in tokens, like 3000 or 3k.",
  outputTokens: "Enter the average response length in tokens, like 400.",
};

/** Turns a form line into the line the engine accepts, or says what to fix. */
export function parseDraft(draft: LineDraft): ParsedDraft {
  const errors: DraftErrors = {};

  const model = getModel(draft.modelId);
  if (!model) errors.modelId = "Choose the model you use today.";

  const read = (field: Exclude<RequiredField, "modelId">) => {
    const n = parseCount(draft[field]);
    if (!n) errors[field] = MISSING[field];
    return n ?? 0;
  };
  const requestsPerMonth = read("requests");
  const avgInputTokens = read("inputTokens");
  const avgOutputTokens = read("outputTokens");

  const parsed = workloadLineSchema.safeParse({
    id: draft.id,
    label: draft.label.trim() || undefined,
    provider: model?.provider,
    modelId: draft.modelId,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
    taskType: draft.taskType,
    qualityNeed: draft.qualityNeed,
    repeatedPrefixShare: draft.repeatedPercent / 100,
    batchableShare: draft.batchablePercent / 100,
    alreadyUsingCache: draft.alreadyUsingCache,
    alreadyUsingBatch: draft.alreadyUsingBatch,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = SCHEMA_FIELD[String(issue.path[0])];
      if (field && issue.code === "too_big") {
        errors[field] = `That's more than we can price. The limit is ${formatCount(Number(issue.maximum))}.`;
      }
    }
  }

  return parsed.success && Object.keys(errors).length === 0
    ? { ok: true, line: parsed.data }
    : { ok: false, errors };
}

/** The workload from the brief: a live support bot and a nightly tagging job. */
export const EXAMPLE_DRAFTS: LineDraft[] = [
  {
    ...blankDraft("line-1"),
    label: "Support bot",
    modelId: "gpt-4o",
    requests: "40,000",
    inputTokens: "3,000",
    outputTokens: "400",
    repeatedPercent: 70,
  },
  {
    ...blankDraft("line-2"),
    label: "Nightly ticket tagging",
    modelId: "gpt-4o",
    requests: "200,000",
    inputTokens: "800",
    outputTokens: "20",
    taskType: "classification",
    qualityNeed: "cheapest_that_works",
    repeatedPercent: 60,
    batchablePercent: 100,
  },
];
