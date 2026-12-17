import { describe, expect, it } from "vitest";
import { analyzeWorkload, type WorkloadLine } from "../engine";
import { line } from "../engine/__tests__/helpers";
import { billMismatches } from "./bill-check";

const check = (...lines: WorkloadLine[]) => billMismatches(lines, analyzeWorkload(lines));
const priced = (l: WorkloadLine) => analyzeWorkload([l]).lines[0].baselineMonthly;

describe("billMismatches", () => {
  it("flags numbers that price far above the bill, like a guessed request count", () => {
    // RC's guess from the customer conversations: Claude Opus 5.5, 1M requests, for a bot that costs about $55.
    const guess = line({ label: "Support bot", taskType: "agentic", requestsPerMonth: 1_000_000, avgInputTokens: 500, monthlyBill: 55 });
    const [m] = check(guess);
    expect(m).toEqual({ name: "Support bot", priced: priced(guess), bill: 55 });
    expect(m.priced).toBeGreaterThan(55 * 3);
  });

  it("flags numbers that price far below the bill", () => {
    const l = line({ requestsPerMonth: 1_000 });
    expect(check({ ...l, monthlyBill: priced(l) * 4 })).toHaveLength(1);
  });

  it("stays quiet within a factor of three, or when no bill was given", () => {
    const l = line();
    expect(check({ ...l, monthlyBill: priced(l) * 2.9 })).toEqual([]);
    expect(check({ ...l, monthlyBill: priced(l) / 2.9 })).toEqual([]);
    expect(check(l)).toEqual([]);
  });

  it("names an unlabelled workload by its position", () => {
    const l = line({ id: "l2", requestsPerMonth: 1_000 });
    expect(check(line({ id: "l1" }), { ...l, monthlyBill: priced(l) * 10 })[0].name).toBe("Workload 2");
  });
});
