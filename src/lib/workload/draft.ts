import { getModel, TASK_TYPES } from "../catalog";
import { QUALITY_NEEDS, WORKLOAD_LIMITS, type WorkloadLine } from "../engine/types";
import { formatCount } from "../format";

/** Fields the plain-English intake can fill with a guess. */
export const ESTIMATED_FIELDS = [
  "modelId",
  "requests",
  "inputTokens",
  "outputTokens",
  "taskType",
  "qualityNeed",
  "repeatedPercent",
  "batchablePercent",
] as const;
export type EstimatedField = (typeof ESTIMATED_FIELDS)[number];

/**
 * A workload line as it sits in the form. Numbers stay as typed ("40k", "", "abc")
 * until the user asks for a calculation, so half-finished input survives a reload.
 */
export interface LineDraft {
  id: string;
  label: string;
  modelId: string;
  requests: string;
  inputTokens: string;
  outputTokens: string;
  taskType: WorkloadLine["taskType"];
  qualityNeed: WorkloadLine["qualityNeed"];
  repeatedPercent: number;
  batchablePercent: number;
  alreadyUsingCache: boolean;
  alreadyUsingBatch: boolean;
  alreadyRouting: boolean;
  /** What they pay for this today, USD/month. Optional. */
  bill: string;
  /** Values the intake guessed and the visitor hasn't changed yet. */
  estimated?: EstimatedField[];
}

const isText = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const isPercent = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= 100;
const isOneOf = <T extends string>(options: readonly T[], v: unknown): v is T => options.includes(v as T);

/**
 * Reads one line back from localStorage, which anything could have written to.
 * Checked by hand rather than with Zod so the form doesn't make the browser download it.
 */
export function readSavedDraft(value: unknown): LineDraft | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const v = value as Record<keyof LineDraft, unknown>;
  if (
    !(
      isText(v.id, 64) &&
      v.id.length > 0 &&
      isText(v.label, 80) &&
      isText(v.modelId, 100) &&
      isText(v.requests, 40) &&
      isText(v.inputTokens, 40) &&
      isText(v.outputTokens, 40) &&
      isOneOf(TASK_TYPES, v.taskType) &&
      isOneOf(QUALITY_NEEDS, v.qualityNeed) &&
      isPercent(v.repeatedPercent) &&
      isPercent(v.batchablePercent) &&
      typeof v.alreadyUsingCache === "boolean" &&
      typeof v.alreadyUsingBatch === "boolean" &&
      // Added on 17 Dec, so forms saved before then don't have them.
      (v.alreadyRouting === undefined || typeof v.alreadyRouting === "boolean") &&
      (v.bill === undefined || isText(v.bill, 40))
    )
  )
    return undefined;

  const estimated = Array.isArray(v.estimated) ? ESTIMATED_FIELDS.filter((f) => (v.estimated as unknown[]).includes(f)) : [];

  return {
    id: v.id,
    label: v.label,
    // A saved model can disappear from the catalog; ask again rather than crash.
    modelId: getModel(v.modelId) ? v.modelId : "",
    requests: v.requests,
    inputTokens: v.inputTokens,
    outputTokens: v.outputTokens,
    taskType: v.taskType,
    qualityNeed: v.qualityNeed,
    repeatedPercent: v.repeatedPercent,
    batchablePercent: v.batchablePercent,
    alreadyUsingCache: v.alreadyUsingCache,
    alreadyUsingBatch: v.alreadyUsingBatch,
    alreadyRouting: v.alreadyRouting === true,
    bill: typeof v.bill === "string" ? v.bill : "",
    ...(estimated.length > 0 && { estimated }),
  };
}

/** Applies an edit. A value the visitor has changed is no longer our estimate. */
export function editDraft(draft: LineDraft, patch: Partial<LineDraft>): LineDraft {
  const next = { ...draft, ...patch };
  if (draft.estimated) next.estimated = draft.estimated.filter((field) => !(field in patch));
  return next;
}

/** The workload itself, for spotting changes. Leaves out which values are estimates. */
export function draftsKey(drafts: LineDraft[]): string {
  return JSON.stringify(drafts, (key, value: unknown) => (key === "estimated" ? undefined : value));
}

export const MAX_LINES = 10;

export const REQUIRED_FIELDS = ["modelId", "requests", "inputTokens", "outputTokens"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];
/** Every field that can have an error, in the order they appear on screen. */
export const CHECKED_FIELDS = [...REQUIRED_FIELDS, "bill"] as const;
export type DraftErrors = Partial<Record<(typeof CHECKED_FIELDS)[number], string>>;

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
    alreadyRouting: false,
    bill: "",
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

/** The reverse of parseDraft: puts a saved workload line back into the form. */
export function draftFromLine(line: WorkloadLine): LineDraft {
  return {
    id: line.id,
    label: line.label ?? "",
    modelId: getModel(line.modelId) ? line.modelId : "",
    requests: formatCount(line.requestsPerMonth),
    inputTokens: formatCount(line.avgInputTokens),
    outputTokens: formatCount(line.avgOutputTokens),
    taskType: line.taskType,
    qualityNeed: line.qualityNeed,
    repeatedPercent: Math.round(line.repeatedPrefixShare * 100),
    batchablePercent: Math.round(line.batchableShare * 100),
    alreadyUsingCache: line.alreadyUsingCache ?? false,
    alreadyUsingBatch: line.alreadyUsingBatch ?? false,
    alreadyRouting: line.alreadyRouting ?? false,
    bill: line.monthlyBill === undefined ? "" : formatCount(line.monthlyBill),
  };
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

const LIMIT: Record<Exclude<RequiredField, "modelId">, number> = {
  requests: WORKLOAD_LIMITS.requestsPerMonth,
  inputTokens: WORKLOAD_LIMITS.avgInputTokens,
  outputTokens: WORKLOAD_LIMITS.avgOutputTokens,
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
    else if (n > LIMIT[field]) errors[field] = `That's more than we can price. The limit is ${formatCount(LIMIT[field])}.`;
    return n ?? 0;
  };
  const requestsPerMonth = read("requests");
  const avgInputTokens = read("inputTokens");
  const avgOutputTokens = read("outputTokens");

  // Optional. People write bills as "$1,200" or "1.2k".
  const billText = draft.bill.trim().replace(/^\$\s*/, "");
  const monthlyBill = billText ? parseCount(billText) : undefined;
  if (billText && monthlyBill === undefined) errors.bill = "Enter what you pay a month in US dollars, like 500 or $1,200, or leave it empty.";
  else if (monthlyBill && monthlyBill > WORKLOAD_LIMITS.monthlyBill)
    errors.bill = `That's more than we can check. The limit is $${formatCount(WORKLOAD_LIMITS.monthlyBill)}.`;

  if (!model || Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    line: {
      id: draft.id,
      label: draft.label.trim() || undefined,
      provider: model.provider,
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
      alreadyRouting: draft.alreadyRouting,
      ...(monthlyBill && { monthlyBill }),
    },
  };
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
