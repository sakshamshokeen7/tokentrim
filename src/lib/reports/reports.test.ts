import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reports/route";
import { PRICES_CHECKED } from "../catalog";
import { analyzeWorkload } from "../engine";
import { line } from "../engine/__tests__/helpers";
import { draftFromLine, parseDraft } from "../workload/draft";
import { isReportId, newReportId } from "./id";
import { reportSaver } from "./saver";
import { buildReport, createReportSchema } from "./report";
import { getReportStore, memoryStore, supabaseStore } from "./store";

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/reports", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("report ids", () => {
  it("are 10 URL-safe characters and don't repeat", () => {
    const ids = new Set(Array.from({ length: 1000 }, newReportId));
    expect(ids.size).toBe(1000);
    for (const id of ids) expect(isReportId(id)).toBe(true);
  });

  it.each(["", "short", "abcdefghijk", "abc/../def", "abcdefghi%"])("rejects %j", (id) =>
    expect(isReportId(id)).toBe(false),
  );
});

describe("createReportSchema", () => {
  it("accepts a workload from the form", () => {
    expect(createReportSchema.safeParse({ lines: [line()] }).success).toBe(true);
  });

  it.each([
    ["no lines", { lines: [] }],
    ["more than 10 lines", { lines: Array.from({ length: 11 }, (_, i) => line({ id: `l${i}` })) }],
    ["a model we don't price", { lines: [line({ modelId: "gpt-99" })] }],
    ["a model under the wrong provider", { lines: [line({ provider: "openai" })] }],
    ["a negative request count", { lines: [line({ requestsPerMonth: -5 })] }],
  ])("rejects %s", (_, body) => {
    expect(createReportSchema.safeParse(body).success).toBe(false);
  });
});

describe("POST /api/reports", () => {
  it("prices the workload itself and ignores numbers sent by the browser", async () => {
    const fake = { ...analyzeWorkload([line()]), outcome: "high_savings" };
    fake.totals = { ...fake.totals, annualSavings: 1e12 };

    const res = await post({ lines: [line()], result: fake });
    expect(res.status).toBe(201);
    const { id } = await res.json();

    const saved = await getReportStore()!.get(id);
    expect(saved?.pricingVersion).toBe(PRICES_CHECKED);
    expect(saved?.result).toEqual(analyzeWorkload([line()]));
    expect(saved?.result.totals.annualSavings).not.toBe(1e12);
  });

  it.each([
    ["broken JSON", "{lines:"],
    ["a made-up model", { lines: [line({ modelId: "gpt-99" })] }],
  ])("returns 400 for %s", async (_, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ ok: false });
  });

  it("returns 413 for an oversized body", async () => {
    const res = await post({ lines: [line({ label: "x".repeat(40_000) })] });
    expect(res.status).toBe(413);
  });
});

describe("report stores", () => {
  it("in memory: gets back what was saved, and null for unknown ids", async () => {
    const store = memoryStore();
    const id = await store.save(buildReport([line()]));
    expect((await store.get(id))?.inputs[0].modelId).toBe("claude-opus-5-5");
    expect(await store.get(newReportId())).toBeNull();
  });

  it("turns sharing off in production when Supabase isn't configured", () => {
    expect(getReportStore({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBeNull();
  });

  describe("Supabase", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("sends new secret keys only in the apikey header and maps rows back", async () => {
      const report = buildReport([line()]);
      const fetchMock = vi.fn(async () =>
        Response.json([
          {
            id: "abcdefghij",
            created_at: "2026-12-13T10:00:00Z",
            pricing_version: report.pricingVersion,
            inputs: report.inputs,
            result: report.result,
          },
        ]),
      );
      vi.stubGlobal("fetch", fetchMock);

      const got = await supabaseStore("https://x.supabase.co/", "sb_secret_abc").get("abcdefghij");

      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe("https://x.supabase.co/rest/v1/reports?id=eq.abcdefghij&select=id%2Ccreated_at%2Cpricing_version%2Cinputs%2Cresult");
      expect(init.headers).toEqual({ apikey: "sb_secret_abc", Accept: "application/json" });
      expect(got).toMatchObject({ id: "abcdefghij", createdAt: "2026-12-13T10:00:00Z", result: report.result });
    });

    it("throws when the insert fails, so the API can say so", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 401 })));
      await expect(supabaseStore("https://x.supabase.co", "eyJkey").save(buildReport([line()]))).rejects.toThrow(
        /401/,
      );
    });
  });
});

describe("draftFromLine", () => {
  it("puts a saved line back into the form unchanged", () => {
    const saved = createReportSchema.parse({
      lines: [line({ label: "Bot", repeatedPrefixShare: 0.7, batchableShare: 0.25, alreadyUsingCache: true })],
    }).lines[0];
    expect(parseDraft(draftFromLine(saved))).toEqual({ ok: true, line: saved });
  });
});

describe("reportSaver", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("saves once however many buttons ask, and tries again after a failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ok: false, error: "down" }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ ok: true, id: "abcdefghij" }, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const save = reportSaver([line()]);

    expect(await save()).toEqual({ ok: false, error: "down" });
    const [a, b] = await Promise.all([save(), save()]);
    expect(a).toEqual({ ok: true, id: "abcdefghij" });
    expect(b).toBe(a);
    expect(await save()).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports a network failure as a message, not an exception", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const reply = await reportSaver([line()])();
    expect(reply.ok).toBe(false);
  });
});
