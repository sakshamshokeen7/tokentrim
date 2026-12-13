import { z } from "zod";
import { getModel, PRICES_CHECKED } from "../catalog";
import { analyzeWorkload, type ReportResult, type WorkloadLine } from "../engine";
import { workloadLineSchema } from "../engine/schema";
import { MAX_LINES } from "../workload/draft";

/**
 * What the browser sends to save a report: the workload only. The server prices it again,
 * so a tampered request can't put made-up savings on a public page.
 */
export const createReportSchema = z.object({
  lines: z
    .array(
      workloadLineSchema.refine((line) => getModel(line.modelId)?.provider === line.provider, {
        message: "Unknown model for this provider",
        path: ["modelId"],
      }),
    )
    .min(1)
    .max(MAX_LINES),
});

export interface StoredReport {
  id: string;
  createdAt: string;
  /** The date prices were checked when this report was made. */
  pricingVersion: string;
  inputs: WorkloadLine[];
  /** A snapshot: a shared link keeps showing the numbers it was shared with. */
  result: ReportResult;
}

export type NewReport = Omit<StoredReport, "id" | "createdAt">;

export function buildReport(lines: WorkloadLine[]): NewReport {
  return { pricingVersion: PRICES_CHECKED, inputs: lines, result: analyzeWorkload(lines) };
}
