import { describe, expect, it } from "vitest";
import { analyzeWorkload, type WorkloadLine } from "../engine";
import { line } from "../engine/__tests__/helpers";
import { tipsFor } from "./tips";

const tips = (...lines: WorkloadLine[]) => tipsFor(lines, analyzeWorkload(lines));
const titles = (...lines: WorkloadLine[]) => tips(...lines).map((t) => t.title);

describe("tipsFor", () => {
  it("picks tips from the task and the sizes entered", () => {
    expect(titles(line({ taskType: "classification", avgOutputTokens: 20 }))).toEqual(["Settle the obvious cases in code"]);
    expect(titles(line({ taskType: "rag", avgInputTokens: 6_000 }))).toContain("Send fewer passages");
    expect(titles(line({ taskType: "rag", avgInputTokens: 1_000 }))).not.toContain("Send fewer passages");
    expect(titles(line({ taskType: "code" }))).toContain("Try a small model first");
    expect(titles(line({ taskType: "summarisation", avgInputTokens: 4_000, repeatedPrefixShare: 0.75 }))).toEqual([
      "Trim the fixed part of the prompt",
    ]);
  });

  it("mentions response length only when responses cost more than prompts", () => {
    const title = "Ask for shorter responses";
    expect(titles(line({ avgInputTokens: 500, avgOutputTokens: 2_000 }))).toContain(title);
    expect(titles(line({ avgInputTokens: 5_000, avgOutputTokens: 50 }))).not.toContain(title);
  });

  it("shows three at most, starting with the workload that costs the most", () => {
    const small = line({ id: "a", label: "Tagging", taskType: "classification", avgOutputTokens: 20, requestsPerMonth: 5_000 });
    const big = line({ id: "b", taskType: "rag", avgInputTokens: 9_000, repeatedPrefixShare: 0.5 });
    const result = tips(small, big);
    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({ title: "Send fewer passages", workloads: ["Workload 2"] });
  });

  it("lists every workload a tip covers once, biggest bill first", () => {
    const result = tips(
      line({ id: "a", label: "Docs bot", requestsPerMonth: 10_000 }),
      line({ id: "b", label: "Support bot", requestsPerMonth: 90_000 }),
    );
    expect(result.find((t) => t.title === "Save answers to common questions")?.workloads).toEqual(["Support bot", "Docs bot"]);
  });

  it("stays quiet on tiny bills", () => {
    expect(tips(line({ modelId: "gpt-6-luna", provider: "openai", requestsPerMonth: 1_000 }))).toEqual([]);
  });

  it("never promises an amount", () => {
    const all = ["chat", "classification", "summarisation", "code", "rag", "agentic"] as const;
    for (const taskType of all) {
      for (const t of tips(line({ taskType, avgInputTokens: 8_000, avgOutputTokens: 4_000, repeatedPrefixShare: 0.9 }))) {
        expect(t.title + t.text).not.toMatch(/[$%]/);
      }
    }
  });
});
