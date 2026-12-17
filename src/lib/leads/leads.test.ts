import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/leads/route";
import { line } from "../engine/__tests__/helpers";
import { buildReport } from "../reports/report";
import { getReportStore } from "../reports/store";
import { clientIp, hashIp } from "../guard/ip";
import { createLeadSchema } from "./lead";
import { getMailer } from "./mailer";
import { getLeadStore, memoryLeadStore, supabaseLeadStore } from "./store";

let ipCounter = 0;
/** Each test posts from its own IP, so the rate limit from one test doesn't leak into the next. */
let ip = "";
beforeEach(() => {
  ip = `203.0.113.${++ipCounter}`;
});

const post = (body: unknown, from = ip) =>
  POST(
    new Request("http://localhost/api/leads", {
      method: "POST",
      headers: { "x-forwarded-for": `${from}, 10.0.0.1` },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const savedReportId = () => getReportStore()!.save(buildReport([line()]));

describe("createLeadSchema", () => {
  it("tidies the email and drops blank optional fields", () => {
    const parsed = createLeadSchema.parse({ reportId: "abcdefghij", email: "  Sam@Example.COM ", company: "  ", role: "" });
    expect(parsed).toEqual({ reportId: "abcdefghij", email: "sam@example.com", intent: "save_report" });
  });

  it.each([
    ["no email", { reportId: "abcdefghij" }],
    ["a broken email", { reportId: "abcdefghij", email: "sam@" }],
    ["a bad report id", { reportId: "../../etc", email: "sam@example.com" }],
    ["an unknown spend band", { reportId: "abcdefghij", email: "sam@example.com", spendBand: "lots" }],
    ["an unknown intent", { reportId: "abcdefghij", email: "sam@example.com", intent: "spam" }],
    ["a very long company name", { reportId: "abcdefghij", email: "sam@example.com", company: "x".repeat(101) }],
  ])("rejects %s", (_, body) => {
    expect(createLeadSchema.safeParse(body).success).toBe(false);
  });
});

describe("POST /api/leads", () => {
  it("saves the lead against the report", async () => {
    const reportId = await savedReportId();
    const res = await post({ reportId, email: "sam@example.com", company: "Acme", spendBand: "1k_10k" });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, emailed: false, emailOn: false });
  });

  it("records a call request as its own intent", async () => {
    const reportId = await savedReportId();
    const res = await post({ reportId, email: "cto@example.com", role: "CTO", intent: "call" });
    expect(res.status).toBe(201);
    const devLeads = (globalThis as { devLeads?: { email: string; intent: string }[] }).devLeads ?? [];
    expect(devLeads.at(-1)).toMatchObject({ email: "cto@example.com", intent: "call" });
  });

  it("says which field is wrong when the email is bad", async () => {
    const res = await post({ reportId: await savedReportId(), email: "not an email" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/email address/);
  });

  it("returns 404 for a report that doesn't exist", async () => {
    const res = await post({ reportId: "zzzzzzzzzz", email: "sam@example.com" });
    expect(res.status).toBe(404);
  });

  it("pretends to accept the honeypot and saves nothing", async () => {
    const reportId = await savedReportId();
    const res = await post({ reportId, email: "bot@example.com", website: "http://spam" });
    expect(res.status).toBe(201);
    const ipHash = hashIp(ip, "local");
    expect(await getLeadStore()!.countSince(ipHash, new Date(0))).toBe(0);
  });

  it("allows five leads an hour from one IP, then returns 429", async () => {
    const reportId = await savedReportId();
    for (let i = 0; i < 5; i++) expect((await post({ reportId, email: `sam${i}@example.com` })).status).toBe(201);

    const blocked = await post({ reportId, email: "sam5@example.com" });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("3600");

    expect((await post({ reportId, email: "other@example.com" }, "198.51.100.7")).status).toBe(201);
  });

  it("rejects bodies bigger than the form could send", async () => {
    const res = await post({ reportId: "abcdefghij", email: "sam@example.com", role: "x".repeat(5_000) });
    expect(res.status).toBe(413);
  });

  describe("with email turned on", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("keeps the lead when sending fails", async () => {
      const reportId = await savedReportId();
      vi.stubEnv("RESEND_API_KEY", "re_test");
      vi.stubEnv("EMAIL_FROM", "TokenTrim <reports@example.com>");
      vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));

      const res = await post({ reportId, email: "sam@example.com" });
      expect(res.status).toBe(201);
      // Resend is set up but refused this one, e.g. its test sender writing to anyone but the account owner.
      expect(await res.json()).toEqual({ ok: true, emailed: false, emailOn: true });
      expect(await getLeadStore()!.countSince(hashIp(ip, "local"), new Date(0))).toBe(1);
    });

    it("emails the report link when Resend accepts it", async () => {
      const reportId = await savedReportId();
      vi.stubEnv("RESEND_API_KEY", "re_test");
      vi.stubEnv("EMAIL_FROM", "TokenTrim <reports@example.com>");
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tokentrim.example");
      const send = vi.fn(async () => Response.json({ id: "email_1" }));
      vi.stubGlobal("fetch", send);

      const res = await post({ reportId, email: "sam@example.com" });
      expect(await res.json()).toEqual({ ok: true, emailed: true, emailOn: true });
      const [, init] = send.mock.calls[0] as unknown as [string, RequestInit];
      const sent = JSON.parse(init.body as string);
      expect(sent.to).toEqual(["sam@example.com"]);
      expect(sent.text).toContain(`https://tokentrim.example/r/${reportId}`);
    });
  });
});

describe("lead helpers", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("takes the first address from x-forwarded-for", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("hashes IPs with a secret, so the stored value isn't the IP", () => {
    const hash = hashIp("203.0.113.9", "secret");
    expect(hash).toMatch(/^[0-9a-f]{32}$/);
    expect(hash).not.toBe(hashIp("203.0.113.9", "other"));
  });

  it("only sends email when both the key and the sender are set", () => {
    expect(getMailer({ NODE_ENV: "test", RESEND_API_KEY: "re_x" } as NodeJS.ProcessEnv)).toBeNull();
    expect(getMailer({ NODE_ENV: "test", RESEND_API_KEY: "re_x", EMAIL_FROM: "a@b.co" } as NodeJS.ProcessEnv)).not.toBeNull();
  });

  it("turns lead saving off in production when Supabase isn't configured", () => {
    expect(getLeadStore({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBeNull();
  });

  it("counts recent leads in memory by IP", async () => {
    const store = memoryLeadStore();
    await store.save({ reportId: "abcdefghij", email: "a@b.co", intent: "save_report", ipHash: "h1" });
    expect(await store.countSince("h1", new Date(Date.now() - 1000))).toBe(1);
    expect(await store.countSince("h2", new Date(0))).toBe(0);
  });

  it("reads the Supabase count from Content-Range", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200, headers: { "Content-Range": "*/3" } }));
    vi.stubGlobal("fetch", fetchMock);

    const count = await supabaseLeadStore({ url: "https://x.supabase.co", secretKey: "sb_secret_abc" }).countSince(
      "h1",
      new Date("2026-12-14T10:00:00Z"),
    );

    expect(count).toBe(3);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      "https://x.supabase.co/rest/v1/leads?ip_hash=eq.h1&created_at=gte.2026-12-14T10%3A00%3A00.000Z&select=id",
    );
    expect(init.method).toBe("HEAD");
    expect(init.headers).toEqual({ apikey: "sb_secret_abc", Prefer: "count=exact" });
  });

  it("stores blank optional fields as null", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);

    await supabaseLeadStore({ url: "https://x.supabase.co", secretKey: "sb_secret_abc" }).save({
      reportId: "abcdefghij",
      email: "sam@example.com",
      intent: "save_report",
      ipHash: "h1",
    });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      report_id: "abcdefghij",
      email: "sam@example.com",
      company: null,
      role: null,
      spend_band: null,
      intent: "save_report",
      ip_hash: "h1",
    });
  });
});
