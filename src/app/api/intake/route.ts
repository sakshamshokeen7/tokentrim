import { z } from "zod";
import { visitorHash } from "@/lib/guard/ip";
import { getQuota } from "@/lib/guard/quota";
import { dailyBudget } from "@/lib/intake/budget";
import { intakeKey } from "@/lib/intake/enabled";
import { toDrafts } from "@/lib/intake/extraction";
import { INTAKE_MAX_CHARS } from "@/lib/intake/limits";
import { extractWorkloads, worstCaseUsd, type Extracted } from "@/lib/intake/gemini";
import { intakeAllowedFrom } from "@/lib/intake/regions";

/** Room for the longest description with every character escaped. */
const MAX_BODY_CHARS = 16_000;
const PER_MINUTE = 5;
const PER_DAY = 20;
const DAY_SECONDS = 24 * 60 * 60;

const bodySchema = z.object({ text: z.string().trim().min(1).max(INTAKE_MAX_CHARS) });

const error = (status: number, message: string, headers?: HeadersInit) =>
  Response.json({ ok: false, error: message }, { status, headers });

const UNAVAILABLE = "We can't read descriptions right now. Fill in the form below instead; it works the same.";

/**
 * Turns a plain-English description into form lines. Checks run cheapest first, and unlike
 * saving a report this fails closed: if the counters are down, nothing is spent.
 */
export async function POST(request: Request) {
  const apiKey = intakeKey();
  const quota = getQuota();
  if (!apiKey || !quota) return error(503, UNAVAILABLE);
  if (!intakeAllowedFrom(request.headers)) {
    return error(403, "Reading descriptions isn't available in your country yet. Fill in the form below instead; it works the same.");
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) return error(413, `Keep it under ${INTAKE_MAX_CHARS} characters.`);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return error(400, "That request wasn't valid JSON.");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return error(400, `Describe your workload in 1 to ${INTAKE_MAX_CHARS} characters.`);
  const { text } = parsed.data;

  const visitor = visitorHash(request.headers);
  const budget = dailyBudget(quota);
  const reserved = worstCaseUsd(text);
  try {
    if (!(await quota.take(`intake-minute:${visitor}`, 1, PER_MINUTE, 60))) {
      return error(429, "That's a lot of descriptions at once. Wait a minute, or fill in the form below.", { "Retry-After": "60" });
    }
    if (!(await quota.take(`intake-day:${visitor}`, 1, PER_DAY, DAY_SECONDS))) {
      return error(429, "You've reached today's limit for descriptions. The form below still works.", { "Retry-After": String(DAY_SECONDS) });
    }
    if (!(await budget.reserve(reserved))) {
      return error(503, "We've read as many descriptions as we can today. Fill in the form below instead; it works the same.");
    }
  } catch (err) {
    console.error(err);
    return error(503, UNAVAILABLE);
  }

  let result: Extracted = {};
  try {
    result = await extractWorkloads(text, apiKey);
  } catch (err) {
    console.error(err); // timed out or unreachable; it may still be billed, so keep the reservation
  }
  await budget.settle(reserved, result.costUsd);

  if (result.busy) {
    return error(503, "Too many people are using this right now. Try again in a minute, or fill in the form below.");
  }
  if (!result.extraction) return error(502, "We couldn't read that description. Try again, or fill in the form below.");
  const lines = toDrafts(result.extraction, text);
  if (lines.length === 0) {
    return error(422, "We couldn't find an LLM workload in that. Say what it does, which model it uses and how often it runs.");
  }
  return Response.json({ ok: true, lines });
}
