import type { WorkloadLine } from "../types";

export function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "l1",
    provider: "anthropic",
    modelId: "claude-opus-5-5",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityNeed: "good_enough",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

/** Small deterministic PRNG (mulberry32) so the randomised test is reproducible. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const leverSaving = (levers: { lever: string; saving: number }[], id: string) =>
  levers.find((l) => l.lever === id)!.saving;
