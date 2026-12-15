import { getModel } from "../catalog";
import { extractionJsonSchema, extractionSchema, type Extraction } from "./extraction";
import { INTAKE_PROMPT } from "./prompt";

export const INTAKE_MODEL = "gemini-3.5-flash-lite";
/** Six full entries come to about 1,200 tokens. Any thinking tokens count towards this too. */
export const MAX_OUTPUT_TOKENS = 1_600;
/** For the whole exchange, retries included. The free tier usually answers in 1 to 5 seconds, but not always. */
const TIMEOUT_MS = 15_000;
const RETRY_DELAYS_MS = [800, 1_600];
/** Roles, separators and anything else the API adds around our text. */
const OVERHEAD_TOKENS = 500;

const FORMAT = { type: "text", mime_type: "application/json", schema: extractionJsonSchema() } as const;

const { prices } = getModel(INTAKE_MODEL)!;
/** We count at paid prices even on the free tier, so the daily cap already holds if billing is turned on. */
const INPUT_USD = prices.input / 1e6;
const OUTPUT_USD = prices.output / 1e6;

/** The most one call can cost. A token is at least one byte, so the byte count is a ceiling on tokens. */
export function worstCaseUsd(text: string): number {
  const bytes = Buffer.byteLength(INTAKE_PROMPT) + Buffer.byteLength(JSON.stringify(FORMAT)) + Buffer.byteLength(text);
  return (bytes + OVERHEAD_TOKENS) * INPUT_USD + MAX_OUTPUT_TOKENS * OUTPUT_USD;
}

export interface Extracted {
  /** Undefined when the reply was cut off, refused or didn't match the schema. */
  extraction?: Extraction;
  /** What the call cost. Undefined when we can't tell, so the caller keeps the full reservation. */
  costUsd?: number;
  /** Google turned the call away: our quota there is used up, or the model is overloaded. */
  busy?: boolean;
}

interface Interaction {
  status?: string;
  steps?: { type: string; content?: { type: string; text?: string }[] }[];
  usage?: { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number };
}

/** Throws on a timeout or network failure. Only an "overloaded" answer is retried. */
export async function extractWorkloads(text: string, apiKey: string): Promise<Extracted> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let res = await callGemini(text, apiKey, signal);
  for (const delay of RETRY_DELAYS_MS) {
    if (res.status !== 503) break;
    await new Promise((resolve) => setTimeout(resolve, delay));
    res = await callGemini(text, apiKey, signal);
  }
  if (!res.ok) {
    console.error(`Intake LLM call failed: ${res.status} ${(await res.text()).slice(0, 500)}`);
    const busy = res.status === 429 || res.status === 503;
    // Calls that are turned away or rejected do no work, so they cost nothing.
    return { costUsd: busy || res.status < 500 ? 0 : undefined, busy };
  }

  const reply = (await res.json()) as Interaction;
  return { extraction: reply.status === "completed" ? readExtraction(reply) : undefined, costUsd: costOf(reply) };
}

function callGemini(text: string, apiKey: string, signal: AbortSignal): Promise<Response> {
  return fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Api-Revision": "2026-05-20", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      model: INTAKE_MODEL,
      system_instruction: INTAKE_PROMPT,
      input: text,
      response_format: FORMAT,
      generation_config: { thinking_level: "minimal", max_output_tokens: MAX_OUTPUT_TOKENS },
      store: false,
    }),
    cache: "no-store",
    signal,
  });
}

function costOf({ usage }: Interaction): number | undefined {
  if (usage?.total_input_tokens === undefined) return undefined;
  const output = (usage.total_output_tokens ?? 0) + (usage.total_thought_tokens ?? 0);
  return usage.total_input_tokens * INPUT_USD + output * OUTPUT_USD;
}

function readExtraction(reply: Interaction): Extraction | undefined {
  const json = reply.steps
    ?.flatMap((step) => (step.type === "model_output" ? (step.content ?? []) : []))
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join("");
  if (!json) return undefined;
  try {
    const parsed = extractionSchema.safeParse(JSON.parse(json));
    if (parsed.success) return parsed.data;
    console.error("Intake reply didn't match the schema", parsed.error.issues.slice(0, 5));
  } catch {
    console.error("Intake reply wasn't JSON");
  }
  return undefined;
}
