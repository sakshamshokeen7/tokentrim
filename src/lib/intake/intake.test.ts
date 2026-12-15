import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/intake/route";
import { memoryQuota } from "../guard/quota";
import { editDraft, parseDraft, readSavedDraft } from "../workload/draft";
import { DAILY_BUDGET_USD, dailyBudget } from "./budget";
import { extractionJsonSchema, toDrafts as convert, type Extraction } from "./extraction";
import { INTAKE_MAX_CHARS } from "./limits";
import { worstCaseUsd } from "./gemini";
import { INTAKE_PROMPT } from "./prompt";

type Workload = Extraction["workloads"][number];

const workload = (changes: Partial<Workload> = {}): Workload => ({
  name: "Support bot",
  model: { words: "GPT-4-class models", id: "gpt-4o", inferred: true },
  requests: { count: 40_000, periodWords: "a month", per: "month", callsEach: 1, inferred: false },
  promptTokens: { value: 3500, inferred: true },
  responseTokens: { value: 300, inferred: true },
  task: { value: "chat", inferred: false },
  quality: { value: "good_enough", inferred: true },
  repeatedTokens: { value: 2000, inferred: true },
  canWaitPercent: { value: 0, inferred: true },
  usesPromptCaching: false,
  usesBatchApi: false,
  ...changes,
});

/** Reads the reply against a text that contains the words it quotes, unless the test gives another. */
const toDrafts = (reply: Extraction, text = reply.workloads.map((w) => w.requests.periodWords).join(", ")) =>
  convert(reply, text);

/** A Gemini reply carrying this text. */
const reply = (text: string, extra: object = {}) =>
  Response.json({
    status: "completed",
    steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text }] }],
    usage: { total_input_tokens: 2000, total_output_tokens: 400, total_thought_tokens: 0 },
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
    const [draft] = toDrafts({ workloads: [workload({ requests: { count, periodWords: `per ${per}`, per, callsEach, inferred: false } })] });
    expect(draft.requests).toBe(expected);
  });

  it.each([
    ["no period", null, null],
    ["only the job's schedule", "nightly", "day"],
    ["a schedule with the job's name", "Our hourly cron", "hour"],
  ] as const)("assumes a month and marks it when there is %s", (_name, periodWords, per) => {
    const [draft] = toDrafts({
      workloads: [workload({ requests: { count: 200_000, periodWords, per, callsEach: 1, inferred: false } })],
    });
    expect(draft.requests).toBe("200,000");
    expect(draft.estimated).toContain("requests");
  });

  it("doesn't trust a period the text never mentions", () => {
    const requests = { count: 5_000, periodWords: "per hour", per: "hour", callsEach: 1, inferred: false } as const;
    const [draft] = toDrafts({ workloads: [workload({ requests })] }, "Our hourly cron reads 5,000 invoices");
    expect(draft.requests).toBe("5,000");
    expect(draft.estimated).toContain("requests");
  });

  it.each([
    [0, 0],
    [9_000, 100],
  ])("keeps the repeated share between 0 and 100%%: %i of 3,500 tokens is %i%%", (value, expected) => {
    const [draft] = toDrafts({ workloads: [workload({ repeatedTokens: { value, inferred: false } })] });
    expect(draft.repeatedPercent).toBe(expected);
  });

  it("shares the model between jobs only when the text names just one", () => {
    const named = (id: "gpt-4o" | "gpt-4.1") => workload({ model: { words: id, id, inferred: false } });
    const unnamed = workload({ model: { words: null, id: null, inferred: true } });

    const one = toDrafts({ workloads: [named("gpt-4o"), unnamed] });
    expect(one.map((d) => d.modelId)).toEqual(["gpt-4o", "gpt-4o"]);
    expect(one.map((d) => d.estimated?.includes("modelId"))).toEqual([false, true]);

    const two = toDrafts({ workloads: [named("gpt-4o"), named("gpt-4.1"), unnamed] });
    expect(two[2].modelId).toBe("");
  });

  it("leaves a missing model or volume empty so the form asks for it", () => {
    const [draft] = toDrafts({
      workloads: [
        workload({
          model: { words: null, id: "gpt-4o", inferred: true },
          requests: { count: null, periodWords: null, per: null, callsEach: 1, inferred: true },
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
  it("leaves out the bounds Gemini can't serve", () => {
    expect(JSON.stringify(extractionJsonSchema())).not.toMatch(/"(minimum|maximum|maxItems)"/);
  });

  it("leaves the model no optional or extra keys", () => {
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
    vi.stubEnv("GEMINI_API_KEY", "test-key");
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
    expect(sent).toMatchObject({
      model: "gemini-3.5-flash-lite",
      store: false,
      response_format: { mime_type: "application/json" },
    });
  });

  it.each([
    ["no key", { GEMINI_API_KEY: "" }],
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
    llm.mockImplementation(async () => reply("{}", { usage: { total_input_tokens: 0, total_output_tokens: 700_000, total_thought_tokens: 99_000 } }));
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
    ["a model we don't list", async () => reply(JSON.stringify({ workloads: [{ ...workload(), model: { words: "gpt-99", id: "gpt-99", inferred: false } }] }))],
    ["a reply cut short", async () => reply(JSON.stringify({ workloads: [workload()] }), { status: "incomplete" })],
    ["an empty reply", async () => Response.json({ status: "completed", steps: [] })],
  ])("points to the form after %s", async (_name, respond) => {
    llm.mockImplementation(respond);
    const res = await post({ text: "a support bot" });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/fill in the form below/);
  });

  it("says it's busy when our Gemini quota runs out", async () => {
    llm.mockImplementation(async () => new Response("RESOURCE_EXHAUSTED", { status: 429 }));
    const res = await post({ text: "a support bot" });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/Too many people/);
  });

  it("retries when the model is overloaded, then gives up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 400 });
    llm.mockImplementationOnce(async () => new Response("overloaded", { status: 503 }));
    expect((await post({ text: "a support bot" })).status).toBe(200);
    expect(llm).toHaveBeenCalledTimes(2);

    llm.mockImplementation(async () => new Response("overloaded", { status: 503 }));
    expect((await (await post({ text: "a support bot" })).json()).error).toMatch(/Too many people/);
    expect(llm).toHaveBeenCalledTimes(5);
    vi.useRealTimers();
  });

  it("doesn't send text from countries where the free tier isn't allowed", async () => {
    const from = (country: string) =>
      POST(
        new Request("http://localhost/api/intake", {
          method: "POST",
          headers: { "x-forwarded-for": `198.51.100.${++ip}`, "x-vercel-ip-country": country },
          body: JSON.stringify({ text: "a support bot" }),
        }),
      );
    for (const country of ["DE", "NO", "CH", "GB"]) expect((await from(country)).status).toBe(403);
    expect(llm).not.toHaveBeenCalled();
    for (const country of ["IN", "US"]) expect((await from(country)).status).toBe(200);
  });

  it("says so when there is no workload in the text", async () => {
    llm.mockImplementation(async () => reply(JSON.stringify({ workloads: [] })));
    expect((await post({ text: "what's the weather?" })).status).toBe(422);
  });
});
