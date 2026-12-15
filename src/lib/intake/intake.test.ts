import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/intake/route";
import { memoryQuota } from "../guard/quota";
import { editDraft, parseDraft, readSavedDraft } from "../workload/draft";
import { DAILY_BUDGET_USD, dailyBudget } from "./budget";
import { extractionJsonSchema, toDrafts, type Extraction } from "./extraction";
import { INTAKE_MAX_CHARS } from "./limits";
import { worstCaseUsd } from "./openai";
import { INTAKE_PROMPT } from "./prompt";

type Workload = Extraction["workloads"][number];

const workload = (changes: Partial<Workload> = {}): Workload => ({
  name: "Support bot",
  model: { id: "gpt-4o", inferred: true },
  requests: { count: 40_000, per: "month", callsEach: 1, inferred: false },
  promptTokens: { value: 3500, inferred: true },
  responseTokens: { value: 300, inferred: true },
  task: { value: "chat", inferred: false },
  quality: { value: "good_enough", inferred: true },
  repeatedPercent: { value: 57, inferred: true },
  canWaitPercent: { value: 0, inferred: true },
  usesPromptCaching: false,
  usesBatchApi: false,
  ...changes,
});

/** An OpenAI reply carrying this text. */
const reply = (text: string, extra: object = {}) =>
  Response.json({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text }] }],
    usage: { input_tokens: 2000, output_tokens: 400 },
    ...extra,
  });

describe("toDrafts", () => {
  it("fills a line the calculator accepts and lists what was guessed", () => {
    const [draft] = toDrafts({ workloads: [workload()] });
    expect(draft).toMatchObject({ label: "Support bot", modelId: "gpt-4o", requests: "40,000", repeatedPercent: 55 });
    expect(draft.estimated).toEqual([
      "modelId",
      "inputTokens",
      "outputTokens",
      "qualityNeed",
      "repeatedPercent",
      "batchablePercent",
    ]);
    expect(parseDraft(draft).ok).toBe(true);
  });

  it.each([
    ["day", 1_500, 1, "45,000"],
    ["hour", 100, 1, "72,000"],
    ["week", 1_200, 1, "5,200"],
    ["year", 12_000, 1, "1,000"],
    ["month", 40_000, 6, "240,000"],
  ] as const)("works out the monthly number itself: per %s", (per, count, callsEach, expected) => {
    const [draft] = toDrafts({ workloads: [workload({ requests: { count, per, callsEach, inferred: false } })] });
    expect(draft.requests).toBe(expected);
  });

  it("leaves a missing model or volume empty so the form asks for it", () => {
    const [draft] = toDrafts({
      workloads: [
        workload({
          model: { id: null, inferred: true },
          requests: { count: null, per: "month", callsEach: 1, inferred: true },
        }),
      ],
    });
    expect(draft).toMatchObject({ modelId: "", requests: "" });
    expect(draft.estimated).not.toContain("modelId");
    expect(draft.estimated).not.toContain("requests");
    const parsed = parseDraft(draft);
    expect(!parsed.ok && Object.keys(parsed.errors)).toEqual(["modelId", "requests"]);
  });
});

describe("estimated marks", () => {
  const [draft] = toDrafts({ workloads: [workload()] });

  it("go away when the visitor changes that value", () => {
    const edited = editDraft(draft, { inputTokens: "2,000" });
    expect(edited.estimated).not.toContain("inputTokens");
    expect(edited.estimated).toContain("outputTokens");
  });

  it("survive a reload, and anything unknown is dropped", () => {
    expect(readSavedDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
    expect(readSavedDraft({ ...draft, estimated: ["nope", "requests"] })?.estimated).toEqual(["requests"]);
  });
});

describe("what we send", () => {
  it("meets the API's strict mode: every object closed and every key required", () => {
    const check = (node: unknown): void => {
      if (typeof node !== "object" || node === null) return;
      const n = node as Record<string, unknown>;
      if (n.type === "object") {
        expect(n.additionalProperties).toBe(false);
        expect(n.required).toEqual(Object.keys(n.properties as object));
      }
      Object.values(n).forEach(check);
    };
    check(extractionJsonSchema());
  });

  it("is documented word for word in PROMPTS.md", () => {
    const doc = readFileSync("PROMPTS.md", "utf8");
    expect(doc).toContain(INTAKE_PROMPT);
    expect(doc).toContain(JSON.stringify(extractionJsonSchema(), null, 2));
  });
});

describe("daily budget", () => {
  it("never lets reservations pass the cap, and gives back what wasn't spent", async () => {
    const budget = dailyBudget(memoryQuota());
    expect(await budget.reserve(1.5)).toBe(true);
    expect(await budget.reserve(0.6)).toBe(false);
    await budget.settle(1.5, 0.1);
    expect(await budget.reserve(1.9)).toBe(true);
    expect(await budget.reserve(0.01)).toBe(false);
  });

  it("keeps the whole reservation when the cost is unknown", async () => {
    const budget = dailyBudget(memoryQuota());
    await budget.reserve(DAILY_BUDGET_USD);
    await budget.settle(DAILY_BUDGET_USD, undefined);
    expect(await budget.reserve(0.01)).toBe(false);
  });

  it("stays under $5 across any 24 hours, with room for the largest call", () => {
    expect(DAILY_BUDGET_USD * 2).toBeLessThan(5);
    expect(worstCaseUsd("語".repeat(INTAKE_MAX_CHARS))).toBeLessThan(0.01);
  });
});

describe("POST /api/intake", () => {
  const llm = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  let ip = 0;
  const post = (body: unknown, from = `198.51.100.${++ip}`) =>
    POST(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: { "x-forwarded-for": from },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );

  beforeEach(() => {
    (globalThis as { devQuotas?: unknown }).devQuotas = undefined;
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubGlobal("fetch", llm);
    llm.mockReset();
    llm.mockImplementation(async () => reply(JSON.stringify({ workloads: [workload()] })));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns form lines", async () => {
    const res = await post({ text: "support bot on GPT-4-class models, 40k chats a month" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, lines: [{ id: "line-1", modelId: "gpt-4o" }] });
    const sent = JSON.parse(llm.mock.calls[0][1].body as string);
    expect(sent).toMatchObject({ model: "gpt-6-luna", store: false, text: { format: { strict: true } } });
  });

  it.each([
    ["no key", { OPENAI_API_KEY: "" }],
    ["switched off", { AI_INTAKE_ENABLED: "false" }],
    ["no shared counters in production", { NODE_ENV: "production" }],
  ])("answers 503 without calling the LLM: %s", async (_name, env) => {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    expect((await post({ text: "a support bot" })).status).toBe(503);
    expect(llm).not.toHaveBeenCalled();
  });

  it("rejects empty, oversized and malformed input without calling the LLM", async () => {
    expect((await post({ text: "  " })).status).toBe(400);
    expect((await post({ text: "x".repeat(INTAKE_MAX_CHARS + 1) })).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect((await post("x".repeat(20_000))).status).toBe(413);
    expect(llm).not.toHaveBeenCalled();
  });

  it("allows five a minute from one IP", async () => {
    for (let i = 0; i < 5; i++) expect((await post({ text: "a bot" }, "203.0.113.9")).status).toBe(200);
    expect((await post({ text: "a bot" }, "203.0.113.9")).status).toBe(429);
    expect(llm).toHaveBeenCalledTimes(5);
  });

  it("stops calling the LLM once the day's budget is spent", async () => {
    llm.mockImplementation(async () => reply("{}", { usage: { input_tokens: 0, output_tokens: 3_999_000 } }));
    await post({ text: "a bot" }); // costs almost all of the $2
    const res = await post({ text: "a bot" });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/as many descriptions as we can today/);
    expect(llm).toHaveBeenCalledTimes(1);
  });

  it("spends nothing when the counters are down", async () => {
    vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_abc");
    llm.mockImplementation(async () => new Response("missing", { status: 404 }));
    expect((await post({ text: "a bot" })).status).toBe(503);
    expect(llm.mock.calls.every(([url]) => url.includes("/rpc/take_quota"))).toBe(true);
  });

  it.each<[string, () => Promise<Response>]>([
    ["a timeout", () => Promise.reject(new DOMException("timed out", "TimeoutError"))],
    ["an API error", async () => new Response("bad key", { status: 401 })],
    ["text that isn't JSON", async () => reply("Sure! Here you go")],
    ["a model we don't list", async () => reply(JSON.stringify({ workloads: [{ ...workload(), model: { id: "gpt-99", inferred: false } }] }))],
    ["a reply cut short", async () => reply(JSON.stringify({ workloads: [workload()] }), { status: "incomplete" })],
    ["a refusal", async () => Response.json({ status: "completed", output: [{ type: "message", content: [{ type: "refusal" }] }] })],
  ])("points to the form after %s", async (_name, respond) => {
    llm.mockImplementation(respond);
    const res = await post({ text: "a support bot" });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/fill in the form below/);
  });

  it("says so when there is no workload in the text", async () => {
    llm.mockImplementation(async () => reply(JSON.stringify({ workloads: [] })));
    expect((await post({ text: "what's the weather?" })).status).toBe(422);
  });
});
