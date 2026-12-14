import type { WorkloadLine } from "../engine";
import { postJson, type Reply } from "../post-json";

/** Saves the report when first called and returns its id; later calls get the same id. */
export type ReportSaver = () => Promise<Reply<{ id: string }>>;

/**
 * One saver per estimate, shared by the share button, the save form and the call form,
 * so using more than one of them still makes a single report. A failed save can be retried.
 */
export function reportSaver(lines: WorkloadLine[]): ReportSaver {
  let pending: Promise<Reply<{ id: string }>> | undefined;
  return () =>
    (pending ??= postJson<{ id: string }>("/api/reports", { lines }).then((reply) => {
      if (!reply.ok) pending = undefined;
      return reply;
    }));
}

/** For a report that already exists, such as on its shared page. */
export const savedReport =
  (id: string): ReportSaver =>
  async () => ({ ok: true, id });
