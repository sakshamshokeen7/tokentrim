import { getModel } from "../catalog";
import { extractionJsonSchema, extractionSchema, type Extraction } from "./extraction";
import { INTAKE_PROMPT } from "./prompt";

export const INTAKE_MODEL = "gpt-6-luna";
/** Six full entries come to about 1,200 tokens. */
export const MAX_OUTPUT_TOKENS = 1_600;
const TIMEOUT_MS = 10_000;
/** Roles, separators and anything else the API adds around our text. */
const OVERHEAD_TOKENS = 500;

const FORMAT = { type: "json_schema", name: "workloads", strict: true, schema: extractionJsonSchema() } as const;

const { prices } = getModel(INTAKE_MODEL)!;
/** Prompt tokens can be billed as plain input or as a cache write. Assume the dearer one. */
const INPUT_USD = Math.max(prices.input, prices.cacheWrite ?? 0) / 1e6;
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
}

interface ResponsesReply {
  status?: string;
  output?: { type: string; content?: { type: string; text?: string }[] }[];
  usage?: { input_tokens: number; output_tokens: number };
}

/** One call, no retries. Throws on a timeout or network failure. */
export async function extractWorkloads(text: string, apiKey: string): Promise<Extracted> {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: INTAKE_MODEL,
      instructions: INTAKE_PROMPT,
      input: text,
      text: { format: FORMAT },
      reasoning: { effort: "none" },
      max_output_tokens: MAX_OUTPUT_TOKENS,
      store: false,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    console.error(`Intake LLM call failed: ${res.status} ${(await res.text()).slice(0, 500)}`);
    return { costUsd: res.status < 500 ? 0 : undefined }; // a rejected request isn't billed
  }

  const reply = (await res.json()) as ResponsesReply;
  const costUsd = reply.usage && reply.usage.input_tokens * INPUT_USD + reply.usage.output_tokens * OUTPUT_USD;
  return { extraction: reply.status === "completed" ? readExtraction(reply) : undefined, costUsd };
}

function readExtraction(reply: ResponsesReply): Extraction | undefined {
  const json = reply.output
    ?.flatMap((item) => (item.type === "message" ? (item.content ?? []) : []))
    .find((part) => part.type === "output_text")?.text;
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
