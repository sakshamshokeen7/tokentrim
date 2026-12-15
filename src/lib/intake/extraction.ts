import { z } from "zod";
import { MODELS, TASK_TYPES } from "../catalog";
import { QUALITY_NEEDS } from "../engine/types";
import { formatCount } from "../format";
import { blankDraft, type EstimatedField, type LineDraft } from "../workload/draft";

/** Fewer than the form allows: this many fit in the output limit. */
export const MAX_INTAKE_LINES = 6;

/** How many of each period make a month. The code does this sum, not the LLM. */
const PER_MONTH = { minute: 30 * 24 * 60, hour: 30 * 24, day: 30, week: 52 / 12, month: 1, year: 1 / 12 } as const;
const PERIODS = Object.keys(PER_MONTH) as (keyof typeof PER_MONTH)[];

const inferred = z.boolean().describe("false only if the text says this, true if you worked it out or guessed");
const count = z.number().min(0);
const percent = z.number().min(0).max(100);

/**
 * What the LLM returns. This one schema is sent to the API as JSON Schema and then used
 * to check the reply, so the two can't drift apart.
 */
export const extractionSchema = z.object({
  workloads: z
    .array(
      z.object({
        name: z.string().describe("Two to four words, such as Support bot"),
        model: z.object({
          id: z.enum(MODELS.map((m) => m.id) as [string, ...string[]]).nullable(),
          inferred,
        }),
        requests: z.object({
          count: count.nullable().describe("The number as written, before any conversion"),
          per: z.enum(PERIODS as [keyof typeof PER_MONTH, ...(keyof typeof PER_MONTH)[]]),
          callsEach: z.number().min(1).describe("Model calls for each item counted, normally 1"),
          inferred,
        }),
        promptTokens: z.object({ value: count, inferred }),
        responseTokens: z.object({ value: count, inferred }),
        task: z.object({ value: z.enum(TASK_TYPES), inferred }),
        quality: z.object({ value: z.enum(QUALITY_NEEDS), inferred }),
        repeatedPercent: z.object({ value: percent, inferred }),
        canWaitPercent: z.object({ value: percent, inferred }),
        usesPromptCaching: z.boolean(),
        usesBatchApi: z.boolean(),
      }),
    )
    .max(MAX_INTAKE_LINES),
});

export type Extraction = z.infer<typeof extractionSchema>;

/** The same schema in the form the API takes. */
export function extractionJsonSchema(): Record<string, unknown> {
  const { $schema: _dialect, ...schema } = z.toJSONSchema(extractionSchema);
  void _dialect;
  return schema;
}

/** The sliders move in steps of five. */
const toStep = (n: number) => Math.round(n / 5) * 5;
/** Zero means "not given": leave the box empty so the form asks for it. */
const toText = (n: number) => (Math.round(n) > 0 ? formatCount(Math.round(n)) : "");

/** Turns a checked reply into form lines, noting which values the visitor should look at. */
export function toDrafts({ workloads }: Extraction): LineDraft[] {
  return workloads.map((w, i) => {
    const requests = toText((w.requests.count ?? 0) * w.requests.callsEach * PER_MONTH[w.requests.per]);
    const inputTokens = toText(w.promptTokens.value);
    const outputTokens = toText(w.responseTokens.value);

    const guesses: Record<EstimatedField, boolean> = {
      modelId: w.model.inferred && w.model.id !== null,
      requests: w.requests.inferred && requests !== "",
      inputTokens: w.promptTokens.inferred && inputTokens !== "",
      outputTokens: w.responseTokens.inferred && outputTokens !== "",
      taskType: w.task.inferred,
      qualityNeed: w.quality.inferred,
      repeatedPercent: w.repeatedPercent.inferred,
      batchablePercent: w.canWaitPercent.inferred,
    };

    return {
      ...blankDraft(`line-${i + 1}`),
      label: w.name.trim().slice(0, 80),
      modelId: w.model.id ?? "",
      requests,
      inputTokens,
      outputTokens,
      taskType: w.task.value,
      qualityNeed: w.quality.value,
      repeatedPercent: toStep(w.repeatedPercent.value),
      batchablePercent: toStep(w.canWaitPercent.value),
      alreadyUsingCache: w.usesPromptCaching,
      alreadyUsingBatch: w.usesBatchApi,
      estimated: (Object.keys(guesses) as EstimatedField[]).filter((field) => guesses[field]),
    };
  });
}
