import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reports/route";
import { line } from "../engine/__tests__/helpers";
import { getQuota, memoryQuota, supabaseQuota } from "./quota";

describe("memoryQuota", () => {
  it("stops at the limit, keeps keys apart and starts again after the window", async () => {
    let now = 0;
    const quota = memoryQuota(new Map(), () => now);
    expect(await quota.take("a", 1, 2, 60)).toBe(true);
    expect(await quota.take("a", 1, 2, 60)).toBe(true);
    expect(await quota.take("a", 1, 2, 60)).toBe(false);
    expect(await quota.take("b", 1, 2, 60)).toBe(true);
    now = 60_000;
    expect(await quota.take("a", 1, 2, 60)).toBe(true);
  });

  it("gives back with a negative amount", async () => {
    const quota = memoryQuota();
    await quota.take("a", 2, 2, 60);
    await quota.take("a", -1, 2, 60);
    expect(await quota.take("a", 1, 2, 60)).toBe(true);
    expect(await quota.take("a", 1, 2, 60)).toBe(false);
  });
});

describe("supabaseQuota", () => {
  afterEach(() => vi.unstubAllGlobals());
  const quota = supabaseQuota({ url: "https://x.supabase.co", secretKey: "sb_secret_abc" });

  it("calls the SQL function and returns its answer", async () => {
    const fetchMock = vi.fn(async () => Response.json(false));
    vi.stubGlobal("fetch", fetchMock);
    expect(await quota.take("a", 1, 20, 3600)).toBe(false);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.supabase.co/rest/v1/rpc/take_quota");
    expect(JSON.parse(init.body as string)).toEqual({ p_key: "a", p_amount: 1, p_limit: 20, p_ttl_seconds: 3600 });
  });

  it("throws when the function isn't there, so each caller decides what to do", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not found", { status: 404 })));
    await expect(quota.take("a", 1, 20, 3600)).rejects.toThrow(/404/);
  });

  it("is off in production without a database", () => {
    expect(getQuota({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe("POST /api/reports limits", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const post = (ip: string) =>
    POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "x-forwarded-for": ip },
        body: JSON.stringify({ lines: [line()] }),
      }),
    );

  it("allows 20 reports an hour from one IP, then returns 429", async () => {
    for (let i = 0; i < 20; i++) expect((await post("192.0.2.1")).status).toBe(201);
    const blocked = await post("192.0.2.1");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("3600");
    expect((await post("192.0.2.2")).status).toBe(201);
  });

  it("still saves when the counter is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_abc");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => new Response(null, { status: url.includes("/rpc/") ? 404 : 201 })),
    );
    expect((await post("192.0.2.3")).status).toBe(201);
  });
});
