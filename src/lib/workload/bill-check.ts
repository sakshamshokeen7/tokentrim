import type { ReportResult, WorkloadLine } from "../engine";

/** How far our price and the visitor's own bill can drift apart before we say so. */
export const BILL_MISMATCH_FACTOR = 3;

export interface BillMismatch {
  name: string;
  /** What the numbers entered cost at list price, USD/month. */
  priced: number;
  /** What the visitor says they pay, USD/month. */
  bill: number;
}

/**
 * Workloads whose numbers price far from the bill the visitor typed in. People know their
 * bill better than their request and token counts, and every saving is worked out from those
 * counts, so a wrong guess there makes the savings wrong by the same factor.
 */
export function billMismatches(lines: WorkloadLine[], result: ReportResult): BillMismatch[] {
  return lines.flatMap((line, i) => {
    const bill = line.monthlyBill;
    const priced = result.lines.find((r) => r.lineId === line.id)?.baselineMonthly;
    if (!bill || priced === undefined) return [];
    const ratio = priced / bill;
    if (ratio <= BILL_MISMATCH_FACTOR && ratio >= 1 / BILL_MISMATCH_FACTOR) return [];
    return [{ name: line.label ?? `Workload ${i + 1}`, priced, bill }];
  });
}
