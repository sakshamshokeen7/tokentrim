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
          words: z.string().nullable(),
          id: z.enum(MODELS.map((m) => m.id) as [string, ...string[]]).nullable(),
          inferred,
        }),
        requests: z.object({
          count: count.nullable().describe("The number as written, before any conversion"),
          periodWords: z.string().nullable(),
          per: z.enum(PERIODS as [keyof typeof PER_MONTH, ...(keyof typeof PER_MONTH)[]]).nullable(),
          callsEach: z.number().min(1).describe("Model calls for each item counted, normally 1"),
          inferred,
        }),
        promptTokens: z.object({ value: count, inferred }),
        repeatedTokens: z.object({ value: count, inferred }),
        responseTokens: z.object({ value: count, inferred }),
        task: z.object({ value: z.enum(TASK_TYPES), inferred }),
        quality: z.object({ value: z.enum(QUALITY_NEEDS), inferred }),
        canWaitPercent: z.object({ value: percent, inferred }),
        usesPromptCaching: z.boolean(),
        usesBatchApi: z.boolean(),
      }),
    )
    .max(MAX_INTAKE_LINES),
});

export type Extraction = z.infer<typeof extractionSchema>;

/** Gemini rejects this schema with them in ("too many states"), so only our own check applies the limits. */
const BOUNDS = new Set(["minimum", "maximum", "maxItems", "$schema"]);

/** The same schema as plain JSON Schema, for the API. */
export function extractionJsonSchema(): Record<string, unknown> {
  const json = JSON.stringify(z.toJSONSchema(extractionSchema), (key, value: unknown) =>
    BOUNDS.has(key) ? undefined : value,
  );
  return JSON.parse(json) as Record<string, unknown>;
}

/**
 * "A nightly job that tags 200k tickets" says when the job runs, not that it's 200k a night.
 * The LLM couldn't tell the two apart reliably, so it copies the words and this decides.
 */
const SCHEDULE_ONLY = /^\s*(an? |our |the )?(hourly|nightly|weekly)\b/i;

/** The sliders move in steps of five. */
const toStep = (n: number) => Math.round(n / 5) * 5;
/** The share of each prompt that repeats, worked out here so it always agrees with the token counts. */
const repeatedPercent = (repeated: number, prompt: number) =>
  prompt > 0 ? toStep(Math.min(1, repeated / prompt) * 100) : 0;
/** Zero means "not given": leave the box empty so the form asks for it. */
const toText = (n: number) => (Math.round(n) > 0 ? formatCount(Math.round(n)) : "");

/** True if the LLM really copied these words from the text. Sometimes it rewrites "hourly" as "per hour". */
function isQuoted(words: string | null, text: string): boolean {
  const plain = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  return words !== null && plain(words) !== "" && plain(text).includes(plain(words));
}

/** Turns a checked reply to `text` into form lines, noting which values the visitor should look at. */
export function toDrafts({ workloads }: Extraction, text: string): LineDraft[] {
  // No words naming a model means the id is made up.
  const named = workloads.map((w) => (w.model.words && w.model.id) || "");
  // "A support bot on GPT-4o and a nightly tagging job": the one model named probably does both.
  const models = [...new Set(named.filter(Boolean))];
  const shared = models.length === 1 ? models[0] : "";

  return workloads.map((w, i) => {
    // Without a clear period, assume a month: the cautious reading, and it gets marked as a guess.
    const { periodWords } = w.requests;
    const clear = isQuoted(periodWords, text) && !SCHEDULE_ONLY.test(periodWords ?? "");
    const per = clear ? w.requests.per : null;
    const perMonth = PER_MONTH[per ?? "month"];
    const modelId = named[i] || shared;
    const requests = toText((w.requests.count ?? 0) * w.requests.callsEach * perMonth);
    const inputTokens = toText(w.promptTokens.value);
    const outputTokens = toText(w.responseTokens.value);

    const guesses: Record<EstimatedField, boolean> = {
      modelId: modelId !== "" && (w.model.inferred || !named[i]),
      requests: (w.requests.inferred || per === null) && requests !== "",
      inputTokens: w.promptTokens.inferred && inputTokens !== "",
      outputTokens: w.responseTokens.inferred && outputTokens !== "",
      taskType: w.task.inferred,
      qualityNeed: w.quality.inferred,
      repeatedPercent: w.repeatedTokens.inferred,
      batchablePercent: w.canWaitPercent.inferred,
    };

    return {
      ...blankDraft(`line-${i + 1}`),
      label: w.name.trim().slice(0, 80),
      modelId,
      requests,
      inputTokens,
      outputTokens,
      taskType: w.task.value,
      qualityNeed: w.quality.value,
      repeatedPercent: repeatedPercent(w.repeatedTokens.value, w.promptTokens.value),
      batchablePercent: toStep(w.canWaitPercent.value),
      alreadyUsingCache: w.usesPromptCaching,
      alreadyUsingBatch: w.usesBatchApi,
      estimated: (Object.keys(guesses) as EstimatedField[]).filter((field) => guesses[field]),
    };
  });
}
