import { describe, expect, it } from "vitest";
import { analyzeWorkload } from "../engine";
import { blankDraft, EXAMPLE_DRAFTS, isBlank, nextLineId, parseCount, parseDraft } from "./draft";
import { parseSaved } from "./store";

describe("parseCount", () => {
  it.each([
    ["40000", 40_000],
    ["40,000", 40_000],
    ["1,00,000", 100_000],
    ["40k", 40_000],
    ["1.2M", 1_200_000],
    [" 2 b ", 2_000_000_000],
  ])("reads %j as %d", (text, expected) => expect(parseCount(text)).toBe(expected));

  it.each(["", "abc", "-5", "1,5", "40kk", "1e6"])("rejects %j", (text) => expect(parseCount(text)).toBeUndefined());
});

describe("parseDraft", () => {
  it("asks for every missing field on a blank line", () => {
    const r = parseDraft(blankDraft("line-1"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["inputTokens", "modelId", "outputTokens", "requests"]);
  });

  it("converts percentages to shares and fills in the provider from the model", () => {
    const r = parseDraft(EXAMPLE_DRAFTS[0]);
    expect(r).toMatchObject({
      ok: true,
      line: { provider: "openai", requestsPerMonth: 40_000, repeatedPrefixShare: 0.7, batchableShare: 0 },
    });
  });

  it("names the limit when a number is out of range", () => {
    const r = parseDraft({ ...EXAMPLE_DRAFTS[0], outputTokens: "5m" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual({ outputTokens: expect.stringContaining("500,000") });
  });

  it("reads an optional bill written as people write money, and says what's wrong with one it can't read", () => {
    const bill = (text: string) => parseDraft({ ...EXAMPLE_DRAFTS[0], bill: text });
    expect(bill("$1,200")).toMatchObject({ ok: true, line: { monthlyBill: 1_200 } });
    expect(bill("1.5k")).toMatchObject({ ok: true, line: { monthlyBill: 1_500 } });
    const empty = bill("  ");
    expect(empty.ok && "monthlyBill" in empty.line).toBe(false);
    expect(bill("55 dollars")).toEqual({ ok: false, errors: { bill: expect.stringContaining("US dollars") } });
  });

  it("produces example lines the engine can price", () => {
    const lines = EXAMPLE_DRAFTS.map((d) => {
      const r = parseDraft(d);
      if (!r.ok) throw new Error(JSON.stringify(r.errors));
      return r.line;
    });
    expect(analyzeWorkload(lines).totals.baselineMonthly).toBeCloseTo(900, 6);
  });
});

describe("saved form state", () => {
  it("survives a save and reload unchanged", () => {
    expect(parseSaved(JSON.stringify(EXAMPLE_DRAFTS))).toEqual(EXAMPLE_DRAFTS);
  });

  it.each([null, "not json", "[]", '[{"id":"x"}]'])("starts with one blank line when storage holds %j", (raw) => {
    const drafts = parseSaved(raw);
    expect(drafts).toHaveLength(1);
    expect(isBlank(drafts[0])).toBe(true);
  });

  it("clears a saved model that has left the catalog but keeps the rest of the line", () => {
    const [draft] = parseSaved(JSON.stringify([{ ...EXAMPLE_DRAFTS[0], modelId: "gpt-retired" }]));
    expect(draft.modelId).toBe("");
    expect(draft.requests).toBe("40,000");
  });

  it("loads a form saved before the routing checkbox existed, with the box unticked", () => {
    const { alreadyRouting, ...old } = EXAMPLE_DRAFTS[0];
    void alreadyRouting;
    const [draft] = parseSaved(JSON.stringify([old]));
    expect(draft.requests).toBe("40,000");
    expect(draft.alreadyRouting).toBe(false);
  });

  it("loads a form saved before the bill field existed, with the field empty", () => {
    const { bill, ...old } = EXAMPLE_DRAFTS[0];
    void bill;
    expect(parseSaved(JSON.stringify([old]))[0].bill).toBe("");
  });

  it("never reuses an id that is still on screen", () => {
    expect(nextLineId([blankDraft("line-1"), blankDraft("line-3")])).toBe("line-4");
  });
});
